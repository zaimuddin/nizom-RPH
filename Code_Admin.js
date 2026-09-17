/**
 * Kod Pelayan untuk relay owner Web App.
 * Menguruskan token sementara, URL deployment owner,
 * dan dispatcher mutasi ke Sheet Utama menggunakan akaun owner.
 */

var OWNER_RELAY_URL_PROP = 'OWNER_RELAY_WEBAPP_URL';
var OWNER_RELAY_URL_CACHE_KEY = 'owner_relay_webapp_url';
var OWNER_RELAY_TOKEN_PREFIX = 'owner_relay_token_';
var OWNER_RELAY_TOKEN_TTL_SECONDS = 300;
var OWNER_RELAY_DEBUG_PROP = 'OWNER_RELAY_DEBUG';
var UI_WEBAPP_DEPLOYMENT_ID_PROP = 'UI_WEBAPP_DEPLOYMENT_ID';
var UI_WEBAPP_URL_PROP = 'UI_WEBAPP_URL';
var OWNER_RELAY_VERIFY_QUEUE_PREFIX = 'QUEUE_VERIFYSYNC_';
var OWNER_RELAY_EXPECTED_ACCESS = 'ANYONE_ANONYMOUS';
var OWNER_RELAY_EXPECTED_EXECUTE_AS = 'USER_DEPLOYING';

function runSetupOwnerRelayDeployment() {
  var result = runRegisterOwnerRelayDeploymentFromSheetAsAdmin();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runRegisterOwnerRelayDeploymentFromSheetAsAdmin() {
  var result = setupOwnerRelayDeploymentAuto();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runSetupOwnerRelayDeploymentAuto() {
  var result = setupOwnerRelayDeploymentAuto();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runSetupUiAccessDeployment() {
  var result = setupUiAccessDeployment();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runInstallOrUpdateNizomRph() {
  var result = installOrUpdateNizomRph_({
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

    var result = refreshAllCaches();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat refresh semua cache sistem: ' + error.message };
  }
}

function runPostRedeployMaintenanceAsAdmin() {
  var result = installOrUpdateNizomRph_({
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

function runAuditTeacherPrivateSheetSharingAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof auditTeacherPrivateSheetSharingAsOwner_ !== 'function') {
      return { success: false, data: null, error: 'auditTeacherPrivateSheetSharingAsOwner_() tidak ditemui.' };
    }

    var result = auditTeacherPrivateSheetSharingAsOwner_();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat audit share Sheet peribadi: ' + error.message };
  }
}

function runEnableOwnerRelayDebugMode() {
  var result = setOwnerRelayDebugModeAsAdmin_(true);
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function runDisableOwnerRelayDebugMode() {
  var result = setOwnerRelayDebugModeAsAdmin_(false);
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

    var result = refreshAllUserCaches();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat refresh semua user cache: ' + error.message };
  }
}

function runSetupQueueSystemCompleteAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof setupQueueSystemComplete !== 'function') {
      return { success: false, data: null, error: 'setupQueueSystemComplete() tidak ditemui.' };
    }

    var result = setupQueueSystemComplete();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat setup queue system: ' + error.message };
  }
}

function runManualProcessAllQueuesAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof manualProcessAllQueues !== 'function') {
      return { success: false, data: null, error: 'manualProcessAllQueues() tidak ditemui.' };
    }

    var result = manualProcessAllQueues();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(result, null, 2));
    }
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat process semua queue: ' + error.message };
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
  var userInfo = userInfoFromToken;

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
  var props = PropertiesService.getScriptProperties();
  var storedId = props.getProperty('MASTER_SHEET_ID');
  if (storedId) {
    return storedId;
  }

  // Fallback: Try active spreadsheet (may fail if no permission)
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    return ss.getId();
  } catch (err) {
    throw new Error('Master sheet tidak dapat diakses. Sila jalankan "Refresh Semua Cache" terlebih dahulu.');
  }
}

/**
 * Get master spreadsheet with permission handling
 * Tries to open by ID first, falls back to active spreadsheet
 */
function getMasterSpreadsheet_() {
  try {
    var id = getMasterSheetId_();
    return SpreadsheetApp.openById(id);
  } catch (openByIdErr) {
    // Try active spreadsheet as fallback
    try {
      return SpreadsheetApp.getActiveSpreadsheet();
    } catch (activeErr) {
      throw new Error(
        'Tidak dapat mengakses master spreadsheet. Ini mungkin bermakna anda atau owner relay deployment bukan pemilik master sheet.',
      );
    }
  }
}

/**
 * Safe sheet getter with error handling
 */
function getSheetByNameSafe_(sheetName) {
  var ss = getMasterSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" tidak dijumpai dalam master spreadsheet.`);
  }
  return sheet;
}

function getOwnerRelayUrl() {
  var cache = CacheService.getScriptCache();

  // LEVEL 1: Try cache (fastest)
  var cachedUrl = cache.get(OWNER_RELAY_URL_CACHE_KEY);
  if (cachedUrl && isValidOwnerRelayExecUrl_(cachedUrl)) {
    return cachedUrl;
  }

  // LEVEL 2: Try ScriptProperties (reliable)
  var propsUrl = String(PropertiesService.getScriptProperties().getProperty(OWNER_RELAY_URL_PROP) || '').trim();
  if (propsUrl && isValidOwnerRelayExecUrl_(propsUrl)) {
    // Warm cache
    cache.put(OWNER_RELAY_URL_CACHE_KEY, propsUrl, 21600);
    return propsUrl;
  }

  // LEVEL 3: Try sheet B15 (fallback recovery)
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MaklumatSekolah');
    if (sheet) {
      var sheetUrl = String(sheet.getRange('B15').getValue() || '').trim();
      if (sheetUrl && isValidOwnerRelayExecUrl_(sheetUrl)) {
        // Restore to properties and cache
        PropertiesService.getScriptProperties().setProperty(OWNER_RELAY_URL_PROP, sheetUrl);
        cache.put(OWNER_RELAY_URL_CACHE_KEY, sheetUrl, 21600);
        logOwnerRelayEvent_('INFO', 'Owner relay URL recovered dari sheet B15', { url: sheetUrl });
        return sheetUrl;
      }
    }
  } catch (sheetReadErr) {
    // Abaikan error - sheet access mungkin gagal untuk web app users
  }

  return '';
}

function getOwnerRelayUrlFromSheet_() {
  try {
    var sheet = getSchoolInfoSheet_();
    return String(sheet.getRange('B15').getValue() || '').trim();
  } catch (error) {
    return '';
  }
}

function isValidOwnerRelayExecUrl_(url) {
  var normalized = String(url || '').trim();
  if (!normalized) {
    return false;
  }

  // Benarkan format umum Apps Script dan format domain organisasi, contoh:
  // https://script.google.com/macros/s/<id>/exec
  // https://script.google.com/a/macros/<domain>/s/<id>/exec
  // https://script.google.com/a/<domain>/macros/s/<id>/exec
  var pattern =
    /^https:\/\/script\.google\.com\/(?:a\/(?:macros\/[A-Za-z0-9.-]+|[A-Za-z0-9.-]+\/macros)\/)?s\/[A-Za-z0-9_-]+\/exec(?:\?.*)?$/;
  return pattern.test(normalized);
}

function persistOwnerRelayUrl_(url) {
  var cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    throw new Error('URL Web App owner tidak sah.');
  }

  if (!isValidOwnerRelayExecUrl_(cleanUrl)) {
    throw new Error(
      'URL owner relay tidak sah. Guna URL /exec deployment production Apps Script yang aktif (termasuk format domain organisasi).',
    );
  }

  if (cleanUrl.indexOf('/dev') !== -1) {
    throw new Error('URL owner relay mesti URL deployment production /exec (bukan /dev).');
  }

  PropertiesService.getScriptProperties().setProperty(OWNER_RELAY_URL_PROP, cleanUrl);
  CacheService.getScriptCache().put(OWNER_RELAY_URL_CACHE_KEY, cleanUrl, 21600);

  return cleanUrl;
}

function persistOwnerRelayUrlToSheet_(url) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MaklumatSekolah');
    if (sheet) {
      // Set label at A15
      sheet.getRange('A15').setValue('Owner Relay URL');
      sheet.getRange('A15').setFontWeight('bold');
      sheet.getRange('A15').setBackground('#f1f5f9');

      // Set URL at B15
      sheet.getRange('B15').setValue(url);
      sheet.getRange('B15').setBackground('#f1f5f9');

      // Try to make it a hyperlink
      try {
        var cellB15 = sheet.getRange('B15');
        cellB15.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(url).setLinkUrl(url).build());
      } catch (linkErr) {
        // If rich text fails, just set plain value
        sheet.getRange('B15').setValue(url);
      }

      logOwnerRelayEvent_('INFO', 'Owner relay URL tersimpan ke MaklumatSekolah B15', { url: url });
      return true;
    }
  } catch (e) {
    logOwnerRelayEvent_('ERROR', 'Gagal simpan URL owner relay ke sheet', { error: e.message, url: url });
  }
  return false;
}

function getSchoolInfoSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet aktif tidak ditemui.');
  }

  var sheet = ss.getSheetByName('MaklumatSekolah');
  if (!sheet) {
    throw new Error('Sheet MaklumatSekolah tidak ditemui.');
  }

  return sheet;
}

function getUiDeploymentStatus_() {
  var schoolSheet = getSchoolInfoSheet_();
  var deploymentId = String(schoolSheet.getRange('B13').getValue() || '').trim();
  var deploymentUrl = String(schoolSheet.getRange('B14').getValue() || '').trim();

  return {
    deploymentId: deploymentId || null,
    url: deploymentUrl || null,
    urlValid: !!(deploymentUrl && isValidOwnerRelayExecUrl_(deploymentUrl)),
    isDevUrl: !!(deploymentUrl && deploymentUrl.indexOf('/dev') !== -1),
    configured: !!deploymentUrl,
  };
}

function registerUiDeploymentFromSheet_() {
  var schoolSheet = getSchoolInfoSheet_();
  var deploymentId = String(schoolSheet.getRange('B13').getValue() || '').trim();
  var deploymentUrl = String(schoolSheet.getRange('B14').getValue() || '').trim();

  if (!deploymentUrl) {
    throw new Error('URL UI Web App tidak ditemui di MaklumatSekolah!B14.');
  }

  if (!isValidOwnerRelayExecUrl_(deploymentUrl)) {
    throw new Error('URL UI Web App di MaklumatSekolah!B14 mesti URL production /exec yang sah.');
  }

  var props = PropertiesService.getScriptProperties();
  props.setProperty(UI_WEBAPP_URL_PROP, deploymentUrl);

  if (deploymentId) {
    props.setProperty(UI_WEBAPP_DEPLOYMENT_ID_PROP, deploymentId);
  } else {
    props.deleteProperty(UI_WEBAPP_DEPLOYMENT_ID_PROP);
  }

  return {
    deploymentId: deploymentId || null,
    url: deploymentUrl,
    source: 'MaklumatSekolah!B13:B14',
    message: 'Metadata UI Web App berjaya disegerakkan dari MaklumatSekolah!B13:B14.',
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
    var masterSheetId = SpreadsheetApp.getActiveSpreadsheet().getId();
    PropertiesService.getScriptProperties().setProperty('MASTER_SHEET_ID', masterSheetId);
    return {
      masterSheetId: masterSheetId,
      source: 'SpreadsheetApp.getActiveSpreadsheet()',
      message: 'MASTER_SHEET_ID berjaya disimpan.',
    };
  } catch (accessError) {
    var errorMsg = String(accessError && accessError.message ? accessError.message : accessError);

    // Check if this is a permission error
    var isPermissionError =
      errorMsg.indexOf('permission') !== -1 ||
      errorMsg.indexOf('Do not have permission') !== -1 ||
      errorMsg.indexOf('requested document') !== -1;

    if (isPermissionError) {
      // Try to get stored ID from Properties (fallback for owner relay context)
      var storedId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
      if (storedId) {
        logOwnerRelayEvent_('WARN', 'Master sheet access denied in owner relay context, using stored ID', {
          storedId: storedId,
          error: errorMsg,
        });
        return {
          masterSheetId: storedId,
          source: 'PropertiesService fallback (owner relay permission denied)',
          message: 'MASTER_SHEET_ID dari stored fallback (owner relay context permission issue).',
        };
      }

      // No stored ID - this is a critical error for owner relay
      throw new Error(
        'CRITICAL: Master sheet access denied in owner relay context. ' +
          'Ensure the owner relay deployment has access to the master spreadsheet. ' +
          'Error: ' +
          errorMsg,
      );
    }

    // Other errors
    throw new Error('Gagal akses master spreadsheet: ' + errorMsg);
  }
}

