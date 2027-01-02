// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.

/**
 * Kod Pelayan untuk relay owner Web App.
 * Menguruskan token sementara, URL deployment owner,
 * dan dispatcher mutasi ke Sheet Utama menggunakan akaun owner.
 */

const OWNER_RELAY_URL_PROP = 'OWNER_RELAY_WEBAPP_URL';
const OWNER_RELAY_URL_CACHE_KEY = 'owner_relay_webapp_url';
const OWNER_RELAY_TOKEN_PREFIX = 'owner_relay_token_';
const OWNER_RELAY_TOKEN_TTL_SECONDS = 300;
const OWNER_RELAY_DEBUG_PROP = 'OWNER_RELAY_DEBUG';
const UI_WEBAPP_URL_PROP = 'UI_WEBAPP_URL';
const OWNER_RELAY_VERIFY_QUEUE_PREFIX = 'QUEUE_VERIFYSYNC_';
const OWNER_RELAY_EXPECTED_ACCESS = 'ANYONE_ANONYMOUS';
const OWNER_RELAY_EXPECTED_EXECUTE_AS = 'USER_DEPLOYING';

function runSetupOwnerRelayDeployment() {
  const result = runRegisterOwnerRelayDeploymentFromSheetAsAdmin();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runRegisterOwnerRelayDeploymentFromSheetAsAdmin() {
  const result = setupOwnerRelayDeploymentAuto();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runSetupOwnerRelayDeploymentAuto() {
  const result = setupOwnerRelayDeploymentAuto();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runSetupUiAccessDeployment() {
  const result = setupUiAccessDeployment();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runInstallOrUpdateNizomRph() {
  const result = installOrUpdateNizomRph_({
    syncUiDeployment: true,
    syncOwnerRelay: true,
    refreshCoreCaches: true,
    refreshUserCaches: true,
    auditPermissions: true,
    auditPrivateSheetsSharing: true,
  });
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runRefreshAllCachesAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof refreshAllCaches !== 'function') {
      return { success: false, data: null, error: 'refreshAllCaches() tidak ditemui.' };
    }

    const result = refreshAllCaches();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat menyegarkan semua cache sistem: ' + error.message };
  }
}

function runPostRedeployMaintenanceAsAdmin() {
  const result = installOrUpdateNizomRph_({
    repairSystemStructure: true,
    syncUiDeployment: true,
    syncOwnerRelay: true,
    refreshCoreCaches: true,
    refreshUserCaches: true,
    auditPermissions: true,
    auditPrivateSheetsSharing: true,
  });
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runScanAndRepairPetaSesiAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof scanAndRepairPetaSesiAsOwner_ !== 'function') {
      return { success: false, data: null, error: 'scanAndRepairPetaSesiAsOwner_() tidak ditemui.' };
    }
    const result = scanAndRepairPetaSesiAsOwner_({});
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat imbas & pulih peta_sesi: ' + error.message };
  }
}

function runAuditTeacherPrivateSheetSharingAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof auditTeacherPrivateSheetSharingAsOwner_ !== 'function') {
      return { success: false, data: null, error: 'auditTeacherPrivateSheetSharingAsOwner_() tidak ditemui.' };
    }

    const result = auditTeacherPrivateSheetSharingAsOwner_();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat mengaudit perkongsian Sheet peribadi: ' + error.message };
  }
}

function runEnableOwnerRelayDebugMode() {
  const result = setOwnerRelayDebugModeAsAdmin_(true);
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runDisableOwnerRelayDebugMode() {
  const result = setOwnerRelayDebugModeAsAdmin_(false);
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runRefreshAllUserCachesAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof refreshAllUserCaches !== 'function') {
      return { success: false, data: null, error: 'refreshAllUserCaches() tidak ditemui.' };
    }

    const result = refreshAllUserCaches();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat menyegarkan semua cache pengguna: ' + error.message };
  }
}

/**
 * Fungsi pemulihan kecemasan untuk dijalankan terus dalam GAS Editor oleh pemilik skrip.
 * TIDAK memanggil ensurePengurusNizomAccess_() supaya boleh dijalankan walaupun akaun terkunci
 * oleh ScriptProperties / cache lama yang tidak sepadan.
 *
 * Tindakan:
 * 1. Mengesahkan capaian ke Sheet Sistem (parameter pilihan / container-bound / MASTER_SHEET_ID lama)
 *    SEBELUM memadam sebarang ScriptProperties.
 * 2. Menghapuskan SEMUA ScriptProperties sedia ada (deleteAllProperties()).
 * 3. Mengosongkan semua kunci ScriptCache, UserCache (ACTIVE_SESI), dan cache memori per-eksekusi.
 * 4. Membaca semula Sheet Sistem (TetapanAsas, peta_sesi, BahasaPerkara, MataPelajaran, AIPrompt, SenaraiGuru)
 *    termasuk imbas & pulih peta_sesi bagi Sheet Sesi manual dalam folder induk yang sama.
 * 5. Membaca semula SEMUA Sheet Sesi (TetapanSesi, SenaraiGSGuru, KalendarCuti, minggu, hari ganti, kelas).
 * 6. Menyemak status akaun pemilik/pengurus semasa daripada data SenaraiGuru yang baru dibina.
 *
 * @param {string} [masterSheetIdOverride] - Pilihan: ID Sheet Sistem jika projek standalone atau mahu tukar sasaran.
 * @returns {object} Laporan terperinci hasil reset & bina semula.
 */
function runResetAllPropertiesDanCacheDariSheet(masterSheetIdOverride) {
  const laporan = {
    success: false,
    tarikhMasa: new Date().toISOString(),
    masterSheetId: '',
    masterSheetName: '',
    jumlahPropLamaDipadam: 0,
    kunciBukanDariSheetDipadam: [],
    jumlahKunciCacheDibuang: 0,
    sesiDiproses: [],
    sesiRalat: {},
    amaran: [],
    pemulihanPetaSesi: null,
    penggunaDisegar: null,
    statusAkaunPemilik: null,
    urlPenting: {},
    error: null,
  };

  try {
    const props = PropertiesService.getScriptProperties();
    const semuaPropLama = props.getProperties() || {};
    const senaraiKunciLama = Object.keys(semuaPropLama);
    const masterSheetIdSebelum = String(semuaPropLama.MASTER_SHEET_ID || '').trim();

    // 1. Kenal pasti & sahkan Sheet Sistem SEBELUM memadam ScriptProperties
    let idSasaran = String(masterSheetIdOverride || '').trim();
    if (!idSasaran) {
      try {
        const activeSs = SpreadsheetApp.getActiveSpreadsheet();
        if (activeSs) idSasaran = activeSs.getId();
      } catch (activeErr) {}
    }
    if (!idSasaran) {
      idSasaran = masterSheetIdSebelum;
    }
    if (!idSasaran) {
      throw new Error(
        'ID Sheet Sistem (MASTER_SHEET_ID) tidak dapat dikesan. Jika projek ini bukan container-bound, panggil fungsi ini dengan menghantar ID Sheet Sistem: runResetAllPropertiesDanCacheDariSheet("ID_SHEET_SISTEM").',
      );
    }

    const ssSistem = SpreadsheetApp.openById(idSasaran);
    if (!ssSistem.getSheetByName('TetapanAsas')) {
      throw new Error(
        `Fail "${ssSistem.getName()}" (${idSasaran}) tidak mengandungi lembaran TetapanAsas. Pemadaman ScriptProperties dibatalkan.`,
      );
    }
    laporan.masterSheetId = ssSistem.getId();
    laporan.masterSheetName = ssSistem.getName();

    // Rekod kunci bukan daripada Sheet (untuk makluman pemilik selepas dipadam)
    const awalanBolehBinaSemula = ['CACHE_', 'GS_GURU_MAP_', 'TEACHER_NAMES_MAP_BIG', 'AI_GESAAN_MAP_JSON'];
    const kunciBolehBinaSemula = new Set([
      'MASTER_SHEET_ID',
      'NAMA_SEKOLAH',
      'EMEL_SEKOLAH',
      'ID_LOGO_SEKOLAH',
      'ARAS_KELAS',
      'SENARAI_SESI',
      'SESI_SEMASA',
      'SESI_REGISTRY_MAP',
      'ID_DOC_TEMPLATE_RPH',
      'ID_FOLDER_PERKARA_RPH',
      'ID_FOLDER_FOTO_GURU',
      'GAS_URL',
      'UI_WEBAPP_URL',
      'OWNER_RELAY_WEBAPP_URL',
      'NIZOM_GITHUB_REPO',
      'BAHASA_RPH_AKTIF',
      'GEMINI_MODELS_CONFIG',
      'TETAPAN_TAMBAHAN_NIZOM',
      'TEACHER_NAMES_MAP',
      'AI_PROMPT_GENERATE',
      'AI_PROMPT_TRANSLATE',
      'AI_PROMPT_MERGE',
      'AI_PROMPT_PANITIA_PERKARA',
      'CACHE_VERSION',
      'CACHE_KEY_MIGRATION_VERSION',
      'CACHE_KEY_MIGRATION_AT',
    ]);
    laporan.kunciBukanDariSheetDipadam = senaraiKunciLama
      .filter(k => {
        if (kunciBolehBinaSemula.has(k)) return false;
        return !awalanBolehBinaSemula.some(prefix => k.startsWith(prefix));
      })
      .sort();

    // Kumpul calon kunci ScriptCache daripada ScriptProperties lama + kunci teras sistem
    const setKunciCache = new Set([
      typeof CACHE_KEY_SYSTEM_INFO !== 'undefined' ? CACHE_KEY_SYSTEM_INFO : 'system_info',
      typeof SESI_REGISTRY_CACHE_KEY !== 'undefined' ? SESI_REGISTRY_CACHE_KEY : 'sesi_registry_map',
      typeof CACHE_KEY_LANG_PERKARA !== 'undefined' ? CACHE_KEY_LANG_PERKARA : 'LANG_PERKARA_CFG_V1',
      typeof CACHE_KEY_SUBJECT_CONFIG !== 'undefined' ? CACHE_KEY_SUBJECT_CONFIG : 'subject_config',
      typeof CACHE_KEY_SUBJECT_CONFIG_INACTIVE !== 'undefined' ?
        CACHE_KEY_SUBJECT_CONFIG_INACTIVE
      : 'subject_config_inactive',
      typeof OWNER_RELAY_URL_CACHE_KEY !== 'undefined' ? OWNER_RELAY_URL_CACHE_KEY : 'owner_relay_webapp_url',
      typeof SESI_META_MAP_CLIENT_CACHE_KEY !== 'undefined' ? SESI_META_MAP_CLIENT_CACHE_KEY : 'sesi_meta_map_client',
      typeof AI_MODELS_CFG_CACHE_KEY !== 'undefined' ? AI_MODELS_CFG_CACHE_KEY : 'AI_MODELS_CFG_V1',
      typeof AI_MODELS_CATALOG_CACHE_KEY !== 'undefined' ? AI_MODELS_CATALOG_CACHE_KEY : 'AI_MODELS_CATALOG_V1',
      typeof AI_GESAAN_CFG_CACHE_KEY !== 'undefined' ? AI_GESAAN_CFG_CACHE_KEY : 'AI_GESAAN_CFG_V1',
      typeof GEMINI_KEY_INDEX_CACHE_KEY !== 'undefined' ? GEMINI_KEY_INDEX_CACHE_KEY : 'GEMINI_CURRENT_KEY_INDEX',
      'GITHUB_RELEASE_INFO_V1',
      'PANITIA_GH_PERKARA_CATALOG_V2',
    ]);

    senaraiKunciLama.forEach(k => {
      if (k.startsWith('CACHE_')) {
        let base = k.slice('CACHE_'.length);
        setKunciCache.add(base);
        if (base.endsWith('_META')) {
          base = base.slice(0, -'_META'.length);
          setKunciCache.add(base);
        }
        const mChunk = base.match(/^(.*)_\d+$/);
        if (mChunk && mChunk[1]) setKunciCache.add(mChunk[1]);
      } else if (k.startsWith('GS_GURU_MAP_')) {
        let base = k;
        if (base.endsWith('_META')) base = base.slice(0, -'_META'.length);
        const mChunk = base.match(/^(GS_GURU_MAP_.+)_\d+$/);
        if (mChunk && mChunk[1]) base = mChunk[1];
        setKunciCache.add(base);
      }
    });

    // 2. Hapuskan SEMUA ScriptProperties sedia ada dan ikat semula MASTER_SHEET_ID
    props.deleteAllProperties();
    laporan.jumlahPropLamaDipadam = senaraiKunciLama.length;
    props.setProperty('MASTER_SHEET_ID', ssSistem.getId());

    // 3. Kosongkan cache memori per-eksekusi, ScriptCache, dan UserCache
    if (typeof __MEM_SYSTEM_INFO__ !== 'undefined') __MEM_SYSTEM_INFO__ = null;
    if (typeof __MEM_SESI_REGISTRY__ !== 'undefined') __MEM_SESI_REGISTRY__ = null;
    if (typeof __MEM_SESI_INFO__ !== 'undefined' && __MEM_SESI_INFO__) {
      Object.keys(__MEM_SESI_INFO__).forEach(k => delete __MEM_SESI_INFO__[k]);
    }
    if (typeof __MEM_GS_GURU__ !== 'undefined' && __MEM_GS_GURU__) {
      Object.keys(__MEM_GS_GURU__).forEach(k => delete __MEM_GS_GURU__[k]);
    }
    if (typeof __MEM_SESSION_CACHE__ !== 'undefined' && __MEM_SESSION_CACHE__) {
      Object.keys(__MEM_SESSION_CACHE__).forEach(k => delete __MEM_SESSION_CACHE__[k]);
    }
    if (typeof __MEM_HYDRATE_IN_FLIGHT__ !== 'undefined' && __MEM_HYDRATE_IN_FLIGHT__) {
      Object.keys(__MEM_HYDRATE_IN_FLIGHT__).forEach(k => delete __MEM_HYDRATE_IN_FLIGHT__[k]);
    }
    if (typeof __MEM_HYDRATE_DONE__ !== 'undefined' && __MEM_HYDRATE_DONE__) {
      Object.keys(__MEM_HYDRATE_DONE__).forEach(k => delete __MEM_HYDRATE_DONE__[k]);
    }

    const scriptCache = CacheService.getScriptCache();
    const senaraiKunciCache = Array.from(setKunciCache).filter(Boolean);
    for (let i = 0; i < senaraiKunciCache.length; i += 50) {
      try {
        scriptCache.removeAll(senaraiKunciCache.slice(i, i + 50));
      } catch (rmErr) {
        laporan.amaran.push(`Sebahagian ScriptCache gagal dibuang: ${rmErr.message}`);
      }
    }
    laporan.jumlahKunciCacheDibuang = senaraiKunciCache.length;

    try {
      const userCache = CacheService.getUserCache();
      userCache.remove(typeof USER_ACTIVE_SESI_CACHE_KEY !== 'undefined' ? USER_ACTIVE_SESI_CACHE_KEY : 'ACTIVE_SESI');
    } catch (ucErr) {}

    // 4. Imbas & pulih peta_sesi (auto-kesan Sheet Sesi RPH-<sesi> & MURID-<sesi> yang dibuat manual)
    if (typeof scanAndRepairPetaSesiAsOwner_ === 'function') {
      try {
        laporan.pemulihanPetaSesi = scanAndRepairPetaSesiAsOwner_({});
      } catch (scanErr) {
        laporan.amaran.push(
          `Imbasan automatik peta_sesi gagal (guna nilai sedia ada dalam TetapanAsas): ${scanErr.message}`,
        );
      }
    }

    // 5. Baca semula semua data Sheet Sistem
    const sysInfo = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, sysInfo, CACHE_TTL_SECONDS);
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') {
      invalidateSesiMetaMapClientCache_();
    }
    laporan.urlPenting = {
      gas_url: sysInfo.gas_url || '',
      webapp_url: sysInfo.webapp_url || '',
      owner_relay_url: sysInfo.owner_relay_url || '',
      sesi_semasa: sysInfo.sesi_semasa || '',
      senarai_sesi: sysInfo.senarai_sesi || [],
    };
    if (!sysInfo.owner_relay_url) {
      laporan.amaran.push('owner_relay_url kosong dalam TetapanAsas. Sila lengkapkan URL Owner Relay jika diperlukan.');
    }
    if (!sysInfo.webapp_url) {
      laporan.amaran.push('webapp_url kosong dalam TetapanAsas. Sila lengkapkan URL UI Web App jika diperlukan.');
    }

    try {
      const langPerkaraCfg = loadLanguagePerkaraConfigFromSheet_();
      robustCacheSet_(CACHE_KEY_LANG_PERKARA, langPerkaraCfg, CACHE_TTL_SECONDS);
    } catch (lpErr) {
      laporan.amaran.push(`Gagal membaca BahasaPerkara: ${lpErr.message}`);
    }

    try {
      const mpSplit = loadMataPelajaranSplitFromSheet_();
      robustCacheSet_(CACHE_KEY_SUBJECT_CONFIG, mpSplit.active, CACHE_TTL_SECONDS);
      robustCacheSet_(CACHE_KEY_SUBJECT_CONFIG_INACTIVE, mpSplit.inactive, CACHE_TTL_SECONDS);
    } catch (mpErr) {
      laporan.amaran.push(`Gagal membaca MataPelajaran: ${mpErr.message}`);
    }

    // Baca semula konfigurasi model AI & gesaan AI daripada Sheet Sistem (AIPrompt)
    try {
      if (typeof getConfiguredGeminiModels_ === 'function') {
        const aiModels = getConfiguredGeminiModels_();
        scriptCache.put(AI_MODELS_CFG_CACHE_KEY, JSON.stringify(aiModels), AI_CONFIG_CACHE_TTL_SECONDS);
      }
      if (
        typeof getSheetAIPrompt === 'function' &&
        typeof mergeGesaanMapWithDefaults_ === 'function' &&
        typeof syncGesaanMapToRuntimeStores_ === 'function'
      ) {
        const shAi = getSheetAIPrompt();
        const rowsAi = shAi.getDataRange().getValues();
        const sheetGesaanMap = {};
        for (let r = 1; r < rowsAi.length; r++) {
          const kod = String(rowsAi[r][0] || '').trim();
          if (!kod) continue;
          sheetGesaanMap[kod] = {
            gesaanUtama: String(rowsAi[r][2] || ''),
            arahanTambahan: String(rowsAi[r][3] || ''),
          };
        }
        syncGesaanMapToRuntimeStores_(mergeGesaanMapWithDefaults_(sheetGesaanMap));
      }
    } catch (aiErr) {
      laporan.amaran.push(`Gagal menyegarkan konfigurasi AI / AIPrompt: ${aiErr.message}`);
    }

    // Bina senarai penuh semua sesi (senarai_sesi + peta_sesi)
    const setSesi = new Set();
    (Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : []).forEach(s => {
      const clean = String(s || '').trim();
      if (clean) setSesi.add(clean);
    });
    const petaSesi = sysInfo.peta_sesi && typeof sysInfo.peta_sesi === 'object' ? sysInfo.peta_sesi : {};
    Object.keys(petaSesi).forEach(s => {
      const clean = String(s || '').trim();
      if (clean) setSesi.add(clean);
    });
    const senaraiSesiPenuh = Array.from(setSesi);

    // 6. Baca semula SenaraiGuru & bina semula semua cache pengguna (guna sesi utama jika ada; semua sesi diproses di langkah 7)
    const sesiUtamaUntukGuru =
      sysInfo.sesi_semasa && petaSesi[sysInfo.sesi_semasa]?.s ?
        sysInfo.sesi_semasa
      : senaraiSesiPenuh.find(s => petaSesi[s]?.s) || '';
    if (typeof refreshAllUserCaches === 'function') {
      laporan.penggunaDisegar = refreshAllUserCaches(sesiUtamaUntukGuru || undefined);
      if (laporan.penggunaDisegar && laporan.penggunaDisegar.success === false) {
        laporan.amaran.push(
          `refreshAllUserCaches melaporkan ralat: ${laporan.penggunaDisegar.error || 'tidak diketahui'}`,
        );
      }
    }

    // 7. Baca semula SEMUA Sheet Sesi yang dipetakan
    senaraiSesiPenuh.forEach(sKey => {
      const entry = petaSesi[sKey];
      if (!entry || !entry.s) {
        laporan.amaran.push(`Sesi "${sKey}" tiada ID Sheet Sesi (peta_sesi.${sKey}.s kosong) — dilangkau.`);
        return;
      }
      const ralatSesi = [];
      const infoItem = { sesi: sKey, idSheetSesi: entry.s, idSheetMurid: '', ok: true };

      // Buang kunci cache sesi sebelum bina semula
      try {
        scriptCache.removeAll([
          `${CACHE_KEY_SESI_INFO_PREFIX}${sKey}`,
          `${GS_GURU_CACHE_PREFIX}${sKey}`,
          getSessionCacheKey_(CACHE_KEY_CALENDAR_WEEKS, sKey),
          getSessionCacheKey_(CACHE_KEY_REPLACEMENT_DAYS, sKey),
          getSessionCacheKey_(CACHE_KEY_CLASS_LIST, sKey),
          getSessionCacheKey_(CACHE_KEY_CUTI_LIST, sKey),
          getSessionCacheKey_('jadual_dropdown_options', sKey),
          `${HYDRATE_COOLDOWN_PREFIX}${sKey}`,
        ]);
      } catch (rmSesiErr) {}

      try {
        const sesiInfo = loadSessionInfoFromSheet_(sKey);
        robustCacheSet_(`${CACHE_KEY_SESI_INFO_PREFIX}${sKey}`, sesiInfo, CACHE_TTL_SECONDS);
        infoItem.idSheetMurid = sesiInfo.id_gsheet_sesi_murid || '';
      } catch (e1) {
        ralatSesi.push(`TetapanSesi: ${e1.message}`);
      }

      try {
        loadSessionGsGuruFromSheet_(sKey);
      } catch (e2) {
        ralatSesi.push(`SenaraiGSGuru: ${e2.message}`);
      }

      try {
        const calendarWeeks = generateCalendarWeeks(true, sKey);
        sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, sKey, calendarWeeks, CACHE_TTL_SECONDS);
      } catch (e3) {
        ralatSesi.push(`MingguKalendar: ${e3.message}`);
      }

      try {
        const replacementDays = loadReplacementDaysFromSheet(sKey);
        sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, sKey, replacementDays, CACHE_TTL_SECONDS);
      } catch (e4) {
        ralatSesi.push(`HariGanti: ${e4.message}`);
      }

      try {
        const classList = loadClassListFromSheet(sKey);
        sessionCacheSet_(CACHE_KEY_CLASS_LIST, sKey, classList, CACHE_TTL_SECONDS);
      } catch (e5) {
        ralatSesi.push(`SenaraiKelas: ${e5.message}`);
      }

      try {
        const cutiList = loadCutiListFromSheet(sKey);
        sessionCacheSet_(CACHE_KEY_CUTI_LIST, sKey, cutiList, CACHE_TTL_SECONDS);
      } catch (e6) {
        ralatSesi.push(`KalendarCuti: ${e6.message}`);
      }

      if (ralatSesi.length > 0) {
        infoItem.ok = false;
        laporan.sesiRalat[sKey] = ralatSesi;
      }
      laporan.sesiDiproses.push(infoItem);
    });

    // 8. Kemas kini penanda versi cache & migrasi
    const capVersi = String(Date.now());
    props.setProperty('CACHE_VERSION', capVersi);
    if (typeof CACHE_KEY_MIGRATION_FLAG !== 'undefined' && typeof CACHE_KEY_MIGRATION_VERSION !== 'undefined') {
      props.setProperty(CACHE_KEY_MIGRATION_FLAG, CACHE_KEY_MIGRATION_VERSION);
      props.setProperty('CACHE_KEY_MIGRATION_AT', new Date().toISOString());
    }

    // 9. Semak status akaun pemilik/editor dalam SenaraiGuru selepas reset
    const emelPemilik = String(Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    if (emelPemilik) {
      const profilPemilik = loadUserInfoFromSheet(emelPemilik);
      laporan.statusAkaunPemilik = {
        emel: emelPemilik,
        authorized: Boolean(profilPemilik && profilPemilik.authorized),
        aktif: Boolean(profilPemilik && profilPemilik.aktif),
        ia_pengurus_nizom: Boolean(profilPemilik && profilPemilik.ia_pengurus_nizom),
        ia_pentadbir_sekolah: Boolean(profilPemilik && profilPemilik.ia_pentadbir_sekolah),
        ia_pengesah_rph: Boolean(profilPemilik && profilPemilik.ia_pengesah_rph),
        ia_pelawat: Boolean(profilPemilik && profilPemilik.ia_pelawat),
      };
      if (!laporan.statusAkaunPemilik.authorized) {
        laporan.amaran.push(`Akaun pemilik (${emelPemilik}) tidak ditemui dalam lembaran SenaraiGuru (Lajur A).`);
      } else if (!laporan.statusAkaunPemilik.aktif) {
        laporan.amaran.push(
          `Akaun pemilik (${emelPemilik}) berstatus TIDAK AKTIF dalam lembaran SenaraiGuru. Pastikan Lajur L (aktif) mengandungi nilai tepat "ya".`,
        );
      } else if (!laporan.statusAkaunPemilik.ia_pengurus_nizom) {
        laporan.amaran.push(
          `Akaun pemilik (${emelPemilik}) belum ditandakan sebagai Pengurus nizom. Pastikan Lajur I (ia_pengurus_nizom) mengandungi nilai "ya".`,
        );
      }
    }

    if (laporan.kunciBukanDariSheetDipadam.length > 0) {
      laporan.amaran.push(
        `Kunci bukan daripada Sheet telah dipadam (${laporan.kunciBukanDariSheetDipadam.length}): ${laporan.kunciBukanDariSheetDipadam.join(', ')}. Sila tetapkan semula dalam Urusnizom jika diperlukan (cth: Kunci API Gemini, jadual sandaran/kalendar).`,
      );
    }

    laporan.success = true;
  } catch (error) {
    laporan.success = false;
    laporan.error = error && error.message ? error.message : String(error);
  }

  Logger.log('=== LAPORAN RESET SCRIPTPROPERTIES & CACHE ===');
  Logger.log(JSON.stringify(laporan, null, 2));
  return laporan;
}

function runSetupQueueSystemCompleteAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof setupQueueSystemComplete !== 'function') {
      return { success: false, data: null, error: 'setupQueueSystemComplete() tidak ditemui.' };
    }

    const result = setupQueueSystemComplete();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat menyediakan sistem giliran: ' + error.message };
  }
}

function runManualProcessAllQueuesAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof manualProcessAllQueues !== 'function') {
      return { success: false, data: null, error: 'manualProcessAllQueues() tidak ditemui.' };
    }

    const result = manualProcessAllQueues();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat memproses semua queue: ' + error.message };
  }
}

/**
 * Validate Pengurus nizom access.
 *
 * When running in owner relay context, this should receive userInfoFromToken.
 * When running in direct context, userInfoFromToken is omitted and uses Session user.
 *
 * @param {object} userInfoFromToken - (Optional) User info from owner relay token. If provided, validates this instead of Session user.
 * @returns {object} Validated user info
 * @throws {Error} If user not authorized or not Pengurus
 */
function ensurePengurusNizomAccess_(userInfoFromToken) {
  let userInfo = userInfoFromToken;

  // If no token user info provided, get from current session
  if (!userInfo) {
    userInfo = getUserInfoLightweight();
  }

  if (!userInfo || !userInfo.authorized || !userInfo.ia_pengurus_nizom) {
    throw new Error('Akses Ditolak. Hanya Pengurus nizom dibenarkan.');
  }
  return userInfo;
}

// ==========================================
// HELPER FUNCTIONS - Shared Sheet Access with Error Handling
// ==========================================

/**
 * Get master sheet ID from ScriptProperties (stored during maintenance)
 * Fallback: Try getActiveSpreadsheet if needed
 */
function getMasterSheetId_() {
  const props = PropertiesService.getScriptProperties();
  const storedId = props.getProperty('MASTER_SHEET_ID');
  if (storedId) {
    return storedId;
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) {
      props.setProperty('MASTER_SHEET_ID', ss.getId());
      return ss.getId();
    }
  } catch (err) {}
  throw new Error(
    'Sheet Sistem (nizom RPH) tidak dapat diakses. Sila jalankan "Segarkan Semua Cache" terlebih dahulu.',
  );
}

function getMasterSpreadsheet_() {
  return getSystemSpreadsheet_();
}

function getSheetByNameSafe_(sheetName, sesi) {
  const ss = sesi ? getSessionSpreadsheet_(sesi) : getSystemSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error(
      'Sheet "' + sheetName + '" tidak dijumpai dalam ' + (sesi ? 'Sheet Sesi RPH-' + sesi : 'Sheet Sistem') + '.',
    );
  }
  return sheet;
}

function getOwnerRelayUrl() {
  const cache = CacheService.getScriptCache();

  const cachedUrl = cache.get(OWNER_RELAY_URL_CACHE_KEY);
  if (cachedUrl && isValidOwnerRelayExecUrl_(cachedUrl)) {
    return cachedUrl;
  }

  const propsUrl = String(PropertiesService.getScriptProperties().getProperty(OWNER_RELAY_URL_PROP) || '').trim();
  if (propsUrl && isValidOwnerRelayExecUrl_(propsUrl)) {
    cache.put(OWNER_RELAY_URL_CACHE_KEY, propsUrl, 21600);
    return propsUrl;
  }

  try {
    const sheet = getTetapanAsasSheet_();
    if (sheet) {
      const kv = readKeyValueSheet_(sheet).map;
      const sheetUrl = String(kv.owner_relay_url || '').trim();
      if (sheetUrl && isValidOwnerRelayExecUrl_(sheetUrl)) {
        PropertiesService.getScriptProperties().setProperty(OWNER_RELAY_URL_PROP, sheetUrl);
        cache.put(OWNER_RELAY_URL_CACHE_KEY, sheetUrl, 21600);
        logOwnerRelayEvent_('INFO', 'URL owner relay dipulihkan daripada TetapanAsas', { url: sheetUrl });
        return sheetUrl;
      }
    }
  } catch (sheetReadErr) {}

  return '';
}

function getOwnerRelayUrlFromSheet_() {
  try {
    const sheet = getTetapanAsasSheet_();
    const kv = readKeyValueSheet_(sheet).map;
    return String(kv.owner_relay_url || '').trim();
  } catch (error) {
    return '';
  }
}

function isValidOwnerRelayExecUrl_(url) {
  const normalized = String(url || '').trim();
  if (!normalized) {
    return false;
  }

  // Benarkan format umum Apps Script dan format domain organisasi, contoh:
  // https://script.google.com/macros/s/<id>/exec
  // https://script.google.com/a/macros/<domain>/s/<id>/exec
  // https://script.google.com/a/<domain>/macros/s/<id>/exec
  const pattern =
    /^https:\/\/script\.google\.com\/(?:macros\/|a\/(?:macros\/[A-Za-z0-9.-]+|[A-Za-z0-9.-]+\/macros)\/)s\/[A-Za-z0-9_-]+\/exec(?:\?.*)?$/;
  return pattern.test(normalized);
}

function persistOwnerRelayUrl_(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    throw new Error('URL Web App pemilik tidak sah.');
  }

  if (!isValidOwnerRelayExecUrl_(cleanUrl)) {
    throw new Error(
      'URL owner relay tidak sah. Gunakan URL /exec deployment pengeluaran Apps Script yang aktif (termasuk format domain organisasi).',
    );
  }

  if (cleanUrl.indexOf('/dev') !== -1) {
    throw new Error('URL owner relay mestilah URL deployment pengeluaran /exec (bukan /dev).');
  }

  PropertiesService.getScriptProperties().setProperty(OWNER_RELAY_URL_PROP, cleanUrl);
  CacheService.getScriptCache().put(OWNER_RELAY_URL_CACHE_KEY, cleanUrl, 21600);

  return cleanUrl;
}

function persistOwnerRelayUrlToSheet_(url) {
  try {
    const sheet = getTetapanAsasSheet_();
    if (sheet) {
      writeKeyValueSheet_(sheet, { owner_relay_url: url });
      const kv = readKeyValueSheet_(sheet);
      const rowNum = kv.rowMap.owner_relay_url;
      if (rowNum) {
        try {
          sheet
            .getRange(rowNum, 2)
            .setRichTextValue(SpreadsheetApp.newRichTextValue().setText(url).setLinkUrl(url).build());
        } catch (linkErr) {}
      }
      logOwnerRelayEvent_('INFO', 'Owner relay URL tersimpan ke TetapanAsas', { url: url });
      return true;
    }
  } catch (e) {
    logOwnerRelayEvent_('ERROR', 'Gagal simpan URL owner relay ke TetapanAsas', { error: e.message, url: url });
  }
  return false;
}

function getTetapanAsasSheet_() {
  const ss = getSystemSpreadsheet_();
  const sheet = ss.getSheetByName('TetapanAsas');
  if (!sheet) {
    throw new Error('Sheet TetapanAsas tidak ditemui dalam Sheet Sistem.');
  }
  return sheet;
}

function getSchoolInfoSheet_() {
  return getTetapanAsasSheet_();
}

function getUiDeploymentStatus_() {
  const sheet = getTetapanAsasSheet_();
  const kv = readKeyValueSheet_(sheet).map;
  const deploymentUrl = String(kv.webapp_url || '').trim();
  const deploymentId = extractDeploymentIdFromUrl_(deploymentUrl);

  return {
    deploymentId: deploymentId || null,
    url: deploymentUrl || null,
    urlValid: !!(deploymentUrl && isValidOwnerRelayExecUrl_(deploymentUrl)),
    isDevUrl: !!(deploymentUrl && deploymentUrl.indexOf('/dev') !== -1),
    configured: !!deploymentUrl,
  };
}

function registerUiDeploymentFromSheet_() {
  const sheet = getTetapanAsasSheet_();
  const kv = readKeyValueSheet_(sheet).map;
  const deploymentUrl = String(kv.webapp_url || '').trim();

  if (!deploymentUrl) {
    throw new Error('URL UI Web App (webapp_url) tidak ditemui di TetapanAsas.');
  }

  if (!isValidOwnerRelayExecUrl_(deploymentUrl)) {
    throw new Error('URL UI Web App (webapp_url) di TetapanAsas mesti URL pengeluaran /exec yang sah.');
  }

  const deploymentId = extractDeploymentIdFromUrl_(deploymentUrl);
  const props = PropertiesService.getScriptProperties();
  props.setProperty(UI_WEBAPP_URL_PROP, deploymentUrl);

  return {
    deploymentId: deploymentId || null,
    url: deploymentUrl,
    source: 'TetapanAsas (webapp_url)',
    message: 'Metadata UI Web App berjaya disegerakkan dari TetapanAsas.',
  };
}

/**
 * Store master sheet ID with proper error handling for owner relay context.
 *
 * IMPORTANT: In owner relay context, Session.getActiveUser() is the OWNER, not the original account.
 * If OWNER doesn't have access to the master sheet, this will throw permission error.
 * This function now catches and provides helpful error message for troubleshooting.
 *
 * @returns {object} { masterSheetId, source, message } or error
 * @throws {Error} If spreadsheet access fails with helpful guidance for owner relay
 */
function storeMasterSheetId_() {
  try {
    const masterSheetId = SpreadsheetApp.getActiveSpreadsheet().getId();
    PropertiesService.getScriptProperties().setProperty('MASTER_SHEET_ID', masterSheetId);
    return {
      masterSheetId: masterSheetId,
      source: 'SpreadsheetApp.getActiveSpreadsheet()',
      message: 'MASTER_SHEET_ID berjaya disimpan.',
    };
  } catch (accessError) {
    const errorMsg = String(accessError && accessError.message ? accessError.message : accessError);

    // Check if this is a permission error
    const isPermissionError =
      errorMsg.indexOf('permission') !== -1 ||
      errorMsg.indexOf('Do not have permission') !== -1 ||
      errorMsg.indexOf('requested document') !== -1;

    if (isPermissionError) {
      // Try to get stored ID from Properties (fallback for owner relay context)
      const storedId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
      if (storedId) {
        logOwnerRelayEvent_(
          'WARN',
          'Akses Sheet Sistem ditolak dalam konteks owner relay; menggunakan ID yang disimpan',
          {
            storedId: storedId,
            error: errorMsg,
          },
        );
        return {
          masterSheetId: storedId,
          source: 'PropertiesService fallback (owner relay permission denied)',
          message: 'MASTER_SHEET_ID daripada sandaran tersimpan (isu kebenaran konteks owner relay).',
        };
      }

      // No stored ID - this is a critical error for owner relay
      throw new Error(
        'KRITIKAL: Akses Sheet Sistem ditolak dalam konteks owner relay. ' +
          'Pastikan deployment owner relay mempunyai akses ke Sheet Sistem. ' +
          'Ralat: ' +
          errorMsg,
      );
    }

    // Other errors
    throw new Error('Gagal mengakses Sheet Sistem: ' + errorMsg);
  }
}

function setupUiAccessDeployment_(optionsJson, userInfoFromToken) {
  try {
    ensurePengurusNizomAccess_(userInfoFromToken);
    return {
      success: true,
      data: registerUiDeploymentFromSheet_(),
      error: null,
    };
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Penyegerakan metadata UI deployment gagal', {
      error: String(error && error.message ? error.message : error),
    });
    return {
      success: false,
      data: null,
      error: 'Ralat penyegerakan metadata UI deployment: ' + error.message,
    };
  }
}

function setupUiAccessDeployment(optionsJson) {
  return setupUiAccessDeployment_(optionsJson, null);
}

function apiSetupUiAccessDeployment(optionsJson) {
  return setupUiAccessDeployment_(optionsJson, null);
}

function setOwnerRelayDebugModeAsAdmin_(enabled) {
  try {
    ensurePengurusNizomAccess_();
    return setOwnerRelayDebugMode(enabled);
  } catch (error) {
    return {
      success: false,
      data: null,
      error: 'Ralat menetapkan mod nyahpepijat owner relay: ' + error.message,
    };
  }
}

function apiSetOwnerRelayDebugMode(enabled) {
  return setOwnerRelayDebugModeAsAdmin_(enabled);
}

/**
 * Run runtime maintenance operations (sync deployments, refresh caches, audit permissions).
 *
 * IMPORTANT: This function is called from owner relay context via dispatchOwnerRelayOperation_.
 * It now accepts optional userInfo parameter for proper token-based permission validation.
 *
 * @param {object} options - Maintenance options (syncUiDeployment, syncOwnerRelay, refreshCoreCaches, etc.)
 * @param {object} userInfoFromToken - (Optional) User info from owner relay token for permission validation
 * @returns {object} { success, data, error }
 */
function runOwnerRelayMaintenanceAsAdmin_(options, userInfoFromToken) {
  // Validate that caller is Pengurus nizom
  // If userInfoFromToken provided, use it (owner relay context)
  // Otherwise use current session (direct call context)
  ensurePengurusNizomAccess_(userInfoFromToken);

  const normalizedOptions = options || {};
  const steps = [];
  const maintenanceStartMs = Date.now();
  const maxTotalMs =
    Number(normalizedOptions.maxTotalMs) > 0 ? Number(normalizedOptions.maxTotalMs)
    : userInfoFromToken ? 42000
    : 240000;

  try {
    cleanupExpiredOwnerRelayTokens_();
  } catch (tokErr) {}

  // CRITICAL: Store master sheet ID first with proper error handling for owner relay context
  // This may fail if owner doesn't have access - wrap with try-catch
  try {
    steps.push({
      step: 'storeMasterSheetId',
      result: { success: true, data: storeMasterSheetId_(), error: null },
    });
  } catch (storeIdError) {
    const errorMsg = String(storeIdError && storeIdError.message ? storeIdError.message : storeIdError);
    logOwnerRelayEvent_('ERROR', 'Gagal menyimpan ID Sheet Sistem', { error: errorMsg });
    steps.push({
      step: 'storeMasterSheetId',
      result: { success: false, data: null, error: errorMsg },
    });
    // Continue with maintenance even if this fails - other operations might still work
  }

  // Pulihkan peta_sesi & struktur aset folder induk jika diminta atau jika peta_sesi belum lengkap
  const currentReg = typeof getSesiRegistryMap_ === 'function' ? getSesiRegistryMap_(false) : {};
  const requestedSesiEarly = String(normalizedOptions.sesi || '').trim();
  const needsAutoRepair =
    !!normalizedOptions.repairSystemStructure ||
    Object.keys(currentReg).length === 0 ||
    (requestedSesiEarly && (!currentReg[requestedSesiEarly] || !currentReg[requestedSesiEarly].s));

  if (needsAutoRepair && typeof scanAndRepairPetaSesiAsOwner_ === 'function') {
    try {
      const repairResult = scanAndRepairPetaSesiAsOwner_({ skipTetapanSesiSync: false });
      steps.push({
        step: 'repairSystemStructure',
        result: { success: true, data: repairResult, error: null },
      });
    } catch (repairErr) {
      const repairErrMsg = String(repairErr && repairErr.message ? repairErr.message : repairErr);
      logOwnerRelayEvent_('ERROR', 'scanAndRepairPetaSesiAsOwner_ gagal', { error: repairErrMsg });
      steps.push({
        step: 'repairSystemStructure',
        result: { success: false, data: null, error: repairErrMsg },
      });
    }
  }

  const targetSesi =
    String(normalizedOptions.sesi || '').trim() || (typeof getDefaultSesi_ === 'function' ? getDefaultSesi_() : '');

  if (normalizedOptions.syncUiDeployment) {
    const uiSyncResult = setupUiAccessDeployment_(null, userInfoFromToken);
    steps.push({ step: 'syncUiDeployment', result: uiSyncResult });
    if (!uiSyncResult.success) {
      throw new Error(uiSyncResult.error || 'Gagal penyegerakan metadata UI Web App.');
    }
  }

  if (normalizedOptions.syncOwnerRelay) {
    const ownerRelaySyncResult = setupOwnerRelayDeploymentAuto_(null, userInfoFromToken);
    steps.push({ step: 'syncOwnerRelay', result: ownerRelaySyncResult });
    if (!ownerRelaySyncResult.success) {
      throw new Error(ownerRelaySyncResult.error || 'Gagal penyegerakan owner relay URL.');
    }
  }

  if (normalizedOptions.refreshCoreCaches) {
    if (typeof refreshAllCaches !== 'function') {
      throw new Error('refreshAllCaches() tidak ditemui.');
    }
    try {
      const allCachesResult = refreshAllCaches(targetSesi);
      // Check if the function itself returned an error (not a thrown exception)
      if (allCachesResult && allCachesResult.success === false) {
        logOwnerRelayEvent_('ERROR', 'refreshAllCaches mengembalikan ralat', { error: allCachesResult.error });
        steps.push({ step: 'refreshAllCaches', result: allCachesResult });
      } else {
        steps.push({ step: 'refreshAllCaches', result: { success: true, data: allCachesResult, error: null } });
      }
    } catch (cacheError) {
      const cachErrorMsg = String(cacheError && cacheError.message ? cacheError.message : cacheError);
      logOwnerRelayEvent_('ERROR', 'refreshAllCaches melemparkan pengecualian', { error: cachErrorMsg });
      steps.push({ step: 'refreshAllCaches', result: { success: false, data: null, error: cachErrorMsg } });
      // Continue with other operations even if this fails
    }
  }

  if (normalizedOptions.refreshUserCaches) {
    if (typeof refreshAllUserCaches !== 'function') {
      throw new Error('refreshAllUserCaches() tidak ditemui.');
    }
    try {
      const userCachesResult = refreshAllUserCaches(targetSesi);
      // Check if the function itself returned an error (not a thrown exception)
      if (userCachesResult && userCachesResult.success === false) {
        logOwnerRelayEvent_('ERROR', 'refreshAllUserCaches mengembalikan ralat', { error: userCachesResult.error });
        steps.push({ step: 'refreshAllUserCaches', result: userCachesResult });
      } else {
        steps.push({ step: 'refreshAllUserCaches', result: { success: true, data: userCachesResult, error: null } });
      }
    } catch (userCacheError) {
      const userCacheErrorMsg = String(
        userCacheError && userCacheError.message ? userCacheError.message : userCacheError,
      );
      logOwnerRelayEvent_('ERROR', 'refreshAllUserCaches melemparkan pengecualian', { error: userCacheErrorMsg });
      steps.push({ step: 'refreshAllUserCaches', result: { success: false, data: null, error: userCacheErrorMsg } });
      // Continue with other operations even if this fails
    }
  }

  if (normalizedOptions.auditPermissions) {
    try {
      if (typeof auditAndSyncPermissionsAsOwner_ !== 'function') {
        throw new Error('auditAndSyncPermissionsAsOwner_() tidak ditemui.');
      }
      const auditResult = auditAndSyncPermissionsAsOwner_(targetSesi);
      if (auditResult && auditResult.success === false) {
        steps.push({ step: 'auditAndSyncPermissions', result: auditResult });
      } else {
        steps.push({ step: 'auditAndSyncPermissions', result: { success: true, data: auditResult, error: null } });
      }
    } catch (auditErr) {
      const auditErrMsg = String(auditErr && auditErr.message ? auditErr.message : auditErr);
      logOwnerRelayEvent_('ERROR', 'auditAndSyncPermissionsAsOwner_ gagal', { error: auditErrMsg });
      steps.push({ step: 'auditAndSyncPermissions', result: { success: false, data: null, error: auditErrMsg } });
    }
  }

  if (normalizedOptions.auditPrivateSheetsSharing) {
    try {
      if (typeof auditTeacherPrivateSheetSharingAsOwner_ !== 'function') {
        throw new Error('auditTeacherPrivateSheetSharingAsOwner_() tidak ditemui.');
      }
      const remainingBudgetMs = maxTotalMs - (Date.now() - maintenanceStartMs);
      if (remainingBudgetMs < 6000) {
        steps.push({
          step: 'auditTeacherPrivateSheetSharing',
          result: {
            success: false,
            data: null,
            error:
              'Masa baki tidak mencukupi dalam panggilan relay ini. Sila jalankan "Audit Perkongsian Sheet Peribadi" secara berasingan.',
          },
        });
      } else {
        const privateSheetsAudit = auditTeacherPrivateSheetSharingAsOwner_(targetSesi, {
          maxDurationMs: Math.max(6000, remainingBudgetMs - 3000),
        });
        steps.push({
          step: 'auditTeacherPrivateSheetSharing',
          result: { success: true, data: privateSheetsAudit, error: null },
        });
      }
    } catch (privateAuditErr) {
      const privateAuditMsg = String(
        privateAuditErr && privateAuditErr.message ? privateAuditErr.message : privateAuditErr,
      );
      logOwnerRelayEvent_('ERROR', 'auditTeacherPrivateSheetSharingAsOwner_ gagal', { error: privateAuditMsg });
      steps.push({
        step: 'auditTeacherPrivateSheetSharing',
        result: { success: false, data: null, error: privateAuditMsg },
      });
    }
  }

  if (normalizedOptions.setupQueueTriggers) {
    try {
      if (typeof setupQueueSystemComplete !== 'function') {
        throw new Error('setupQueueSystemComplete() tidak ditemui.');
      }
      const queueSetupResult = setupQueueSystemComplete();
      steps.push({ step: 'setupQueueSystemComplete', result: { success: true, data: queueSetupResult, error: null } });
    } catch (qSetupErr) {
      steps.push({
        step: 'setupQueueSystemComplete',
        result: {
          success: false,
          data: null,
          error: String(qSetupErr && qSetupErr.message ? qSetupErr.message : qSetupErr),
        },
      });
    }
  }

  if (normalizedOptions.processQueuesAfterSetup) {
    try {
      if (typeof manualProcessAllQueues !== 'function') {
        throw new Error('manualProcessAllQueues() tidak ditemui.');
      }
      const processQueuesResult = manualProcessAllQueues();
      steps.push({ step: 'manualProcessAllQueues', result: { success: true, data: processQueuesResult, error: null } });
    } catch (qProcErr) {
      steps.push({
        step: 'manualProcessAllQueues',
        result: {
          success: false,
          data: null,
          error: String(qProcErr && qProcErr.message ? qProcErr.message : qProcErr),
        },
      });
    }
  }

  const statusResult = getOwnerRelayStatus_(userInfoFromToken);
  steps.push({ step: 'apiGetOwnerRelayStatus', result: statusResult });

  // Check if any critical steps failed
  const hasFailure = steps.some(step => {
    return (
      step.result &&
      step.result.success === false &&
      ['storeMasterSheetId', 'syncUiDeployment', 'syncOwnerRelay'].indexOf(step.step) !== -1
    );
  });

  const failedSteps = steps.filter(step => {
    return step.result && step.result.success === false;
  });

  const message =
    hasFailure ?
      'Penyenggaraan berjaya bagi beberapa operasi, tapi beberapa langkah gagal. Semak detail langkah.'
    : 'Penyenggaraan pasca deployment/penyediaan manual berjaya dijalankan.';

  return {
    success: !hasFailure,
    data: {
      message: message,
      steps: steps,
      status: statusResult.success ? statusResult.data : null,
      failedStepsCount: failedSteps.length,
      failedSteps: failedSteps.length > 0 ? failedSteps : undefined,
    },
    error:
      failedSteps.length > 0 ?
        'Beberapa langkah gagal: ' +
        failedSteps
          .map(s => {
            return s.step;
          })
          .join(', ')
      : null,
  };
}

function installOrUpdateNizomRph_(options) {
  try {
    const normalizedOptions = options || {};
    return runOwnerRelayMaintenanceAsAdmin_({
      sesi: normalizedOptions.sesi || '',
      maxTotalMs: normalizedOptions.maxTotalMs,
      repairSystemStructure: !!normalizedOptions.repairSystemStructure,
      syncUiDeployment: normalizedOptions.syncUiDeployment !== false,
      syncOwnerRelay: normalizedOptions.syncOwnerRelay !== false,
      refreshCoreCaches: !!normalizedOptions.refreshCoreCaches,
      refreshUserCaches: !!normalizedOptions.refreshUserCaches,
      auditPermissions: !!normalizedOptions.auditPermissions,
      auditPrivateSheetsSharing: !!normalizedOptions.auditPrivateSheetsSharing,
      setupQueueTriggers: !!normalizedOptions.setupQueueTriggers,
      processQueuesAfterSetup: !!normalizedOptions.processQueuesAfterSetup,
    });
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Penyenggaraan owner relay/runtime gagal', {
      error: String(error && error.message ? error.message : error),
    });
    return {
      success: false,
      data: null,
      error: 'Ralat penyenggaraan owner relay/runtime: ' + error.message,
    };
  }
}

function apiInstallOrUpdateNizomRph(optionsJson) {
  let options = {};
  if (typeof optionsJson === 'string' && optionsJson.trim()) {
    try {
      options = JSON.parse(optionsJson);
    } catch (parseErr) {
      return {
        success: false,
        data: null,
        error: `Format JSON opsyen tidak sah: ${parseErr.message}`,
      };
    }
  } else if (optionsJson && typeof optionsJson === 'object') {
    options = optionsJson;
  }
  return installOrUpdateNizomRph_(options);
}