function setupUiAccessDeployment(optionsJson, userInfoFromToken) {
  try {
    ensurePengurusNizomAccess_(userInfoFromToken);
    return {
      success: true,
      data: registerUiDeploymentFromSheet_(),
      error: null,
    };
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Sync metadata UI deployment gagal', {
      error: String(error && error.message ? error.message : error),
    });
    return {
      success: false,
      data: null,
      error: 'Ralat sync metadata UI deployment: ' + error.message,
    };
  }
}

function apiSetupUiAccessDeployment(optionsJson, userInfoFromToken) {
  return setupUiAccessDeployment(optionsJson, userInfoFromToken);
}

function setOwnerRelayDebugModeAsAdmin_(enabled) {
  try {
    ensurePengurusNizomAccess_();
    return setOwnerRelayDebugMode(enabled);
  } catch (error) {
    return {
      success: false,
      data: null,
      error: 'Ralat menetapkan debug mode owner relay: ' + error.message,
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

  var normalizedOptions = options || {};
  var steps = [];

  // CRITICAL: Store master sheet ID first with proper error handling for owner relay context
  // This may fail if owner doesn't have access - wrap with try-catch
  try {
    steps.push({
      step: 'storeMasterSheetId',
      result: { success: true, data: storeMasterSheetId_(), error: null },
    });
  } catch (storeIdError) {
    var errorMsg = String(storeIdError && storeIdError.message ? storeIdError.message : storeIdError);
    logOwnerRelayEvent_('ERROR', 'Failed to store master sheet ID', { error: errorMsg });
    steps.push({
      step: 'storeMasterSheetId',
      result: { success: false, data: null, error: errorMsg },
    });
    // Continue with maintenance even if this fails - other operations might still work
  }

  if (normalizedOptions.syncUiDeployment) {
    var uiSyncResult = setupUiAccessDeployment(null, userInfoFromToken);
    steps.push({ step: 'syncUiDeployment', result: uiSyncResult });
    if (!uiSyncResult.success) {
      throw new Error(uiSyncResult.error || 'Gagal sync metadata UI Web App.');
    }
  }

  if (normalizedOptions.syncOwnerRelay) {
    var ownerRelaySyncResult = setupOwnerRelayDeploymentAuto(null, userInfoFromToken);
    steps.push({ step: 'syncOwnerRelay', result: ownerRelaySyncResult });
    if (!ownerRelaySyncResult.success) {
      throw new Error(ownerRelaySyncResult.error || 'Gagal sync owner relay URL.');
    }
  }

  if (normalizedOptions.refreshCoreCaches) {
    if (typeof refreshAllCaches !== 'function') {
      throw new Error('refreshAllCaches() tidak ditemui.');
    }
    try {
      var allCachesResult = refreshAllCaches();
      // Check if the function itself returned an error (not a thrown exception)
      if (allCachesResult && allCachesResult.success === false) {
        logOwnerRelayEvent_('ERROR', 'refreshAllCaches returned error', { error: allCachesResult.error });
        steps.push({ step: 'refreshAllCaches', result: allCachesResult });
      } else {
        steps.push({ step: 'refreshAllCaches', result: { success: true, data: allCachesResult, error: null } });
      }
    } catch (cacheError) {
      var cachErrorMsg = String(cacheError && cacheError.message ? cacheError.message : cacheError);
      logOwnerRelayEvent_('ERROR', 'refreshAllCaches threw exception', { error: cachErrorMsg });
      steps.push({ step: 'refreshAllCaches', result: { success: false, data: null, error: cachErrorMsg } });
      // Continue with other operations even if this fails
    }
  }

  if (normalizedOptions.refreshUserCaches) {
    if (typeof refreshAllUserCaches !== 'function') {
      throw new Error('refreshAllUserCaches() tidak ditemui.');
    }
    try {
      var userCachesResult = refreshAllUserCaches();
      // Check if the function itself returned an error (not a thrown exception)
      if (userCachesResult && userCachesResult.success === false) {
        logOwnerRelayEvent_('ERROR', 'refreshAllUserCaches returned error', { error: userCachesResult.error });
        steps.push({ step: 'refreshAllUserCaches', result: userCachesResult });
      } else {
        steps.push({ step: 'refreshAllUserCaches', result: { success: true, data: userCachesResult, error: null } });
      }
    } catch (userCacheError) {
      var userCacheErrorMsg = String(
        userCacheError && userCacheError.message ? userCacheError.message : userCacheError,
      );
      logOwnerRelayEvent_('ERROR', 'refreshAllUserCaches threw exception', { error: userCacheErrorMsg });
      steps.push({ step: 'refreshAllUserCaches', result: { success: false, data: null, error: userCacheErrorMsg } });
      // Continue with other operations even if this fails
    }
  }

  if (normalizedOptions.auditPermissions) {
    if (typeof auditAndSyncPermissionsAsOwner_ !== 'function') {
      throw new Error('auditAndSyncPermissionsAsOwner_() tidak ditemui.');
    }
    var auditResult = auditAndSyncPermissionsAsOwner_();
    steps.push({ step: 'auditAndSyncPermissions', result: { success: true, data: auditResult, error: null } });
  }

  if (normalizedOptions.auditPrivateSheetsSharing) {
    if (typeof auditTeacherPrivateSheetSharingAsOwner_ !== 'function') {
      throw new Error('auditTeacherPrivateSheetSharingAsOwner_() tidak ditemui.');
    }
    var privateSheetsAudit = auditTeacherPrivateSheetSharingAsOwner_();
    steps.push({
      step: 'auditTeacherPrivateSheetSharing',
      result: { success: true, data: privateSheetsAudit, error: null },
    });
  }

  if (normalizedOptions.setupQueueTriggers) {
    if (typeof setupQueueSystemComplete !== 'function') {
      throw new Error('setupQueueSystemComplete() tidak ditemui.');
    }
    var queueSetupResult = setupQueueSystemComplete();
    steps.push({ step: 'setupQueueSystemComplete', result: { success: true, data: queueSetupResult, error: null } });
  }

  if (normalizedOptions.processQueuesAfterSetup) {
    if (typeof manualProcessAllQueues !== 'function') {
      throw new Error('manualProcessAllQueues() tidak ditemui.');
    }
    var processQueuesResult = manualProcessAllQueues();
    steps.push({ step: 'manualProcessAllQueues', result: { success: true, data: processQueuesResult, error: null } });
  }

  var statusResult = apiGetOwnerRelayStatus(userInfoFromToken);
  steps.push({ step: 'apiGetOwnerRelayStatus', result: statusResult });

  // Check if any critical steps failed
  var hasFailure = steps.some(function (step) {
    return (
      step.result &&
      step.result.success === false &&
      ['storeMasterSheetId', 'syncUiDeployment', 'syncOwnerRelay'].indexOf(step.step) !== -1
    );
  });

  var failedSteps = steps.filter(function (step) {
    return step.result && step.result.success === false;
  });

  var message =
    hasFailure ?
      'Penyenggaraan berjaya bagi beberapa operasi, tapi beberapa langkah gagal. Semak detail langkah.'
    : 'Penyenggaraan pasca deploy/manual setup berjaya dijalankan.';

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
          .map(function (s) {
            return s.step;
          })
          .join(', ')
      : null,
  };
}

function installOrUpdateNizomRph_(options) {
  try {
    var normalizedOptions = options || {};
    return runOwnerRelayMaintenanceAsAdmin_({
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
  var options = {};
  if (typeof optionsJson === 'string' && optionsJson.trim()) {
    options = JSON.parse(optionsJson);
  } else if (optionsJson && typeof optionsJson === 'object') {
    options = optionsJson;
  }
  return installOrUpdateNizomRph_(options);
}

function showBackendTaskResult_(title, result) {
  var ui = SpreadsheetApp.getUi();
  var body = JSON.stringify(result, null, 2);
  if (body.length > 4000) {
    body = body.substring(0, 4000) + '\n... (dipendekkan)';
  }
  ui.alert(title, body, ui.ButtonSet.OK);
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
  showBackendTaskResult_('Pasca Redeploy: Sync & Refresh', runPostRedeployMaintenanceAsAdmin());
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
  showBackendTaskResult_('Debug Mode ON', runEnableOwnerRelayDebugMode());
}

function menuDisableOwnerRelayDebugMode() {
  showBackendTaskResult_('Debug Mode OFF', runDisableOwnerRelayDebugMode());
}

function menuRunRefreshAllUserCaches() {
  showBackendTaskResult_('Refresh Semua User Cache', runRefreshAllUserCachesAsAdmin());
}

function menuRunRefreshAllCaches() {
  showBackendTaskResult_('Refresh Semua Cache Sistem', runRefreshAllCachesAsAdmin());
}

function menuRunAuditTeacherPrivateSheetSharing() {
  showBackendTaskResult_('Audit Share Sheet Peribadi Guru', runAuditTeacherPrivateSheetSharingAsAdmin());
}

function menuRunSetupQueueSystemComplete() {
  showBackendTaskResult_('Setup Queue System', runSetupQueueSystemCompleteAsAdmin());
}

function menuRunManualProcessAllQueues() {
  showBackendTaskResult_('Process Semua Queue', runManualProcessAllQueuesAsAdmin());
}

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  try {
    ensurePengurusNizomAccess_();
  } catch (error) {
    showAccessDeniedMenuNotice_();
    return;
  }

  var deploymentMenu = ui
    .createMenu('Deploy Manual')
    .addItem('Daftar URL UI Web App (B13:B14)', 'menuRunRegisterUiDeployment')
    .addItem('Daftar URL Owner Relay (B15)', 'menuRunRegisterOwnerRelayDeployment')
    .addItem('Pasca Redeploy: Sync & Refresh', 'menuRunInstallOrUpdateNizomRph');

  var diagnosticsMenu = ui
    .createMenu('Diagnostics')
    .addItem('Semak Status Owner Relay', 'menuRunOwnerRelayStatusCheck')
    .addSeparator()
    .addItem('Debug Mode ON', 'menuEnableOwnerRelayDebugMode')
    .addItem('Debug Mode OFF', 'menuDisableOwnerRelayDebugMode');

  var operationsMenu = ui
    .createMenu('Operations')
    .addItem('Refresh Semua Cache Sistem', 'menuRunRefreshAllCaches')
    .addItem('Refresh Semua User Cache', 'menuRunRefreshAllUserCaches')
    .addItem('Audit Share Sheet Peribadi Guru', 'menuRunAuditTeacherPrivateSheetSharing')
    .addItem('Setup Queue System', 'menuRunSetupQueueSystemComplete')
    .addItem('Process Semua Queue', 'menuRunManualProcessAllQueues');

  ui.createMenu('nizom RPH Admin')
    .addSubMenu(deploymentMenu)
    .addSubMenu(diagnosticsMenu)
    .addSubMenu(operationsMenu)
    .addToUi();
}

function setupOwnerRelayDeploymentAuto(optionsJson, userInfoFromToken) {
  try {
    ensurePengurusNizomAccess_(userInfoFromToken);
    var ownerRelayUrl = getOwnerRelayUrlFromSheet_();
    if (!ownerRelayUrl) {
      throw new Error('URL owner relay tidak ditemui di MaklumatSekolah!B15.');
    }

    var result = setupOwnerRelayDeployment(ownerRelayUrl);
    if (!result.success) {
      throw new Error(result.error || 'Gagal mendaftarkan owner relay URL dari sheet.');
    }

    return {
      success: true,
      data: result.data,
      error: null,
    };
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Sync owner relay URL manual gagal', {
      error: String(error && error.message ? error.message : error),
    });
    return {
      success: false,
      data: null,
      error: 'Ralat sync owner relay URL manual: ' + error.message,
    };
  }
}

/**
 * Setup function untuk simpan URL deployment owner relay.
 * Jika tiada parameter diberi, fungsi akan cuba guna URL deployment semasa.
 * Nota: Apps Script tidak menyediakan API native yang stabil untuk cipta deployment baru
 * secara terus tanpa konfigurasi Apps Script API tambahan, jadi setup ini memusatkan
 * pendaftaran URL deployment owner yang telah diwujudkan.
 */
function setupOwnerRelayDeployment(ownerRelayUrl) {
  try {
    var resolvedUrl = String(ownerRelayUrl || '').trim();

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
    var auditResult = null;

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
        message: 'URL owner relay berjaya disimpan ke ScriptProperties, ScriptCache, dan MaklumatSekolah!B15.',
      },
      error: null,
    };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat setup owner relay: ' + error.message };
  }
}