function humanizeTaskKey_(key) {
  const k = String(key || '').trim();
  const petaLabel = {
    success: 'Status Operasi',
    error: 'Mesej Ralat',
    message: 'Ringkasan',
    mesej: 'Ringkasan',
    data: 'Butiran Keputusan',
    masterSheetId: 'ID Sheet Sistem',
    tabs: 'Status Sheet',
    namaTab: 'Nama Tab',
    dicipta: 'Dicipta Baharu',
    disemaiPengurusPertama: 'Pengurus Pertama Disemai',
    jumlahBaris: 'Jumlah Baris',
    bilanganBaris: 'Bilangan Baris',
    versi: 'Versi Sistem',
    tabNizomRphDikekalkan: 'Tab "nizom RPH" Dikekalkan',
    tabKosongDipadam: 'Tab Kosong Dipadam',
    pemilikDidaftar: 'Emel Pemilik Didaftar',
    masaMs: 'Tempoh Proses (ms)',
    id_folder_perkara_rph: 'ID Folder PerkaraRPH',
    id_folder_foto_guru: 'ID Folder FotoGuru',
    id_gdoc_templat_rph: 'ID Templat Gabungan RPH',
    uiDeployment: 'Deployment Aplikasi Utama (UI)',
    ownerRelay: 'Deployment Akses Pengurus (Owner Relay)',
    pingOwnerRelay: 'Ujian Ping Owner Relay',
    pingResult: 'Ujian Ping Owner Relay',
    lulus: 'Lulus Semakan',
    statusCode: 'Kod Status HTTP',
    urlDiuji: 'URL Diuji',
    pong: 'Respons Pong',
    triggers: 'Trigger Sistem',
    queue: 'Penggiliran (Queue)',
    analytics: 'Analitik',
    dailyCacheRefresh: 'Segar Cache Harian',
    githubReleaseCheck: 'Semakan GitHub Release',
    calendarSync: 'Penyegerakan Kalendar PdP',
    calendarSyncDetail: 'Perincian Kalendar PdP',
    sesi: 'Sesi',
    adaMingguan: 'Trigger Mingguan',
    adaHarian: 'Trigger Harian',
    sesiLainDibaiki: 'Sesi Lain Dibaiki',
    latestVersion: 'Versi Terkini',
    currentVersion: 'Versi Semasa',
    hasUpdate: 'Kemas Kini Tersedia',
    releaseUrl: 'Pautan Release',
    webapp_url: 'URL Aplikasi Guru',
    owner_relay_url: 'URL Owner Relay',
    gas_url: 'URL Editor GAS',
    scriptId: 'Script ID',
    deploymentId: 'Deployment ID',
    enabled: 'Status Aktif',
    debugMode: 'Mod Nyahpepijat',
    updated: 'Dikemas Kini',
    count: 'Bilangan',
    total: 'Jumlah',
    processed: 'Diproses',
    failed: 'Gagal',
    skipped: 'Dilangkau',
    repaired: 'Dibaiki',
    errors: 'Senarai Ralat',
    warnings: 'Senarai Amaran',
    details: 'Perincian',
    summary: 'Ringkasan',
    status: 'Status',
    timestamp: 'Cap Masa',
  };
  if (petaLabel[k]) return petaLabel[k];
  return k
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function escapeTaskHtml_(val) {
  if (typeof escapeHtml_ === 'function') return escapeHtml_(val);
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTaskValueHtml_(val, depth, seen) {
  const d = depth || 0;
  if (val === null || val === undefined || val === '') {
    return '<span class="muted">&mdash;</span>';
  }
  if (typeof val === 'boolean') {
    return val ? '<span class="pill pill-ok">&#10003; Ya</span>' : '<span class="pill pill-no">&#10007; Tidak</span>';
  }
  if (typeof val === 'number') {
    return `<span class="num">${escapeTaskHtml_(String(val))}</span>`;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^https?:\/\/\S+$/i.test(trimmed)) {
      return `<a class="link" href="${escapeTaskHtml_(trimmed)}" target="_blank" rel="noopener noreferrer">${escapeTaskHtml_(trimmed)} &#8599;</a>`;
    }
    const statusMap = {
      dicipta_baharu: ['pill-ok', 'Dicipta Baharu'],
      sedia_ada: ['pill-info', 'Sedia Ada'],
      dibaiki: ['pill-warn', 'Dibaiki'],
      dilangkau_arkib: ['pill-muted', 'Dilangkau (Arkib)'],
      dinyahaktif: ['pill-muted', 'Dinyahaktifkan'],
    };
    if (statusMap[trimmed]) {
      return `<span class="pill ${statusMap[trimmed][0]}">${escapeTaskHtml_(statusMap[trimmed][1])}</span>`;
    }
    if (trimmed.indexOf('\n') !== -1) {
      return `<div class="multiline">${escapeTaskHtml_(trimmed)}</div>`;
    }
    return `<span>${escapeTaskHtml_(trimmed)}</span>`;
  }
  if (typeof val !== 'object') {
    return `<span>${escapeTaskHtml_(String(val))}</span>`;
  }
  if (d >= 5) {
    let preview = '';
    try {
      preview = JSON.stringify(val);
    } catch (e) {
      preview = String(val);
    }
    return `<code class="inline-code">${escapeTaskHtml_(preview.slice(0, 220))}${preview.length > 220 ? '&hellip;' : ''}</code>`;
  }
  if (seen.indexOf(val) !== -1) {
    return '<span class="muted">(rujukan berulang)</span>';
  }
  seen.push(val);

  if (Array.isArray(val)) {
    if (val.length === 0) return '<span class="muted">Tiada rekod</span>';
    const maxItems = 40;
    const sliced = val.slice(0, maxItems);
    const allObjects = sliced.every(it => it && typeof it === 'object' && !Array.isArray(it));
    const allPrimitives = sliced.every(it => it === null || typeof it !== 'object');

    if (allPrimitives) {
      const chips = sliced
        .map(it => `<span class="chip">${escapeTaskHtml_(it === null || it === undefined ? '—' : String(it))}</span>`)
        .join('');
      const extra =
        val.length > maxItems ? `<div class="muted note-more">&hellip; dan ${val.length - maxItems} lagi</div>` : '';
      return `<div class="chips">${chips}</div>${extra}`;
    }

    if (allObjects) {
      const colSet = [];
      sliced.forEach(rowObj => {
        Object.keys(rowObj).forEach(rk => {
          if (colSet.indexOf(rk) === -1) colSet.push(rk);
        });
      });
      if (colSet.length > 0 && colSet.length <= 7) {
        const thead = colSet.map(ck => `<th>${escapeTaskHtml_(humanizeTaskKey_(ck))}</th>`).join('');
        const tbody = sliced
          .map(rowObj => {
            const tds = colSet.map(ck => `<td>${formatTaskValueHtml_(rowObj[ck], d + 1, seen)}</td>`).join('');
            return `<tr>${tds}</tr>`;
          })
          .join('');
        const extra =
          val.length > maxItems ?
            `<div class="muted note-more">&hellip; dan ${val.length - maxItems} baris lagi</div>`
          : '';
        return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>${extra}`;
      }
    }

    const listItems = sliced.map(it => `<li>${formatTaskValueHtml_(it, d + 1, seen)}</li>`).join('');
    const extra =
      val.length > maxItems ? `<div class="muted note-more">&hellip; dan ${val.length - maxItems} item lagi</div>` : '';
    return `<ul class="obj-list">${listItems}</ul>${extra}`;
  }

  const keys = Object.keys(val).filter(k => val[k] !== undefined);
  if (keys.length === 0) return '<span class="muted">Tiada maklumat tambahan</span>';

  const rowsHtml = keys
    .map(k => {
      const childVal = val[k];
      const isComplex = childVal && typeof childVal === 'object' && Object.keys(childVal).length > 0;
      if (isComplex && d === 0) {
        return `<div class="section-card"><div class="section-title">${escapeTaskHtml_(humanizeTaskKey_(k))}</div><div class="section-body">${formatTaskValueHtml_(childVal, d + 1, seen)}</div></div>`;
      }
      return `<div class="kv-row"><div class="kv-key">${escapeTaskHtml_(humanizeTaskKey_(k))}</div><div class="kv-val">${formatTaskValueHtml_(childVal, d + 1, seen)}</div></div>`;
    })
    .join('');

  return `<div class="kv-group">${rowsHtml}</div>`;
}

function buildBackendTaskPlainText_(result) {
  const lines = [];
  const walk = (v, prefix) => {
    if (v === null || v === undefined || v === '') {
      lines.push(`${prefix}-`);
      return;
    }
    if (typeof v !== 'object') {
      lines.push(
        `${prefix}${
          typeof v === 'boolean' ?
            v ? 'Ya'
            : 'Tidak'
          : String(v)
        }`,
      );
      return;
    }
    if (Array.isArray(v)) {
      v.slice(0, 30).forEach((item, idx) => walk(item, `${prefix}[${idx + 1}] `));
      if (v.length > 30) lines.push(`${prefix}... (${v.length - 30} lagi)`);
      return;
    }
    Object.keys(v).forEach(k => {
      if (v[k] !== undefined) {
        if (v[k] && typeof v[k] === 'object') {
          lines.push(`${prefix}${humanizeTaskKey_(k)}:`);
          walk(v[k], prefix + '  ');
        } else {
          walk(v[k], `${prefix}${humanizeTaskKey_(k)}: `);
        }
      }
    });
  };
  walk(result, '');
  return lines.join('\n').slice(0, 4000);
}

function showBackendTaskResult_(title, result) {
  const safeTitle = String(title || 'Keputusan Operasi');
  const isObj = result && typeof result === 'object' && !Array.isArray(result);
  const hasSuccessFlag = isObj && typeof result.success === 'boolean';
  const isSuccess = hasSuccessFlag ? result.success : true;
  const errMsg = isObj && result.error ? String(result.error) : '';
  const summaryMsg =
    isObj ?
      String(result.message || result.mesej || (result.data && (result.data.message || result.data.mesej)) || '')
    : '';

  let rawJson = '';
  try {
    rawJson = JSON.stringify(result, null, 2) || '';
  } catch (jErr) {
    rawJson = String(result);
  }
  if (rawJson.length > 30000) {
    rawJson = rawJson.slice(0, 30000) + '\n... (dipendekkan)';
  }

  let bodyObj = result;
  if (isObj) {
    const filtered = {};
    Object.keys(result).forEach(k => {
      if (k === 'success' || k === 'error') return;
      if (result[k] === null || result[k] === undefined || result[k] === '') return;
      filtered[k] = result[k];
    });
    bodyObj = Object.keys(filtered).length > 0 ? filtered : null;
  }

  const badgeClass =
    hasSuccessFlag ?
      isSuccess ? 'ok'
      : 'err'
    : 'info';
  const badgeIcon =
    hasSuccessFlag ?
      isSuccess ? '&#10003;'
      : '&#10007;'
    : '&#8505;';
  const badgeText =
    hasSuccessFlag ?
      isSuccess ? 'Operasi Berjaya'
      : 'Operasi Gagal / Amaran'
    : 'Makluman Keputusan';

  const detailsContentHtml =
    bodyObj !== null ? formatTaskValueHtml_(bodyObj, 0, [])
    : errMsg ? ''
    : '<div class="muted">Tiada butiran tambahan untuk dipaparkan.</div>';

  const html = `<!DOCTYPE html><html lang="ms"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
*{box-sizing:border-box;}
body{margin:0;padding:14px;font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:#f8fafc;color:#0f172a;font-size:12.5px;line-height:1.45;}
.wrap{display:flex;flex-direction:column;gap:12px;}
.banner{border-radius:14px;padding:12px 15px;display:flex;align-items:flex-start;gap:11px;border:1px solid #e2e8f0;background:#fff;}
.banner.ok{background:#ecfdf5;border-color:#a7f3d0;color:#065f46;}
.banner.err{background:#fef2f2;border-color:#fecaca;color:#991b1b;}
.banner.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af;}
.b-ico{width:30px;height:30px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px;flex-shrink:0;background:rgba(255,255,255,0.85);}
.b-title{font-weight:800;font-size:13.5px;margin:0;}
.b-sub{font-size:12px;margin:3px 0 0;opacity:0.92;word-break:break-word;}
.content{display:flex;flex-direction:column;gap:8px;}
.section-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;}
.section-title{background:#f1f5f9;border-bottom:1px solid #e2e8f0;padding:7px 12px;font-weight:800;font-size:11.5px;color:#334155;text-transform:uppercase;letter-spacing:0.03em;}
.section-body{padding:8px 12px;}
.kv-group{display:flex;flex-direction:column;gap:6px;}
.kv-row{display:grid;grid-template-columns:185px minmax(0,1fr);gap:8px;padding:5px 8px;background:#fff;border:1px solid #f1f5f9;border-radius:8px;align-items:start;}
.section-body .kv-row{border:none;border-bottom:1px solid #f1f5f9;border-radius:0;padding:5px 0;background:transparent;}
.section-body .kv-row:last-child{border-bottom:none;}
.kv-key{font-weight:700;color:#475569;font-size:11.5px;word-break:break-word;}
.kv-val{color:#0f172a;font-size:12px;word-break:break-word;min-width:0;}
.pill{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;}
.pill-ok{background:#dcfce7;color:#166534;}
.pill-no{background:#fee2e2;color:#991b1b;}
.pill-info{background:#dbeafe;color:#1e40af;}
.pill-warn{background:#fef3c7;color:#92400e;}
.pill-muted{background:#f1f5f9;color:#475569;}
.num{font-variant-numeric:tabular-nums;font-weight:700;color:#0f766e;}
.link{color:#0369a1;text-decoration:underline;word-break:break-all;}
.multiline{white-space:pre-wrap;font-size:11.5px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:6px 8px;}
.inline-code{font-family:Consolas,monospace;font-size:11px;background:#f1f5f9;padding:1px 5px;border-radius:4px;word-break:break-all;}
.chips{display:flex;flex-wrap:wrap;gap:4px;}
.chip{background:#e2e8f0;color:#1e293b;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;}
.tbl-wrap{overflow-x:auto;border:1px solid #e2e8f0;border-radius:8px;}
.tbl{width:100%;border-collapse:collapse;font-size:11.5px;}
.tbl th{background:#f8fafc;text-align:left;padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:800;color:#334155;white-space:nowrap;}
.tbl td{padding:6px 8px;border-bottom:1px solid #f1f5f9;vertical-align:top;}
.tbl tr:last-child td{border-bottom:none;}
.obj-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;}
.muted{color:#64748b;font-style:italic;font-size:11.5px;}
.note-more{margin-top:4px;}
details{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;}
summary{cursor:pointer;font-weight:700;font-size:11.5px;color:#475569;user-select:none;}
pre{margin:8px 0 0;padding:8px;background:#0f172a;color:#e2e8f0;border-radius:8px;font-family:Consolas,monospace;font-size:11px;overflow:auto;max-height:210px;white-space:pre-wrap;word-break:break-word;}
.footer{display:flex;justify-content:flex-end;gap:8px;padding-top:4px;}
.btn{padding:8px 14px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-size:12px;font-weight:700;cursor:pointer;}
.btn:hover{background:#f1f5f9;}
.btn-primary{background:#0f766e;border-color:#0f766e;color:#fff;}
.btn-primary:hover{background:#115e59;}
</style></head><body>
<div class="wrap">
  <div class="banner ${badgeClass}">
    <div class="b-ico">${badgeIcon}</div>
    <div style="min-width:0;flex:1;">
      <div class="b-title">${escapeTaskHtml_(badgeText)}</div>
      ${
        errMsg ? `<div class="b-sub">${escapeTaskHtml_(errMsg)}</div>`
        : summaryMsg ? `<div class="b-sub">${escapeTaskHtml_(summaryMsg)}</div>`
        : ''
      }
    </div>
  </div>
  <div class="content">${detailsContentHtml}</div>
  <details>
    <summary>Lihat Data Teknikal (JSON)</summary>
    <pre id="rawJsonPre">${escapeTaskHtml_(rawJson)}</pre>
  </details>
  <div class="footer">
    <button type="button" class="btn" id="btnCopyJson">Salin JSON</button>
    <button type="button" class="btn btn-primary" onclick="google.script.host.close()">Tutup</button>
  </div>
</div>
<script>
document.getElementById('btnCopyJson').addEventListener('click', function() {
  const btn = this;
  const txt = document.getElementById('rawJsonPre').textContent || '';
  const done = function() {
    const old = btn.textContent;
    btn.textContent = 'Disalin!';
    setTimeout(function() { btn.textContent = old; }, 1400);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(done).catch(function() {
      const ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    });
  } else {
    const ta = document.createElement('textarea');
    ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    document.body.removeChild(ta);
  }
});
</script>
</body></html>`;

  const ui = SpreadsheetApp.getUi();
  try {
    const out = HtmlService.createHtmlOutput(html).setWidth(690).setHeight(520);
    ui.showModalDialog(out, safeTitle);
  } catch (htmlErr) {
    ui.alert(safeTitle, buildBackendTaskPlainText_(result), ui.ButtonSet.OK);
  }
}

function showAccessDeniedMenuNotice_() {
  SpreadsheetApp.getUi()
    .createMenu('nizom RPH Admin')
    .addItem('Akses Pengurus Diperlukan', 'menuShowAdminAccessDenied')
    .addToUi();
}

function menuShowAdminAccessDenied() {
  SpreadsheetApp.getUi().alert(
    'nizom RPH Admin',
    'Menu backend ini hanya untuk Pengurus nizom yang berdaftar dalam SenaraiGuru dan cache pengguna semasa.',
    SpreadsheetApp.getUi().ButtonSet.OK,
  );
}

function menuRunInstallOrUpdateNizomRph() {
  showBackendTaskResult_('Pasca Redeploy: Segerak & Refresh', runPostRedeployMaintenanceAsAdmin());
}

function menuRunScanAndRepairPetaSesi() {
  showBackendTaskResult_('Imbas & Pulih Struktur Sesi (peta_sesi)', runScanAndRepairPetaSesiAsAdmin());
}

function menuRunRegisterUiDeployment() {
  showBackendTaskResult_('Daftar URL UI Web App', runSetupUiAccessDeployment());
}

function menuRunRegisterOwnerRelayDeployment() {
  showBackendTaskResult_('Daftar URL Owner Relay', runRegisterOwnerRelayDeploymentFromSheetAsAdmin());
}

function menuRunOwnerRelayStatusCheck() {
  showBackendTaskResult_('Status Owner Relay', runOwnerRelayStatusCheck());
}

function menuEnableOwnerRelayDebugMode() {
  showBackendTaskResult_('Aktifkan Mod Nyahpepijat', runEnableOwnerRelayDebugMode());
}

function menuDisableOwnerRelayDebugMode() {
  showBackendTaskResult_('Nyahaktifkan Mod Nyahpepijat', runDisableOwnerRelayDebugMode());
}

function menuRunRefreshAllUserCaches() {
  showBackendTaskResult_('Segarkan Semua Cache Pengguna', runRefreshAllUserCachesAsAdmin());
}

function menuRunRefreshAllCaches() {
  showBackendTaskResult_('Segarkan Semua Cache Sistem', runRefreshAllCachesAsAdmin());
}

function menuRunAuditTeacherPrivateSheetSharing() {
  showBackendTaskResult_('Audit Perkongsian Sheet Peribadi Guru', runAuditTeacherPrivateSheetSharingAsAdmin());
}

function menuRunSetupQueueSystemComplete() {
  showBackendTaskResult_('Sediakan Sistem Queue', runSetupQueueSystemCompleteAsAdmin());
}

function menuRunManualProcessAllQueues() {
  showBackendTaskResult_('Process Semua Queue', runManualProcessAllQueuesAsAdmin());
}

function semakOAuthDanBukaPanduanJikaPerlu_() {
  if (typeof semakKebenaranOAuthPenuh_ === 'function') {
    const status = semakKebenaranOAuthPenuh_();
    if (!status.lengkap && typeof paparPanduanTetapanSemulaOAuth_ === 'function') {
      paparPanduanTetapanSemulaOAuth_('sheet');
      return false;
    }
  }
  return true;
}

function menuPaparPanduanTetapanSemulaOAuth() {
  if (typeof paparPanduanTetapanSemulaOAuth_ === 'function') {
    paparPanduanTetapanSemulaOAuth_('sheet');
  } else {
    SpreadsheetApp.getUi().alert(
      'Panduan OAuth DELIMa',
      'Sila rujuk https://myaccount.google.com/linkedapps dan pastikan pilihan Select all ditanda.',
      SpreadsheetApp.getUi().ButtonSet.OK,
    );
  }
}

function menuBukaWebAppNizom() {
  if (!semakOAuthDanBukaPanduanJikaPerlu_()) return;
  let url = '';
  try {
    const sys = typeof getSystemInfo_ === 'function' ? getSystemInfo_(true) : null;
    url = (sys && sys.webapp_url) || '';
  } catch (e) {}
  if (!url) {
    try {
      url = String(ScriptApp.getService().getUrl() || '').trim();
    } catch (e2) {}
  }

  const safeUrl = /^https?:\/\//i.test(url) ? escapeTaskHtml_(url) : '';
  const htmlBody =
    safeUrl ?
      '<div style="font-family:Segoe UI,Arial,sans-serif;padding:16px;text-align:center;">' +
      '<h3 style="margin:0 0 8px;color:#0f172a;">Web App nizom RPH</h3>' +
      '<p style="font-size:13px;color:#475569;margin:0 0 16px;">Klik butang di bawah untuk membuka aplikasi Web App nizom RPH pada tab baharu.</p>' +
      '<a href="' +
      safeUrl +
      '" target="_blank" rel="noopener noreferrer" onclick="setTimeout(function(){google.script.host.close();},400);" style="display:inline-block;padding:10px 18px;background:#1e3a8a;color:#fff;text-decoration:none;border-radius:10px;font-weight:700;font-size:13px;">Buka Web App nizom RPH &#8599;</a>' +
      '<p style="font-size:11px;color:#64748b;margin-top:14px;word-break:break-all;">' +
      safeUrl +
      '</p>' +
      '</div>'
    : '<div style="font-family:Segoe UI,Arial,sans-serif;padding:16px;text-align:center;">' +
      '<h3 style="margin:0 0 8px;color:#b45309;">URL Web App Belum Didaftar</h3>' +
      '<p style="font-size:13px;color:#475569;">Sila jalankan <strong>Bestari Pemasangan Sistem</strong> terlebih dahulu untuk mendaftar URL UI Web App (<code>webapp_url</code>).</p>' +
      '</div>';

  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(htmlBody).setWidth(480).setHeight(210),
    'Buka Web App nizom RPH',
  );
}

function menuBukaBestariPemasangan() {
  if (!semakOAuthDanBukaPanduanJikaPerlu_()) return;
  try {
    ensurePemilikAtauPengurusBootstrap_();
    let gasUrl = '';
    let scriptId = '';
    try {
      scriptId = String(ScriptApp.getScriptId() || '').trim();
      gasUrl =
        typeof buildGasEditorUrl_ === 'function' ? buildGasEditorUrl_(scriptId)
        : scriptId ? `https://script.google.com/home/projects/${scriptId}/edit`
        : '';
    } catch (sidErr) {
      /* noop */
    }

    const bootstrap = {
      gasUrl,
      scriptId,
      status: null,
      error: '',
      authUrl: '',
    };

    try {
      const statusData = semakKeadaanPemasanganAsas_();
      bootstrap.status = statusData;
      if (statusData?.gasUrl) bootstrap.gasUrl = statusData.gasUrl;
      if (statusData?.scriptId) bootstrap.scriptId = statusData.scriptId;
    } catch (stErr) {
      const stMsg = String((stErr && stErr.message) || stErr || '');
      bootstrap.error = stMsg;
      if (/authorization is required|OAUTH_TIDAK_LENGKAP|not authorized/i.test(stMsg)) {
        try {
          const authInfo = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL);
          if (authInfo && authInfo.getAuthorizationUrl) {
            bootstrap.authUrl = String(authInfo.getAuthorizationUrl() || '');
          }
        } catch (aiErr) {
          /* noop */
        }
      }
    }

    const tpl = HtmlService.createTemplateFromFile('Bestari_Pemasangan');
    tpl.bootstrapJson =
      typeof safeJsonForScript_ === 'function' ?
        safeJsonForScript_(bootstrap)
      : JSON.stringify(bootstrap).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
    const out = tpl.evaluate().setWidth(860).setHeight(660);
    SpreadsheetApp.getUi().showModalDialog(out, 'Bestari Pemasangan & Kesihatan Sistem — nizom RPH');
  } catch (err) {
    const msg = String((err && err.message) || err || '');
    if (
      (msg.indexOf('OAUTH_TIDAK_LENGKAP') !== -1 || /authorization is required|not authorized/i.test(msg)) &&
      typeof paparPanduanTetapanSemulaOAuth_ === 'function'
    ) {
      paparPanduanTetapanSemulaOAuth_('sheet');
      return;
    }
    showBackendTaskResult_('Bestari Pemasangan Sistem', { success: false, error: msg });
  }
}

function menuInisialisasiSheetSistem() {
  if (!semakOAuthDanBukaPanduanJikaPerlu_()) return;
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const res = inisialisasiSheetSistemLengkap_({});
    showBackendTaskResult_('Jana / Lengkapkan 5 Lembaran Sheet Sistem', res);
  } catch (err) {
    const msg = String((err && err.message) || err || '');
    if (msg.indexOf('OAUTH_TIDAK_LENGKAP') !== -1 && typeof paparPanduanTetapanSemulaOAuth_ === 'function') {
      paparPanduanTetapanSemulaOAuth_('sheet');
      return;
    }
    showBackendTaskResult_('Jana / Lengkapkan 5 Lembaran Sheet Sistem', { success: false, error: msg });
  }
}

function menuSediaAsetDriveSistem() {
  if (!semakOAuthDanBukaPanduanJikaPerlu_()) return;
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const res = sediakanAsetDriveSistem_();
    showBackendTaskResult_('Penyediaan Aset Drive Global', { success: true, data: res });
  } catch (err) {
    const msg = String((err && err.message) || err || '');
    if (msg.indexOf('OAUTH_TIDAK_LENGKAP') !== -1 && typeof paparPanduanTetapanSemulaOAuth_ === 'function') {
      paparPanduanTetapanSemulaOAuth_('sheet');
      return;
    }
    showBackendTaskResult_('Penyediaan Aset Drive Global', { success: false, error: msg });
  }
}

function menuDaftarKeduaDeployment() {
  if (!semakOAuthDanBukaPanduanJikaPerlu_()) return;
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const uiRes = setupUiAccessDeployment();
    const relayRes = setupOwnerRelayDeploymentAuto();
    const kv = readKeyValueSheet_(getTetapanAsasSheet_()).map;
    const pingRes =
      typeof ujiPingOwnerRelayLangsung_ === 'function' && kv.owner_relay_url ?
        ujiPingOwnerRelayLangsung_(kv.owner_relay_url)
      : null;
    showBackendTaskResult_('Daftar & Sahkan URL Deployment (UI & Relay)', {
      success: !!(uiRes.success && relayRes.success),
      uiDeployment: uiRes,
      ownerRelay: relayRes,
      pingOwnerRelay: pingRes,
    });
  } catch (err) {
    showBackendTaskResult_('Daftar & Sahkan URL Deployment', {
      success: false,
      error: String(err && err.message ? err.message : err),
    });
  }
}

function menuPasangSemuaTriggerSistem() {
  if (!semakOAuthDanBukaPanduanJikaPerlu_()) return;
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const res = pasangSemuaTriggerSistem_();
    showBackendTaskResult_('Pasang Semua Trigger Sistem', { success: true, data: res });
  } catch (err) {
    showBackendTaskResult_('Pasang Semua Trigger Sistem', {
      success: false,
      error: String(err && err.message ? err.message : err),
    });
  }
}

function menuSemakKemasKiniGitHub() {
  if (!semakOAuthDanBukaPanduanJikaPerlu_()) return;
  try {
    ensurePemilikAtauPengurusBootstrap_();
    if (typeof semakKemasKiniGitHub_ !== 'function') {
      throw new Error('Modul Code_Update.js belum tersedia.');
    }
    const info = semakKemasKiniGitHub_(true, false);
    if (typeof binaHtmlModalKemasKiniSheet_ === 'function') {
      SpreadsheetApp.getUi().showModalDialog(
        HtmlService.createHtmlOutput(binaHtmlModalKemasKiniSheet_(info)).setWidth(720).setHeight(560),
        'Semakan Versi & Kemas Kini GitHub Release — nizom RPH',
      );
    } else {
      showBackendTaskResult_('Semakan Versi GitHub Release', info);
    }
  } catch (err) {
    showBackendTaskResult_('Semakan Versi GitHub Release', {
      success: false,
      error: String(err && err.message ? err.message : err),
    });
  }
}

function menuPaparKemasKiniGitHub() {
  menuSemakKemasKiniGitHub();
}

function onOpen(e) {
  const ui = SpreadsheetApp.getUi();
  const authMode = e && e.authMode ? e.authMode : null;

  // Keadaan A1: AuthMode.NONE atau AuthMode.LIMITED — elak memanggil PropertiesService / Session
  if (authMode && (authMode === ScriptApp.AuthMode.NONE || authMode === ScriptApp.AuthMode.LIMITED)) {
    ui.createMenu('nizom RPH')
      .addItem('🚀 Mula Bestari Pemasangan Sistem', 'menuBukaBestariPemasangan')
      .addSeparator()
      .addItem('🔐 Panduan Tetapan Semula Akses DELIMa', 'menuPaparPanduanTetapanSemulaOAuth')
      .addToUi();
    return;
  }

  // Semak sama ada keizinan OAuth penuh telah diberikan
  if (typeof semakKebenaranOAuthPenuh_ === 'function') {
    const oauthCheck = semakKebenaranOAuthPenuh_(authMode);
    if (!oauthCheck.lengkap) {
      ui.createMenu('nizom RPH')
        .addItem('🔐 Panduan Tetapan Semula Akses DELIMa', 'menuPaparPanduanTetapanSemulaOAuth')
        .addItem('🚀 Mula Bestari Pemasangan Sistem', 'menuBukaBestariPemasangan')
        .addToUi();
      return;
    }
  }

  // Keadaan A2: Sistem belum dipasang (TetapanAsas tiada atau SenaraiGuru belum mempunyai pengurus aktif)
  const statusPasang =
    typeof semakStatusPemasanganRingkas_ === 'function' ? semakStatusPemasanganRingkas_() : { sudahDipasang: true };

  if (!statusPasang.sudahDipasang) {
    ui.createMenu('nizom RPH')
      .addItem('🚀 Mula Bestari Pemasangan Sistem', 'menuBukaBestariPemasangan')
      .addSeparator()
      .addItem('🔐 Panduan Tetapan Semula Akses DELIMa', 'menuPaparPanduanTetapanSemulaOAuth')
      .addToUi();
    return;
  }

  // Keadaan B / C: Sistem sudah dipasang — sahkan peranan Pengurus atau Pemilik bootstrap
  let bolehAdmin = false;
  try {
    ensurePemilikAtauPengurusBootstrap_();
    bolehAdmin = true;
  } catch (accessErr) {
    bolehAdmin = false;
  }

  if (!bolehAdmin) {
    ui.createMenu('nizom RPH')
      .addItem('🌐 Buka Web App nizom RPH', 'menuBukaWebAppNizom')
      .addItem('🔒 Akses Pengurus Diperlukan', 'menuShowAdminAccessDenied')
      .addToUi();
    return;
  }

  const rootMenu = ui
    .createMenu('nizom RPH')
    .addItem('🌐 Buka Web App nizom RPH', 'menuBukaWebAppNizom')
    .addItem('✨ Bestari Pemasangan & Kesihatan', 'menuBukaBestariPemasangan');

  try {
    if (typeof dapatkanRingkasanKemasKiniDariCache_ === 'function') {
      const updSummary = dapatkanRingkasanKemasKiniDariCache_();
      if (updSummary && updSummary.hasUpdate && updSummary.latestVersion) {
        rootMenu.addItem('🆕 Kemas Kini Tersedia (v' + updSummary.latestVersion + ')', 'menuPaparKemasKiniGitHub');
      }
    }
  } catch (updMenuErr) {}

  const formatSubMenu = ui
    .createMenu('🎨 Kemaskan Format Lembaran')
    .addItem('Format Sheet Sistem (5 tab)', 'menuFormatSheetSistem')
    .addItem('Format Sheet Sesi Semasa (10 tab)', 'menuFormatSheetSesiSemasa')
    .addItem('Format Sheet Murid Semasa (2 tab)', 'menuFormatSheetMuridSemasa');

  rootMenu
    .addSeparator()
    .addSubMenu(formatSubMenu)
    .addSeparator()
    .addItem('🔐 Panduan Tetapan Semula Akses DELIMa', 'menuPaparPanduanTetapanSemulaOAuth')
    .addToUi();
}

function setupOwnerRelayDeploymentAuto_(optionsJson, userInfoFromToken) {
  try {
    ensurePengurusNizomAccess_(userInfoFromToken);
    const ownerRelayUrl = getOwnerRelayUrlFromSheet_();
    if (!ownerRelayUrl) {
      throw new Error('URL owner relay (owner_relay_url) tidak ditemui di TetapanAsas.');
    }

    const result = setupOwnerRelayDeployment_(ownerRelayUrl);
    if (!result.success) {
      throw new Error(result.error || 'Gagal mendaftarkan URL owner relay daripada Sheet.');
    }

    return {
      success: true,
      data: result.data,
      error: null,
    };
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Penyegerakan manual URL owner relay gagal', {
      error: String(error && error.message ? error.message : error),
    });
    return {
      success: false,
      data: null,
      error: 'Ralat penyegerakan manual owner relay URL: ' + error.message,
    };
  }
}

function setupOwnerRelayDeploymentAuto(optionsJson) {
  return setupOwnerRelayDeploymentAuto_(optionsJson, null);
}

/**
 * Pembantu dalaman untuk simpan URL deployment owner relay (sudah disahkan pemanggilnya).
 */
function setupOwnerRelayDeployment_(ownerRelayUrl) {
  try {
    let resolvedUrl = String(ownerRelayUrl || '').trim();

    if (!resolvedUrl) {
      resolvedUrl = String(ScriptApp.getService().getUrl() || '').trim();
    }

    if (!resolvedUrl) {
      return {
        success: false,
        data: null,
        error: 'URL deployment owner tidak dapat dikenal pasti. Beri URL owner relay secara manual.',
      };
    }

    resolvedUrl = persistOwnerRelayUrl_(resolvedUrl);
    persistOwnerRelayUrlToSheet_(resolvedUrl);
    let auditResult = null;

    try {
      if (typeof auditAndSyncPermissionsAsOwner_ === 'function') {
        auditResult = auditAndSyncPermissionsAsOwner_();
      }
    } catch (auditError) {
      auditResult = {
        message: 'URL owner relay disimpan, tetapi audit editor Sheet Utama gagal: ' + auditError.message,
      };
    }

    return {
      success: true,
      data: {
        url: resolvedUrl,
        audit: auditResult,
        message: 'URL owner relay berjaya disimpan ke ScriptProperties, ScriptCache, dan TetapanAsas.',
      },
      error: null,
    };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat menyediakan owner relay: ' + error.message };
  }
}

/**
 * Setup function awam untuk simpan URL deployment owner relay (wajib Pengurus nizom RPH).
 */
function setupOwnerRelayDeployment(ownerRelayUrl) {
  try {
    ensurePengurusNizomAccess_();
    return setupOwnerRelayDeployment_(ownerRelayUrl);
  } catch (error) {
    return { success: false, data: null, error: 'Akses Ditolak: ' + error.message };
  }
}

function validateOwnerRelayAccess_(userInfo, operation) {
  if (!userInfo || !userInfo.authorized) {
    throw new Error('Akses Ditolak. Pengguna tidak sah.');
  }
  const allowInactiveReadOnlyOps =
    operation === 'GET_PROFILE_PHOTO_DATA_URL_SELF_SERVICE' || operation === 'GET_SCHOOL_LOGO_DATA_URL';
  if (!userInfo.aktif && !allowInactiveReadOnlyOps) {
    throw new Error('Akses Ditolak. Akaun pengguna tidak aktif.');
  }

  const canViewPantau = canUserViewPantau_(userInfo);
  const canVerifyPantau = canUserVerifyPantau_(userInfo);
  const isPengurus = !!userInfo.ia_pengurus_nizom;

  switch (operation) {
    case 'GET_PEMANTAUAN_DATA':
    case 'GET_PEMANTAUAN_CARDS':
    case 'GET_PEMANTAUAN_FULL_CONTENT':
    case 'GET_PEMANTAUAN_RPH_DETAIL':
    case 'GET_PEMANTAUAN_STATISTICS':
    case 'GET_TEACHERS_PROFILE_PHOTOS':
    case 'GET_SCHOOL_ANALYTICS':
      if (!canViewPantau) {
        throw new Error(
          'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom, atau Pelawat dibenarkan.',
        );
      }
      break;
    case 'SAVE_PANTAU_ONTIME_SETTINGS':
      if (userInfo.ia_pelawat || (!userInfo.ia_pentadbir_sekolah && !userInfo.ia_pengurus_nizom)) {
        throw new Error(
          'Akses Ditolak. Hanya Pentadbir Sekolah atau Pengurus nizom dibenarkan mengubah tetapan ketepatan masa penghantaran RPH.',
        );
      }
      break;
    case 'VERIFY_RPH':
    case 'BATCH_VERIFY_RPH':
    case 'SYNC_VERIFICATION_TO_PRIVATE_SHEET':
    case 'QUEUE_VERIFICATION_SYNC':
    case 'PREGENERATE_RPH_DOCS_FOR_WEEK':
      if (!canVerifyPantau) {
        throw new Error('Akses Ditolak. Pelawat atau pengguna biasa tidak dibenarkan mengesahkan atau menjana RPH.');
      }
      break;
    case 'KEHADIRAN_SYNC_RECORDS_TO_SESSION':
    case 'KEHADIRAN_DELETE_RECORD_IN_SESSION':
    case 'EMEL_LAPORAN_ENQUEUE':
      if (userInfo.ia_pelawat) {
        throw new Error(
          'Akses Ditolak. Akaun pelawat tidak dibenarkan melaksanakan operasi penulisan atau penghantaran emel.',
        );
      }
      break;
    case 'CHECK_FILE_EXISTS':
    case 'GENERATE_RPH_DOC':
    case 'GET_PROFILE_PHOTO_DATA_URL_SELF_SERVICE':
    case 'GET_RPH_IMAGE_DATA_URL_SELF_SERVICE':
    case 'GET_SCHOOL_LOGO_DATA_URL':
    case 'GET_CUTI_LIST':
    case 'HYDRATE_SESI_CACHE':
    case 'GET_LANGUAGE_PERKARA_CONFIG':
      break;
    case 'SEND_RPH_EMAIL':
    case 'GET_MY_RPH_SYNC_HASHES':
    case 'SYNC_MY_RPH_WEEK_NOW':
    case 'CLASSROOM_GET_STUDENTS_BY_CLASSES':
    case 'SAVE_PROFILE_SELF_SERVICE':
    case 'UPLOAD_PROFILE_PHOTO_SELF_SERVICE':
    case 'UPLOAD_RPH_IMAGE_SELF_SERVICE':
    case 'UPLOAD_RPH_DOC_SELF_SERVICE':
    case 'DELETE_RPH_DOC_SELF_SERVICE':
    case 'CLONE_RPH_IMAGES_TO_SESSION':
    case 'GET_TEACHER_RPH_CONTEXT':
    case 'PANITIA_GET_SUBJECTS':
    case 'PANITIA_GET_SUBJECT_DETAILS':
    case 'PANITIA_CREATE_SUBJECT':
    case 'PANITIA_SAVE_FORM_CONFIG':
    case 'PANITIA_LIST_PERKARA_FILES':
    case 'PANITIA_LOAD_PERKARA_JSON':
    case 'PANITIA_SAVE_PERKARA_JSON':
    case 'PANITIA_DELETE_PERKARA_JSON':
    case 'PANITIA_UPLOAD_SOURCE_FILE':
    case 'PANITIA_DELETE_SOURCE_FILE':
    case 'PANITIA_PROCESS_SOURCE_FILE':
    case 'PANITIA_CHECK_SUBJECT_FILES_STATUS':
    case 'PANITIA_GET_RPT':
    case 'PANITIA_SAVE_RPT':
    case 'PANITIA_COPY_RPT':
    case 'PANITIA_GET_PBD_ANALISIS':
    case 'PANITIA_GET_RPH_ANALISIS':
    case 'GET_KELAS_MURID_MAP_FOR_PBD':
    case 'GET_KELAS_MURID_WITH_GENDER_MAP':
    case 'GET_KELAS_MURID_DATA':
    case 'KEHADIRAN_GET_DASHBOARD_DATA':
    case 'KEHADIRAN_GET_CARD_SUMMARY':
    case 'KEHADIRAN_GET_JADUAL_KELAS':
    case 'GET_STUDENT_EMAIL_MAP':
    case 'EMEL_LAPORAN_GET_QUOTA_INFO':
    case 'EMEL_LAPORAN_GET_HISTORY':
    case 'CALENDAR_ENSURE_AND_SYNC_TEACHER':
    case 'CALENDAR_SYNC_SINGLE_TEACHER':
    case 'CALENDAR_UNSUBSCRIBE_TEACHER':
    case 'CLASSROOM_SYNC_RECORDS_TO_SESSION':
      if (userInfo.ia_pelawat) {
        throw new Error('Akses Ditolak. Akaun pelawat tidak dibenarkan melaksanakan operasi ini.');
      }
      break;
    case 'SAVE_ARAS_KELAS':
      if (!(userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom)) {
        throw new Error(
          'Akses Ditolak. Hanya Pentadbir Sekolah atau Pengurus nizom dibenarkan mengubah tetapan aras kelas.',
        );
      }
      break;
    case 'ADD_STUDENTS_BATCH':
    case 'UPDATE_STUDENT_INFO':
    case 'DELETE_STUDENT_RECORD':
    case 'MOVE_STUDENTS_CLASS':
    case 'SAVE_CLASS_TEACHER':
    case 'DELETE_EMPTY_CLASS':
      if (userInfo.ia_pelawat) {
        throw new Error('Akses Ditolak. Akaun pelawat tidak dibenarkan mengubah data murid atau kelas.');
      }
      break;
    case 'PANITIA_SAVE_RPH_ANALISIS_CONFIG':
      if (userInfo.ia_pelawat) {
        throw new Error('Akses Ditolak. Akaun pelawat tidak dibenarkan mengubah tetapan analisis panitia.');
      }
      break;
    case 'KEHADIRAN_SET_MUKTAMAD':
      if (userInfo.ia_pelawat) {
        throw new Error('Akses Ditolak. Akaun pelawat tidak dibenarkan menetapkan rekod muktamad kehadiran.');
      }
      break;
    case 'REKOD_MURID_GET_BOOTSTRAP':
    case 'REKOD_MURID_GET_KEHADIRAN':
    case 'REKOD_MURID_GET_PBD':
    case 'REKOD_MURID_GET_PELAPORAN':
    case 'REKOD_MURID_GET_EMEL_PREVIEW':
      if (userInfo.ia_pelawat) {
        throw new Error(
          'Akses Ditolak. Hanya guru aktif (bukan pelawat) dibenarkan mengakses modul nizom Rekod Murid.',
        );
      }
      break;
    case 'PANITIA_RENAME_SUBJECT':
    case 'PANITIA_DELETE_SUBJECT':
    case 'PANITIA_SET_SUBJECT_ACTIVE_STATUS':
      if (!(userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom)) {
        throw new Error('Akses Ditolak. Hanya Pentadbir Sekolah atau Pengurus nizom dibenarkan.');
      }
      break;
    case 'GET_SCHOOL_SETTINGS':
    case 'GET_SYSTEM_SETTINGS':
    case 'GET_SESI_LIST':
    case 'CREATE_SESI':
    case 'VALIDATE_SESSION_MURID_SHEET':
    case 'CREATE_SESSION_MURID_SHEET':
    case 'LINK_SESSION_MURID_SHEET':
    case 'UPDATE_SESI':
    case 'RENAME_SESI':
    case 'DELETE_SESI':
    case 'SET_SESI_SEMASA':
    case 'SCAN_SENARAI_GS_GURU':
    case 'SCAN_REPAIR_PETA_SESI':
    case 'GET_TEACHER_LIST':
    case 'GET_AI_SETTINGS':
    case 'UPDATE_TEACHER':
    case 'SAVE_SCHOOL_INFO':
    case 'SAVE_SYSTEM_INFO':
    case 'UPLOAD_SCHOOL_LOGO':
    case 'SAVE_CUTI':
    case 'SAVE_AI_SETTINGS':
    case 'FETCH_GEMINI_MODELS':
    case 'REGISTER_TEACHER':
    case 'DELETE_TEACHER':
    case 'DEACTIVATE_TEACHER':
    case 'REACTIVATE_TEACHER':
    case 'REMOVE_TEACHER_FROM_SESSION':
    case 'UPDATE_TEACHER_STATUS_BATCH':
    case 'GENERATE_INFRASTRUCTURE_BATCH':
    case 'AUDIT_SYNC_PERMISSIONS':
    case 'AUDIT_PRIVATE_SHEETS_SHARING':
    case 'RUN_RUNTIME_MAINTENANCE':
    case 'MANUAL_SYNC_JADUAL_FOR_TEACHER':
    case 'MANUAL_SYNC_RPH_FOR_TEACHER':
    case 'MANUAL_SYNC_ALL_JADUAL':
    case 'MANUAL_SYNC_ALL_RPH':
    case 'ADMIN_ADD_CLASS':
    case 'ADMIN_UPDATE_CLASS':
    case 'ADMIN_DELETE_CLASS':
    case 'BACKUP_GET_CONFIG':
    case 'BACKUP_VALIDATE_FOLDER':
    case 'BACKUP_SAVE_CONFIG':
    case 'BACKUP_RUN_NOW':
    case 'BACKUP_TOGGLE_TRIGGER':
    case 'BACKUP_CLEAR_LOGS':
    case 'BACKUP_LIST_FILES':
    case 'BACKUP_INSPECT_FILE':
    case 'BACKUP_RESTORE_FULL_FILE':
    case 'BACKUP_RESTORE_TABS':
    case 'BACKUP_AUDIT_PERSONAL_SHEETS':
    case 'BACKUP_RESTORE_PERSONAL_SHEETS':
    case 'GET_WAKTU_PDP_SESI':
    case 'SAVE_WAKTU_PDP_SESI':
    case 'CHECK_WAKTU_PDP_USAGE':
    case 'GET_LANGUAGE_PERKARA_ADMIN_CONFIG':
    case 'SAVE_LANGUAGE_PERKARA_CONFIG':
    case 'RESET_LANGUAGE_PERKARA_DEFAULTS':
    case 'AI_TRANSLATE_PERKARA_CONCEPT':
    case 'CHECK_GITHUB_UPDATE':
    case 'DISMISS_UPDATE_VERSION':
    case 'CALENDAR_GET_ADMIN_STATUS':
    case 'CALENDAR_TOGGLE_TRIGGERS':
    case 'CALENDAR_RUN_ALL_NOW':
    case 'FORMAT_SHEET_SISTEM':
    case 'FORMAT_SHEET_SESI':
    case 'FORMAT_SHEET_MURID':
    case 'FORMAT_SHEET_PERIBADI_BATCH':
      if (!isPengurus) {
        throw new Error('Akses Ditolak. Hanya Pengurus nizom dibenarkan.');
      }
      break;
    default:
      throw new Error('Operasi owner relay tidak dibenarkan: ' + operation);
  }
}

function issueOwnerRelayToken_(userInfo, operation, sesi) {
  validateOwnerRelayAccess_(userInfo, operation);

  const ownerRelayUrl = getOwnerRelayUrl();
  if (!ownerRelayUrl) {
    throw new Error(
      'Owner relay belum dikonfigurasi. Daftarkan owner_relay_url di TetapanAsas atau jalankan setupOwnerRelayDeployment(url).',
    );
  }

  const email = String(userInfo.emel_guru || userInfo.email || Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error('Emel pengguna semasa tidak dapat dikenal pasti untuk owner relay.');
  }

  const resolvedSesi = sesi ? resolveValidSesi_(sesi) : getActiveSesiForUser_();
  const token = Utilities.getUuid().replace(/-/g, '');
  const tokenPayload = {
    token: token,
    operation: operation,
    sesi: resolvedSesi,
    issuedAt: new Date().getTime(),
    expiresAt: new Date().getTime() + OWNER_RELAY_TOKEN_TTL_SECONDS * 1000,
    user: {
      authorized: !!userInfo.authorized,
      aktif: !!userInfo.aktif,
      emel_guru: email,
      ia_pengesah_rph: !!userInfo.ia_pengesah_rph,
      ia_pentadbir_sekolah: !!userInfo.ia_pentadbir_sekolah,
      ia_pengurus_nizom: !!userInfo.ia_pengurus_nizom,
      ia_pelawat: !!userInfo.ia_pelawat,
    },
  };

  const tokenKey = OWNER_RELAY_TOKEN_PREFIX + token;
  const tokenJson = JSON.stringify(tokenPayload);

  // FIX (2026-07-09): Store token in BOTH PropertiesService (project-wide, shared across deployments)
  // and CacheService (for backward compatibility and faster access)
  // PropertiesService is guaranteed consistent across both UI and Owner Relay deployments
  try {
    PropertiesService.getScriptProperties().setProperty(tokenKey, tokenJson);
    logOwnerRelayEvent_('INFO', 'Token owner relay disimpan dalam Properties', {
      tokenId: token.substring(0, 8),
      operation: operation,
      expiresInSeconds: OWNER_RELAY_TOKEN_TTL_SECONDS,
    });
  } catch (propsErr) {
    logOwnerRelayEvent_('WARN', 'Gagal menyimpan token dalam Properties; hanya menggunakan Cache', {
      error: propsErr.toString(),
    });
  }

  // Also store in Cache for faster access
  CacheService.getScriptCache().put(tokenKey, tokenJson, OWNER_RELAY_TOKEN_TTL_SECONDS);

  return {
    url: ownerRelayUrl,
    token: token,
    expiresInSeconds: OWNER_RELAY_TOKEN_TTL_SECONDS,
    operation: operation,
  };
}

function consumeOwnerRelayToken_(token, operation) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    throw new Error('Token owner relay tidak sah.');
  }

  const tokenKey = OWNER_RELAY_TOKEN_PREFIX + cleanToken;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('Pelayan owner relay sibuk. Sila cuba sebentar lagi.');
  }

  let tokenPayload = null;
  try {
    let rawPayload = null;

    // Try PropertiesService FIRST (project-wide, shared across deployments)
    try {
      rawPayload = String(PropertiesService.getScriptProperties().getProperty(tokenKey) || '');
      if (rawPayload) {
        logOwnerRelayEvent_('INFO', 'Token owner relay disahkan daripada Properties', {
          tokenId: cleanToken.substring(0, 8),
          operation: operation,
        });
      }
    } catch (propsErr) {
      logOwnerRelayEvent_('WARN', 'Carian Properties gagal; mencuba Cache', {
        error: propsErr.toString(),
      });
    }

    // If not in Properties, fallback to Cache (backward compatibility)
    if (!rawPayload) {
      rawPayload = CacheService.getScriptCache().get(tokenKey);
      if (rawPayload) {
        logOwnerRelayEvent_('INFO', 'Token owner relay disahkan daripada Cache (sandaran)', {
          tokenId: cleanToken.substring(0, 8),
          operation: operation,
        });
      }
    }

    // If still not found, wait 250ms and retry once (handles cross-container replication latency)
    if (!rawPayload) {
      Utilities.sleep(250);
      try {
        rawPayload = String(PropertiesService.getScriptProperties().getProperty(tokenKey) || '');
      } catch (retryPropsErr) {
        logOwnerRelayEvent_('WARN', 'Cuba semula carian Properties gagal', { error: String(retryPropsErr) });
      }
      if (!rawPayload) {
        rawPayload = CacheService.getScriptCache().get(tokenKey);
      }
      if (rawPayload) {
        logOwnerRelayEvent_('INFO', 'Token owner relay disahkan semasa carian cuba semula', {
          tokenId: cleanToken.substring(0, 8),
          operation: operation,
        });
      }
    }

    if (!rawPayload) {
      throw new Error('Token owner relay telah luput atau tidak dijumpai.');
    }

    tokenPayload = JSON.parse(String(rawPayload));

    if (tokenPayload.expiresAt && new Date().getTime() > tokenPayload.expiresAt) {
      try {
        PropertiesService.getScriptProperties().deleteProperty(tokenKey);
      } catch (e) {
        logOwnerRelayEvent_('WARN', 'Gagal memadam sifat token yang telah tamat tempoh', { error: String(e) });
      }
      CacheService.getScriptCache().remove(tokenKey);
      throw new Error('Token owner relay telah luput atau tidak dijumpai.');
    }

    if (tokenPayload.operation !== operation) {
      throw new Error('Token owner relay tidak sepadan dengan operasi.');
    }

    // Replays return only the previously persisted response; never redispatch a mutation.
    if (tokenPayload.consumed) {
      const elapsedSinceConsume = new Date().getTime() - (tokenPayload.consumedAt || 0);
      if (elapsedSinceConsume < 30000 && tokenPayload.cachedResultJson) {
        logOwnerRelayEvent_('WARN', 'Cuba semula token owner relay dikesan dalam tempoh kelonggaran', {
          tokenId: cleanToken.substring(0, 8),
          operation: operation,
          elapsedMs: elapsedSinceConsume,
        });
        validateOwnerRelayAccess_(tokenPayload.user, operation);
        return { ...tokenPayload, replayed: true };
      }
      throw new Error('Token owner relay telah digunakan dan telah luput.');
    }

    // Remove from persistent storage (one-time use) inside lock, keep in Cache for 30s grace window
    const consumedCopy = { ...tokenPayload, consumed: true, consumedAt: Date.now() };
    try {
      PropertiesService.getScriptProperties().deleteProperty(tokenKey);
    } catch (e) {
      try {
        PropertiesService.getScriptProperties().setProperty(tokenKey, JSON.stringify(consumedCopy));
      } catch (markErr) {
        logOwnerRelayEvent_('ERROR', 'Gagal memadam atau menanda token owner relay sebagai digunakan', {
          tokenId: cleanToken.substring(0, 8),
          error: String(markErr?.message || markErr),
        });
      }
    }
    try {
      CacheService.getScriptCache().put(tokenKey, JSON.stringify(consumedCopy), 30);
    } catch (cacheErr) {
      CacheService.getScriptCache().remove(tokenKey);
    }
  } finally {
    lock.releaseLock();
  }

  validateOwnerRelayAccess_(tokenPayload.user, operation);
  return tokenPayload;
}

function cleanupExpiredOwnerRelayTokens_(allPropsOptional) {
  const startMs = Date.now();
  const maxDurationMs = 15000;
  const props = PropertiesService.getScriptProperties();
  const allProps =
    allPropsOptional ||
    (typeof safeGetAllScriptProperties_ === 'function' ? safeGetAllScriptProperties_() : props.getProperties());
  const now = Date.now();
  let removedCount = 0;

  for (const key in allProps) {
    if (Date.now() - startMs >= maxDurationMs) break;
    if (key.indexOf(OWNER_RELAY_TOKEN_PREFIX) !== 0) continue;
    let shouldDelete = false;
    try {
      const parsed = JSON.parse(allProps[key]);
      if (!parsed || (parsed.expiresAt && now > Number(parsed.expiresAt))) {
        shouldDelete = true;
      }
    } catch (e) {
      shouldDelete = true;
    }
    if (shouldDelete) {
      try {
        props.deleteProperty(key);
        removedCount++;
      } catch (delErr) {}
    }
  }
  return removedCount;
}

function apiGetOwnerRelayBootstrap(operation) {
  try {
    const userInfo = getUserInfoLightweight();
    const bootstrap = issueOwnerRelayToken_(userInfo, String(operation || '').trim());
    return { success: true, data: bootstrap, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat permulaan owner relay: ' + error.message };
  }
}

function isOwnerRelayDebugEnabled_() {
  const raw = String(PropertiesService.getScriptProperties().getProperty(OWNER_RELAY_DEBUG_PROP) || '').toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on';
}

function setOwnerRelayDebugMode(enabled) {
  ensurePengurusNizomAccess_();
  const normalized = !!enabled;
  PropertiesService.getScriptProperties().setProperty(OWNER_RELAY_DEBUG_PROP, normalized ? 'true' : 'false');
  return {
    success: true,
    data: {
      enabled: normalized,
      property: OWNER_RELAY_DEBUG_PROP,
    },
    error: null,
  };
}

function getOwnerRelayStatus_(userInfoFromToken) {
  try {
    ensurePengurusNizomAccess_(userInfoFromToken);

    const props = PropertiesService.getScriptProperties();
    const cache = CacheService.getScriptCache();

    const cachedUrl = String(cache.get(OWNER_RELAY_URL_CACHE_KEY) || '').trim();
    const propertyUrl = String(props.getProperty(OWNER_RELAY_URL_PROP) || '').trim();
    const warnings = [];

    let sysInfo = {};
    let sesiReg = {};
    try {
      sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) || {} : {};
    } catch (sysErr) {
      warnings.push(`Gagal membaca info sistem: ${sysErr.message}`);
    }
    try {
      sesiReg = typeof getSesiRegistryMap_ === 'function' ? getSesiRegistryMap_(false) || {} : {};
    } catch (regErr) {
      warnings.push(`Gagal membaca peta_sesi: ${regErr.message}`);
    }

    const isSheetPermissionErr_ = err => {
      const low = String(err?.message || err || '').toLowerCase();
      return (
        low.indexOf('permission') !== -1 ||
        low.indexOf('access') !== -1 ||
        low.indexOf('requested') !== -1 ||
        low.indexOf('kebenaran') !== -1 ||
        low.indexOf('ditolak') !== -1
      );
    };

    // Cuba dapatkan URL daripada Sheet Sistem; jika tiada akses (pengurus bukan pemilik), guna cache/properties
    let ownerRelaySheetUrl = '';
    let hasSheetAccessError = false;
    try {
      ownerRelaySheetUrl = getOwnerRelayUrlFromSheet_();
    } catch (sheetError) {
      if (isSheetPermissionErr_(sheetError)) {
        hasSheetAccessError = true;
        console.warn(
          'Kebenaran ditolak semasa mengakses Sheet Sistem untuk URL owner relay:',
          sheetError.message || sheetError,
        );
      } else {
        throw sheetError;
      }
    }

    const effectiveUrl = String(getOwnerRelayUrl() || '').trim();
    const debugEnabled = isOwnerRelayDebugEnabled_();

    // Cuba dapatkan status deployment UI daripada Sheet Sistem; sandarkan ke ScriptProperties/sysInfo jika tiada akses
    let uiDeploymentStatus = { configured: false, urlValid: false, deploymentId: null, url: null };
    try {
      uiDeploymentStatus = getUiDeploymentStatus_();
    } catch (uiError) {
      if (isSheetPermissionErr_(uiError)) {
        hasSheetAccessError = true;
        console.warn(
          'Kebenaran ditolak semasa mengakses Sheet Sistem untuk status deployment UI:',
          uiError.message || uiError,
        );
        const fallbackUiUrl = String(
          props.getProperty(UI_WEBAPP_URL_PROP) || (sysInfo && sysInfo.webapp_url) || '',
        ).trim();
        if (fallbackUiUrl) {
          uiDeploymentStatus = {
            deploymentId: extractDeploymentIdFromUrl_(fallbackUiUrl) || null,
            url: fallbackUiUrl,
            urlValid: !!isValidOwnerRelayExecUrl_(fallbackUiUrl),
            isDevUrl: fallbackUiUrl.indexOf('/dev') !== -1,
            configured: true,
          };
        }
      } else {
        throw uiError;
      }
    }

    const masterSheetId = String(props.getProperty('MASTER_SHEET_ID') || '').trim();

    const urlToCheck = effectiveUrl || propertyUrl || cachedUrl || ownerRelaySheetUrl;
    const urlValid = !!(urlToCheck && isValidOwnerRelayExecUrl_(urlToCheck));
    const looksLikeDevUrl = !!(urlToCheck && urlToCheck.indexOf('/dev') !== -1);
    const configured = !!urlToCheck;

    let source = 'none';
    if (cachedUrl && isValidOwnerRelayExecUrl_(cachedUrl)) {
      source = 'cache';
    } else if (propertyUrl && isValidOwnerRelayExecUrl_(propertyUrl)) {
      source = 'properties';
    } else if (ownerRelaySheetUrl && isValidOwnerRelayExecUrl_(ownerRelaySheetUrl)) {
      source = 'sheet';
    }

    if (!configured) {
      warnings.push(
        'URL owner relay belum disetkan. Isi owner_relay_url di TetapanAsas dan jalankan penyegerakan manual daripada menu pentadbir atau Urusnizom.',
      );
    }
    if (configured && !urlValid) {
      warnings.push('URL owner relay tidak mematuhi format /exec Apps Script yang sah.');
    }
    if (looksLikeDevUrl) {
      warnings.push('URL /dev dikesan. Gunakan URL pengeluaran /exec.');
    }
    if (ownerRelaySheetUrl && propertyUrl && ownerRelaySheetUrl !== propertyUrl) {
      warnings.push(
        'Nilai TetapanAsas (owner_relay_url) dan ScriptProperties tidak sepadan. Jalankan penyegerakan manual untuk owner relay.',
      );
    }
    if (!uiDeploymentStatus.configured) {
      warnings.push('URL UI Web App (webapp_url) belum ditetapkan di TetapanAsas.');
    } else if (!uiDeploymentStatus.urlValid) {
      warnings.push('URL UI Web App (webapp_url) di TetapanAsas tidak sah.');
    }
    if (!masterSheetId) {
      warnings.push(
        'MASTER_SHEET_ID belum disimpan. Jalankan penyegaran cache/penyelenggaraan runtime selepas deployment semula.',
      );
    }
    if (hasSheetAccessError) {
      warnings.push(
        'Akses terbatas: Anda tidak boleh mengakses Sheet Sistem. Beberapa pemeriksaan tidak dapat diselesaikan.',
      );
    }

    const ownerRelayDeploymentId = extractDeploymentIdFromUrl_(urlToCheck) || null;
    const gasUrl = String((sysInfo && sysInfo.gas_url) || getCurrentGasEditorUrl_() || '').trim() || null;

    return {
      success: true,
      data: {
        configured: configured,
        source: source,
        url: urlToCheck,
        gasUrl: gasUrl,
        urlValid: urlValid,
        isDevUrl: looksLikeDevUrl,
        cacheHasUrl: !!cachedUrl,
        propertyHasUrl: !!propertyUrl,
        ownerRelaySheetUrl: ownerRelaySheetUrl || null,
        deploymentId: ownerRelayDeploymentId,
        ownerRelayDeploymentId: ownerRelayDeploymentId,
        uiDeployment: uiDeploymentStatus,
        debugEnabled: debugEnabled,
        masterSheetIdStored: masterSheetId || null,
        sesiSemasa: (sysInfo && sysInfo.sesi_semasa) || null,
        senaraiSesi: (sysInfo && sysInfo.senarai_sesi) || [],
        sesiRegistryCount: Object.keys(sesiReg || {}).length,
        expectedManualConfig: {
          ownerRelay: {
            access: OWNER_RELAY_EXPECTED_ACCESS,
            executeAs: OWNER_RELAY_EXPECTED_EXECUTE_AS,
          },
          uiWebApp: {
            access: 'DOMAIN',
            executeAs: 'USER_ACCESSING',
          },
        },
        scriptId: String(ScriptApp.getScriptId() || '').trim() || null,
        checkedAt: new Date().toISOString(),
        warnings: warnings,
      },
      error: null,
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: 'Ralat mendapatkan status owner relay: ' + error.message,
    };
  }
}

function apiGetOwnerRelayStatus() {
  return getOwnerRelayStatus_(null);
}

function runOwnerRelayStatusCheck() {
  const result = apiGetOwnerRelayStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function logOwnerRelayEvent_(level, message, details) {
  if (level !== 'ERROR' && !isOwnerRelayDebugEnabled_()) {
    return;
  }

  const payload = {
    scope: 'owner_relay',
    level: level,
    message: message,
    time: new Date().toISOString(),
    details: details || {},
  };
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(payload));
  }
}

function parseRelayResponseSafe_(response) {
  const statusCode = response.getResponseCode();
  const responseText = String(response.getContentText() || '').trim();
  let responseData = null;

  try {
    responseData = JSON.parse(responseText || '{}');
  } catch (parseError) {
    responseData = null;
  }

  return {
    statusCode: statusCode,
    text: responseText,
    data: responseData,
  };
}

function buildOwnerRelayFetchUrls_(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    return [];
  }

  const urls = [];
  const match = cleanUrl.match(/\/s\/([A-Za-z0-9_-]+)\/exec(?:\?.*)?$/);
  if (match && match[1]) {
    // Canonical URL is less likely to trigger domain login walls for non-owner users.
    urls.push('https://script.google.com/macros/s/' + match[1] + '/exec');
  }

  urls.push(cleanUrl);

  const dedup = {};
  return urls.filter(candidate => {
    if (!candidate || dedup[candidate]) {
      return false;
    }
    dedup[candidate] = true;
    return true;
  });
}

function callOwnerRelayWebApp_(url, requestBody, operation) {
  const serializedBody = JSON.stringify(requestBody);
  const fetchUrls = buildOwnerRelayFetchUrls_(url);
  if (!fetchUrls.length) {
    return null;
  }

  const attempts = [
    {
      name: 'without_auth_header',
      headers: {},
    },
    {
      name: 'with_oauth_bearer',
      headers: {
        Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
      },
    },
  ];

  let lastResult = null;
  for (let u = 0; u < fetchUrls.length; u++) {
    const fetchUrl = fetchUrls[u];
    for (let i = 0; i < attempts.length; i++) {
      const attempt = attempts[i];
      const response = UrlFetchApp.fetch(fetchUrl, {
        method: 'post',
        contentType: 'application/json',
        muteHttpExceptions: true,
        followRedirects: true,
        headers: attempt.headers,
        payload: serializedBody,
      });

      const parsed = parseRelayResponseSafe_(response);
      lastResult = {
        attemptName: attempt.name,
        statusCode: parsed.statusCode,
        text: parsed.text,
        data: parsed.data,
        urlUsed: fetchUrl,
      };

      logOwnerRelayEvent_('INFO', 'Percubaan HTTP owner relay', {
        operation: operation,
        attempt: attempt.name,
        urlUsed: fetchUrl,
        statusCode: parsed.statusCode,
        bodyPreview: parsed.text.substring(0, 160),
      });

      if (
        parsed.statusCode >= 200 &&
        parsed.statusCode < 300 &&
        parsed.data &&
        typeof parsed.data.success !== 'undefined'
      ) {
        // Jangan retry jika owner relay sudah memberi respons JSON.
        // Retry semula dengan token sama boleh menyebabkan false error "token luput".
        return lastResult;
      }

      if (parsed.data && parsed.data.error && String(parsed.data.error).indexOf('Token owner relay') !== -1) {
        return lastResult;
      }

      if (parsed.text && String(parsed.text).indexOf('Owner relay gagal: Token owner relay') !== -1) {
        return lastResult;
      }

      // Jangan retry dengan OAuth bearer melainkan respons ialah sekatan log masuk 401/403
      if (parsed.statusCode !== 401 && parsed.statusCode !== 403) {
        return lastResult;
      }
    }
  }

  return lastResult;
}

/**
 * Relay owner operation to owner relay deployment.
 * Identiti dan peranan pengguna sentiasa disahkan di pelayan (parameter kedua
 * dikekalkan untuk keserasian tandatangan sahaja dan diabaikan).
 *
 * @param {string} payloadJson - JSON string with { operation, payload }
 * @param {string} _ignoredClientUserInfo - Diabaikan demi keselamatan (pengesahan pelayan sahaja)
 * @returns {object} Standard response { success, data, error }
 */
function apiRelayOwnerOperation(payloadJson, _ignoredClientUserInfo) {
  let operation = '';
  try {
    const payload = JSON.parse(String(payloadJson || '{}'));
    operation = String(payload.operation || '').trim();
    if (!operation) {
      return { success: false, data: null, error: 'Operasi owner relay diperlukan.' };
    }

    // SECURITY FIX: Sentiasa sahkan identiti dan peranan pengguna daripada pelayan
    // (Session.getActiveUser().getEmail() + cache/sheet pelayan). Abaikan sebarang
    // dakwaan peranan dari klien untuk mengelakkan pemalsuan peranan (privilege escalation).
    const userInfo = getUserInfoLightweight();
    const innerPayload = payload.payload && typeof payload.payload === 'object' ? payload.payload : {};
    const requestedSesi = innerPayload.sesi || payload.sesi || '';
    const resolvedSesi = requestedSesi ? resolveValidSesi_(requestedSesi) : getActiveSesiForUser_();

    const bootstrap = issueOwnerRelayToken_(userInfo, operation, resolvedSesi);

    const relayRequest = {
      operation: operation,
      token: bootstrap.token,
      payload: innerPayload,
    };
    if (!relayRequest.payload.sesi && resolvedSesi) {
      relayRequest.payload.sesi = resolvedSesi;
    }
    const relayResult = callOwnerRelayWebApp_(bootstrap.url, relayRequest, operation);

    if (!relayResult) {
      logOwnerRelayEvent_('ERROR', 'Owner relay tiada respons', { operation: operation, url: bootstrap.url });
      return { success: false, data: null, error: 'Owner relay tidak memberi respons.' };
    }

    const statusCode = relayResult.statusCode;
    const responseText = String(relayResult.text || '');
    const responseData = relayResult.data;

    if (statusCode === 401 || statusCode === 403) {
      const looksLikeGoogleLogin =
        responseText.indexOf('Web word processing, presentations and spreadsheets') !== -1 ||
        responseText.indexOf('accounts.google.com') !== -1 ||
        responseText.indexOf('<!DOCTYPE html>') === 0;

      logOwnerRelayEvent_('ERROR', 'Pengesahan owner relay ditolak', {
        operation: operation,
        url: bootstrap.url,
        statusCode: statusCode,
        attempt: relayResult.attemptName,
        bodyPreview: responseText.substring(0, 300),
      });

      if (looksLikeGoogleLogin) {
        return {
          success: false,
          data: null,
          error:
            'Owner relay mengembalikan halaman log masuk (HTTP ' +
            statusCode +
            '). Semak deployment owner relay: Execute as = Me (owner), Who has access = Anyone, deployment mesti menggunakan manifest owner relay khas dan URL /exec deployment OWNER yang aktif.',
        };
      }

      return {
        success: false,
        data: null,
        error: (responseData && responseData.error) || 'Akses owner relay ditolak. HTTP ' + statusCode,
      };
    }

    if (statusCode < 200 || statusCode >= 300) {
      logOwnerRelayEvent_('ERROR', 'HTTP owner relay bukan 2xx', {
        operation: operation,
        url: bootstrap.url,
        statusCode: statusCode,
        attempt: relayResult.attemptName,
        bodyPreview: responseText.substring(0, 300),
      });
      return {
        success: false,
        data: null,
        error: (responseData && responseData.error) || 'Owner relay gagal dihubungi. HTTP ' + statusCode,
      };
    }

    if (!responseData) {
      logOwnerRelayEvent_('ERROR', 'Respons owner relay bukan JSON', {
        operation: operation,
        statusCode: statusCode,
        attempt: relayResult.attemptName,
        bodyPreview: responseText.substring(0, 300),
      });
      return {
        success: false,
        data: null,
        error:
          'Respons owner relay tidak sah. HTTP ' +
          statusCode +
          (responseText ? ': ' + responseText.substring(0, 300) : ''),
      };
    }

    if (responseData.success !== true) {
      const errStr = String(responseData.error || '');
      const isTokenError = errStr.indexOf('Token owner relay') !== -1 || errStr.indexOf('Token telah luput') !== -1;
      // Hanya cuba semula automatik jika token sememangnya luput/tidak dijumpai sebelum digunakan;
      // elakkan ulang laksana mutasi bagi token yang 'telah digunakan', 'tidak sepadan' atau 'tidak sah'.
      const isRetryableTokenError = errStr.indexOf('telah luput atau tidak dijumpai') !== -1;
      if (isRetryableTokenError && !payload._isTokenRetry) {
        logOwnerRelayEvent_('WARN', 'Operasi relay dicuba semula secara automatik dengan token baharu', {
          operation: operation,
        });
        payload._isTokenRetry = true;
        return apiRelayOwnerOperation(JSON.stringify(payload));
      }

      logOwnerRelayEvent_('ERROR', 'Operasi owner relay gagal diproses', {
        operation: operation,
        statusCode: statusCode,
        attempt: relayResult.attemptName,
        relayError: responseData.error || null,
      });

      let friendlyError = responseData.error || 'Owner relay gagal memproses operasi.';
      if (isTokenError) {
        friendlyError =
          'Sesi pengesahan owner relay telah luput atau tidak sepadan. Sila semak owner_relay_url di TetapanAsas dan cuba semula.';
      }

      return {
        success: false,
        data: null,
        error: friendlyError,
      };
    }

    return responseData;
  } catch (error) {
    const errorMessage = String(error && error.message ? error.message : error);
    const isTimeoutError =
      /timed out|timeout|address unavailable|deadline exceeded|exceeded maximum execution time/i.test(errorMessage);

    if (isTimeoutError) {
      logOwnerRelayEvent_('ERROR', 'HTTP owner relay tamat masa', {
        operation: operation,
        error: errorMessage,
      });
      return {
        success: false,
        data: null,
        isTimeout: true,
        error:
          'Pelayan pemilik mengambil masa melebihi had sambungan HTTP (' +
          operation +
          '). Proses mungkin telah atau masih dilengkapkan di latar belakang — sila semak/muat semula status sebelum mencuba semula.',
      };
    }

    // Check if this is a permission error from spreadsheet access
    const isPermissionError =
      errorMessage.indexOf('permission') !== -1 ||
      errorMessage.indexOf('Do not have permission') !== -1 ||
      errorMessage.indexOf('requested document') !== -1;

    if (isPermissionError) {
      logOwnerRelayEvent_('ERROR', 'Kebenaran Sheet Sistem owner relay ditolak', {
        error: errorMessage,
        context: 'Pemilik deployment owner relay biasanya tidak mempunyai akses ke Sheet Sistem',
      });
      return {
        success: false,
        data: null,
        error:
          'Akses Sheet ditolak dalam konteks owner relay. Pastikan deployment owner mempunyai akses ke Sheet Sistem. Butiran: ' +
          errorMessage,
      };
    }

    logOwnerRelayEvent_('ERROR', 'Ralat relay owner di sebelah pelayan', {
      error: errorMessage,
    });
    return { success: false, data: null, error: 'Ralat relay owner di sebelah pelayan: ' + errorMessage };
  }
}

// ==========================================
// HELPER FUNCTIONS FOR URUSNIZOM OPERATIONS
// ==========================================

/**
 * OWNER RELAY HELPER: Get teacher's sheet ID from master sheet lookup
 * This function is OWNER-RELAY ONLY and safely accesses the container sheet
 *
 * Professional lookup strategy:
 * 1. Try GS_GURU_MAP_<sesi> from Script Properties (fast) - populated by refreshAllUserCaches()
 * 2. Fallback to master sheet lookup (slow, cache miss handling)
 *
 * @param {string} teacherEmail - Teacher email to lookup
 * @returns {string|null} Teacher's private sheet ID or null if not found
 */
function getTeacherSheetIdFromMasterAsOwner_(teacherEmail, sesi) {
  try {
    const cleanEmail = String(teacherEmail || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) return null;
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());

    const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    const entry = gsMap[cleanEmail];
    if (entry && entry.s) {
      return String(entry.s).trim();
    }

    // Force reload from Sheet Sesi SenaraiGSGuru if missing in cache
    try {
      const freshMap = loadSessionGsGuruFromSheet_(targetSesi);
      if (freshMap && freshMap[cleanEmail] && freshMap[cleanEmail].s) {
        return String(freshMap[cleanEmail].s).trim();
      }
    } catch (reloadErr) {}

    return null;
  } catch (error) {
    Logger.log('RALAT PENYERAGAMAN dalam getTeacherSheetIdFromMasterAsOwner_: ' + error.toString());
    return null;
  }
}

function getTeacherSheetRPHAsOwner_(teacherEmail, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sheetId = getTeacherSheetIdFromMasterAsOwner_(teacherEmail, targetSesi);
  if (!sheetId) {
    return null;
  }

  try {
    const ss = SpreadsheetApp.openById(sheetId);
    const sheet = ss.getSheetByName('RPH');
    if (!sheet) {
      return null;
    }
    return sheet;
  } catch (error) {
    Logger.log('RALAT PENYERAGAMAN: Gagal membuka Sheet guru - ' + error.toString());
    return null;
  }
}

function getTeacherFolderIdFromMasterAsOwner_(teacherEmail, sesi) {
  try {
    const cleanEmail = String(teacherEmail || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) return null;
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());

    const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    const entry = gsMap[cleanEmail];
    if (entry && entry.f) {
      return String(entry.f).trim();
    }

    try {
      const freshMap = loadSessionGsGuruFromSheet_(targetSesi);
      if (freshMap && freshMap[cleanEmail] && freshMap[cleanEmail].f) {
        return String(freshMap[cleanEmail].f).trim();
      }
    } catch (reloadErr) {}

    return null;
  } catch (error) {
    Logger.log('RALAT PENYERAGAMAN dalam getTeacherFolderIdFromMasterAsOwner_: ' + error.toString());
    return null;
  }
}

function batchVerifyRPHAsOwner_(actorEmail, batchItems, sesi) {
  const startTime = new Date().getTime();
  const targetSesi = assertSessionWritable_(sesi || getDefaultSesi_());

  const cleanActorEmail = String(actorEmail || '').trim();
  if (!cleanActorEmail) {
    throw new Error('Emel pengesah tidak sah untuk pengesahan berkelompok.');
  }

  if (!Array.isArray(batchItems) || batchItems.length === 0) {
    return {
      success: true,
      sesi: targetSesi,
      totalProcessed: 0,
      batchResults: [],
      message: 'Tiada RPH untuk disahkan secara berkelompok.',
      metrics: { duration_ms: 0, success_rate: 'N/A', failed_count: 0 },
    };
  }

  const batchResults = [];
  let successCount = 0;
  let failedCount = 0;
  const syncPayloadByTeacher = {};
  let masterRPHMap = {};
  const succeededUpdates = [];

  try {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(25000)) {
      throw new Error('Sistem sibuk memproses pengesahan RPH. Sila cuba sebentar lagi.');
    }
    try {
      const sheet = getContainerSheetRPH(targetSesi);
      const masterData = sheet.getDataRange().getValues();
      if (!masterData || masterData.length < 2) {
        throw new Error('Sheet Sesi RPH-' + targetSesi + ' kosong atau tidak terbaca.');
      }

      masterRPHMap = {};
      const masterRows = masterData.slice(1);
      masterRows.forEach((row, idx) => {
        const rphId = String(row[0] || '').trim();
        if (rphId) {
          masterRPHMap[rphId] = {
            rowNumber: idx + 2,
            teacherEmail: String(row[2] || '')
              .trim()
              .toLowerCase(),
            data: row,
          };
        }
      });

      const masterUpdates = [];
      const seenBatchIds = new Set();

      batchItems.forEach(item => {
        const rphId = String(item.rphId || '').trim();
        if (!rphId) {
          failedCount++;
          batchResults.push({
            rphId: rphId,
            success: false,
            message: 'RPH ID kosong atau tidak sah',
            verified: false,
            synced: false,
          });
          return;
        }
        if (seenBatchIds.has(rphId)) {
          return;
        }
        seenBatchIds.add(rphId);

        if (!masterRPHMap[rphId]) {
          failedCount++;
          batchResults.push({
            rphId: rphId,
            success: false,
            message: 'RPH tidak dijumpai di Sheet Sesi RPH-' + targetSesi,
            verified: false,
            synced: false,
          });
          return;
        }

        const mapEntry = masterRPHMap[rphId];
        const shouldVerify = !!item.shouldVerify;
        const verificationDate = shouldVerify ? new Date() : '';
        const verifierEmail = shouldVerify ? cleanActorEmail : '';

        masterUpdates.push({
          rowNum: mapEntry.rowNumber,
          rphId: rphId,
          teacherEmail: mapEntry.teacherEmail,
          shouldVerify: shouldVerify,
          verificationDate: verificationDate,
          verifierEmail: verifierEmail,
        });
      });

      for (let i = 0; i < masterUpdates.length; i++) {
        const update = masterUpdates[i];
        try {
          sheet.getRange(update.rowNum, 13, 1, 2).setValues([[update.verificationDate, update.verifierEmail]]);

          successCount++;
          succeededUpdates.push(update);
          if (!syncPayloadByTeacher[update.teacherEmail]) {
            syncPayloadByTeacher[update.teacherEmail] = [];
          }
          syncPayloadByTeacher[update.teacherEmail].push({
            id: update.rphId,
            verified: update.shouldVerify,
            emel_pengesah: update.verifierEmail,
            tarikh_pengesahan: update.shouldVerify ? update.verificationDate.toISOString() : '',
          });
          batchResults.push({
            rphId: update.rphId,
            success: true,
            message: update.shouldVerify ? 'RPH berjaya disahkan' : 'Pengesahan RPH dibatalkan',
            verified: update.shouldVerify,
            verifiedAt: update.shouldVerify ? update.verificationDate.toISOString() : '',
            verifierEmail: update.verifierEmail,
            synced: false,
          });
        } catch (execErr) {
          failedCount++;
          batchResults.push({
            rphId: update.rphId,
            success: false,
            message: 'Gagal menyimpan di Sheet Sesi: ' + execErr.message,
            verified: false,
            synced: false,
          });
        }
      }
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }

    const privateSheetSyncResults = {};
    for (const teacherEmail in syncPayloadByTeacher) {
      try {
        const syncResult = syncVerificationToPrivateSheetAsOwner_(
          teacherEmail,
          syncPayloadByTeacher[teacherEmail],
          targetSesi,
        );
        privateSheetSyncResults[teacherEmail] = syncResult;

        batchResults.forEach(result => {
          if (
            result.success &&
            syncPayloadByTeacher[teacherEmail].some(item => {
              return item.id === result.rphId;
            })
          ) {
            result.synced = syncResult.success;
          }
        });
      } catch (syncErr) {
        Logger.log(
          '[BATCH_VERIFY] AMARAN: Penyeragaman Sheet peribadi gagal bagi ' + teacherEmail + ': ' + syncErr.toString(),
        );
        privateSheetSyncResults[teacherEmail] = {
          success: false,
          error: syncErr.toString(),
        };
      }
    }

    let elapsedMs = new Date().getTime() - startTime;
    const uniqueTotalProcessed = successCount + failedCount;
    const successRate =
      uniqueTotalProcessed > 0 ? ((successCount / uniqueTotalProcessed) * 100).toFixed(1) + '%' : '0.0%';

    try {
      const allWeeksList =
        typeof processCalendarWeeks === 'function' ? processCalendarWeeks(true, true, targetSesi) || [] : [];
      const affectedWeekVals = {};
      const targetUpdatesForCache = succeededUpdates;
      targetUpdatesForCache.forEach(upd => {
        const rowObj = masterRPHMap[upd.rphId];
        if (rowObj && rowObj.data) {
          const rDate = rowObj.data[3];
          const parseFn = typeof parsePantauDateToLocalNoon_ === 'function' ? parsePantauDateToLocalNoon_ : null;
          const dObj =
            parseFn ? parseFn(rDate, false)
            : rDate instanceof Date ? new Date(rDate.getTime())
            : new Date(rDate);
          if (dObj && !isNaN(dObj.getTime())) {
            dObj.setHours(12, 0, 0, 0);
            const mWeek = allWeeksList.find(w => {
              const ws = parseFn ? parseFn(w.startDate || w.weekStart, false) : new Date(w.startDate || w.weekStart);
              const we = parseFn ? parseFn(w.endDate || w.weekEnd, true) : new Date(w.endDate || w.weekEnd);
              if (!ws || !we || isNaN(ws.getTime()) || isNaN(we.getTime())) return false;
              ws.setHours(0, 0, 0, 0);
              we.setHours(23, 59, 59, 999);
              return dObj >= ws && dObj <= we;
            });
            if (mWeek) affectedWeekVals[mWeek.value] = true;
          }
        }
      });

      Object.keys(affectedWeekVals).forEach(wVal => {
        if (typeof pantauCacheTouchWeekVersion_ === 'function') {
          pantauCacheTouchWeekVersion_(wVal, undefined, targetSesi);
        }
        const sCache = CacheService.getScriptCache();
        sCache.remove(
          (typeof getPantauCardsPrefix_ === 'function' ?
            getPantauCardsPrefix_(targetSesi)
          : 'PANTAU_CRD_V4_' + targetSesi + '_') +
            wVal +
            '_META',
        );
        if (typeof pantauCacheRemoveStats_ === 'function') {
          pantauCacheRemoveStats_(wVal, targetSesi);
        } else {
          sCache.remove('PANTAU_STS_V6_' + targetSesi + '_' + wVal);
          sCache.remove('PANTAU_STS_V6_' + targetSesi + '_' + wVal + '_META');
          sCache.remove('PANTAU_STS_V5_' + targetSesi + '_' + wVal);
          sCache.remove('PANTAU_STS_V5_' + targetSesi + '_' + wVal + '_META');
          sCache.remove('PANTAU_STS_V4_' + targetSesi + '_' + wVal);
          sCache.remove('PANTAU_STS_V4_' + targetSesi + '_' + wVal + '_META');
          sCache.remove('PANTAU_STS_V3_' + targetSesi + '_' + wVal);
        }
      });
    } catch (bCacheErr) {
      Logger.log('AMARAN: Ralat kemas kini cache pengesahan berkelompok: ' + bCacheErr.toString());
    }

    return {
      success: failedCount === 0,
      sesi: targetSesi,
      totalProcessed: uniqueTotalProcessed,
      successCount: successCount,
      failedCount: failedCount,
      batchResults: batchResults,
      privateSheetSyncResults: privateSheetSyncResults,
      message: successCount + ' RPH disahkan, ' + failedCount + ' gagal',
      metrics: {
        duration_ms: elapsedMs,
        success_rate: successRate,
        failed_count: failedCount,
        sync_teachers: Object.keys(syncPayloadByTeacher).length,
      },
    };
  } catch (error) {
    Logger.log('[BATCH_VERIFY] RALAT MAUT: ' + error.toString());
    let elapsedMs = new Date().getTime() - startTime;
    throw new Error('Pengesahan berkelompok gagal: ' + error.message + ' (selepas ' + elapsedMs + 'ms)');
  }
}

function syncVerificationToPrivateSheetAsOwner_(teacherEmail, rphList, sesi) {
  const startTime = new Date().getTime();
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const cleanEmail = String(teacherEmail || '')
    .trim()
    .toLowerCase();
  if (!cleanEmail) {
    throw new Error('Emel guru tidak sah untuk penyeragaman.');
  }

  if (!Array.isArray(rphList)) {
    throw new Error('Senarai RPH mestilah berbentuk tatasusunan.');
  }

  if (rphList.length === 0) {
    return {
      success: true,
      sesi: targetSesi,
      message: 'Tiada RPH untuk diseragamkan.',
      synced: 0,
      failed: 0,
      skipped: 0,
      metrics: { duration_ms: new Date().getTime() - startTime },
    };
  }

  try {
    const privateSheet = getTeacherSheetRPHAsOwner_(cleanEmail, targetSesi);
    if (!privateSheet) {
      return {
        success: false,
        sesi: targetSesi,
        message: 'Sheet RPH peribadi tiada bagi ' + cleanEmail + ' (Sesi ' + targetSesi + ').',
        synced: 0,
        failed: 0,
        skipped: rphList.length,
        metrics: { duration_ms: new Date().getTime() - startTime },
      };
    }

    const privateData = privateSheet.getDataRange().getValues();
    if (!privateData || privateData.length === 0) {
      throw new Error('Sheet peribadi kosong atau tidak terbaca untuk guru: ' + cleanEmail);
    }

    const privateRows = privateData.slice(1);
    const privateRPHMap = {};
    privateRows.forEach((row, idx) => {
      const rphId = String(row[0] || '').trim();
      if (rphId) {
        privateRPHMap[rphId] = {
          rowNumber: idx + 2,
          data: row,
        };
      }
    });

    const updates = [];
    let syncedCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    rphList.forEach(masterRPH => {
      const rphId = String(masterRPH.id || '').trim();
      if (!rphId) {
        skippedCount++;
        return;
      }
      if (!privateRPHMap[rphId]) {
        skippedCount++;
        return;
      }

      const rowNum = privateRPHMap[rphId].rowNumber;
      const isVerified = !!masterRPH.verified;
      const verifierEmail = String(masterRPH.emel_pengesah || masterRPH.nama_pengesah || '').trim();
      let verificationDate = '';
      if (isVerified) {
        if (masterRPH.tarikh_pengesahan) {
          const parsedDt = new Date(masterRPH.tarikh_pengesahan);
          verificationDate = isNaN(parsedDt.getTime()) ? new Date() : parsedDt;
        } else {
          verificationDate = new Date();
        }
      }
      const verifierValue = isVerified ? verifierEmail : '';

      updates.push({
        rowNumber: rowNum,
        verification_date: verificationDate,
        verifier_email: verifierValue,
        rphId: rphId,
      });
    });

    updates.forEach(update => {
      try {
        privateSheet
          .getRange(update.rowNumber, 13, 1, 2)
          .setValues([[update.verification_date, update.verifier_email]]);
        syncedCount++;
      } catch (execErr) {
        failedCount++;
        Logger.log(
          `syncVerificationToPrivateSheetAsOwner_ ralat tulis (baris ${update.rowNumber}, id=${update.rphId}): ${execErr?.message || execErr}`,
        );
      }
    });

    let elapsedMs = new Date().getTime() - startTime;
    const summary =
      'Pengesahan diseragamkan ke Sheet peribadi (' +
      targetSesi +
      '): ' +
      syncedCount +
      ' dikemas kini, ' +
      skippedCount +
      ' dilangkau, ' +
      failedCount +
      ' gagal';

    return {
      success: failedCount === 0,
      sesi: targetSesi,
      message: summary,
      synced: syncedCount,
      skipped: skippedCount,
      failed: failedCount,
      metrics: {
        duration_ms: elapsedMs,
        total_rph: rphList.length,
        processed: syncedCount + skippedCount + failedCount,
      },
    };
  } catch (error) {
    Logger.log('PENYERAGAMAN_PENGESAHAN GAGAL: ' + error.toString());
    let elapsedMs = new Date().getTime() - startTime;
    throw new Error(
      'Gagal menyeragamkan pengesahan ke Sheet peribadi: ' + error.message + ' (selepas ' + elapsedMs + 'ms)',
    );
  }
}

function logVerificationSyncTrace_(stage, details) {
  const payload = {
    scope: 'verification_sync',
    stage: stage,
    time: new Date().toISOString(),
    details: details || {},
  };
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('VERIF_SYNC_TRACE ' + JSON.stringify(payload));
  }
}

function normalizeVerificationSyncPayload_(rphList) {
  if (!Array.isArray(rphList)) {
    return [];
  }

  return rphList
    .map(item => {
      return {
        id: String((item && item.id) || '').trim(),
        verified: !!(item && item.verified),
        emel_pengesah: String((item && item.emel_pengesah) || (item && item.nama_pengesah) || '').trim(),
        tarikh_pengesahan: item && item.tarikh_pengesahan ? String(item.tarikh_pengesahan).trim() : '',
      };
    })
    .filter(item => {
      return !!item.id;
    });
}

function queueVerificationSyncAsOwner_(teacherEmail, rphList, sourceLabel, sesi) {
  const cleanEmail = String(teacherEmail || '')
    .trim()
    .toLowerCase();
  if (!cleanEmail) {
    throw new Error('Emel guru tidak sah untuk giliran penyeragaman pengesahan.');
  }

  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const normalizedRphList = normalizeVerificationSyncPayload_(rphList);
  if (normalizedRphList.length === 0) {
    throw new Error('Tiada RPH sah untuk giliran penyeragaman pengesahan.');
  }

  const timestamp = new Date().getTime();
  const randomId = Utilities.getUuid().substring(0, 8);
  const queueKey = OWNER_RELAY_VERIFY_QUEUE_PREFIX + timestamp + '_' + randomId;
  const queuePayload = {
    sesi: targetSesi,
    teacherEmail: cleanEmail,
    rphList: normalizedRphList,
    source: String(sourceLabel || 'owner_relay').trim() || 'owner_relay',
    status: 'pending',
    timestamp: timestamp,
    createdAt: new Date(timestamp).toISOString(),
  };

  PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queuePayload));
  return {
    queueKey: queueKey,
    sesi: targetSesi,
    teacherEmail: cleanEmail,
    totalItems: normalizedRphList.length,
    createdAt: queuePayload.createdAt,
    message: 'Penyeragaman pengesahan telah dimasukkan ke giliran latar belakang.',
  };
}

function directSyncWithQueueFallbackAsOwner_(teacherEmail, rphList, sourceLabel, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const cleanEmail = String(teacherEmail || '')
    .trim()
    .toLowerCase();
  const normalizedRphList = normalizeVerificationSyncPayload_(rphList);

  if (!cleanEmail) {
    throw new Error('Emel guru tidak sah untuk menyeragamkan pengesahan.');
  }
  if (normalizedRphList.length === 0) {
    throw new Error('Tiada RPH sah untuk segerak pengesahan.');
  }

  try {
    const directResult = syncVerificationToPrivateSheetAsOwner_(cleanEmail, normalizedRphList, targetSesi);
    if (directResult.success) {
      return {
        mode: 'direct',
        sesi: targetSesi,
        teacherEmail: cleanEmail,
        source: sourceLabel,
        direct: directResult,
        queue: null,
        message: 'Penyeragaman pengesahan terus berjaya.',
      };
    }

    const queueResult = queueVerificationSyncAsOwner_(
      cleanEmail,
      normalizedRphList,
      sourceLabel || 'direct_retry',
      targetSesi,
    );
    return {
      mode: 'queued_after_direct_partial',
      sesi: targetSesi,
      teacherEmail: cleanEmail,
      source: sourceLabel,
      direct: directResult,
      queue: queueResult,
      message: 'Penyeragaman terus separa/gagal; cubaan semula telah dimasukkan ke giliran.',
    };
  } catch (error) {
    const queuedFallback = queueVerificationSyncAsOwner_(
      cleanEmail,
      normalizedRphList,
      sourceLabel || 'direct_exception',
      targetSesi,
    );
    return {
      mode: 'queue_fallback',
      sesi: targetSesi,
      teacherEmail: cleanEmail,
      source: sourceLabel,
      direct: {
        success: false,
        error: String(error && error.message ? error.message : error),
      },
      queue: queuedFallback,
      message: 'Penyeragaman terus gagal; giliran sandaran telah dibuat.',
    };
  }
}

function getVerificationSyncQueueEntries_(allPropsOptional, includeCorrupt) {
  const allProps =
    allPropsOptional ||
    (typeof safeGetAllScriptProperties_ === 'function' ? safeGetAllScriptProperties_() : (
      PropertiesService.getScriptProperties().getProperties()
    ));
  const queueEntries = [];

  for (const key in allProps) {
    if (key.indexOf(OWNER_RELAY_VERIFY_QUEUE_PREFIX) === 0) {
      try {
        queueEntries.push({ key: key, data: JSON.parse(allProps[key]) });
      } catch (error) {
        Logger.log('Ralat huraian QUEUE_VERIFYSYNC bagi ' + key + ': ' + error.toString());
        if (includeCorrupt) {
          queueEntries.push({
            key: key,
            corrupted: true,
            parseError: String(error && error.message ? error.message : error),
            data: null,
          });
        }
      }
    }
  }

  queueEntries.sort((a, b) => {
    return Number((a.data && a.data.timestamp) || 0) - Number((b.data && b.data.timestamp) || 0);
  });

  return queueEntries;
}

function processVerificationSyncQueue_(deadlineMsOptional) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('QUEUE_VERIFYSYNC: kunci tidak tersedia, kitaran dilangkau.');
    }
    return {
      type: 'verification_sync',
      totalPending: 0,
      processedCount: 0,
      errorCount: 0,
      skipped: true,
    };
  }

  const result = {
    type: 'verification_sync',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedCount: 0,
  };

  try {
    const props = PropertiesService.getScriptProperties();
    const queueEntries = getVerificationSyncQueueEntries_(undefined, true).filter(
      e => e.corrupted || !e.data || e.data.status !== 'failed',
    );
    result.totalPending = queueEntries.length;
    const startMs = Date.now();
    const effectiveDeadline = Number(deadlineMsOptional) > 0 ? Number(deadlineMsOptional) : startMs + 240000;
    const maxRetries = 5;

    for (let qIdx = 0; qIdx < queueEntries.length; qIdx++) {
      if (Date.now() >= effectiveDeadline) {
        Logger.log(
          'processVerificationSyncQueue_ berhenti awal mengikut bajet masa (' +
            (queueEntries.length - qIdx) +
            ' berbaki).',
        );
        result.partial = true;
        result.remainingCount = queueEntries.length - qIdx;
        break;
      }
      const entry = queueEntries[qIdx];
      if (entry && entry.corrupted) {
        props.deleteProperty(entry.key);
        result.errorCount++;
        result.failedCount++;
        Logger.log(
          'QUEUE_VERIFYSYNC DIBUANG (JSON rosak tidak boleh dihuraikan): ' +
            entry.key +
            ' | ' +
            (entry.parseError || ''),
        );
        continue;
      }
      try {
        if (
          !entry ||
          !entry.data ||
          typeof entry.data !== 'object' ||
          !entry.data.teacherEmail ||
          !Array.isArray(entry.data.rphList)
        ) {
          throw new Error('Struktur entri giliran penyeragaman pengesahan tidak sah atau rosak.');
        }
        logVerificationSyncTrace_('queue_process_item_start', {
          queueKey: entry.key,
          teacherEmail: entry.data && entry.data.teacherEmail,
          totalItems: entry.data && entry.data.rphList ? entry.data.rphList.length : 0,
        });

        const syncResult = syncVerificationToPrivateSheetAsOwner_(
          entry.data.teacherEmail,
          entry.data.rphList,
          entry.data.sesi || getDefaultSesi_(),
        );
        if (!syncResult.success) {
          throw new Error(syncResult.message || 'Item giliran penyeragaman pengesahan tidak berjaya sepenuhnya.');
        }

        props.deleteProperty(entry.key);
        result.processedCount++;
        logVerificationSyncTrace_('queue_process_item_success', {
          queueKey: entry.key,
          teacherEmail: entry.data && entry.data.teacherEmail,
          syncResult: syncResult,
        });
      } catch (error) {
        result.errorCount++;
        const errMsg = String(error && error.message ? error.message : error);
        Logger.log('RALAT QUEUE_VERIFYSYNC bagi ' + entry.key + ': ' + errMsg);
        logVerificationSyncTrace_('queue_process_item_error', {
          queueKey: entry.key,
          teacherEmail: entry.data && entry.data.teacherEmail,
          error: errMsg,
        });
        try {
          const updatedData = entry && entry.data && typeof entry.data === 'object' ? { ...entry.data } : {};
          const nextRetries = (Number(updatedData.retries) || 0) + 1;
          updatedData.retries = nextRetries;
          updatedData.lastError = errMsg;
          updatedData.lastAttemptAt = new Date().toISOString();
          if (nextRetries >= maxRetries) {
            updatedData.status = 'failed';
            updatedData.failedAt = new Date().toISOString();
            result.failedCount++;
            Logger.log('QUEUE_VERIFYSYNC DEAD-LETTER (had cuba semula dicapai): ' + entry.key);
          }
          props.setProperty(entry.key, JSON.stringify(updatedData));
        } catch (persistErr) {
          Logger.log('QUEUE_VERIFYSYNC gagal mengemas kini status cubaan semula: ' + String(persistErr));
        }
      }
    }
  } finally {
    lock.releaseLock();
  }

  return result;
}

// ==========================================
// DEBUGGING: Owner Relay & Setup Verification
// ==========================================

/**
 * DEBUG: Check owner relay context for sheet ID lookup
 * Verifies MASTER_SHEET_ID and tests lookup for specific teacher
 */
function debugCheckOwnerRelayContext(teacherEmail) {
  ensurePengurusNizomAccess_();
  if (!teacherEmail) {
    return { error: 'Emel guru diperlukan' };
  }

  const result = {
    timestamp: new Date().toISOString(),
    masterSheetId: null,
    masterSheetLookup: null,
    currentSpreadsheet: null,
    error: null,
  };

  try {
    // Check 1: MASTER_SHEET_ID
    result.masterSheetId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');

    // Check 2: Current spreadsheet
    result.currentSpreadsheet = SpreadsheetApp.getActiveSpreadsheet().getId();

    // Check 3: Try owner-safe lookup
    const sheetId = getTeacherSheetIdFromMasterAsOwner_(teacherEmail);
    result.masterSheetLookup = {
      email: teacherEmail,
      foundSheetId: sheetId || null,
      success: !!sheetId,
    };

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('NYAHPEPIJAT KONTEKS OWNER RELAY:');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  MASTER_SHEET_ID: ' + (result.masterSheetId || 'TIDAK DITETAPKAN'));
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Sheet Semasa: ' + result.currentSpreadsheet);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Carian bagi ' + teacherEmail + ': ' + (sheetId || 'TIDAK DITEMUI'));
    }
  } catch (error) {
    result.error = error.message;
    Logger.log('  RALAT: ' + error.message);
  }

  return result;
}

/**
 * DEBUG: Full setup verification check
 * Validates all critical components for batch verification workflow
 */
function debugCheckSetupComplete() {
  ensurePengurusNizomAccess_();
  const result = {
    timestamp: new Date().toISOString(),
    checks: {},
  };

  try {
    // Check 1: MASTER_SHEET_ID
    const masterSheetId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
    result.checks.masterSheetId = {
      value: masterSheetId || 'TIDAK DITETAPKAN',
      status: masterSheetId ? 'OK' : 'MISSING ⚠️',
    };

    // Check 2: Cache system
    const senaraiGuru = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SenaraiGuru');
    const totalTeachers = senaraiGuru ? senaraiGuru.getDataRange().getValues().length - 1 : 0;
    result.checks.senaraiGuru = {
      sheetExists: !!senaraiGuru,
      totalTeachers: totalTeachers,
      status: senaraiGuru ? 'OK' : 'MISSING ⚠️',
    };

    // Check 3: Sample cache contents
    if (totalTeachers > 0) {
      const data = senaraiGuru.getDataRange().getValues();
      const firstTeacher = data[1];
      const email = firstTeacher[0];
      const cacheKey =
        typeof getUserInfoCacheKey === 'function' ?
          getUserInfoCacheKey(email)
        : 'user_info_light_' +
          String(email || '')
            .trim()
            .toLowerCase();
      const cached = CacheService.getScriptCache().get(cacheKey);
      result.checks.cacheExample = {
        email: email,
        cached: !!cached,
        status: cached ? 'OK' : 'CACHE MISS ⚠️',
      };
    }

    // Check 4: Owner relay deployment
    const ownerRelayUrl = PropertiesService.getScriptProperties().getProperty('OWNER_RELAY_WEBAPP_URL');
    result.checks.ownerRelay = {
      urlExists: !!ownerRelayUrl,
      status: ownerRelayUrl ? 'OK' : 'MISSING ⚠️',
    };

    result.overallStatus =
      (
        Object.keys(result.checks).every(key => {
          return result.checks[key].status.indexOf('OK') === 0;
        })
      ) ?
        'READY ✓'
      : 'INCOMPLETE ⚠️';

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('PENGESAHAN PENYEDIAAN:');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  MASTER_SHEET_ID: ' + result.checks.masterSheetId.status);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  SenaraiGuru: ' + result.checks.senaraiGuru.status + ' (' + totalTeachers + ' guru)');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Sistem Cache: ' + (result.checks.cacheExample?.status || 'TIADA'));
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Owner Relay: ' + result.checks.ownerRelay.status);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Keseluruhan: ' + result.overallStatus);
    }
  } catch (error) {
    result.error = error.message;
    Logger.log('  RALAT: ' + error.message);
  }

  return result;
}

function getSchoolSettingsAsOwner_() {
  const sysInfo = loadSystemInfoFromSheet_();
  let sysSheetId = '';
  try {
    const sysSs = getSystemSpreadsheet_();
    sysSheetId = sysSs ? String(sysSs.getId() || '').trim() : '';
  } catch (sysErr) {}
  const sheetSistemUrl =
    sysSheetId ? 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sysSheetId) + '/edit' : '';
  const logoId = sysInfo.id_logo_sekolah || '';
  let logoDataUrl = '';
  if (logoId) {
    try {
      const logoRes = getSchoolLogoDataUrlAsOwner_(logoId);
      if (logoRes && logoRes.success && logoRes.dataUrl) {
        logoDataUrl = logoRes.dataUrl;
      }
    } catch (logoErr) {
      Logger.log('getSchoolSettingsAsOwner_: Ralat membaca dataUrl logo: ' + logoErr.toString());
    }
  }

  return {
    nama_sekolah: sysInfo.nama_sekolah || '',
    emel_sekolah: sysInfo.emel_sekolah || '',
    aras_kelas: String(sysInfo.aras_kelas || '').trim() === 'Tahun' ? 'Tahun' : 'Tingkatan',
    id_logo_sekolah: logoId,
    senarai_sesi: sysInfo.senarai_sesi || [],
    senarai_sesi_str: sysInfo.senarai_sesi_str || '',
    sesi_semasa: sysInfo.sesi_semasa || '',
    peta_sesi: sysInfo.peta_sesi || {},
    id_gdoc_templat_rph: sysInfo.id_gdoc_templat_rph || '',
    id_folder_perkara_rph: sysInfo.id_folder_perkara_rph || '',
    id_folder_foto_guru: sysInfo.id_folder_foto_guru || '',
    master_sheet_id: sysSheetId,
    sheet_sistem_url: sheetSistemUrl,
    gas_url: sysInfo.gas_url || getCurrentGasEditorUrl_(),
    owner_relay_url: sysInfo.owner_relay_url || '',
    webapp_url: sysInfo.webapp_url || '',
    deployment_id: extractDeploymentIdFromUrl_(sysInfo.webapp_url),
    owner_relay_deployment_id: extractDeploymentIdFromUrl_(sysInfo.owner_relay_url),
    versi_sistem: sysInfo.versi_sistem || (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0'),
    github_repo:
      sysInfo.github_repo ||
      (typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH'),
    script_id: extractScriptIdFromGasUrl_(sysInfo.gas_url) || String(ScriptApp.getScriptId() || '').trim(),
    tetapan_tambahan_nizom:
      typeof parseTetapanTambahanNizom_ === 'function' ?
        parseTetapanTambahanNizom_(sysInfo.tetapan_tambahan_nizom)
      : {
          url_perakam_suara: 'https://zaimuddin.github.io/nizom-RPH/perakam/',
          semak_mikrofon_dalaman: false,
          url_webmcp_bridge: 'https://zaimuddin.github.io/nizom-RPH/webmcp/',
          aktifkan_webmcp: false,
        },
    logo_data_url: logoDataUrl,
  };
}

function getSchoolLogoDataUrlAsOwner_(fileId) {
  const sysInfo = loadSystemInfoFromSheet_();
  let configuredId = String(sysInfo.id_logo_sekolah || '').trim();
  if (!configuredId) {
    configuredId = String(PropertiesService.getScriptProperties().getProperty('ID_LOGO_SEKOLAH') || '').trim();
  }

  const requestedId = String(fileId || '').trim();
  const id = requestedId || configuredId;

  if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return { success: false, message: 'ID logo sekolah tidak ditemui atau tidak sah.' };
  }
  if (!configuredId || id !== configuredId) {
    return { success: false, message: 'ID fail bukan logo sekolah yang dikonfigurasi.' };
  }

  try {
    const file = DriveApp.getFileById(id);
    const blob = file.getBlob();
    const mime = String(blob.getContentType() || '').toLowerCase();
    if (!/^image\/(png|jpe?g|gif|webp|bmp)$/i.test(mime)) {
      return { success: false, message: 'Fail logo sekolah mestilah imej raster yang disokong.' };
    }
    if (blob.getBytes().length > 2 * 1024 * 1024) {
      return { success: false, message: 'Saiz logo sekolah melebihi had 2 MB.' };
    }
    const b64 = Utilities.base64Encode(blob.getBytes());
    return {
      success: true,
      fileId: id,
      dataUrl: 'data:' + mime + ';base64,' + b64,
    };
  } catch (e) {
    Logger.log('getSchoolLogoDataUrlAsOwner_ ralat: ' + e.toString());
    return { success: false, message: 'Gagal memproses fail logo sekolah: ' + e.message };
  }
}