function validateOwnerRelayAccess_(userInfo, operation) {
  if (!userInfo || !userInfo.authorized) {
    throw new Error('Akses Ditolak. Pengguna tidak sah.');
  }

  var isPantauAdmin = !!(userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom);
  var isPengurus = !!userInfo.ia_pengurus_nizom;

  switch (operation) {
    case 'GET_PEMANTAUAN_DATA':
    case 'GET_PEMANTAUAN_CARDS':
    case 'GET_PEMANTAUAN_FULL_CONTENT':
    case 'GET_PEMANTAUAN_RPH_DETAIL':
    case 'VERIFY_RPH':
    case 'BATCH_VERIFY_RPH':
    case 'GET_PEMANTAUAN_STATISTICS':
    case 'SYNC_VERIFICATION_TO_PRIVATE_SHEET':
    case 'QUEUE_VERIFICATION_SYNC':
    case 'PREGENERATE_RPH_DOCS_FOR_WEEK':
      if (!isPantauAdmin) {
        throw new Error('Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.');
      }
      break;
    case 'CHECK_FILE_EXISTS':
    case 'GENERATE_RPH_DOC':
    case 'SEND_RPH_EMAIL':
    case 'SAVE_PROFILE_SELF_SERVICE':
    case 'UPLOAD_PROFILE_PHOTO_SELF_SERVICE':
    case 'GET_PROFILE_PHOTO_DATA_URL_SELF_SERVICE':
    case 'UPLOAD_RPH_IMAGE_SELF_SERVICE':
    case 'GET_RPH_IMAGE_DATA_URL_SELF_SERVICE':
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
      // Semua pengguna sah boleh menjana dokumen sendiri.
      // Kebenaran guru-lain akan disemak semula di fungsi domain (dokumen/emel) melalui actor context.
      break;
    case 'PANITIA_RENAME_SUBJECT':
    case 'PANITIA_DELETE_SUBJECT':
      if (!(userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom)) {
        throw new Error('Akses Ditolak. Hanya Pentadbir Sekolah atau Pengurus nizom dibenarkan.');
      }
      break;
    case 'GET_SCHOOL_SETTINGS':
    case 'GET_TEACHER_LIST':
    case 'GET_CUTI_LIST':
    case 'GET_AI_SETTINGS':
    case 'UPDATE_TEACHER':
    case 'SAVE_SCHOOL_INFO':
    case 'SAVE_CUTI':
    case 'SAVE_AI_SETTINGS':
    case 'REGISTER_TEACHER':
    case 'DELETE_TEACHER':
    case 'UPDATE_TEACHER_STATUS_BATCH':
    case 'GENERATE_INFRASTRUCTURE_BATCH':
    case 'AUDIT_SYNC_PERMISSIONS':
    case 'RUN_RUNTIME_MAINTENANCE':
    case 'MANUAL_SYNC_JADUAL_FOR_TEACHER':
    case 'MANUAL_SYNC_RPH_FOR_TEACHER':
      if (!isPengurus) {
        throw new Error('Akses Ditolak. Hanya Pengurus nizom dibenarkan.');
      }
      break;
    default:
      throw new Error('Operasi owner relay tidak dibenarkan: ' + operation);
  }
}

function issueOwnerRelayToken_(userInfo, operation) {
  validateOwnerRelayAccess_(userInfo, operation);

  var ownerRelayUrl = getOwnerRelayUrl();
  if (!ownerRelayUrl) {
    throw new Error(
      'Owner relay belum dikonfigurasi. Daftarkan URL owner relay dari MaklumatSekolah!B15 atau jalankan setupOwnerRelayDeployment(url).',
    );
  }

  var email = String(userInfo.emel_guru || userInfo.email || Session.getActiveUser().getEmail() || '').trim();
  if (!email) {
    throw new Error('Emel pengguna semasa tidak dapat dikenal pasti untuk owner relay.');
  }

  var token = Utilities.getUuid().replace(/-/g, '');
  var tokenPayload = {
    token: token,
    operation: operation,
    issuedAt: new Date().getTime(),
    expiresAt: new Date().getTime() + OWNER_RELAY_TOKEN_TTL_SECONDS * 1000,
    user: {
      authorized: !!userInfo.authorized,
      emel_guru: email,
      ia_pengesah_rph: !!userInfo.ia_pengesah_rph,
      ia_pentadbir_sekolah: !!userInfo.ia_pentadbir_sekolah,
      ia_pengurus_nizom: !!userInfo.ia_pengurus_nizom,
    },
  };

  var tokenKey = OWNER_RELAY_TOKEN_PREFIX + token;
  var tokenJson = JSON.stringify(tokenPayload);

  // FIX (2026-07-09): Store token in BOTH PropertiesService (project-wide, shared across deployments)
  // and CacheService (for backward compatibility and faster access)
  // PropertiesService is guaranteed consistent across both UI and Owner Relay deployments
  try {
    PropertiesService.getScriptProperties().setProperty(tokenKey, tokenJson);
    logOwnerRelayEvent_('INFO', 'Owner relay token stored in Properties', {
      tokenId: token.substring(0, 8),
      operation: operation,
      expiresInSeconds: OWNER_RELAY_TOKEN_TTL_SECONDS,
    });
  } catch (propsErr) {
    logOwnerRelayEvent_('WARN', 'Failed to store token in Properties, using Cache only', {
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
  var cleanToken = String(token || '').trim();
  if (!cleanToken) {
    throw new Error('Token owner relay tidak sah.');
  }

  var tokenKey = OWNER_RELAY_TOKEN_PREFIX + cleanToken;
  var rawPayload = null;

  // FIX (2026-07-09): Try PropertiesService FIRST (project-wide, shared across deployments)
  // This ensures both UI deployment and Owner Relay deployment can access the same token
  try {
    rawPayload = String(PropertiesService.getScriptProperties().getProperty(tokenKey) || '');
    if (rawPayload) {
      logOwnerRelayEvent_('INFO', 'Owner relay token verified from Properties', {
        tokenId: cleanToken.substring(0, 8),
        operation: operation,
      });
    }
  } catch (propsErr) {
    logOwnerRelayEvent_('WARN', 'Properties lookup failed, trying Cache', {
      error: propsErr.toString(),
    });
  }

  // If not in Properties, fallback to Cache (backward compatibility)
  if (!rawPayload) {
    var cache = CacheService.getScriptCache();
    rawPayload = cache.get(tokenKey);
    if (rawPayload) {
      logOwnerRelayEvent_('INFO', 'Owner relay token verified from Cache (fallback)', {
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
    } catch (retryPropsErr) {}
    if (!rawPayload) {
      rawPayload = CacheService.getScriptCache().get(tokenKey);
    }
    if (rawPayload) {
      logOwnerRelayEvent_('INFO', 'Owner relay token verified on retry lookup', {
        tokenId: cleanToken.substring(0, 8),
        operation: operation,
      });
    }
  }

  if (!rawPayload) {
    throw new Error('Token owner relay telah luput atau tidak dijumpai.');
  }

  // Parse and validate token
  var tokenPayload = JSON.parse(String(rawPayload));

  // Check if token has expired
  if (tokenPayload.expiresAt && new Date().getTime() > tokenPayload.expiresAt) {
    // Clean up expired token
    try {
      PropertiesService.getScriptProperties().deleteProperty(tokenKey);
    } catch (e) {}
    CacheService.getScriptCache().remove(tokenKey);
    throw new Error('Token owner relay telah luput atau tidak dijumpai.');
  }

  if (tokenPayload.operation !== operation) {
    throw new Error('Token owner relay tidak sepadan dengan operasi.');
  }

  // Check if token was already consumed within grace window (same operation retry from callOwnerRelayWebApp_)
  if (tokenPayload.consumed) {
    var elapsedSinceConsume = new Date().getTime() - (tokenPayload.consumedAt || 0);
    if (elapsedSinceConsume < 30000) {
      logOwnerRelayEvent_('WARN', 'Owner relay token retry detected within grace window', {
        tokenId: cleanToken.substring(0, 8),
        operation: operation,
        elapsedMs: elapsedSinceConsume,
      });
      validateOwnerRelayAccess_(tokenPayload.user, operation);
      return tokenPayload;
    } else {
      throw new Error('Token owner relay telah digunakan dan telah luput.');
    }
  }

  // Remove from persistent storage (one-time use), but keep in Cache for 30s grace window
  try {
    PropertiesService.getScriptProperties().deleteProperty(tokenKey);
  } catch (e) {}
  try {
    var consumedCopy = JSON.parse(JSON.stringify(tokenPayload));
    consumedCopy.consumed = true;
    consumedCopy.consumedAt = new Date().getTime();
    CacheService.getScriptCache().put(tokenKey, JSON.stringify(consumedCopy), 30);
  } catch (cacheErr) {
    CacheService.getScriptCache().remove(tokenKey);
  }

  validateOwnerRelayAccess_(tokenPayload.user, operation);
  return tokenPayload;
}

function apiGetOwnerRelayBootstrap(operation) {
  try {
    var userInfo = getUserInfoLightweight();
    var bootstrap = issueOwnerRelayToken_(userInfo, String(operation || '').trim());
    return { success: true, data: bootstrap, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat owner relay bootstrap: ' + error.message };
  }
}

function isOwnerRelayDebugEnabled_() {
  var raw = String(PropertiesService.getScriptProperties().getProperty(OWNER_RELAY_DEBUG_PROP) || '').toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on';
}

function setOwnerRelayDebugMode(enabled) {
  var normalized = !!enabled;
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

function apiGetOwnerRelayStatus(userInfoFromToken) {
  try {
    ensurePengurusNizomAccess_(userInfoFromToken);

    var props = PropertiesService.getScriptProperties();
    var cache = CacheService.getScriptCache();

    var cachedUrl = String(cache.get(OWNER_RELAY_URL_CACHE_KEY) || '').trim();
    var propertyUrl = String(props.getProperty(OWNER_RELAY_URL_PROP) || '').trim();

    // Try to get URL from sheet, but fallback if permission denied
    var ownerRelaySheetUrl = '';
    var hasSheetAccessError = false;
    try {
      ownerRelaySheetUrl = getOwnerRelayUrlFromSheet_();
    } catch (sheetError) {
      var errMsg = sheetError.message || sheetError.toString();
      if (
        errMsg.indexOf('permission') !== -1 ||
        errMsg.indexOf('access') !== -1 ||
        errMsg.indexOf('requested') !== -1
      ) {
        hasSheetAccessError = true;
        console.warn('Permission denied accessing master sheet for owner relay URL:', errMsg);
      } else {
        throw sheetError;
      }
    }

    var effectiveUrl = String(getOwnerRelayUrl() || '').trim();
    var debugEnabled = isOwnerRelayDebugEnabled_();

    // Try to get UI deployment status, but fallback if permission denied
    var uiDeploymentStatus = { configured: false, urlValid: false, deploymentId: null, url: null };
    try {
      uiDeploymentStatus = getUiDeploymentStatus_();
    } catch (uiError) {
      var errMsg = uiError.message || uiError.toString();
      if (
        errMsg.indexOf('permission') !== -1 ||
        errMsg.indexOf('access') !== -1 ||
        errMsg.indexOf('requested') !== -1
      ) {
        hasSheetAccessError = true;
        console.warn('Permission denied accessing master sheet for UI deployment status:', errMsg);
      } else {
        throw uiError;
      }
    }

    var masterSheetId = String(props.getProperty('MASTER_SHEET_ID') || '').trim();

    var urlToCheck = effectiveUrl || propertyUrl || cachedUrl || ownerRelaySheetUrl;
    var urlValid = !!(urlToCheck && isValidOwnerRelayExecUrl_(urlToCheck));
    var looksLikeDevUrl = !!(urlToCheck && urlToCheck.indexOf('/dev') !== -1);
    var configured = !!urlToCheck;

    var source = 'none';
    if (cachedUrl) {
      source = 'cache';
    } else if (propertyUrl) {
      source = 'properties';
    } else if (ownerRelaySheetUrl) {
      source = 'sheet';
    }

    var warnings = [];
    if (!configured) {
      warnings.push(
        'URL owner relay belum diset. Isi MaklumatSekolah!B15 dan jalankan sync manual dari menu admin atau Urusnizom.',
      );
    }
    if (configured && !urlValid) {
      warnings.push('URL owner relay tidak mematuhi format /exec Apps Script yang sah.');
    }
    if (looksLikeDevUrl) {
      warnings.push('URL /dev dikesan. Gunakan URL production /exec.');
    }
    if (ownerRelaySheetUrl && propertyUrl && ownerRelaySheetUrl !== propertyUrl) {
      warnings.push(
        'Nilai MaklumatSekolah!B15 dan ScriptProperties tidak sepadan. Jalankan sync manual untuk owner relay.',
      );
    }
    if (!uiDeploymentStatus.configured) {
      warnings.push('URL UI Web App belum diset di MaklumatSekolah!B14.');
    } else if (!uiDeploymentStatus.urlValid) {
      warnings.push('URL UI Web App di MaklumatSekolah!B14 tidak sah.');
    }
    if (!masterSheetId) {
      warnings.push('MASTER_SHEET_ID belum disimpan. Jalankan refresh cache/runtime maintenance selepas redeploy.');
    }
    if (hasSheetAccessError) {
      warnings.push(
        'Akses terbatas: Anda tidak boleh mengakses master spreadsheet. Beberapa pemeriksaan tidak dapat diselesaikan. Hubungi owner master sheet jika anda perlukan akses penuh.',
      );
    }

    return {
      success: true,
      data: {
        configured: configured,
        source: source,
        url: urlToCheck,
        urlValid: urlValid,
        isDevUrl: looksLikeDevUrl,
        cacheHasUrl: !!cachedUrl,
        propertyHasUrl: !!propertyUrl,
        ownerRelaySheetUrl: ownerRelaySheetUrl || null,
        uiDeployment: uiDeploymentStatus,
        debugEnabled: debugEnabled,
        masterSheetIdStored: masterSheetId || null,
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

function runOwnerRelayStatusCheck() {
  var result = apiGetOwnerRelayStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(JSON.stringify(result, null, 2));
  }
  return result;
}

function logOwnerRelayEvent_(level, message, details) {
  if (level !== 'ERROR' && !isOwnerRelayDebugEnabled_()) {
    return;
  }

  var payload = {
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
  var statusCode = response.getResponseCode();
  var responseText = String(response.getContentText() || '').trim();
  var responseData = null;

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
  var cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    return [];
  }

  var urls = [];
  var match = cleanUrl.match(/\/s\/([A-Za-z0-9_-]+)\/exec(?:\?.*)?$/);
  if (match && match[1]) {
    // Canonical URL is less likely to trigger domain login walls for non-owner users.
    urls.push('https://script.google.com/macros/s/' + match[1] + '/exec');
  }

  urls.push(cleanUrl);

  var dedup = {};
  return urls.filter(function (candidate) {
    if (!candidate || dedup[candidate]) {
      return false;
    }
    dedup[candidate] = true;
    return true;
  });
}

function callOwnerRelayWebApp_(url, requestBody, operation) {
  var serializedBody = JSON.stringify(requestBody);
  var fetchUrls = buildOwnerRelayFetchUrls_(url);
  if (!fetchUrls.length) {
    return null;
  }

  var attempts = [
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

  var lastResult = null;
  for (var u = 0; u < fetchUrls.length; u++) {
    var fetchUrl = fetchUrls[u];
    for (var i = 0; i < attempts.length; i++) {
      var attempt = attempts[i];
      var response = UrlFetchApp.fetch(fetchUrl, {
        method: 'post',
        contentType: 'application/json',
        muteHttpExceptions: true,
        followRedirects: true,
        headers: attempt.headers,
        payload: serializedBody,
      });

      var parsed = parseRelayResponseSafe_(response);
      lastResult = {
        attemptName: attempt.name,
        statusCode: parsed.statusCode,
        text: parsed.text,
        data: parsed.data,
        urlUsed: fetchUrl,
      };

      logOwnerRelayEvent_('INFO', 'Owner relay HTTP attempt', {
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
    }
  }

  return lastResult;
}

/**
 * Relay owner operation to owner relay deployment with client-provided user info.
 *
 * FIX (2026-07-05): This function now accepts user info from the client as an optional second parameter.
 * This ensures that when operations requiring specific roles (e.g., 'RUN_RUNTIME_MAINTENANCE' for Pengurus)
 * are called, the function validates using the freshest user data available, not potentially stale cached data.
 *
 * Scenario that was causing the issue:
 * 1. User's role is updated in SenaraiGuru sheet (e.g., promoted to Pengurus)
 * 2. Client (RPH_Urusnizom.html) loads with fresh user data: ia_pengurus_nizom = true
 * 3. Server cache may not have been refreshed yet, or has expired
 * 4. When client calls apiRelayOwnerOperation, server used to get stale cached user info
 * 5. Result: ia_pengurus_nizom = false → validation fails → "Akses Ditolak" error
 *
 * Solution implemented:
 * 1. Client passes USER_DATA (freshly loaded from apiGetUserInfo) as second parameter
 * 2. Server validates this client-provided user info FIRST
 * 3. If invalid or missing, server falls back to cache as before (backward compatible)
 * 4. This ensures operations succeed with fresh user state
 *
 * @param {string} payloadJson - JSON string with { operation, payload }
 * @param {string} userInfoJsonOptional - JSON string with fresh user info from client (optional, new parameter)
 * @returns {object} Standard response { success, data, error }
 */
function apiRelayOwnerOperation(payloadJson, userInfoJsonOptional) {
  try {
    var payload = JSON.parse(String(payloadJson || '{}'));
    var operation = String(payload.operation || '').trim();
    if (!operation) {
      return { success: false, data: null, error: 'Operasi owner relay diperlukan.' };
    }

    // FIX: Accept user info from client as primary source (fresher than cache)
    // Fallback to lightweight cache if client doesn't provide it
    var userInfo = null;
    if (userInfoJsonOptional) {
      try {
        userInfo = JSON.parse(String(userInfoJsonOptional || '{}'));
        // Validate that userInfo has required fields
        if (userInfo && userInfo.authorized && userInfo.emel_guru) {
          logOwnerRelayEvent_('INFO', 'Using client-provided user info', {
            email: userInfo.emel_guru,
            isPengurus: !!userInfo.ia_pengurus_nizom,
          });
        } else {
          userInfo = null;
        }
      } catch (parseErr) {
        logOwnerRelayEvent_('WARN', 'Failed to parse client user info, falling back to cache', {
          error: parseErr.toString(),
        });
        userInfo = null;
      }
    }

    // If client-provided info is invalid or missing, get from cache
    if (!userInfo) {
      userInfo = getUserInfoLightweight();
    }

    var bootstrap = issueOwnerRelayToken_(userInfo, operation);

    var relayRequest = {
      operation: operation,
      token: bootstrap.token,
      payload: payload.payload || {},
    };
    var relayResult = callOwnerRelayWebApp_(bootstrap.url, relayRequest, operation);

    if (!relayResult) {
      logOwnerRelayEvent_('ERROR', 'Owner relay tiada respons', { operation: operation, url: bootstrap.url });
      return { success: false, data: null, error: 'Owner relay tidak memberi respons.' };
    }

    var statusCode = relayResult.statusCode;
    var responseText = String(relayResult.text || '');
    var responseData = relayResult.data;

    if (statusCode === 401 || statusCode === 403) {
      var looksLikeGoogleLogin =
        responseText.indexOf('Web word processing, presentations and spreadsheets') !== -1 ||
        responseText.indexOf('accounts.google.com') !== -1 ||
        responseText.indexOf('<!DOCTYPE html>') === 0;

      logOwnerRelayEvent_('ERROR', 'Owner relay auth ditolak', {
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
            '). Semak deployment owner relay: Execute as = Me (owner), Who has access = Anyone, deployment mesti guna manifest owner relay khas, dan gunakan URL /exec deployment OWNER yang aktif.',
        };
      }

      return {
        success: false,
        data: null,
        error: (responseData && responseData.error) || 'Akses owner relay ditolak. HTTP ' + statusCode,
      };
    }

    if (statusCode < 200 || statusCode >= 300) {
      logOwnerRelayEvent_('ERROR', 'Owner relay HTTP bukan 2xx', {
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
      logOwnerRelayEvent_('ERROR', 'Owner relay respons bukan JSON', {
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
      var errStr = String(responseData.error || '');
      var isTokenError = errStr.indexOf('Token owner relay') !== -1 || errStr.indexOf('Token telah luput') !== -1;
      if (isTokenError && !payload._isTokenRetry) {
        logOwnerRelayEvent_('WARN', 'Auto-retrying relay operation with fresh token', { operation: operation });
        payload._isTokenRetry = true;
        return apiRelayOwnerOperation(JSON.stringify(payload), userInfoJsonOptional);
      }

      logOwnerRelayEvent_('ERROR', 'Owner relay operasi gagal diproses', {
        operation: operation,
        statusCode: statusCode,
        attempt: relayResult.attemptName,
        relayError: responseData.error || null,
      });

      var friendlyError = responseData.error || 'Owner relay gagal memproses operasi.';
      if (isTokenError) {
        friendlyError = 'Sesi pengesahan owner relay telah luput atau tidak sepadan. Sila semak URL Owner Relay di MaklumatSekolah!B15 dan cuba semula.';
      }

      return {
        success: false,
        data: null,
        error: friendlyError,
      };
    }

    return responseData;
  } catch (error) {
    var errorMessage = String(error && error.message ? error.message : error);

    // Check if this is a permission error from spreadsheet access
    var isPermissionError =
      errorMessage.indexOf('permission') !== -1 ||
      errorMessage.indexOf('Do not have permission') !== -1 ||
      errorMessage.indexOf('requested document') !== -1;

    if (isPermissionError) {
      logOwnerRelayEvent_('ERROR', 'Owner relay owner spreadsheet permission denied', {
        error: errorMessage,
        context: 'This typically means the owner relay deployment owner does not have access to the master spreadsheet',
      });
      return {
        success: false,
        data: null,
        error:
          'Akses spreadsheet ditolak dalam owner relay context. Pastikan owner deployment mempunyai akses ke master spreadsheet. Details: ' +
          errorMessage,
      };
    }

    logOwnerRelayEvent_('ERROR', 'Ralat relay owner server-side', {
      error: errorMessage,
    });
    return { success: false, data: null, error: 'Ralat relay owner server-side: ' + errorMessage };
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
 * 1. Try TEACHER_SHEETS_MAP from Script Properties (fast) - populated by refreshAllUserCaches()
 * 2. Fallback to master sheet lookup (slow, cache miss handling)
 *
 * @param {string} teacherEmail - Teacher email to lookup
 * @returns {string|null} Teacher's private sheet ID or null if not found
 */
function getTeacherSheetIdFromMasterAsOwner_(teacherEmail) {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('SYNC: Looking up teacher sheet ID for ' + teacherEmail);
  }

  try {
    var cleanEmail = String(teacherEmail).trim().toLowerCase();

    // STEP 1: Try TEACHER_SHEETS_MAP from Script Properties (FAST - no sheet access needed!)
    try {
      var mapJson = PropertiesService.getScriptProperties().getProperty('TEACHER_SHEETS_MAP');
      if (mapJson) {
        var teacherMap = JSON.parse(mapJson);
        if (teacherMap[cleanEmail]) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('SYNC: Found sheet ID in TEACHER_SHEETS_MAP (Properties): ' + teacherMap[cleanEmail]);
          }
          return teacherMap[cleanEmail];
        }
      }
    } catch (mapErr) {
      Logger.log('SYNC WARNING: Could not parse TEACHER_SHEETS_MAP - ' + mapErr.toString());
    }

    // STEP 2: Fallback - Get master sheet ID and do lookup (SLOW - cache miss handling)
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC: TEACHER_SHEETS_MAP miss, attempting master sheet lookup...');
    }

    var masterSheetId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
    if (!masterSheetId) {
      // Last resort: try to get from active spreadsheet
      try {
        var ss = SpreadsheetApp.getActiveSpreadsheet();
        if (ss) {
          masterSheetId = ss.getId();
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('SYNC: Got master sheet ID from getActiveSpreadsheet: ' + masterSheetId);
          }
        }
      } catch (e) {
        Logger.log('SYNC WARNING: Could not get master sheet ID - ' + e.toString());
      }
    }

    if (!masterSheetId) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('SYNC ERROR: Master sheet ID not found in properties or context');
      }
      return null;
    }

    // Open master sheet and lookup teacher
    var masterSheet = SpreadsheetApp.openById(masterSheetId);
    var senaraiGuru = masterSheet.getSheetByName('SenaraiGuru');
    if (!senaraiGuru) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('SYNC ERROR: SenaraiGuru sheet not found in master sheet');
      }
      return null;
    }

    // Find teacher and extract sheet ID
    var data = senaraiGuru.getDataRange().getValues();

    // SenaraiGuru structure:
    // Column A (index 0) = emel
    // Column M (index 12) = id_gsheet_rph
    for (var i = 1; i < data.length; i++) {
      var rowEmail = String(data[i][0] || '')
        .trim()
        .toLowerCase();
      if (rowEmail === cleanEmail) {
        var sheetId = String(data[i][12] || '').trim();
        if (sheetId) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('SYNC: Found teacher sheet ID in master sheet: ' + sheetId);
          }
          return sheetId;
        }
        break;
      }
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC ERROR: Teacher email not found in SenaraiGuru: ' + teacherEmail);
    }
    return null;
  } catch (error) {
    Logger.log('SYNC ERROR in getTeacherSheetIdFromMasterAsOwner_: ' + error.toString());
    return null;
  }
}

/**
 * OWNER RELAY: Open teacher's private sheet using safe master sheet lookup
 * This function is designed specifically for owner relay operations
 *
 * @param {string} teacherEmail - Teacher email
 * @returns {Sheet|null} Teacher's private RPH sheet or null on error
 */
function getTeacherSheetRPHAsOwner_(teacherEmail) {
  var sheetId = getTeacherSheetIdFromMasterAsOwner_(teacherEmail);
  if (!sheetId) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC ERROR: Could not find sheet ID for teacher ' + teacherEmail);
    }
    return null;
  }

  try {
    var ss = SpreadsheetApp.openById(sheetId);
    var sheet = ss.getSheetByName('RPH');
    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('SYNC ERROR: RPH sheet not found in teacher spreadsheet (ID: ' + sheetId + ')');
      }
      return null;
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC: Successfully opened teacher RPH sheet for ' + teacherEmail);
    }
    return sheet;
  } catch (error) {
    Logger.log('SYNC ERROR: Failed to open teacher sheet - ' + error.toString());
    return null;
  }
}

function getTeacherFolderIdFromMasterAsOwner_(teacherEmail) {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('SYNC: Looking up teacher folder ID for ' + teacherEmail);
  }

  try {
    var cleanEmail = String(teacherEmail || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) {
      return null;
    }

    var masterSheetId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
    if (!masterSheetId) {
      try {
        var activeSheet = SpreadsheetApp.getActiveSpreadsheet();
        if (activeSheet) {
          masterSheetId = activeSheet.getId();
        }
      } catch (sheetIdErr) {}
    }

    if (!masterSheetId) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('SYNC ERROR: Master sheet ID not found for folder lookup');
      }
      return null;
    }

    var masterSheet = SpreadsheetApp.openById(masterSheetId);
    var senaraiGuru = masterSheet.getSheetByName('SenaraiGuru');
    if (!senaraiGuru) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('SYNC ERROR: SenaraiGuru sheet not found for folder lookup');
      }
      return null;
    }

    var data = senaraiGuru.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      var rowEmail = String(data[i][0] || '')
        .trim()
        .toLowerCase();
      if (rowEmail === cleanEmail) {
        var folderId = String(data[i][13] || '').trim();
        if (folderId) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('SYNC: Found teacher folder ID in master sheet: ' + folderId);
          }
          return folderId;
        }
        break;
      }
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC ERROR: Teacher folder not found in SenaraiGuru: ' + teacherEmail);
    }
    return null;
  } catch (error) {
    Logger.log('SYNC ERROR in getTeacherFolderIdFromMasterAsOwner_: ' + error.toString());
    return null;
  }
}