function uploadSchoolLogoAsOwner_(payload) {
  const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
  const imageBase64 = String(p.imageBase64 || '').trim();
  const mimeType = String(p.mimeType || 'image/png')
    .trim()
    .toLowerCase();

  if (!imageBase64) {
    return { success: false, message: 'Data imej logo tidak ditemui.' };
  }
  if (!/^image\/(png|jpe?g|gif|webp|bmp)$/i.test(mimeType)) {
    return {
      success: false,
      message: 'Format logo sekolah tidak disokong. Sila gunakan imej PNG, JPEG, GIF, WebP atau BMP.',
    };
  }

  let imageBytes;
  try {
    imageBytes = Utilities.base64Decode(imageBase64);
  } catch (e) {
    return { success: false, message: 'Format data imej tidak sah.' };
  }

  if (!imageBytes || imageBytes.length === 0) {
    return { success: false, message: 'Fail imej kosong.' };
  }
  if (imageBytes.length > 2 * 1024 * 1024) {
    return { success: false, message: 'Saiz fail logo melebihi had maksimum 2 MB.' };
  }

  const props = PropertiesService.getScriptProperties();
  const sysSs = getSystemSpreadsheet_();
  const masterSheetId = sysSs.getId();
  let folder = null;
  try {
    const masterFile = DriveApp.getFileById(masterSheetId);
    const parents = masterFile.getParents();
    if (parents.hasNext()) {
      folder = parents.next();
    }
  } catch (e) {
    Logger.log('uploadSchoolLogoAsOwner_: Gagal mendapatkan folder induk Sheet Sistem: ' + e.toString());
  }

  if (!folder) {
    folder = DriveApp.getRootFolder();
  }

  const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuching', 'yyyyMMdd_HHmmss');
  const extMap = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/bmp': 'bmp',
  };
  const extension = extMap[mimeType] || 'png';
  const fileName = 'logo_sekolah_' + timestamp + '.' + extension;
  const blob = Utilities.newBlob(imageBytes, mimeType, fileName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const fileId = file.getId();

  try {
    const sheet = getTetapanAsasSheet_();
    if (sheet) {
      writeKeyValueSheet_(sheet, { id_logo_sekolah: fileId });
    }
  } catch (e) {
    Logger.log('uploadSchoolLogoAsOwner_: Ralat simpan ke TetapanAsas: ' + e.toString());
  }

  props.setProperty('ID_LOGO_SEKOLAH', fileId);

  try {
    robustCacheInvalidate_(CACHE_KEY_SYSTEM_INFO);
  } catch (e) {}

  let templateId = '';
  try {
    if (typeof wujudkanDocTemplatRPH === 'function') {
      templateId = wujudkanDocTemplatRPH(fileId) || '';
    }
  } catch (templateUpdateErr) {
    Logger.log('uploadSchoolLogoAsOwner_: Ralat menyelaraskan templat doc: ' + templateUpdateErr.toString());
  }

  try {
    const freshSys = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
  } catch (cacheErr) {}

  return {
    success: true,
    fileId: fileId,
    id_gdoc_templat_rph: templateId,
    dataUrl: 'data:' + mimeType + ';base64,' + imageBase64,
    message: 'Logo sekolah berjaya dimuat naik dan disimpan ke sistem.',
  };
}

function getTeacherListAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = p.sesi ? resolveValidSesi_(p.sesi) : getDefaultSesi_();
  const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};

  const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) || {} : {};
  let allSessions = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
  if (targetSesi && allSessions.indexOf(targetSesi) === -1) {
    allSessions = allSessions.concat([targetSesi]);
  }

  const gsMapBySession = {};
  const sessionStatusMap = {};
  allSessions.forEach(sKey => {
    if (sKey === targetSesi) {
      gsMapBySession[sKey] = gsMap;
    } else {
      try {
        gsMapBySession[sKey] = getSessionGsGuruMap_(sKey, false) || {};
      } catch (e) {
        gsMapBySession[sKey] = {};
      }
    }
    try {
      const sInf = typeof getSessionInfo === 'function' ? getSessionInfo(sKey, false) : null;
      sessionStatusMap[sKey] = (sInf && sInf.status_sesi) || 'aktif';
    } catch (e2) {
      sessionStatusMap[sKey] = 'aktif';
    }
  });

  const sheet = getSheetByNameSafe_('SenaraiGuru');
  const data = sheet.getDataRange().getValues();
  const teachers = [];

  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const email = String(r[0] || '')
      .trim()
      .toLowerCase();
    if (!email) continue;
    const gsEntry = gsMap[email] || {};
    const activeSessions = [];
    allSessions.forEach(sKey => {
      const entry = (gsMapBySession[sKey] && gsMapBySession[sKey][email]) || null;
      if (entry && (entry.s || entry.f)) {
        activeSessions.push({
          sesi: sKey,
          status_sesi: sessionStatusMap[sKey] || 'aktif',
          hasSheet: !!entry.s,
          hasFolder: !!entry.f,
          complete: !!(entry.s && entry.f),
          tarikh_tamat_sesi: entry.t || '',
        });
      }
    });

    teachers.push({
      email: email,
      name: r[1] || '',
      panggilan: r[2] || '',
      jawatan: r[3] || '',
      sapaan: r[4] || '',
      id_foto: sanitizePhotoRef(r[5]),
      ia_pengesah_rph: String(r[6]).trim().toLowerCase() === 'ya',
      ia_pentadbir_sekolah: String(r[7]).trim().toLowerCase() === 'ya',
      ia_pengurus_nizom: String(r[8]).trim().toLowerCase() === 'ya',
      ia_pelawat: String(r[9]).trim().toLowerCase() === 'ya',
      tema_ui: normalizeTemaUIKey(r[10]),
      aktif: String(r[11]).trim().toLowerCase() === 'ya',
      tarikh_akhir_aktif: typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[12]) : '',
      gsheet_id: gsEntry.s || '',
      folder_id: gsEntry.f || '',
      gcalendar_id: gsEntry.c || '',
      tarikh_tamat_sesi: gsEntry.t || '',
      inSession: !!(gsEntry.s || gsEntry.f),
      activeSessions: activeSessions,
      sesi: targetSesi,
    });
  }
  return teachers;
}

function sortCutiSets_(list) {
  return (Array.isArray(list) ? list : []).slice().sort((a, b) => {
    const sCmp = String(a?.startDate || '').localeCompare(String(b?.startDate || ''));
    if (sCmp !== 0) return sCmp;
    const eCmp = String(a?.endDate || '').localeCompare(String(b?.endDate || ''));
    if (eCmp !== 0) return eCmp;
    return String(a?.desc || '').localeCompare(String(b?.desc || ''), 'ms');
  });
}