/**
 * OWNER RELAY: Batch verify RPH directly dalam master sheet dengan efficient batch operations
 * Menggunakan kaedah yang sama seperti Queue processing untuk mengelakkan contention/timeout
 *
 * ALGORITHM (inspired by syncVerificationToPrivateSheetAsOwner_):
 * 1. Load master sheet SEKALI
 * 2. Build efficient O(1) lookup map: rphId → {rowNum, teacherEmail, ...}
 * 3. Prepare ALL updates dalam memory
 * 4. Execute semua updates serentak (grouped by teacher untuk optional sync)
 *
 * @param {string} actorEmail - Email pengesah yang melakukan verification
 * @param {array} batchItems - Array of {rphId, shouldVerify} objects
 * @return {object} {
 *   success: boolean,
 *   totalProcessed: number,
 *   batchResults: [{rphId, success, message, verified, synced}, ...],
 *   metrics: {duration_ms, success_rate, failed_count}
 * }
 */
function batchVerifyRPHAsOwner_(actorEmail, batchItems) {
  var startTime = new Date().getTime();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(
      '[BATCH_VERIFY] START: actorEmail=' + actorEmail + ', batchSize=' + (batchItems ? batchItems.length : 0),
    );
  }

  var cleanActorEmail = String(actorEmail || '').trim();
  if (!cleanActorEmail) {
    throw new Error('Emel pengesah tidak sah untuk batch verification.');
  }

  if (!Array.isArray(batchItems) || batchItems.length === 0) {
    return {
      success: true,
      totalProcessed: 0,
      batchResults: [],
      message: 'Tiada RPH untuk disahkan dalam batch.',
      metrics: { duration_ms: 0, success_rate: 'N/A', failed_count: 0 },
    };
  }

  var batchResults = [];
  var successCount = 0;
  var failedCount = 0;
  var syncPayloadByTeacher = {}; // Group updates by teacher for sync

  try {
    // STEP 1: Load master sheet SEKALI
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('[BATCH_VERIFY] Loading master sheet...');
    }
    var sheet = getContainerSheetRPH();
    var masterData = sheet.getDataRange().getValues();
    if (!masterData || masterData.length < 2) {
      throw new Error('Master sheet kosong atau tidak terbaca.');
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('[BATCH_VERIFY] ✓ Master sheet loaded: ' + masterData.length + ' rows');
    }

    // STEP 2: Build efficient lookup map: rphId → {rowNum, teacherEmail, data}
    var masterRPHMap = {};
    var masterRows = masterData.slice(1); // Skip header
    masterRows.forEach(function (row, idx) {
      var rphId = String(row[0] || '').trim();
      if (rphId) {
        masterRPHMap[rphId] = {
          rowNumber: idx + 2, // +1 for header, +1 for 1-based indexing
          teacherEmail: String(row[2] || '').trim(),
          data: row,
        };
      }
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('[BATCH_VERIFY] ✓ Built lookup map: ' + Object.keys(masterRPHMap).length + ' RPH IDs indexed');
    }

    // STEP 3: Prepare ALL updates
    var masterUpdates = []; // Array of {rowNum, rphId, teacherEmail, shouldVerify, verificationDate, verifierEmail}

    batchItems.forEach(function (item) {
      var rphId = String(item.rphId || '').trim();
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

      // Find RPH in master sheet
      if (!masterRPHMap[rphId]) {
        failedCount++;
        batchResults.push({
          rphId: rphId,
          success: false,
          message: 'RPH tidak dijumpai di master sheet',
          verified: false,
          synced: false,
        });
        return;
      }

      var mapEntry = masterRPHMap[rphId];
      var shouldVerify = !!item.shouldVerify;
      var verificationDate = shouldVerify ? new Date() : '';
      var verifierEmail = shouldVerify ? cleanActorEmail : '';

      masterUpdates.push({
        rowNum: mapEntry.rowNumber,
        rphId: rphId,
        teacherEmail: mapEntry.teacherEmail,
        shouldVerify: shouldVerify,
        verificationDate: verificationDate,
        verifierEmail: verifierEmail,
      });

      // Prepare sync payload per teacher
      if (!syncPayloadByTeacher[mapEntry.teacherEmail]) {
        syncPayloadByTeacher[mapEntry.teacherEmail] = [];
      }
      syncPayloadByTeacher[mapEntry.teacherEmail].push({
        id: rphId,
        verified: shouldVerify,
        emel_pengesah: verifierEmail,
      });
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('[BATCH_VERIFY] ✓ Prepared ' + masterUpdates.length + ' updates');
    }

    // STEP 4: Execute ALL master sheet updates (batch operations grouped by range)
    var executedCount = 0;
    for (var i = 0; i < masterUpdates.length; i++) {
      var update = masterUpdates[i];
      try {
        // Kolom M (13): tarikh_pengesahan
        // Kolom N (14): emel_pengesah
        sheet.getRange(update.rowNum, 13).setValue(update.verificationDate);
        sheet.getRange(update.rowNum, 14).setValue(update.verifierEmail);
        executedCount++;

        // Record successful result
        successCount++;
        batchResults.push({
          rphId: update.rphId,
          success: true,
          message: update.shouldVerify ? 'RPH berjaya disahkan' : 'Pengesahan RPH dibatalkan',
          verified: update.shouldVerify,
          verifiedAt: update.shouldVerify ? new Date().toISOString() : '',
          verifierEmail: update.verifierEmail,
          synced: false, // Will update after private sheet sync
        });

        if (DEBUG_LOGS_ENABLED) {
          Logger.log('  • RPH ' + update.rphId + ' - row ' + update.rowNum + ' ✓ (master updated)');
        }
      } catch (execErr) {
        failedCount++;
        batchResults.push({
          rphId: update.rphId,
          success: false,
          message: 'Gagal menyimpan di master sheet: ' + execErr.message,
          verified: false,
          synced: false,
        });
        Logger.log('  • RPH ' + update.rphId + ' - ERROR: ' + execErr.toString());
      }
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('[BATCH_VERIFY] ✓ Executed ' + executedCount + ' master sheet updates');
    }

    // STEP 5: Sync verifications to private sheets (per teacher, batch method)
    var privateSheetSyncResults = {};
    for (var teacherEmail in syncPayloadByTeacher) {
      try {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('[BATCH_VERIFY] Syncing to private sheet for ' + teacherEmail + '...');
        }

        var syncResult = syncVerificationToPrivateSheetAsOwner_(teacherEmail, syncPayloadByTeacher[teacherEmail]);
        privateSheetSyncResults[teacherEmail] = syncResult;

        if (DEBUG_LOGS_ENABLED) {
          Logger.log('[BATCH_VERIFY] ✓ Private sheet sync for ' + teacherEmail + ': ' + syncResult.message);
        }

        // Mark synced items in results
        batchResults.forEach(function (result) {
          if (
            result.success &&
            syncPayloadByTeacher[teacherEmail].some(function (item) {
              return item.id === result.rphId;
            })
          ) {
            result.synced = syncResult.success;
          }
        });
      } catch (syncErr) {
        Logger.log('[BATCH_VERIFY] WARNING: Private sheet sync failed for ' + teacherEmail + ': ' + syncErr.toString());
        privateSheetSyncResults[teacherEmail] = {
          success: false,
          error: syncErr.toString(),
        };
      }
    }

    var elapsedMs = new Date().getTime() - startTime;
    var successRate = ((successCount / batchItems.length) * 100).toFixed(1) + '%';

    if (DEBUG_LOGS_ENABLED) {
      Logger.log(
        '[BATCH_VERIFY] COMPLETE: ' + successCount + ' success, ' + failedCount + ' failed (' + elapsedMs + 'ms)',
      );
    }

    // Kemaskini status ScriptCache bagi semua minggu yang terkesan
    try {
      var allWeeksList = (typeof processCalendarWeeks === 'function') ? processCalendarWeeks(false) || [] : [];
      var affectedWeekVals = {};
      masterUpdates.forEach(function (upd) {
        var rowObj = masterRPHMap[upd.rphId];
        if (rowObj && rowObj.data) {
          var rDate = rowObj.data[3];
          var dObj = rDate instanceof Date ? rDate : new Date(rDate);
          if (!isNaN(dObj.getTime())) {
            dObj.setHours(12, 0, 0, 0);
            var mWeek = allWeeksList.find(function (w) {
              var ws = new Date(w.startDate); ws.setHours(0, 0, 0, 0);
              var we = new Date(w.endDate); we.setHours(23, 59, 59, 999);
              return dObj >= ws && dObj <= we;
            });
            if (mWeek) affectedWeekVals[mWeek.value] = true;
          }
        }
      });

      Object.keys(affectedWeekVals).forEach(function (wVal) {
        if (typeof pantauCacheTouchWeekVersion_ === 'function') {
          pantauCacheTouchWeekVersion_(wVal);
        }
        var sCache = CacheService.getScriptCache();
        sCache.remove('PANTAU_CRD_' + wVal + '_META');
        sCache.remove('PANTAU_STS_' + wVal);
      });
    } catch (bCacheErr) {
      Logger.log('WARNING: Batch verify cache update error: ' + bCacheErr.toString());
    }

    return {
      success: failedCount === 0,
      totalProcessed: batchItems.length,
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
    Logger.log('[BATCH_VERIFY] FATAL ERROR: ' + error.toString());
    var elapsedMs = new Date().getTime() - startTime;
    throw new Error('Batch verification gagal: ' + error.message + ' (selepas ' + elapsedMs + 'ms)');
  }
}

/**
 * OWNER RELAY: Sync verification status dari master sheet ke private sheet guru
 * Profesional implementation dengan batch operations dan comprehensive logging
 * Dipanggil selepas "Sah semua RPH" batch verification
 *
 * @param {string} teacherEmail - Email guru untuk di-sync
 * @param {array} rphList - Array of RPH objects dengan verification status dari master sheet
 * @return {object} { success: boolean, message: string, synced: number, skipped: number, failed: number, metrics: object }
 */
function syncVerificationToPrivateSheetAsOwner_(teacherEmail, rphList) {
  var startTime = new Date().getTime();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(
      'SYNC_VERIFICATION START: teacherEmail=' + teacherEmail + ', rphList size=' + (rphList ? rphList.length : 0),
    );
  }
  logVerificationSyncTrace_('sync_start', {
    teacherEmail: teacherEmail,
    rphListSize: rphList && rphList.length ? rphList.length : 0,
  });

  var cleanEmail = String(teacherEmail || '').trim();
  if (!cleanEmail) {
    throw new Error('Email guru tidak sah untuk sync.');
  }

  if (!Array.isArray(rphList)) {
    throw new Error('RPH list harus berupa array.');
  }

  if (rphList.length === 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC_VERIFICATION: Tiada RPH untuk di-sync');
    }
    return {
      success: true,
      message: 'Tiada RPH untuk di-sync.',
      synced: 0,
      failed: 0,
      skipped: 0,
      metrics: { duration_ms: new Date().getTime() - startTime },
    };
  }

  try {
    // STEP 1: Buka private sheet guru
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC_VERIFICATION: Opening private sheet untuk ' + cleanEmail + '...');
    }
    var privateSheet = getTeacherSheetRPHAsOwner_(cleanEmail);
    if (!privateSheet) {
      logVerificationSyncTrace_('private_sheet_open_failed', {
        teacherEmail: cleanEmail,
      });
      throw new Error('Gagal membuka private sheet RPH untuk guru: ' + cleanEmail);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC_VERIFICATION: ✓ Private sheet opened');
    }
    logVerificationSyncTrace_('private_sheet_opened', {
      teacherEmail: cleanEmail,
      privateSheetName: privateSheet.getName(),
    });

    // STEP 2: Load dan index data dari private sheet
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC_VERIFICATION: Loading private sheet data...');
    }
    var privateData = privateSheet.getDataRange().getValues();
    if (!privateData || privateData.length === 0) {
      throw new Error('Private sheet kosong atau tidak terbaca untuk guru: ' + cleanEmail);
    }

    var privateRows = privateData.slice(1); // Skip header
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC_VERIFICATION: ✓ Loaded ' + privateRows.length + ' rows from private sheet');
    }
    logVerificationSyncTrace_('private_sheet_loaded', {
      teacherEmail: cleanEmail,
      privateRows: privateRows.length,
    });

    // Build efficient lookup map: RPH ID → {rowNumber, ...}
    var privateRPHMap = {};
    privateRows.forEach(function (row, idx) {
      var rphId = String(row[0] || '').trim();
      if (rphId) {
        privateRPHMap[rphId] = {
          rowNumber: idx + 2, // +1 header, +1 1-based
          data: row,
        };
      }
    });
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC_VERIFICATION: ✓ Built ID map with ' + Object.keys(privateRPHMap).length + ' entries');
    }
    logVerificationSyncTrace_('private_id_map_built', {
      teacherEmail: cleanEmail,
      idMapSize: Object.keys(privateRPHMap).length,
    });

    // STEP 3: Prepare batch updates
    var updates = []; // Array of {rowNumber, verification_date, verifier_email, rphId}
    var syncedCount = 0;
    var failedCount = 0;
    var skippedCount = 0;

    rphList.forEach(function (masterRPH) {
      var rphId = String(masterRPH.id || '').trim();

      // Skip empty IDs
      if (!rphId) {
        skippedCount++;
        return;
      }

      // Skip RPH not found in private sheet
      if (!privateRPHMap[rphId]) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('  • RPH ' + rphId + ' - tidak dijumpai di private sheet (skipped)');
        }
        skippedCount++;
        return;
      }

      var rowNum = privateRPHMap[rphId].rowNumber;
      var isVerified = !!masterRPH.verified;
      var verifierEmail = String(masterRPH.emel_pengesah || masterRPH.nama_pengesah || '').trim();

      try {
        // Prepare update data
        var verificationDate = isVerified ? new Date() : '';
        var verifierValue = isVerified ? verifierEmail : '';

        updates.push({
          rowNumber: rowNum,
          verification_date: verificationDate,
          verifier_email: verifierValue,
          rphId: rphId,
        });

        syncedCount++;
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            '  • RPH ' +
              rphId +
              ' - row ' +
              rowNum +
              ' [' +
              (isVerified ? 'VERIFY by ' + verifierEmail : 'UNVERIFY') +
              ']',
          );
        }
      } catch (prepErr) {
        Logger.log('  • RPH ' + rphId + ' - prep error: ' + prepErr.toString());
        failedCount++;
      }
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC_VERIFICATION: Prepared ' + updates.length + ' updates');
    }
    logVerificationSyncTrace_('sync_updates_prepared', {
      teacherEmail: cleanEmail,
      prepared: updates.length,
      skipped: skippedCount,
      failed: failedCount,
    });

    // STEP 4: Execute batch updates (column 13 = tarikh_pengesahan, column 14 = emel_pengesah)
    var executedCount = 0;
    updates.forEach(function (update) {
      try {
        privateSheet.getRange(update.rowNumber, 13).setValue(update.verification_date);
        privateSheet.getRange(update.rowNumber, 14).setValue(update.verifier_email);
        executedCount++;
      } catch (execErr) {
        Logger.log(
          'SYNC_VERIFICATION EXEC ERROR: RPH ' + update.rphId + ' row ' + update.rowNumber + ' - ' + execErr.toString(),
        );
        failedCount++;
      }
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log(
        'SYNC_VERIFICATION: ✓ Executed ' +
          executedCount +
          ' updates (prepared=' +
          updates.length +
          ', failed=' +
          failedCount +
          ')',
      );
    }
    logVerificationSyncTrace_('sync_updates_executed', {
      teacherEmail: cleanEmail,
      executed: executedCount,
      prepared: updates.length,
      failed: failedCount,
    });

    var elapsedMs = new Date().getTime() - startTime;
    var summary =
      'Pengesahan disync ke private sheet: ' +
      syncedCount +
      ' updated, ' +
      skippedCount +
      ' skipped, ' +
      failedCount +
      ' failed';
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SYNC_VERIFICATION COMPLETE: ' + summary + ' (' + elapsedMs + 'ms)');
    }
    logVerificationSyncTrace_('sync_complete', {
      teacherEmail: cleanEmail,
      synced: syncedCount,
      skipped: skippedCount,
      failed: failedCount,
      durationMs: elapsedMs,
    });

    var strictSuccess = failedCount === 0 && syncedCount > 0;

    return {
      success: strictSuccess,
      message: summary,
      synced: syncedCount,
      skipped: skippedCount,
      failed: failedCount,
      metrics: {
        duration_ms: elapsedMs,
        total_rph: rphList.length,
        processed: syncedCount + skippedCount + failedCount,
        success_rate:
          syncedCount + skippedCount > 0 ?
            ((syncedCount / (syncedCount + skippedCount)) * 100).toFixed(1) + '%'
          : 'N/A',
      },
    };
  } catch (error) {
    Logger.log('SYNC_VERIFICATION FAILED: ' + error.toString());
    var elapsedMs = new Date().getTime() - startTime;
    logVerificationSyncTrace_('sync_error', {
      teacherEmail: cleanEmail,
      error: String(error && error.message ? error.message : error),
      durationMs: elapsedMs,
    });
    throw new Error('Gagal sync pengesahan ke private sheet: ' + error.message + ' (selepas ' + elapsedMs + 'ms)');
  }
}

function logVerificationSyncTrace_(stage, details) {
  var payload = {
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
    .map(function (item) {
      return {
        id: String((item && item.id) || '').trim(),
        verified: !!(item && item.verified),
        emel_pengesah: String((item && item.emel_pengesah) || (item && item.nama_pengesah) || '').trim(),
      };
    })
    .filter(function (item) {
      return !!item.id;
    });
}

function queueVerificationSyncAsOwner_(teacherEmail, rphList, sourceLabel) {
  var cleanEmail = String(teacherEmail || '')
    .trim()
    .toLowerCase();
  if (!cleanEmail) {
    throw new Error('Email guru tidak sah untuk queue verification sync.');
  }

  var normalizedRphList = normalizeVerificationSyncPayload_(rphList);
  if (normalizedRphList.length === 0) {
    throw new Error('Tiada RPH sah untuk queue verification sync.');
  }

  var timestamp = new Date().getTime();
  var randomId = Utilities.getUuid().substring(0, 8);
  var queueKey = OWNER_RELAY_VERIFY_QUEUE_PREFIX + timestamp + '_' + randomId;
  var queuePayload = {
    teacherEmail: cleanEmail,
    rphList: normalizedRphList,
    source: String(sourceLabel || 'owner_relay').trim() || 'owner_relay',
    status: 'pending',
    timestamp: timestamp,
    createdAt: new Date(timestamp).toISOString(),
  };

  PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queuePayload));
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(
      'QUEUE_VERIFYSYNC: queued ' + normalizedRphList.length + ' item(s) for ' + cleanEmail + ' key=' + queueKey,
    );
  }
  logVerificationSyncTrace_('queue_enqueued', {
    queueKey: queueKey,
    teacherEmail: cleanEmail,
    totalItems: normalizedRphList.length,
    source: queuePayload.source,
  });

  return {
    queueKey: queueKey,
    teacherEmail: cleanEmail,
    totalItems: normalizedRphList.length,
    createdAt: queuePayload.createdAt,
    message: 'Sync pengesahan telah dimasukkan ke background queue.',
  };
}

function directSyncWithQueueFallbackAsOwner_(teacherEmail, rphList, sourceLabel) {
  var cleanEmail = String(teacherEmail || '')
    .trim()
    .toLowerCase();
  var normalizedRphList = normalizeVerificationSyncPayload_(rphList);

  if (!cleanEmail) {
    throw new Error('Email guru tidak sah untuk sync pengesahan.');
  }

  if (normalizedRphList.length === 0) {
    throw new Error('Tiada RPH sah untuk sync pengesahan.');
  }

  logVerificationSyncTrace_('direct_sync_attempt', {
    teacherEmail: cleanEmail,
    totalItems: normalizedRphList.length,
    source: sourceLabel,
  });

  try {
    var directResult = syncVerificationToPrivateSheetAsOwner_(cleanEmail, normalizedRphList);
    if (directResult.success) {
      return {
        mode: 'direct',
        teacherEmail: cleanEmail,
        source: sourceLabel,
        direct: directResult,
        queue: null,
        message: 'Sync pengesahan direct berjaya.',
      };
    }

    logVerificationSyncTrace_('direct_sync_needs_retry', {
      teacherEmail: cleanEmail,
      source: sourceLabel,
      direct: directResult,
    });

    var queueResult = queueVerificationSyncAsOwner_(cleanEmail, normalizedRphList, sourceLabel || 'direct_retry');
    return {
      mode: 'queued_after_direct_partial',
      teacherEmail: cleanEmail,
      source: sourceLabel,
      direct: directResult,
      queue: queueResult,
      message: 'Sync direct separa/gagal; retry telah dimasukkan ke queue.',
    };
  } catch (error) {
    logVerificationSyncTrace_('direct_sync_exception', {
      teacherEmail: cleanEmail,
      source: sourceLabel,
      error: String(error && error.message ? error.message : error),
    });

    var queuedFallback = queueVerificationSyncAsOwner_(
      cleanEmail,
      normalizedRphList,
      sourceLabel || 'direct_exception',
    );
    return {
      mode: 'queue_fallback',
      teacherEmail: cleanEmail,
      source: sourceLabel,
      direct: {
        success: false,
        error: String(error && error.message ? error.message : error),
      },
      queue: queuedFallback,
      message: 'Sync direct gagal; fallback queue telah dibuat.',
    };
  }
}

function getVerificationSyncQueueEntries_() {
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var queueEntries = [];

  for (var key in allProps) {
    if (key.indexOf(OWNER_RELAY_VERIFY_QUEUE_PREFIX) === 0) {
      try {
        queueEntries.push({ key: key, data: JSON.parse(allProps[key]) });
      } catch (error) {
        Logger.log('QUEUE_VERIFYSYNC parse error for ' + key + ': ' + error.toString());
      }
    }
  }

  queueEntries.sort(function (a, b) {
    return Number((a.data && a.data.timestamp) || 0) - Number((b.data && b.data.timestamp) || 0);
  });

  return queueEntries;
}

function processVerificationSyncQueue_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('QUEUE_VERIFYSYNC: lock unavailable, skip cycle.');
    }
    return {
      type: 'verification_sync',
      totalPending: 0,
      processedCount: 0,
      errorCount: 0,
      skipped: true,
    };
  }

  var result = {
    type: 'verification_sync',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
  };

  try {
    var props = PropertiesService.getScriptProperties();
    var queueEntries = getVerificationSyncQueueEntries_();
    result.totalPending = queueEntries.length;

    queueEntries.forEach(function (entry) {
      try {
        logVerificationSyncTrace_('queue_process_item_start', {
          queueKey: entry.key,
          teacherEmail: entry.data && entry.data.teacherEmail,
          totalItems: entry.data && entry.data.rphList ? entry.data.rphList.length : 0,
        });

        var syncResult = syncVerificationToPrivateSheetAsOwner_(entry.data.teacherEmail, entry.data.rphList);
        if (!syncResult.success) {
          throw new Error(syncResult.message || 'Sync verification queue item tidak berjaya sepenuhnya.');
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
        Logger.log('QUEUE_VERIFYSYNC ERROR for ' + entry.key + ': ' + error.toString());
        logVerificationSyncTrace_('queue_process_item_error', {
          queueKey: entry.key,
          teacherEmail: entry.data && entry.data.teacherEmail,
          error: String(error && error.message ? error.message : error),
        });
      }
    });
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
  if (!teacherEmail) {
    return { error: 'teacherEmail required' };
  }

  var result = {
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
    var sheetId = getTeacherSheetIdFromMasterAsOwner_(teacherEmail);
    result.masterSheetLookup = {
      email: teacherEmail,
      foundSheetId: sheetId || null,
      success: !!sheetId,
    };

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('OWNER RELAY CONTEXT DEBUG:');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  MASTER_SHEET_ID: ' + (result.masterSheetId || 'NOT SET'));
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Current Spreadsheet: ' + result.currentSpreadsheet);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Lookup for ' + teacherEmail + ': ' + (sheetId || 'NOT FOUND'));
    }
  } catch (error) {
    result.error = error.message;
    Logger.log('  ERROR: ' + error.message);
  }

  return result;
}