function normalizeStoredCutiSets_(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  rawList.forEach(item => {
    if (!item || typeof item !== 'object') return;
    const sYmd =
      typeof kalendarDateCellToYmd_ === 'function'
        ? kalendarDateCellToYmd_(item.startDate)
        : String(item.startDate || '').trim();
    const eYmd =
      (typeof kalendarDateCellToYmd_ === 'function'
        ? kalendarDateCellToYmd_(item.endDate)
        : String(item.endDate || '').trim()) || sYmd;
    const desc = String(item.desc || '').trim();
    const rYmd = item.repDate
      ? typeof kalendarDateCellToYmd_ === 'function'
        ? kalendarDateCellToYmd_(item.repDate)
        : String(item.repDate || '').trim()
      : '';
    if (!sYmd || !desc) return;
    out.push({
      startDate: sYmd,
      endDate: eYmd >= sYmd ? eYmd : sYmd,
      desc,
      repDate: eYmd === sYmd ? rYmd : '',
    });
  });
  return sortCutiSets_(out);
}

function parseCutiSetsFromKalendarSheet_(sheet) {
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const data = sheet.getRange(2, 3, sheet.getLastRow() - 1, 3).getValues();
  const cutiSets = [];
  const activeByDesc = {};

  for (let i = 0; i < data.length; i++) {
    const d =
      typeof parseKalendarDateCell_ === 'function' ? parseKalendarDateCell_(data[i][0])
      : data[i][0] instanceof Date ? data[i][0]
      : null;
    if (!d) continue;
    const dYmd = formatDateYMD(d);
    const rawDesc = String(data[i][1] || '').trim();
    const repDateObj =
      typeof parseKalendarDateCell_ === 'function' ? parseKalendarDateCell_(data[i][2])
      : data[i][2] instanceof Date ? data[i][2]
      : null;
    const repYmd = repDateObj ? formatDateYMD(repDateObj) : '';

    if (!rawDesc) {
      Object.keys(activeByDesc).forEach(k => {
        cutiSets.push(activeByDesc[k].set);
        delete activeByDesc[k];
      });
      continue;
    }

    // Pecahkan pemisah " | " jika unjuran harian mengandungi cuti bertindih
    const descParts = rawDesc
      .split(/\s*\|\s*/)
      .map(x => x.trim())
      .filter(Boolean);
    const seenToday = new Set();
    const uniqueParts = descParts.filter(part => {
      const key = part.toLowerCase();
      if (seenToday.has(key)) return false;
      seenToday.add(key);
      return true;
    });

    // Tutup mana-mana julat aktif yang tidak hadir pada hari ini
    Object.keys(activeByDesc).forEach(k => {
      if (!seenToday.has(k)) {
        cutiSets.push(activeByDesc[k].set);
        delete activeByDesc[k];
      }
    });

    if (repYmd) {
      // Cuti 1 hari dengan Tarikh Ganti disimpan sebagai rekod berasingan
      uniqueParts.forEach((part, idx) => {
        const key = part.toLowerCase();
        if (activeByDesc[key]) {
          cutiSets.push(activeByDesc[key].set);
          delete activeByDesc[key];
        }
        cutiSets.push({
          startDate: dYmd,
          endDate: dYmd,
          desc: part,
          repDate: idx === 0 ? repYmd : '',
        });
      });
      continue;
    }

    uniqueParts.forEach(part => {
      const key = part.toLowerCase();
      const prev = activeByDesc[key];
      const isConsecutive =
        prev &&
        !prev.set.repDate &&
        Math.round((d.getTime() - prev.lastDateObj.getTime()) / 86400000) === 1;
      if (isConsecutive) {
        prev.set.endDate = dYmd;
        prev.lastDateObj = d;
      } else {
        if (prev) cutiSets.push(prev.set);
        activeByDesc[key] = {
          set: { startDate: dYmd, endDate: dYmd, desc: part, repDate: '' },
          lastDateObj: d,
        };
      }
    });
  }

  Object.keys(activeByDesc).forEach(k => {
    cutiSets.push(activeByDesc[k].set);
  });

  return sortCutiSets_(cutiSets);
}

function getCutiListAsOwner_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());

  // Sumber utama: TetapanSesi.tetapan_tambahan.cuti_sets (mengekalkan julat asal cuti bertindih)
  try {
    const ss = getSessionSpreadsheet_(targetSesi);
    const shTetapan = ss.getSheetByName('TetapanSesi');
    if (shTetapan) {
      const kv = readKeyValueSheet_(shTetapan).map || {};
      const rawExtra = String(kv.tetapan_tambahan || '').trim();
      if (rawExtra && rawExtra.charAt(0) === '{') {
        const extraObj = JSON.parse(rawExtra);
        if (extraObj && typeof extraObj === 'object' && Array.isArray(extraObj.cuti_sets)) {
          return normalizeStoredCutiSets_(extraObj.cuti_sets);
        }
      }
    }
  } catch (extraErr) {
    Logger.log(`getCutiListAsOwner_ amaran baca cuti_sets (${targetSesi}): ${extraErr?.message || extraErr}`);
  }

  // Fallback keserasian ke belakang: bina semula daripada unjuran harian tab KalendarCuti
  const sheet = getSheetByNameSafe_('KalendarCuti', targetSesi);
  return parseCutiSetsFromKalendarSheet_(sheet);
}

function getAISettingsAsOwner_() {
  const props = PropertiesService.getScriptProperties();
  const keysJson = props.getProperty('GEMINI_API_KEYS');
  let keys = [];

  if (keysJson) {
    try {
      keys = JSON.parse(keysJson);
      if (!Array.isArray(keys)) keys = [];
    } catch (e) {
      keys = [];
    }
  }

  // Pastikan Lembaran AIPrompt berformat 4 lajur dan baca gesaan penuh
  let gesaanMap = typeof loadAllAiGesaanConfig_ === 'function' ? loadAllAiGesaanConfig_(true) : {};
  try {
    const sheet = getSheetAIPrompt();
    const rows = sheet.getDataRange().getValues();
    const sheetMap = {};
    for (let i = 1; i < rows.length; i++) {
      const fnName = String(rows[i][0] || '').trim();
      if (!fnName) continue;
      sheetMap[fnName] = {
        gesaanUtama: String(rows[i][2] || ''),
        arahanTambahan: String(rows[i][3] || ''),
      };
    }
    if (typeof mergeGesaanMapWithDefaults_ === 'function') {
      gesaanMap = mergeGesaanMapWithDefaults_(sheetMap);
    }
  } catch (sheetErr) {
    Logger.log('getAISettingsAsOwner_ amaran baca lembaran: ' + sheetErr.toString());
  }

  const defs = typeof AI_DEFAULT_GESAAN_DEFINITIONS_ !== 'undefined' ? AI_DEFAULT_GESAAN_DEFINITIONS_ : [];
  const langMetaList = typeof GEMINI_LIVE_GREETING_LANG_META_ !== 'undefined' ? GEMINI_LIVE_GREETING_LANG_META_ : [];
  const gesaanList = defs.map(def => {
    const current = gesaanMap[def.kod] || {};
    const baseItem = {
      kod: def.kod,
      tajuk: def.tajuk,
      placeholders: def.placeholders || [],
      gesaanUtama:
        current.gesaanUtama && String(current.gesaanUtama).trim() ? current.gesaanUtama : def.gesaanUtamaLalai,
      gesaanUtamaLalai: def.gesaanUtamaLalai,
      arahanTambahan: String(current.arahanTambahan || ''),
    };
    if (def.isMultilingualByLang && def.gesaanUtamaLalaiByLang) {
      const parsedMulti =
        typeof normalizeMultilingualGesaanValue_ === 'function' ?
          normalizeMultilingualGesaanValue_(
            current.gesaanUtamaByLang || current.gesaanUtama,
            def.gesaanUtamaLalaiByLang,
          )
        : {
            byLang: { ...def.gesaanUtamaLalaiByLang },
            rawSerialized: def.gesaanUtamaLalai,
          };
      baseItem.isMultilingualByLang = true;
      baseItem.langMeta = langMetaList;
      baseItem.gesaanUtamaByLang = parsedMulti.byLang;
      baseItem.gesaanUtamaLalaiByLang = { ...def.gesaanUtamaLalaiByLang };
      baseItem.gesaanUtama =
        typeof serializeMultilingualGesaanMap_ === 'function' ?
          serializeMultilingualGesaanMap_(parsedMulti.byLang, def.gesaanUtamaLalaiByLang)
        : parsedMulti.rawSerialized;
    }
    return baseItem;
  });

  const modelsConfig =
    typeof getConfiguredGeminiModels_ === 'function' ? getConfiguredGeminiModels_() : (
      {
        modelRphTeks: 'gemini-flash-lite-latest',
        modelPanitiaDskp: 'gemini-flash-latest',
        modelTranskripsi: 'gemini-3.5-transcribe',
        modelGeminiLive: 'gemini-4-live',
      }
    );
  const modelsCatalog = typeof getGeminiModelsCatalog_ === 'function' ? getGeminiModelsCatalog_() : null;

  const promptGenerate = (gesaanMap.handleGenerateAI && gesaanMap.handleGenerateAI.arahanTambahan) || '';
  const promptTranslate = (gesaanMap.handleTranslateDay && gesaanMap.handleTranslateDay.arahanTambahan) || '';
  const promptMerge = (gesaanMap.handleMergeProcess && gesaanMap.handleMergeProcess.arahanTambahan) || '';
  const promptPanitia = (gesaanMap.panitiaProsesPerkaraJson && gesaanMap.panitiaProsesPerkaraJson.arahanTambahan) || '';

  return {
    apiKeys: keys,
    count: keys.length,
    modelsConfig: modelsConfig,
    modelsCatalog: modelsCatalog,
    gesaanList: gesaanList,
    promptGenerate: promptGenerate,
    promptTranslate: promptTranslate,
    promptMerge: promptMerge,
    promptPanitia: promptPanitia,
  };
}

function updateTeacherAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sibuk mengemaskini maklumat guru. Sila cuba sebentar lagi.');
  }
  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const sheet = getSheetByNameSafe_('SenaraiGuru');
    const data = sheet.getDataRange().getValues();
    const targetEmail = String(p.email || '')
      .trim()
      .toLowerCase();
    if (!targetEmail) throw new Error('Emel guru diperlukan.');

    for (let i = 1; i < data.length; i++) {
      if (
        String(data[i][0] || '')
          .trim()
          .toLowerCase() === targetEmail
      ) {
        const rowIdx = i + 1;
        const curRow = data[i];
        const updatedCols = [
          p.name !== undefined ? String(p.name || '').trim() : curRow[1],
          p.panggilan !== undefined ? String(p.panggilan || '').trim() : curRow[2],
          p.jawatan !== undefined ? String(p.jawatan || '').trim() : curRow[3],
          p.sapaan !== undefined ? String(p.sapaan || '').trim() : curRow[4],
        ];
        if (!updatedCols[0]) throw new Error('Nama guru tidak boleh kosong.');

        let nextPengesah =
          p.ia_pengesah_rph !== undefined ?
            Boolean(p.ia_pengesah_rph)
          : String(curRow[6] || '')
              .trim()
              .toLowerCase() === 'ya';
        let nextPentadbir =
          p.ia_pentadbir_sekolah !== undefined ?
            Boolean(p.ia_pentadbir_sekolah)
          : String(curRow[7] || '')
              .trim()
              .toLowerCase() === 'ya';
        let nextPengurus =
          p.ia_pengurus_nizom !== undefined ?
            Boolean(p.ia_pengurus_nizom)
          : String(curRow[8] || '')
              .trim()
              .toLowerCase() === 'ya';
        let nextPelawat =
          p.ia_pelawat !== undefined ?
            Boolean(p.ia_pelawat)
          : String(curRow[9] || '')
              .trim()
              .toLowerCase() === 'ya';

        // Penguatkuasaan mutual exclusivity ia_pelawat
        if (p.ia_pelawat === true) {
          nextPengesah = false;
          nextPentadbir = false;
          nextPengurus = false;
          nextPelawat = true;
        } else if (p.ia_pengesah_rph === true || p.ia_pentadbir_sekolah === true || p.ia_pengurus_nizom === true) {
          nextPelawat = false;
        } else if (nextPelawat && (nextPengesah || nextPentadbir || nextPengurus)) {
          nextPelawat = false;
        }

        // Halang membuang Pengurus nizom RPH aktif terakhir SEBELUM sebarang penulisan ke Sheet
        const wasPengurus =
          String(curRow[8] || '')
            .trim()
            .toLowerCase() === 'ya';
        if (wasPengurus && !nextPengurus) {
          let otherActivePengurusCount = 0;
          for (let k = 1; k < data.length; k++) {
            if (k === i) continue;
            const kIsPengurus =
              String(data[k][8] || '')
                .trim()
                .toLowerCase() === 'ya';
            const kIsAktif =
              String(data[k][11] || '')
                .trim()
                .toLowerCase() === 'ya';
            if (kIsPengurus && kIsAktif) otherActivePengurusCount++;
          }
          if (otherActivePengurusCount === 0) {
            throw new Error(
              'Sekurang-kurangnya seorang Pengurus Aplikasi (ia_pengurus_nizom) aktif mesti kekal wujud.',
            );
          }
        }

        sheet.getRange(rowIdx, 2, 1, 4).setValues([updatedCols]);

        const roleCols = [
          nextPengesah ? 'ya' : '',
          nextPentadbir ? 'ya' : '',
          nextPengurus ? 'ya' : '',
          nextPelawat ? 'ya' : '',
        ];
        sheet.getRange(rowIdx, 7, 1, 4).setValues([roleCols]);

        try {
          refreshUserInfoCache(targetEmail);
        } catch (cErr) {}

        if (typeof invalidatePantauSessionCaches_ === 'function') {
          try {
            const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : null;
            const list = sysInfo && Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
            list.forEach(sKey => {
              try {
                const sInf = typeof getSessionInfo === 'function' ? getSessionInfo(sKey, false) : null;
                if (!sInf || String(sInf.status_sesi || 'aktif').toLowerCase() !== 'arkib') {
                  invalidatePantauSessionCaches_(sKey);
                }
              } catch (eInv) {}
            });
          } catch (eSys) {}
        }

        return { message: 'Maklumat guru "' + updatedCols[0] + '" berjaya dikemaskini.' };
      }
    }
    throw new Error('Guru tidak dijumpai.');
  } finally {
    lock.releaseLock();
  }
}

function hydrateSesiCacheAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi);
  const baseKey = String(p.cacheKey || CACHE_KEY_CALENDAR_WEEKS).trim();
  const warmAll = p.warmAll !== false;
  const forceRefresh = p.forceRefresh === true;

  const scriptCache = CacheService.getScriptCache();
  const readCachedKey = k => {
    try {
      const fullKey =
        k === CACHE_KEY_SESI_INFO_PREFIX ? CACHE_KEY_SESI_INFO_PREFIX + targetSesi : getSessionCacheKey_(k, targetSesi);
      const raw = scriptCache.get(fullKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (typeof isSessionCacheDataEmpty_ === 'function' && isSessionCacheDataEmpty_(k, parsed)) {
        return null;
      }
      return parsed;
    } catch (e) {
      return null;
    }
  };

  // Laluan pantas: jika pengguna lain baru sahaja memperbaharui cache ini, pulangkan terus tanpa buka Sheet
  if (!forceRefresh && baseKey !== 'ALL') {
    const existingFast = readCachedKey(baseKey);
    if (existingFast !== null) {
      return existingFast;
    }
  }

  let lock = null;
  let hasLock = false;
  try {
    lock = LockService.getScriptLock();
    hasLock = lock.tryLock(4000);
  } catch (lockErr) {
    hasLock = false;
  }

  try {
    // Double-check selepas memperoleh lock (elak kerja bertindih jika beberapa guru masuk sesi sama serentak)
    if (!forceRefresh && baseKey !== 'ALL') {
      const existingAfterLock = readCachedKey(baseKey);
      if (existingAfterLock !== null) {
        return existingAfterLock;
      }
    }

    const results = {};

    // 1. TetapanSesi (perlu di-hydrate dahulu kerana generateCalendarWeeks bergantung pada hari_cuti_minggu)
    if (warmAll || baseKey === CACHE_KEY_SESI_INFO_PREFIX || baseKey === CACHE_KEY_CALENDAR_WEEKS) {
      try {
        const sesiInfo = loadSessionInfoFromSheet_(targetSesi);
        if (sesiInfo) {
          __MEM_SESI_INFO__[targetSesi] = sesiInfo;
          robustCacheSet_(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, sesiInfo, CACHE_TTL_SECONDS);
          results[CACHE_KEY_SESI_INFO_PREFIX] = sesiInfo;
        }
      } catch (siErr) {
        Logger.log('hydrateSesiCacheAsOwner_ amaran TetapanSesi (' + targetSesi + '): ' + siErr.toString());
      }
    }

    // 2. Kalendar minggu penuh (authoritative)
    if (warmAll || baseKey === CACHE_KEY_CALENDAR_WEEKS) {
      try {
        const weeks = generateCalendarWeeks(true, targetSesi) || [];
        if (weeks.length > 0) {
          sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, weeks, CACHE_TTL_SECONDS);
        }
        results[CACHE_KEY_CALENDAR_WEEKS] = weeks;
      } catch (wkErr) {
        Logger.log('hydrateSesiCacheAsOwner_ amaran CalendarWeeks (' + targetSesi + '): ' + wkErr.toString());
        results[CACHE_KEY_CALENDAR_WEEKS] = [];
      }
    }

    // 3. Hari ganti
    if (warmAll || baseKey === CACHE_KEY_REPLACEMENT_DAYS) {
      try {
        const repDays = loadReplacementDaysFromSheet(targetSesi) || [];
        sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi, repDays, CACHE_TTL_SECONDS);
        results[CACHE_KEY_REPLACEMENT_DAYS] = repDays;
      } catch (repErr) {
        Logger.log('hydrateSesiCacheAsOwner_ amaran ReplacementDays (' + targetSesi + '): ' + repErr.toString());
        results[CACHE_KEY_REPLACEMENT_DAYS] = [];
      }
    }

    // 4. Senarai cuti
    if (warmAll || baseKey === CACHE_KEY_CUTI_LIST) {
      try {
        const cutiList = getCutiListAsOwner_(targetSesi) || [];
        sessionCacheSet_(CACHE_KEY_CUTI_LIST, targetSesi, cutiList, CACHE_TTL_SECONDS);
        results[CACHE_KEY_CUTI_LIST] = cutiList;
      } catch (cutiErr) {
        Logger.log('hydrateSesiCacheAsOwner_ amaran CutiList (' + targetSesi + '): ' + cutiErr.toString());
        results[CACHE_KEY_CUTI_LIST] = [];
      }
    }

    // 5. Senarai kelas
    if (warmAll || baseKey === CACHE_KEY_CLASS_LIST) {
      try {
        const classList = loadClassListFromSheet(targetSesi) || [];
        sessionCacheSet_(CACHE_KEY_CLASS_LIST, targetSesi, classList, CACHE_TTL_SECONDS);
        results[CACHE_KEY_CLASS_LIST] = classList;
      } catch (clsErr) {
        Logger.log('hydrateSesiCacheAsOwner_ amaran ClassList (' + targetSesi + '): ' + clsErr.toString());
        results[CACHE_KEY_CLASS_LIST] = [];
      }
    }

    if (baseKey === 'ALL') {
      return results;
    }
    return results[baseKey] !== undefined ? results[baseKey] : null;
  } finally {
    if (hasLock && lock) {
      try {
        lock.releaseLock();
      } catch (relErr) {}
    }
  }
}