/**
 * DEBUG: Full setup verification check
 * Validates all critical components for batch verification workflow
 */
function debugCheckSetupComplete() {
  var result = {
    timestamp: new Date().toISOString(),
    checks: {},
  };

  try {
    // Check 1: MASTER_SHEET_ID
    var masterSheetId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
    result.checks.masterSheetId = {
      value: masterSheetId || 'NOT SET',
      status: masterSheetId ? 'OK' : 'MISSING ⚠️',
    };

    // Check 2: Cache system
    var senaraiGuru = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SenaraiGuru');
    var totalTeachers = senaraiGuru ? senaraiGuru.getDataRange().getValues().length - 1 : 0;
    result.checks.senaraiGuru = {
      sheetExists: !!senaraiGuru,
      totalTeachers: totalTeachers,
      status: senaraiGuru ? 'OK' : 'MISSING ⚠️',
    };

    // Check 3: Sample cache contents
    if (totalTeachers > 0) {
      var data = senaraiGuru.getDataRange().getValues();
      var firstTeacher = data[1];
      var email = firstTeacher[0];
      var cacheKey = 'user_info_light_' + email;
      var cached = CacheService.getScriptCache().get(cacheKey);
      result.checks.cacheExample = {
        email: email,
        cached: !!cached,
        status: cached ? 'OK' : 'CACHE MISS ⚠️',
      };
    }

    // Check 4: Owner relay deployment
    var ownerRelayUrl = PropertiesService.getScriptProperties().getProperty('OWNER_RELAY_WEBAPP_URL');
    result.checks.ownerRelay = {
      urlExists: !!ownerRelayUrl,
      status: ownerRelayUrl ? 'OK' : 'MISSING ⚠️',
    };

    result.overallStatus =
      (
        Object.keys(result.checks).every(function (key) {
          return result.checks[key].status.indexOf('OK') === 0;
        })
      ) ?
        'READY ✓'
      : 'INCOMPLETE ⚠️';

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('SETUP VERIFICATION:');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  MASTER_SHEET_ID: ' + result.checks.masterSheetId.status);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  SenaraiGuru: ' + result.checks.senaraiGuru.status + ' (' + totalTeachers + ' teachers)');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Cache System: ' + result.checks.cacheExample.status);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Owner Relay: ' + result.checks.ownerRelay.status);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Overall: ' + result.overallStatus);
    }
  } catch (error) {
    result.error = error.message;
    Logger.log('  ERROR: ' + error.message);
  }

  return result;
}

function getSchoolSettingsAsOwner_() {
  var ss = getMasterSpreadsheet_(); // Use helper with permission error handling
  var sheet = getSheetByNameSafe_('MaklumatSekolah');

  if (!sheet) {
    return {
      nama_sekolah: '',
      emel_sekolah: '',
      tahun_persekolahan: '',
      hari_cuti_minggu: '',
      tarikh_mula_persekolahan: '',
      tarikh_akhir_persekolahan: '',
      id_gsheet_rph: '',
      id_gdrive_folder_rph: '',
      id_gdrive_folder_salinan: '',
      id_gcalendar_rph: '',
      id_gchat_rph: '',
      id_gdoc_templat_rph: '',
    };
  }

  var data = sheet.getRange('B1:B12').getValues();

  return {
    nama_sekolah: data[0][0] || '',
    emel_sekolah: data[1][0] || '',
    tahun_persekolahan: data[2][0] || '',
    hari_cuti_minggu: data[3][0] || '',
    tarikh_mula_persekolahan: formatDateVal(data[4][0]) || '',
    tarikh_akhir_persekolahan: formatDateVal(data[5][0]) || '',
    id_gsheet_rph: data[6][0] || '',
    id_gdrive_folder_rph: data[7][0] || '',
    id_gdrive_folder_salinan: data[8][0] || '',
    id_gcalendar_rph: data[9][0] || '',
    id_gchat_rph: data[10][0] || '',
    id_gdoc_templat_rph: data[11][0] || '',
  };
}

function getTeacherListAsOwner_() {
  var ss = getMasterSpreadsheet_(); // Use helper with permission error handling
  var sheet = getSheetByNameSafe_('SenaraiGuru');
  var data = sheet.getDataRange().getValues();
  var teachers = [];

  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    teachers.push({
      email: r[0],
      name: r[1],
      panggilan: r[2],
      jawatan: r[3],
      sapaan: r[4],
      ia_pengesah_rph: String(r[6]).toLowerCase() === 'ya',
      ia_pentadbir_sekolah: String(r[7]).toLowerCase() === 'ya',
      ia_pengurus_nizom: String(r[8]).toLowerCase() === 'ya',
      aktif: String(r[11]).toLowerCase() === 'ya',
      gsheet_id: r[12],
      folder_id: r[13],
    });
  }
  return teachers;
}

function getCutiListAsOwner_() {
  var sheet = getSheetByNameSafe_('KalendarCuti'); // Use helper with permission error handling
  if (!sheet) return [];

  var data = sheet.getRange('C2:E' + sheet.getLastRow()).getValues();
  var cutiSets = [];
  var currentSet = null;

  for (var i = 0; i < data.length; i++) {
    var d = data[i][0];
    var desc = data[i][1];
    var rep = data[i][2];

    if (d instanceof Date && desc) {
      if (currentSet && currentSet.desc === desc && !currentSet.repDate) {
        currentSet.endDate = formatDateYMD(d);
      } else {
        if (currentSet) cutiSets.push(currentSet);
        currentSet = {
          startDate: formatDateYMD(d),
          endDate: formatDateYMD(d),
          desc: desc,
          repDate: rep instanceof Date ? formatDateYMD(rep) : '',
        };
      }
    } else {
      if (currentSet) {
        cutiSets.push(currentSet);
        currentSet = null;
      }
    }
  }
  if (currentSet) cutiSets.push(currentSet);

  return cutiSets;
}

function getAISettingsAsOwner_() {
  var props = PropertiesService.getScriptProperties();
  var keysJson = props.getProperty('GEMINI_API_KEYS');
  var keys = [];

  if (keysJson) {
    try {
      keys = JSON.parse(keysJson);
      if (!Array.isArray(keys)) keys = [];
    } catch (e) {
      keys = [];
    }
  }

  var promptGenerate = props.getProperty('AI_PROMPT_GENERATE') || '';
  var promptTranslate = props.getProperty('AI_PROMPT_TRANSLATE') || '';
  var promptMerge = props.getProperty('AI_PROMPT_MERGE') || '';

  if (!promptGenerate && !promptTranslate && !promptMerge) {
    try {
      var sheet = getSheetAIPrompt();
      promptGenerate = sheet.getRange('B2').getValue() || '';
      promptTranslate = sheet.getRange('B3').getValue() || '';
      promptMerge = sheet.getRange('B4').getValue() || '';
    } catch (sheetErr) {}
  }

  return {
    apiKeys: keys,
    count: keys.length,
    promptGenerate: promptGenerate,
    promptTranslate: promptTranslate,
    promptMerge: promptMerge,
  };
}

function updateTeacherAsOwner_(payload) {
  var ss = getMasterSpreadsheet_(); // Use helper with permission error handling
  var sheet = getSheetByNameSafe_('SenaraiGuru');
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (data[i][0] == payload.email) {
      var rowIdx = i + 1;
      if (payload.name) sheet.getRange(rowIdx, 2).setValue(payload.name);
      return { message: 'Maklumat dikemaskini.' };
    }
  }
  throw new Error('Guru tidak dijumpai.');
}

function dispatchOwnerRelayOperation_(operation, payload, tokenPayload) {
  switch (operation) {
    case 'GENERATE_RPH_DOC':
      return {
        success: true,
        data: createRphDoc(
          payload.teacherEmail,
          payload.weekLabel,
          payload.weekDateRange || '',
          payload.teacherName || '',
          payload.rphList || [],
          tokenPayload.user,
        ),
        error: null,
      };
    case 'SEND_RPH_EMAIL':
      return {
        success: true,
        data: sendRphEmailAsOwner_(payload, tokenPayload.user),
        error: null,
      };
    case 'CHECK_FILE_EXISTS':
      return {
        success: true,
        data: checkFileExistsAsOwner_(payload),
        error: null,
      };
    case 'PREGENERATE_RPH_DOCS_FOR_WEEK':
      return {
        success: true,
        data: preGenerateRphDocsForWeekAsOwner_(payload, tokenPayload.user),
        error: null,
      };
    case 'SAVE_PROFILE_SELF_SERVICE':
      return {
        success: true,
        data: saveProfilAsOwner_(payload, tokenPayload.user),
        error: null,
      };
    case 'UPLOAD_PROFILE_PHOTO_SELF_SERVICE':
      return {
        success: true,
        data: uploadProfilePhotoAsOwner_(payload, tokenPayload.user),
        error: null,
      };
    case 'GET_PROFILE_PHOTO_DATA_URL_SELF_SERVICE':
      return {
        success: true,
        data: getProfilePhotoDataUrlAsOwner_(payload.fileId, tokenPayload.user),
        error: null,
      };
    case 'UPLOAD_RPH_IMAGE_SELF_SERVICE':
      return {
        success: true,
        data: uploadRphImageAsOwner_(payload, tokenPayload.user),
        error: null,
      };
    case 'GET_RPH_IMAGE_DATA_URL_SELF_SERVICE':
      return {
        success: true,
        data: getRphImageDataUrlAsOwner_(payload.fileId, tokenPayload.user),
        error: null,
      };
    case 'GET_PEMANTAUAN_DATA':
      try {
        var pemantauanData = buildPemantauanDataAsOwner_(
          payload.weekValue,
          payload.needWeeksData,
          payload.clientWeeksCount,
        );

        // Validate response structure
        if (!pemantauanData || typeof pemantauanData !== 'object') {
          throw new Error('buildPemantauanDataAsOwner_ returned invalid data type: ' + typeof pemantauanData);
        }

        if (!Array.isArray(pemantauanData.teachers)) {
          throw new Error('pemantauanData.teachers is not an array: ' + typeof pemantauanData.teachers);
        }

        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            '[GET_PEMANTAUAN_DATA] ✓ Data valid. Teachers: ' +
              pemantauanData.teachers.length +
              ', Schedules: ' +
              (pemantauanData.schedules ? pemantauanData.schedules.length : 0) +
              ', RPH: ' +
              (pemantauanData.rphData ? pemantauanData.rphData.length : 0),
          );
        }

        return {
          success: true,
          data: pemantauanData,
          error: null,
        };
      } catch (buildErr) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('[GET_PEMANTAUAN_DATA] ❌ ERROR: ' + buildErr.toString());
          Logger.log('[GET_PEMANTAUAN_DATA] Stack: ' + buildErr.stack);
        }
        throw buildErr; // Re-throw untuk doPost try-catch
      }
    case 'GET_PEMANTAUAN_CARDS':
      var cardsRes = buildPemantauanCardsAsOwner_(
        payload.weekValue,
        payload.clientVersion,
        payload.needWeeksData,
        payload.clientWeeksCount,
      );
      if (cardsRes && typeof cardsRes === 'object') {
        if (cardsRes.notModified) {
          return {
            success: true,
            notModified: true,
            version: cardsRes.version || null,
            error: null,
          };
        }
        return {
          success: true,
          notModified: false,
          version: cardsRes.version || null,
          data: cardsRes.data ? cardsRes.data : cardsRes,
          error: null,
        };
      }
      return {
        success: true,
        data: cardsRes,
        error: null,
      };
    case 'GET_PEMANTAUAN_FULL_CONTENT':
      var fullRes = buildPemantauanFullContentAsOwner_(
        payload.weekValue,
        payload.batchIdx,
      );
      if (fullRes && typeof fullRes === 'object' && fullRes.data) {
        return {
          success: true,
          data: fullRes.data,
          error: null,
        };
      }
      return {
        success: true,
        data: fullRes,
        error: null,
      };
    case 'GET_PEMANTAUAN_RPH_DETAIL':
      return {
        success: true,
        data: getPemantauanRphDetailAsOwner_(payload.rphId),
        error: null,
      };
    case 'GET_PEMANTAUAN_STATISTICS':
      return {
        success: true,
        data: buildPemantauanStatisticsAsOwner_(payload),
        error: null,
      };
    case 'VERIFY_RPH':
      return {
        success: true,
        data: verifyRPHAsOwner_(
          tokenPayload.user.emel_guru,
          payload.rphId,
          payload.shouldVerify,
          payload.skipBackgroundSync,
        ),
        error: null,
      };
    case 'BATCH_VERIFY_RPH':
      return {
        success: true,
        data: batchVerifyRPHAsOwner_(tokenPayload.user.emel_guru, payload.batchItems || []),
        error: null,
      };
    case 'SYNC_VERIFICATION_TO_PRIVATE_SHEET':
      return {
        success: true,
        data: syncVerificationToPrivateSheetAsOwner_(payload.teacherEmail, payload.rphList),
        error: null,
      };
    case 'QUEUE_VERIFICATION_SYNC':
      return {
        success: true,
        data: directSyncWithQueueFallbackAsOwner_(payload.teacherEmail, payload.rphList, payload.source),
        error: null,
      };
    case 'GET_SCHOOL_SETTINGS':
      return { success: true, data: getSchoolSettingsAsOwner_(), error: null };
    case 'GET_TEACHER_LIST':
      return { success: true, data: getTeacherListAsOwner_(), error: null };
    case 'GET_CUTI_LIST':
      return { success: true, data: getCutiListAsOwner_(), error: null };
    case 'GET_AI_SETTINGS':
      return { success: true, data: getAISettingsAsOwner_(), error: null };
    case 'UPDATE_TEACHER':
      return { success: true, data: updateTeacherAsOwner_(payload), error: null };
    case 'SAVE_SCHOOL_INFO':
      return { success: true, data: saveSchoolInfoAsOwner_(payload), error: null };
    case 'SAVE_CUTI':
      return { success: true, data: saveCutiAsOwner_(payload), error: null };
    case 'SAVE_AI_SETTINGS':
      return { success: true, data: saveAISettingsAsOwner_(payload), error: null };
    case 'REGISTER_TEACHER':
      return { success: true, data: registerTeacherAsOwner_(payload), error: null };
    case 'DELETE_TEACHER':
      return { success: true, data: deleteTeacherAsOwner_(payload), error: null };
    case 'UPDATE_TEACHER_STATUS_BATCH':
      return { success: true, data: updateTeacherStatusBatchAsOwner_(payload), error: null };
    case 'GENERATE_INFRASTRUCTURE_BATCH':
      return { success: true, data: generateInfrastructureBatchAsOwner_(payload), error: null };
    case 'AUDIT_SYNC_PERMISSIONS':
      return { success: true, data: auditAndSyncPermissionsAsOwner_(), error: null };
    case 'MANUAL_SYNC_JADUAL_FOR_TEACHER':
      if (typeof syncTeacherJadualAsOwner_ !== 'function') {
        throw new Error('Fungsi syncTeacherJadualAsOwner_ tidak ditemui dalam deployment owner relay.');
      }
      return { success: true, data: syncTeacherJadualAsOwner_(payload), error: null };
    case 'MANUAL_SYNC_RPH_FOR_TEACHER':
      if (typeof syncTeacherRphAsOwner_ !== 'function') {
        throw new Error('Fungsi syncTeacherRphAsOwner_ tidak ditemui dalam deployment owner relay.');
      }
      return { success: true, data: syncTeacherRphAsOwner_(payload), error: null };
    case 'RUN_RUNTIME_MAINTENANCE':
      // IMPORTANT: Pass tokenPayload.user for proper owner relay permission validation
      // This ensures ensurePengurusNizomAccess_ validates the token user (Pengurus),
      // not the owner relay session user (which may not be in SenaraiGuru)
      var maintenanceResult = runOwnerRelayMaintenanceAsAdmin_(payload, tokenPayload.user);
      if (!maintenanceResult.success) {
        throw new Error(maintenanceResult.error || 'Penyenggaraan runtime gagal.');
      }
      return { success: true, data: maintenanceResult.data, error: null };
    case 'PANITIA_GET_SUBJECTS':
      return { success: true, data: panitiaGetSubjectsAsOwner_(tokenPayload.user), error: null };
    case 'PANITIA_GET_SUBJECT_DETAILS':
      return { success: true, data: panitiaGetSubjectDetailsAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_CREATE_SUBJECT':
      return { success: true, data: panitiaCreateSubjectAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_RENAME_SUBJECT':
      return { success: true, data: panitiaRenameSubjectAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_DELETE_SUBJECT':
      return { success: true, data: panitiaDeleteSubjectAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_SAVE_FORM_CONFIG':
      return { success: true, data: panitiaSaveFormConfigAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_LIST_PERKARA_FILES':
      return { success: true, data: panitiaListPerkaraFilesAsOwner_(tokenPayload.user), error: null };
    case 'PANITIA_LOAD_PERKARA_JSON':
      return { success: true, data: panitiaLoadPerkaraBundleAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_SAVE_PERKARA_JSON':
      return { success: true, data: panitiaSavePerkaraBundleAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_DELETE_PERKARA_JSON':
      return { success: true, data: panitiaDeletePerkaraJsonAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_UPLOAD_SOURCE_FILE':
      return { success: true, data: panitiaUploadSourceFileAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_DELETE_SOURCE_FILE':
      return { success: true, data: panitiaDeletePerkaraSourceFileAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_PROCESS_SOURCE_FILE':
      return { success: true, data: panitiaProcessPerkaraSourceFileAsOwner_(payload, tokenPayload.user), error: null };
    case 'PANITIA_CHECK_SUBJECT_FILES_STATUS':
      return { success: true, data: panitiaCheckSubjectFilesStatusAsOwner_(payload, tokenPayload.user), error: null };
    case 'GET_TEACHER_RPH_CONTEXT':
      return { success: true, data: getTeacherRphContextAsOwner_(payload, tokenPayload.user), error: null };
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
  var targetEmail = String((payload && payload.teacherEmail) || (actorUser && actorUser.emel_guru) || '').trim().toLowerCase();
  if (!targetEmail) {
    throw new Error('Emel guru tidak dibekalkan untuk getTeacherRphContextAsOwner_.');
  }

  // Sahkan kebenaran aktor (hanya benarkan akses untuk diri sendiri, pengesah, pentadbir, atau pengurus)
  if (actorUser) {
    var actorEmail = String(actorUser.emel_guru || '').trim().toLowerCase();
    var isSelf = actorEmail === targetEmail;
    var isPrivileged = !!(actorUser.ia_pentadbir_sekolah || actorUser.ia_pengurus_nizom || actorUser.ia_pengesah_rph);
    if (!isSelf && !isPrivileged) {
      throw new Error('Akses ditolak. Anda tidak dibenarkan membaca konteks guru lain.');
    }
  }

  var filterStartDate = null;
  var filterEndDate = null;
  if (payload && payload.startDate) {
    filterStartDate = new Date(payload.startDate);
    if (!isNaN(filterStartDate.getTime())) filterStartDate.setHours(0, 0, 0, 0);
    else filterStartDate = null;
  }
  if (payload && payload.endDate) {
    filterEndDate = new Date(payload.endDate);
    if (!isNaN(filterEndDate.getTime())) filterEndDate.setHours(23, 59, 59, 999);
    else filterEndDate = null;
  }

  // 1. Dapatkan Jadual Guru (Utamakan private sheet; jika tiada/gagal, fallback ke container JadualGuru)
  var rawJadual = [];
  try {
    var teacherSheet = getTeacherSheetJadual(targetEmail);
    if (teacherSheet) {
      rawJadual = teacherSheet.getDataRange().getValues().slice(1);
    }
  } catch (jErr) {
    rawJadual = [];
  }

  if (!rawJadual || rawJadual.length === 0) {
    try {
      var containerJadual = getContainerSheetJadual();
      if (containerJadual) {
        rawJadual = containerJadual.getDataRange().getValues().slice(1);
      }
    } catch (cJadErr) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('getTeacherRphContextAsOwner_ container JadualGuru read error: ' + cJadErr);
      }
    }
  }

  var schedules = (rawJadual || [])
    .filter(function (r) {
      if (String(r[1] || '').trim().toLowerCase() !== targetEmail) return false;
      if (filterStartDate && filterEndDate) {
        var sStart = r[3] instanceof Date ? r[3] : new Date(r[3]);
        var sEnd = r[4] instanceof Date ? r[4] : new Date(r[4]);
        if (!isNaN(sStart.getTime()) && !isNaN(sEnd.getTime())) {
          return sStart <= filterEndDate && sEnd >= filterStartDate;
        } else if (!isNaN(sStart.getTime())) {
          return sStart <= filterEndDate;
        } else if (!isNaN(sEnd.getTime())) {
          return sEnd >= filterStartDate;
        }
      }
      return true;
    })
    .map(function (r) {
      var sDateObj = r[3] instanceof Date ? r[3] : new Date(r[3]);
      var eDateObj = r[4] instanceof Date ? r[4] : new Date(r[4]);
      return {
        id: r[0],
        name: r[2] ? String(r[2]).trim() : '',
        startDate: !isNaN(sDateObj.getTime()) ? formatDateYMD(sDateObj) : String(r[3] || '').trim(),
        endDate: !isNaN(eDateObj.getTime()) ? formatDateYMD(eDateObj) : String(r[4] || '').trim(),
        day: r[5] ? String(r[5]).trim() : '',
        subject: r[6] ? String(r[6]).trim() : '',
        className: r[7] ? String(r[7]).trim() : '',
        time: r[8] ? String(r[8]).trim() : '',
        perkara_rph: r[9] || '',
      };
    });

  // 2. Dapatkan Rekod RPH (Utamakan private sheet; jika tiada/gagal, fallback ke container RPH)
  var rawRPH = [];
  try {
    var teacherRphSheet = getTeacherSheetRPH(targetEmail);
    if (teacherRphSheet) {
      rawRPH = teacherRphSheet.getDataRange().getValues().slice(1);
    }
  } catch (rErr) {
    rawRPH = [];
  }

  if (!rawRPH || rawRPH.length === 0) {
    try {
      var containerRph = getContainerSheetRPH();
      if (containerRph) {
        rawRPH = containerRph.getDataRange().getValues().slice(1);
      }
    } catch (cRphErr) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('getTeacherRphContextAsOwner_ container RPH read error: ' + cRphErr);
      }
    }
  }

  var rphEntries = (rawRPH || [])
    .filter(function (r) {
      if (String(r[2] || '').trim().toLowerCase() !== targetEmail) return false;
      if (filterStartDate && filterEndDate) {
        var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
        if (!isNaN(rDate.getTime())) {
          return rDate >= filterStartDate && rDate <= filterEndDate;
        }
      }
      return true;
    })
    .map(function (r) {
      return {
        id: r[0],
        id_jadual: r[1],
        tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
        mata_pelajaran: r[4],
        kelas: r[5],
        masa: r[6],
        bahasa: r[7],
        rph: r[8],
        refleksi: r[9],
        catatan: r[10],
        tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
        pbd: r[14],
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
    var sessionId = String(body.sessionId || '').trim();
    var audioBase64 = String(body.audioBase64 || '').trim();
    var mimeType = String(body.mimeType || 'audio/webm').trim();

    if (!sessionId) {
      return { success: false, error: 'Session ID tidak sah atau kosong.' };
    }
    if (!audioBase64) {
      return { success: false, error: 'Data audio base64 kosong.' };
    }

    var cache = CacheService.getScriptCache();
    var chunkSize = 80000; // ~78KB, selamat di bawah had 100KB per item CacheService
    var totalChunks = Math.ceil(audioBase64.length / chunkSize);
    var entries = {};

    for (var i = 0; i < totalChunks; i++) {
      var chunk = audioBase64.substr(i * chunkSize, chunkSize);
      entries['rec_chunk_' + sessionId + '_' + i] = chunk;
    }

    entries['rec_meta_' + sessionId] = JSON.stringify({
      totalChunks: totalChunks,
      mimeType: mimeType,
      timestamp: new Date().getTime()
    });

    // Simpan semua blok ke cache dengan TTL 600 saat (10 minit)
    cache.putAll(entries, 600);

    return {
      success: true,
      message: 'Audio berjaya disimpan sementara di cache pelayan.',
      totalChunks: totalChunks
    };
  } catch (err) {
    return {
      success: false,
      error: 'Ralat menyimpan audio di cache pelayan: ' + err.message
    };
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = String(body.action || '').trim();

    // 1. Semak jika ini adalah panggilan webhook simpan audio perakam suara
    if (action === 'save_recorded_audio') {
      var saveResult = handleSaveRecordedAudioWebhook_(body);
      return ContentService.createTextOutput(JSON.stringify(saveResult)).setMimeType(ContentService.MimeType.JSON);
    }

    // 2. Jika bukan webhook perakam, proses sebagai operasi owner relay standard
    var operation = String(body.operation || '').trim();
    var tokenPayload = consumeOwnerRelayToken_(body.token, operation);
    var result = dispatchOwnerRelayOperation_(operation, body.payload || {}, tokenPayload);
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(
      JSON.stringify({ success: false, data: null, error: 'Permintaan doPost gagal: ' + error.message }),
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