function dispatchOwnerRelayOperation_(operation, payload, tokenPayload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const sesi = resolveValidSesi_(p.sesi || (tokenPayload && tokenPayload.sesi) || getDefaultSesi_());
  if (!p.sesi) p.sesi = sesi;

  switch (operation) {
    case 'HYDRATE_SESI_CACHE':
      return { success: true, data: hydrateSesiCacheAsOwner_(p), error: null };
    case 'GENERATE_RPH_DOC':
      return {
        success: true,
        data: createRphDoc(
          p.teacherEmail,
          p.weekLabel,
          p.weekDateRange || '',
          p.teacherName || '',
          p.rphList || [],
          tokenPayload.user,
          sesi,
        ),
        error: null,
      };
    case 'SEND_RPH_EMAIL':
      return {
        success: true,
        data: sendRphEmailAsOwner_(p, tokenPayload.user, sesi),
        error: null,
      };
    case 'CHECK_FILE_EXISTS':
      return {
        success: true,
        data: checkFileExistsAsOwner_(p, tokenPayload.user, sesi),
        error: null,
      };
    case 'PREGENERATE_RPH_DOCS_FOR_WEEK':
      return {
        success: true,
        data: preGenerateRphDocsForWeekAsOwner_(p, tokenPayload.user, sesi),
        error: null,
      };
    case 'SAVE_PROFILE_SELF_SERVICE':
      return {
        success: true,
        data: saveProfilAsOwner_(p, tokenPayload.user),
        error: null,
      };
    case 'UPLOAD_PROFILE_PHOTO_SELF_SERVICE':
      return {
        success: true,
        data: uploadProfilePhotoAsOwner_(p, tokenPayload.user),
        error: null,
      };
    case 'GET_PROFILE_PHOTO_DATA_URL_SELF_SERVICE':
      return {
        success: true,
        data: getProfilePhotoDataUrlAsOwner_(p.fileId, tokenPayload.user),
        error: null,
      };
    case 'UPLOAD_RPH_IMAGE_SELF_SERVICE':
      assertSessionWritable_(sesi);
      return {
        success: true,
        data: uploadRphImageAsOwner_(p, tokenPayload.user, sesi),
        error: null,
      };
    case 'GET_RPH_IMAGE_DATA_URL_SELF_SERVICE':
      return {
        success: true,
        data: getRphImageDataUrlAsOwner_(p.fileId, tokenPayload.user, sesi),
        error: null,
      };
    case 'UPLOAD_RPH_DOC_SELF_SERVICE':
      assertSessionWritable_(sesi);
      return {
        success: true,
        data: uploadRphDocFileAsOwner_(p, tokenPayload.user, sesi),
        error: null,
      };
    case 'DELETE_RPH_DOC_SELF_SERVICE':
      assertSessionWritable_(sesi);
      return {
        success: true,
        data: deleteRphDocFileAsOwner_(p.fileId, tokenPayload.user, sesi),
        error: null,
      };
    case 'CLONE_RPH_IMAGES_TO_SESSION':
      assertSessionWritable_(p.targetSesi || sesi);
      return {
        success: true,
        data: cloneRphImagesToSessionAsOwner_(p, tokenPayload.user),
        error: null,
      };
    case 'GET_TEACHERS_PROFILE_PHOTOS':
      return {
        success: true,
        data: getTeachersProfilePhotosAsOwner_(sesi),
        error: null,
      };
    case 'GET_MY_RPH_SYNC_HASHES':
      return {
        success: true,
        data: getMyRphSyncHashesAsOwner_(tokenPayload.user, sesi),
        error: null,
      };
    case 'SYNC_MY_RPH_WEEK_NOW':
      assertSessionWritable_(sesi);
      return {
        success: true,
        data: syncRphToContainerAsOwner_(
          tokenPayload.user.emel_guru,
          p.weekValue,
          p.startDate,
          p.endDate,
          false,
          sesi,
          p.onlyEntryIds || null,
        ),
        error: null,
      };
    case 'CLASSROOM_GET_STUDENTS_BY_CLASSES':
      return {
        success: true,
        data: getStudentsByClassesAsOwner_(p, tokenPayload.user, sesi),
        error: null,
      };
    case 'GET_PEMANTAUAN_DATA':
      return {
        success: true,
        data: buildPemantauanDataAsOwner_(p.weekValue, p.needWeeksData, p.clientWeeksCount, sesi),
        error: null,
      };
    case 'GET_PEMANTAUAN_CARDS': {
      const cardsRes = buildPemantauanCardsAsOwner_(
        p.weekValue,
        p.clientVersion,
        p.needWeeksData,
        p.clientWeeksCount,
        sesi,
      );
      if (cardsRes && typeof cardsRes === 'object') {
        if (cardsRes.notModified) {
          return { success: true, notModified: true, version: cardsRes.version || null, error: null };
        }
        return {
          success: true,
          notModified: false,
          version: cardsRes.version || null,
          data: cardsRes.data ? cardsRes.data : cardsRes,
          error: null,
        };
      }
      return { success: true, data: cardsRes, error: null };
    }
    case 'GET_PEMANTAUAN_FULL_CONTENT': {
      const fullRes = buildPemantauanFullContentAsOwner_(p.weekValue, p.batchIdx, sesi);
      if (fullRes && typeof fullRes === 'object' && fullRes.data) {
        return { success: true, data: fullRes.data, error: null };
      }
      return { success: true, data: fullRes, error: null };
    }
    case 'GET_PEMANTAUAN_RPH_DETAIL':
      return {
        success: true,
        data: getPemantauanRphDetailAsOwner_(p.rphId, p.weekValue, sesi),
        error: null,
      };
    case 'GET_PEMANTAUAN_STATISTICS':
      return {
        success: true,
        data: buildPemantauanStatisticsAsOwner_(p, sesi),
        error: null,
      };
    case 'SAVE_PANTAU_ONTIME_SETTINGS':
      return {
        success: true,
        data: savePantauOnTimeSettingsAsOwner_(p, sesi),
        error: null,
      };
    case 'VERIFY_RPH':
      return {
        success: true,
        data: verifyRPHAsOwner_(tokenPayload.user.emel_guru, p.rphId, p.shouldVerify, p.skipBackgroundSync, sesi),
        error: null,
      };
    case 'BATCH_VERIFY_RPH':
      return {
        success: true,
        data: batchVerifyRPHAsOwner_(tokenPayload.user.emel_guru, p.batchItems || [], sesi),
        error: null,
      };
    case 'SYNC_VERIFICATION_TO_PRIVATE_SHEET':
      assertSessionWritable_(sesi);
      return {
        success: true,
        data: syncVerificationToPrivateSheetAsOwner_(p.teacherEmail, p.rphList, sesi),
        error: null,
      };
    case 'QUEUE_VERIFICATION_SYNC':
      assertSessionWritable_(sesi);
      return {
        success: true,
        data: directSyncWithQueueFallbackAsOwner_(p.teacherEmail, p.rphList, p.source, sesi),
        error: null,
      };
    case 'GET_SCHOOL_SETTINGS':
    case 'GET_SYSTEM_SETTINGS':
      return { success: true, data: getSchoolSettingsAsOwner_(), error: null };
    case 'GET_SCHOOL_LOGO_DATA_URL':
      return { success: true, data: getSchoolLogoDataUrlAsOwner_(p.fileId), error: null };
    case 'UPLOAD_SCHOOL_LOGO':
      return { success: true, data: uploadSchoolLogoAsOwner_(p), error: null };
    case 'GET_SESI_LIST':
      return { success: true, data: getSesiListAsOwner_(), error: null };
    case 'CREATE_SESI':
      return { success: true, data: createSessionAsOwner_(p), error: null };
    case 'UPDATE_SESI':
      return { success: true, data: updateSessionAsOwner_(p), error: null };
    case 'RENAME_SESI':
      return { success: true, data: renameSessionAsOwner_(p), error: null };
    case 'DELETE_SESI':
      return { success: true, data: deleteSessionAsOwner_(p), error: null };
    case 'SET_SESI_SEMASA':
      return { success: true, data: setSesiSemasaAsOwner_(p), error: null };
    case 'SCAN_SENARAI_GS_GURU':
      return { success: true, data: scanAndSyncSenaraiGSGuruAsOwner_(sesi), error: null };
    case 'SCAN_REPAIR_PETA_SESI':
      return { success: true, data: scanAndRepairPetaSesiAsOwner_(p), error: null };
    case 'GET_TEACHER_LIST':
      return { success: true, data: getTeacherListAsOwner_(p), error: null };
    case 'GET_CUTI_LIST':
      return { success: true, data: getCutiListAsOwner_(sesi), error: null };
    case 'GET_AI_SETTINGS':
      return { success: true, data: getAISettingsAsOwner_(), error: null };
    case 'UPDATE_TEACHER':
      return { success: true, data: updateTeacherAsOwner_(p), error: null };
    case 'SAVE_SCHOOL_INFO':
    case 'SAVE_SYSTEM_INFO':
      return { success: true, data: saveSchoolInfoAsOwner_(p), error: null };
    case 'SAVE_CUTI':
      return { success: true, data: saveCutiAsOwner_(p, sesi), error: null };
    case 'SAVE_AI_SETTINGS':
      return { success: true, data: saveAISettingsAsOwner_(p), error: null };
    case 'FETCH_GEMINI_MODELS':
      return { success: true, data: fetchGeminiModelsCatalogAsOwner_(p), error: null };
    case 'REGISTER_TEACHER':
      return { success: true, data: registerTeacherAsOwner_(p), error: null };
    case 'DELETE_TEACHER':
      return { success: true, data: deleteTeacherAsOwner_(p), error: null };
    case 'DEACTIVATE_TEACHER':
      return { success: true, data: deactivateTeacherAsOwner_(p), error: null };
    case 'REACTIVATE_TEACHER':
      return { success: true, data: reactivateTeacherAsOwner_(p), error: null };
    case 'REMOVE_TEACHER_FROM_SESSION':
      return { success: true, data: removeTeacherFromSessionAsOwner_(p), error: null };
    case 'UPDATE_TEACHER_STATUS_BATCH':
      return { success: true, data: updateTeacherStatusBatchAsOwner_(p), error: null };
    case 'GENERATE_INFRASTRUCTURE_BATCH':
      return { success: true, data: generateInfrastructureBatchAsOwner_(p), error: null };
    case 'AUDIT_SYNC_PERMISSIONS':
      return { success: true, data: auditAndSyncPermissionsAsOwner_(sesi), error: null };
    case 'AUDIT_PRIVATE_SHEETS_SHARING':
      return { success: true, data: auditTeacherPrivateSheetSharingAsOwner_(sesi), error: null };
    case 'MANUAL_SYNC_JADUAL_FOR_TEACHER':
      if (typeof assertSessionWritable_ === 'function') {
        assertSessionWritable_(p.sesi || sesi);
      }
      if (typeof syncTeacherJadualAsOwner_ !== 'function') {
        throw new Error('Fungsi syncTeacherJadualAsOwner_ tidak ditemui dalam deployment owner relay.');
      }
      return { success: true, data: syncTeacherJadualAsOwner_(p), error: null };
    case 'MANUAL_SYNC_RPH_FOR_TEACHER':
      if (typeof assertSessionWritable_ === 'function') {
        assertSessionWritable_(p.sesi || sesi);
      }
      if (typeof syncTeacherRphAsOwner_ !== 'function') {
        throw new Error('Fungsi syncTeacherRphAsOwner_ tidak ditemui dalam deployment owner relay.');
      }
      return { success: true, data: syncTeacherRphAsOwner_(p), error: null };
    case 'MANUAL_SYNC_ALL_JADUAL':
      if (typeof assertSessionWritable_ === 'function') assertSessionWritable_(sesi);
      return { success: true, data: adminManualSyncAllTeachersJadual_(sesi, p), error: null };
    case 'MANUAL_SYNC_ALL_RPH':
      if (typeof assertSessionWritable_ === 'function') assertSessionWritable_(sesi);
      return { success: true, data: adminManualSyncAllTeachersRph_(sesi, p), error: null };
    case 'GET_SCHOOL_ANALYTICS':
      return { success: true, data: computeSchoolSummary_(sesi), error: null };
    case 'RUN_RUNTIME_MAINTENANCE': {
      const maintenanceResult = runOwnerRelayMaintenanceAsAdmin_(p, tokenPayload.user);
      if (!maintenanceResult.success) {
        throw new Error(maintenanceResult.error || 'Penyenggaraan runtime gagal.');
      }
      return { success: true, data: maintenanceResult.data, error: null };
    }
    case 'PANITIA_GET_SUBJECTS':
      return { success: true, data: panitiaGetSubjectsAsOwner_(tokenPayload.user), error: null };
    case 'PANITIA_GET_SUBJECT_DETAILS':
      return { success: true, data: panitiaGetSubjectDetailsAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_CREATE_SUBJECT':
      return { success: true, data: panitiaCreateSubjectAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_RENAME_SUBJECT':
      return { success: true, data: panitiaRenameSubjectAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_DELETE_SUBJECT':
      return { success: true, data: panitiaDeleteSubjectAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_SET_SUBJECT_ACTIVE_STATUS':
      return { success: true, data: panitiaSetSubjectActiveStatusAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_SAVE_FORM_CONFIG':
      return { success: true, data: panitiaSaveFormConfigAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_LIST_PERKARA_FILES':
      return { success: true, data: panitiaListPerkaraFilesAsOwner_(tokenPayload.user), error: null };
    case 'PANITIA_LOAD_PERKARA_JSON':
      return { success: true, data: panitiaLoadPerkaraBundleAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_SAVE_PERKARA_JSON':
      return { success: true, data: panitiaSavePerkaraBundleAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_DELETE_PERKARA_JSON':
      return { success: true, data: panitiaDeletePerkaraJsonAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_UPLOAD_SOURCE_FILE':
      return { success: true, data: panitiaUploadSourceFileAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_DELETE_SOURCE_FILE':
      return { success: true, data: panitiaDeletePerkaraSourceFileAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_PROCESS_SOURCE_FILE':
      return { success: true, data: panitiaProcessPerkaraSourceFileAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_CHECK_SUBJECT_FILES_STATUS':
      return { success: true, data: panitiaCheckSubjectFilesStatusAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_GET_RPT':
      return { success: true, data: panitiaGetRptAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_SAVE_RPT':
      return { success: true, data: panitiaSaveRptAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_COPY_RPT':
      return { success: true, data: panitiaCopyRptFromSessionAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_GET_PBD_ANALISIS':
      return { success: true, data: panitiaGetPbdAnalysisAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_GET_RPH_ANALISIS':
      return { success: true, data: panitiaGetRphAnalysisAsOwner_(p, tokenPayload.user), error: null };
    case 'PANITIA_SAVE_RPH_ANALISIS_CONFIG':
      return { success: true, data: panitiaSaveRphAnalisisConfigAsOwner_(p, tokenPayload.user), error: null };
    case 'GET_TEACHER_RPH_CONTEXT':
      return { success: true, data: getTeacherRphContextAsOwner_(p, tokenPayload.user), error: null };
    case 'GET_KELAS_MURID_DATA':
      return { success: true, data: getKelasMuridDataAsOwner_(p), error: null };
    case 'GET_KELAS_MURID_MAP_FOR_PBD':
      return { success: true, data: getKelasMuridMapAsOwner_(p), error: null };
    case 'GET_KELAS_MURID_WITH_GENDER_MAP':
      return { success: true, data: getKelasMuridWithGenderMapAsOwner_(p), error: null };
    case 'KEHADIRAN_SYNC_RECORDS_TO_SESSION':
      return { success: true, data: syncKehadiranRecordsToSessionAsOwner_(p, tokenPayload.user), error: null };
    case 'KEHADIRAN_DELETE_RECORD_IN_SESSION':
      return { success: true, data: deleteKehadiranRecordInSessionAsOwner_(p, tokenPayload.user), error: null };
    case 'KEHADIRAN_GET_DASHBOARD_DATA':
      return { success: true, data: getKehadiranDashboardDataAsOwner_(p, tokenPayload.user), error: null };
    case 'KEHADIRAN_GET_CARD_SUMMARY':
      return { success: true, data: getKehadiranCardSummaryAsOwner_(p, tokenPayload.user), error: null };
    case 'KEHADIRAN_GET_JADUAL_KELAS':
      return { success: true, data: getJadualKehadiranKelasAsOwner_(p, tokenPayload.user), error: null };
    case 'KEHADIRAN_SET_MUKTAMAD':
      return { success: true, data: setKehadiranMuktamadAsOwner_(p, tokenPayload.user), error: null };
    case 'GET_STUDENT_EMAIL_MAP':
      return { success: true, data: getStudentEmailMapAsOwner_(p), error: null };
    case 'EMEL_LAPORAN_GET_QUOTA_INFO':
      return { success: true, data: getEmelLaporanQuotaInfoAsOwner_(p), error: null };
    case 'EMEL_LAPORAN_GET_HISTORY':
      return { success: true, data: getEmelLaporanHistoryAsOwner_(p, tokenPayload.user), error: null };
    case 'EMEL_LAPORAN_ENQUEUE':
      return { success: true, data: enqueueEmelLaporanAsOwner_(p, tokenPayload.user), error: null };
    case 'REKOD_MURID_GET_BOOTSTRAP':
      return { success: true, data: getRekodMuridBootstrapAsOwner_(p, tokenPayload.user), error: null };
    case 'REKOD_MURID_GET_KEHADIRAN':
      return { success: true, data: getRekodMuridKehadiranAsOwner_(p, tokenPayload.user), error: null };
    case 'REKOD_MURID_GET_PBD':
      return { success: true, data: getRekodMuridPbdAsOwner_(p, tokenPayload.user), error: null };
    case 'REKOD_MURID_GET_PELAPORAN':
      return { success: true, data: getRekodMuridPelaporanAsOwner_(p, tokenPayload.user), error: null };
    case 'REKOD_MURID_GET_EMEL_PREVIEW':
      return { success: true, data: getRekodMuridEmelPreviewAsOwner_(p, tokenPayload.user), error: null };
    case 'SAVE_ARAS_KELAS':
      return { success: true, data: saveArasKelasAsOwner_(p), error: null };
    case 'VALIDATE_SESSION_MURID_SHEET':
      return { success: true, data: validateSessionMuridSheetAsOwner_(p), error: null };
    case 'CREATE_SESSION_MURID_SHEET':
      return { success: true, data: createSessionMuridSheetAsOwner_(p), error: null };
    case 'LINK_SESSION_MURID_SHEET':
      return { success: true, data: linkSessionMuridSheetAsOwner_(p), error: null };
    case 'ADD_STUDENTS_BATCH':
      return { success: true, data: addStudentsBatchAsOwner_(p), error: null };
    case 'UPDATE_STUDENT_INFO':
      return { success: true, data: updateStudentInfoAsOwner_(p), error: null };
    case 'DELETE_STUDENT_RECORD':
      return { success: true, data: deleteStudentAsOwner_(p), error: null };
    case 'MOVE_STUDENTS_CLASS':
      return { success: true, data: moveStudentsClassAsOwner_(p), error: null };
    case 'SAVE_CLASS_TEACHER':
      return { success: true, data: saveClassTeacherAsOwner_(p), error: null };
    case 'DELETE_EMPTY_CLASS':
      return { success: true, data: deleteEmptyClassAsOwner_(p), error: null };
    case 'ADMIN_ADD_CLASS':
      return { success: true, data: adminAddClassAsOwner_(p), error: null };
    case 'ADMIN_UPDATE_CLASS':
      return { success: true, data: adminUpdateClassAsOwner_(p), error: null };
    case 'ADMIN_DELETE_CLASS':
      return { success: true, data: deleteEmptyClassAsOwner_(p), error: null };
    case 'BACKUP_GET_CONFIG':
      return { success: true, data: backupGetConfigAsOwner_(p), error: null };
    case 'BACKUP_VALIDATE_FOLDER':
      return { success: true, data: backupValidateFolderAsOwner_(p), error: null };
    case 'BACKUP_SAVE_CONFIG':
      return { success: true, data: backupSaveConfigAsOwner_(p), error: null };
    case 'BACKUP_RUN_NOW':
      return { success: true, data: backupRunNowAsOwner_(p), error: null };
    case 'BACKUP_TOGGLE_TRIGGER':
      return { success: true, data: backupToggleTriggerAsOwner_(p), error: null };
    case 'BACKUP_CLEAR_LOGS':
      return { success: true, data: backupClearLogsAsOwner_(p), error: null };
    case 'BACKUP_LIST_FILES':
      return { success: true, data: backupListFilesAsOwner_(p), error: null };
    case 'BACKUP_INSPECT_FILE':
      return { success: true, data: backupInspectFileAsOwner_(p), error: null };
    case 'BACKUP_RESTORE_FULL_FILE':
      return { success: true, data: backupRestoreFullFileAsOwner_(p), error: null };
    case 'BACKUP_RESTORE_TABS':
      return { success: true, data: backupRestoreTabsAsOwner_(p), error: null };
    case 'BACKUP_AUDIT_PERSONAL_SHEETS':
      return { success: true, data: backupAuditPersonalSheetsAsOwner_(p), error: null };
    case 'BACKUP_RESTORE_PERSONAL_SHEETS':
      return { success: true, data: backupRestorePersonalSheetsAsOwner_(p), error: null };
    case 'GET_WAKTU_PDP_SESI':
      return { success: true, data: getWaktuPdpSesiAsOwner_(p), error: null };
    case 'SAVE_WAKTU_PDP_SESI':
      return { success: true, data: saveWaktuPdpSesiAsOwner_(p), error: null };
    case 'CHECK_WAKTU_PDP_USAGE':
      return { success: true, data: checkWaktuPdpUsageAsOwner_(p), error: null };
    case 'GET_LANGUAGE_PERKARA_CONFIG':
      return { success: true, data: getLanguagePerkaraConfig_(!!p.forceRefresh), error: null };
    case 'GET_LANGUAGE_PERKARA_ADMIN_CONFIG':
      return { success: true, data: getLanguagePerkaraAdminConfigAsOwner_(), error: null };
    case 'SAVE_LANGUAGE_PERKARA_CONFIG':
      return { success: true, data: saveLanguagePerkaraConfigAsOwner_(p), error: null };
    case 'RESET_LANGUAGE_PERKARA_DEFAULTS':
      return { success: true, data: resetLanguagePerkaraDefaultsAsOwner_(), error: null };
    case 'AI_TRANSLATE_PERKARA_CONCEPT':
      return { success: true, data: translatePerkaraConceptAsOwner_(p), error: null };
    case 'CHECK_GITHUB_UPDATE':
      return {
        success: true,
        data:
          typeof semakKemasKiniGitHub_ === 'function' ?
            semakKemasKiniGitHub_(!!p.forceRefresh, false)
          : { error: 'Modul Code_Update.js tidak ditemui.' },
        error: null,
      };
    case 'DISMISS_UPDATE_VERSION':
      return {
        success: true,
        data:
          typeof abaikanVersiKemasKini_ === 'function' ?
            abaikanVersiKemasKini_(p.version || p.versi || '')
          : { dismissed: false },
        error: null,
      };
    case 'CALENDAR_ENSURE_AND_SYNC_TEACHER':
      return { success: true, data: ensureAndSyncTeacherCalendarRelayAsOwner_(p, tokenPayload.user), error: null };
    case 'CALENDAR_SYNC_SINGLE_TEACHER':
      return { success: true, data: syncSingleTeacherCalendarRelayAsOwner_(p, tokenPayload.user), error: null };
    case 'CALENDAR_UNSUBSCRIBE_TEACHER':
      return { success: true, data: unsubscribeTeacherCalendarRelayAsOwner_(p, tokenPayload.user), error: null };
    case 'CALENDAR_GET_ADMIN_STATUS':
      return { success: true, data: getCalendarSyncAdminStatusAsOwner_(p), error: null };
    case 'CALENDAR_TOGGLE_TRIGGERS':
      return { success: true, data: toggleCalendarSyncTriggersAsOwner_(p), error: null };
    case 'CALENDAR_RUN_ALL_NOW':
      return { success: true, data: runCalendarSyncAllNowAsOwner_(p), error: null };
    case 'FORMAT_SHEET_SISTEM':
      return { success: true, data: formatSemuaLembaranSheetSistem_(), error: null };
    case 'FORMAT_SHEET_SESI':
      return { success: true, data: formatSemuaLembaranSheetSesi_(sesi), error: null };
    case 'FORMAT_SHEET_MURID':
      return { success: true, data: formatSemuaLembaranSheetMurid_(sesi), error: null };
    case 'FORMAT_SHEET_PERIBADI_BATCH':
      return { success: true, data: formatSheetPeribadiBatchAsOwner_(p), error: null };
    case 'CLASSROOM_SYNC_RECORDS_TO_SESSION':
      return { success: true, data: syncClassroomRecordsToSessionAsOwner_(p, tokenPayload.user), error: null };
    default:
      throw new Error('Operasi owner relay tidak dikenali: ' + operation);
  }
}

/**
 * Dapatkan jadual dan rekod RPH guru melalui hak Owner.
 * Berfungsi sebagai sandaran selamat jika guru tiada private sheet atau mengalami sekatan kebenaran.
 * @param {object} payload - { teacherEmail, weekValue, startDate, endDate }
 * @param {object} actorUser - Maklumat pengguna yang disahkan
 * @returns {object} { schedules: [...], rphEntries: [...] }
 */
function getTeacherRphContextAsOwner_(payload, actorUser) {
  const targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());
  const targetEmail = String((payload && payload.teacherEmail) || (actorUser && actorUser.emel_guru) || '')
    .trim()
    .toLowerCase();
  if (!targetEmail) {
    throw new Error('Emel guru tidak dibekalkan untuk getTeacherRphContextAsOwner_.');
  }

  if (actorUser) {
    const actorEmail = String(actorUser.emel_guru || '')
      .trim()
      .toLowerCase();
    const isSelf = actorEmail === targetEmail;
    const isPrivileged = !!(actorUser.ia_pentadbir_sekolah || actorUser.ia_pengurus_nizom || actorUser.ia_pengesah_rph);
    if (!isSelf && !isPrivileged) {
      throw new Error('Akses ditolak. Anda tidak dibenarkan membaca konteks guru lain.');
    }
  }

  let filterStartDate = null;
  let filterEndDate = null;
  const parseLocalCtxDate_ = (val, isEnd) => {
    const d =
      typeof parseDateSafe_ === 'function' ? parseDateSafe_(val)
      : val instanceof Date ? new Date(val.getTime())
      : new Date(val);
    if (!d || isNaN(d.getTime())) return null;
    if (isEnd) d.setHours(23, 59, 59, 999);
    else d.setHours(0, 0, 0, 0);
    return d;
  };
  if (payload && payload.startDate) {
    filterStartDate = parseLocalCtxDate_(payload.startDate, false);
  }
  if (payload && payload.endDate) {
    filterEndDate = parseLocalCtxDate_(payload.endDate, true);
  }

  let rawJadual = [];
  try {
    const teacherSheet = getTeacherSheetJadual(targetEmail, targetSesi);
    if (teacherSheet) {
      rawJadual = teacherSheet.getDataRange().getValues().slice(1);
    }
  } catch (jErr) {
    rawJadual = [];
  }

  if (!rawJadual || rawJadual.length === 0) {
    try {
      const containerJadual = getContainerSheetJadual(targetSesi);
      if (containerJadual) {
        rawJadual = containerJadual.getDataRange().getValues().slice(1);
      }
    } catch (cJadErr) {}
  }

  const schedules = (rawJadual || [])
    .filter(r => {
      if (
        String(r[1] || '')
          .trim()
          .toLowerCase() !== targetEmail
      )
        return false;
      if (filterStartDate && filterEndDate) {
        const sStart = parseLocalCtxDate_(r[3], false);
        const sEnd = parseLocalCtxDate_(r[4], true);
        if (sStart && sEnd) {
          return sStart <= filterEndDate && sEnd >= filterStartDate;
        } else if (sStart) {
          return sStart <= filterEndDate;
        } else if (sEnd) {
          return sEnd >= filterStartDate;
        }
      }
      return true;
    })
    .map(r => {
      const sDateObj = parseLocalCtxDate_(r[3], false);
      const eDateObj = parseLocalCtxDate_(r[4], false);
      return {
        id: r[0],
        name: r[2] ? String(r[2]).trim() : '',
        startDate: sDateObj ? formatDateYMD(sDateObj) : String(r[3] || '').trim(),
        endDate: eDateObj ? formatDateYMD(eDateObj) : String(r[4] || '').trim(),
        day: r[5] ? String(r[5]).trim() : '',
        subject: r[6] ? String(r[6]).trim() : '',
        className: r[7] ? String(r[7]).trim() : '',
        time: r[8] ? String(r[8]).trim() : '',
        perkara_rph: r[9] || '',
        id_set_waktu: normalizeIdSetWaktu_(r[10]),
      };
    });

  let rawRPH = [];
  try {
    const teacherRphSheet = getTeacherSheetRPH(targetEmail, targetSesi);
    if (teacherRphSheet) {
      rawRPH = teacherRphSheet.getDataRange().getValues().slice(1);
    }
  } catch (rErr) {
    rawRPH = [];
  }

  if (!rawRPH || rawRPH.length === 0) {
    try {
      const containerRph = getContainerSheetRPH(targetSesi);
      if (containerRph) {
        rawRPH = containerRph.getDataRange().getValues().slice(1);
      }
    } catch (cRphErr) {}
  }

  const rphEntries = (rawRPH || [])
    .filter(r => {
      if (
        String(r[2] || '')
          .trim()
          .toLowerCase() !== targetEmail
      )
        return false;
      if (filterStartDate && filterEndDate) {
        const rDate = parseLocalCtxDate_(r[3], false);
        if (!rDate) return false;
        return rDate >= filterStartDate && rDate <= filterEndDate;
      }
      return true;
    })
    .map(r => {
      return {
        id: r[0],
        id_jadual: r[1],
        tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
        mata_pelajaran: r[4],
        kelas: r[5],
        masa: r[6],
        bahasa: r[7],
        rph: r[8],
        penangguhan: r[9],
        catatan: r[10],
        tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : (r[11] ?? ''),
        verified: Boolean(r[12]),
        emel_pengesah: String(r[13] || ''),
        pbd: r[14] ?? '',
        kehadiran: r[15] ?? '',
      };
    });

  return {
    schedules: schedules,
    rphEntries: rphEntries,
  };
}

/**
 * Pengendali simpan audio sementara ke CacheService dari Web App Perakam Suara luaran
 */
function handleSaveRecordedAudioWebhook_(body) {
  try {
    const sessionId = String(body.sessionId || '').trim();
    const audioBase64 = String(body.audioBase64 || '').trim();
    const mimeType = String(body.mimeType || 'audio/webm').trim();

    if (!sessionId || !/^[A-Za-z0-9_-]{8,128}$/.test(sessionId)) {
      return { success: false, error: 'ID sesi tidak sah atau kosong.' };
    }
    if (!audioBase64) {
      return { success: false, error: 'Data audio base64 kosong.' };
    }

    const cache = CacheService.getScriptCache();
    // Sahkan sesi konteks perakam suara benar-benar wujud (tanpa memaksa nonce supaya kekal serasi perakam-nizomRPH)
    const rawCtxExists =
      typeof readChunkedScriptCache_ === 'function' ?
        readChunkedScriptCache_('vctx', sessionId, false)
      : cache.get(`vctx_${sessionId}`);
    if (!rawCtxExists) {
      return { success: false, error: 'Sesi rakaman tidak sah atau telah tamat tempoh.' };
    }
    let ctxExists = rawCtxExists;
    if (typeof rawCtxExists === 'string') {
      try {
        ctxExists = JSON.parse(rawCtxExists);
      } catch (ctxParseErr) {
        ctxExists = {};
      }
    }
    const chunkSize = 80000; // ~78KB, selamat di bawah had 100KB per item CacheService
    const maxChunks = 60; // ~4.8MB base64 (kurangkan risiko keletihan kuota CacheService)
    const totalChunks = Math.ceil(audioBase64.length / chunkSize);
    if (totalChunks > maxChunks) {
      return { success: false, error: 'Saiz audio melebihi had maksimum sementara pelayan.' };
    }
    const entries = {};

    for (let i = 0; i < totalChunks; i++) {
      const chunk = audioBase64.slice(i * chunkSize, (i + 1) * chunkSize);
      entries[`rec_chunk_${sessionId}_${i}`] = chunk;
    }

    entries[`rec_meta_${sessionId}`] = JSON.stringify({
      totalChunks,
      mimeType,
      ownerEmail:
        ctxExists && typeof ctxExists === 'object' && ctxExists.ownerEmail ?
          String(ctxExists.ownerEmail).trim().toLowerCase()
        : '',
      timestamp: Date.now(),
    });

    // Simpan semua blok ke cache dengan TTL 600 saat (10 minit)
    cache.putAll(entries, 600);

    return {
      success: true,
      message: 'Audio berjaya disimpan sementara di cache pelayan.',
      totalChunks: totalChunks,
    };
  } catch (err) {
    return {
      success: false,
      error: 'Ralat menyimpan audio di cache pelayan: ' + err.message,
    };
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = String(body.action || '').trim();

    // 1. Semak jika ini adalah ping ujian Owner Relay atau webhook perakam suara / Gemini 4 Live luaran
    if (action === 'ping_owner_relay') {
      return ContentService.createTextOutput(
        JSON.stringify({
          success: true,
          pong: true,
          mode: 'OWNER_RELAY',
          version: typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0',
          checkedAt: new Date().toISOString(),
        }),
      ).setMimeType(ContentService.MimeType.JSON);
    }
    if (action === 'save_recorded_audio') {
      const saveResult = handleSaveRecordedAudioWebhook_(body);
      return ContentService.createTextOutput(JSON.stringify(saveResult)).setMimeType(ContentService.MimeType.JSON);
    }
    if (action === 'get_voice_session_context') {
      const ctxResult = handleGetVoiceSessionContextWebhook_(body);
      return ContentService.createTextOutput(JSON.stringify(ctxResult)).setMimeType(ContentService.MimeType.JSON);
    }
    if (action === 'create_live_token') {
      const tokenResult = handleCreateLiveTokenWebhook_(body);
      return ContentService.createTextOutput(JSON.stringify(tokenResult)).setMimeType(ContentService.MimeType.JSON);
    }
    if (action === 'save_live_transcript') {
      const liveResult = handleSaveLiveTranscriptWebhook_(body);
      return ContentService.createTextOutput(JSON.stringify(liveResult)).setMimeType(ContentService.MimeType.JSON);
    }

    // 2. Jika bukan webhook perakam, proses sebagai operasi owner relay standard
    const operation = String(body.operation || '').trim();
    const tokenPayload = consumeOwnerRelayToken_(body.token, operation);
    if (tokenPayload && tokenPayload.replayed) {
      return ContentService.createTextOutput(String(tokenPayload.cachedResultJson)).setMimeType(
        ContentService.MimeType.JSON,
      );
    }
    __IN_OWNER_RELAY_EXEC__ = true;
    let result;
    try {
      result = dispatchOwnerRelayOperation_(operation, body.payload || {}, tokenPayload);
    } finally {
      __IN_OWNER_RELAY_EXEC__ = false;
    }
    try {
      const resultJson = JSON.stringify(result);
      if (getUtf8BytesLength_(resultJson) < 8000) {
        const tokenKey = OWNER_RELAY_TOKEN_PREFIX + String(body.token || '').trim();
        const persisted = {
          ...tokenPayload,
          consumed: true,
          consumedAt: Date.now(),
          cachedResultJson: resultJson,
        };
        CacheService.getScriptCache().put(tokenKey, JSON.stringify(persisted), 30);
      }
    } catch (cacheResultErr) {
      logOwnerRelayEvent_('WARN', 'Gagal menyimpan hasil ulang main owner relay', {
        operation: operation,
        error: cacheResultErr.toString(),
      });
    }
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(
      JSON.stringify({ success: false, data: null, error: 'Permintaan doPost gagal: ' + error.message }),
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
