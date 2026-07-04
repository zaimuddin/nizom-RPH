/**
 * Kod Pelayan untuk relay owner Web App.
 * Menguruskan token sementara, URL deployment owner,
 * dan dispatcher mutasi ke Sheet Utama menggunakan akaun owner.
 */

var OWNER_RELAY_URL_PROP = 'OWNER_RELAY_WEBAPP_URL';
var OWNER_RELAY_URL_CACHE_KEY = 'owner_relay_webapp_url';
var OWNER_RELAY_DEPLOYMENT_ID_PROP = 'OWNER_RELAY_WEBAPP_DEPLOYMENT_ID';
var OWNER_RELAY_DEPLOYMENT_DESC_PROP = 'OWNER_RELAY_WEBAPP_DEPLOYMENT_DESC';
var OWNER_RELAY_TOKEN_PREFIX = 'owner_relay_token_';
var OWNER_RELAY_TOKEN_TTL_SECONDS = 300;
var OWNER_RELAY_DEBUG_PROP = 'OWNER_RELAY_DEBUG';
var SCRIPT_API_BASE_URL = 'https://script.googleapis.com/v1/projects/';
var UI_WEBAPP_DEPLOYMENT_ID_PROP = 'UI_WEBAPP_DEPLOYMENT_ID';
var UI_WEBAPP_URL_PROP = 'UI_WEBAPP_URL';
var DEFAULT_MANIFEST_FILE_NAME = 'appsscript';
var OWNER_RELAY_MANIFEST_FILE_NAME = 'appsscript-ownerrelay';
var OWNER_RELAY_EXPECTED_ACCESS = 'ANYONE_ANONYMOUS';
var OWNER_RELAY_EXPECTED_EXECUTE_AS = 'USER_DEPLOYING';

function runSetupOwnerRelayDeployment() {
  var result = setupOwnerRelayDeployment('PASTE_URL_OWNER_RELAY_DI_SINI');
  Logger.log(JSON.stringify(result, null, 2));
}

function runSetupOwnerRelayDeploymentAuto() {
  var result = setupOwnerRelayDeploymentAuto(
    JSON.stringify({
      access: OWNER_RELAY_EXPECTED_ACCESS,
      deploymentDescription: 'Owner Relay Deployment (Auto)',
      versionDescription: 'Auto version for owner relay deployment',
    }),
  );
  Logger.log(JSON.stringify(result, null, 2));
}

function runSetupUiAccessDeployment() {
  var result = setupUiAccessDeployment(
    JSON.stringify({
      deploymentDescription: 'nizom RPH UI Deployment (USER_ACCESSING)',
      versionDescription: 'Auto version for nizom RPH UI deployment',
      forceCreate: false,
    }),
  );
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function runInstallOrUpdateNizomRph() {
  var result = installOrUpdateNizomRph_({
    setupQueueTriggers: true,
    refreshUserCaches: true,
    processQueuesAfterSetup: false,
  });
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function runEnableOwnerRelayDebugMode() {
  var result = setOwnerRelayDebugModeAsAdmin_(true);
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function runDisableOwnerRelayDebugMode() {
  var result = setOwnerRelayDebugModeAsAdmin_(false);
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function runRefreshAllUserCachesAsAdmin() {
  try {
    ensurePengurusNizomAccess_();
    if (typeof refreshAllUserCaches !== 'function') {
      return { success: false, data: null, error: 'refreshAllUserCaches() tidak ditemui.' };
    }

    var result = refreshAllUserCaches();
    Logger.log(JSON.stringify(result, null, 2));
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
    Logger.log(JSON.stringify(result, null, 2));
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
    Logger.log(JSON.stringify(result, null, 2));
    return { success: true, data: result, error: null };
  } catch (error) {
    return { success: false, data: null, error: 'Ralat process semua queue: ' + error.message };
  }
}

function ensurePengurusNizomAccess_() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo || !userInfo.authorized || !userInfo.ia_pengurus_nizom) {
    throw new Error('Akses Ditolak. Hanya Pengurus nizom dibenarkan.');
  }
  return userInfo;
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

function persistOwnerRelayDeploymentMeta_(deploymentId, deploymentDescription) {
  var props = PropertiesService.getScriptProperties();
  var cleanDeploymentId = String(deploymentId || '').trim();
  var cleanDescription = String(deploymentDescription || '').trim();

  if (cleanDeploymentId) {
    props.setProperty(OWNER_RELAY_DEPLOYMENT_ID_PROP, cleanDeploymentId);
  }

  if (cleanDescription) {
    props.setProperty(OWNER_RELAY_DEPLOYMENT_DESC_PROP, cleanDescription);
  }

  return {
    deploymentId: cleanDeploymentId,
    deploymentDescription: cleanDescription,
  };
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

function callAppsScriptApi_(method, endpointSuffix, payload) {
  var scriptId = String(ScriptApp.getScriptId() || '').trim();
  if (!scriptId) {
    throw new Error('Script ID tidak ditemui untuk panggilan Apps Script API.');
  }

  var url = SCRIPT_API_BASE_URL + encodeURIComponent(scriptId) + endpointSuffix;
  var options = {
    method: method,
    muteHttpExceptions: true,
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + ScriptApp.getOAuthToken(),
    },
  };

  if (typeof payload !== 'undefined' && payload !== null) {
    options.payload = JSON.stringify(payload);
  }

  var response = UrlFetchApp.fetch(url, options);
  var statusCode = response.getResponseCode();
  var responseText = String(response.getContentText() || '').trim();
  var responseData = {};

  if (responseText) {
    try {
      responseData = JSON.parse(responseText);
    } catch (parseError) {
      throw new Error(
        'Apps Script API memberi respons bukan JSON. HTTP ' + statusCode + ': ' + responseText.substring(0, 240),
      );
    }
  }

  if (statusCode < 200 || statusCode >= 300) {
    var apiErrorMessage =
      (responseData && responseData.error && responseData.error.message) || responseText || 'Ralat tidak diketahui.';
    throw new Error('Apps Script API gagal. HTTP ' + statusCode + ': ' + apiErrorMessage);
  }

  return responseData;
}

function createScriptVersion_(description) {
  return callAppsScriptApi_('post', '/versions', {
    description: description || 'Auto version for owner relay',
  });
}

function createDeployment_(versionNumber, manifestFileName, description) {
  var cleanManifestFileName =
    String(manifestFileName || DEFAULT_MANIFEST_FILE_NAME).trim() || DEFAULT_MANIFEST_FILE_NAME;

  return callAppsScriptApi_('post', '/deployments', {
    versionNumber: versionNumber,
    manifestFileName: cleanManifestFileName,
    description: description || 'Apps Script Deployment',
  });
}

function updateDeployment_(deploymentId, versionNumber, manifestFileName, description) {
  var cleanDeploymentId = String(deploymentId || '').trim();
  var cleanManifestFileName =
    String(manifestFileName || DEFAULT_MANIFEST_FILE_NAME).trim() || DEFAULT_MANIFEST_FILE_NAME;
  if (!cleanDeploymentId) {
    throw new Error('Deployment ID diperlukan untuk update deployment Apps Script.');
  }

  return callAppsScriptApi_('put', '/deployments/' + encodeURIComponent(cleanDeploymentId), {
    deploymentConfig: {
      versionNumber: versionNumber,
      manifestFileName: cleanManifestFileName,
      description: description || 'Apps Script Deployment (Updated)',
    },
  });
}

function createUiDeployment_(versionNumber, description) {
  return createDeployment_(
    versionNumber,
    DEFAULT_MANIFEST_FILE_NAME,
    description || 'nizom RPH UI Deployment (USER_ACCESSING)',
  );
}

function updateUiDeployment_(deploymentId, versionNumber, description) {
  return updateDeployment_(
    deploymentId,
    versionNumber,
    DEFAULT_MANIFEST_FILE_NAME,
    description || 'nizom RPH UI Deployment (Updated)',
  );
}

function createOwnerRelayDeployment_(versionNumber, access, description) {
  var requestedAccess = String(access || '').toUpperCase();
  if (requestedAccess && requestedAccess !== OWNER_RELAY_EXPECTED_ACCESS) {
    logOwnerRelayEvent_('WARNING', 'Owner relay access dipaksa kepada manifest khas', {
      requestedAccess: requestedAccess,
      effectiveAccess: OWNER_RELAY_EXPECTED_ACCESS,
      manifestFileName: OWNER_RELAY_MANIFEST_FILE_NAME,
    });
  }

  return createDeployment_(
    versionNumber,
    OWNER_RELAY_MANIFEST_FILE_NAME,
    description || 'Owner Relay Deployment (Auto, ' + OWNER_RELAY_EXPECTED_ACCESS + ')',
  );
}

function updateOwnerRelayDeployment_(deploymentId, versionNumber, description) {
  return updateDeployment_(
    deploymentId,
    versionNumber,
    OWNER_RELAY_MANIFEST_FILE_NAME,
    description || 'Owner Relay Deployment (Auto Updated)',
  );
}

function extractOwnerRelayUrlFromDeployment_(deploymentData) {
  var ownerRelayUrl = '';
  if (!deploymentData) return ownerRelayUrl;

  // Try multiple paths where URL might be stored
  if (deploymentData.entryPoints && deploymentData.entryPoints.length > 0) {
    var firstEntryPoint = deploymentData.entryPoints[0];
    if (firstEntryPoint) {
      // Path 1: entryPoint.webApp.url (direct)
      if (firstEntryPoint.webApp && firstEntryPoint.webApp.url) {
        ownerRelayUrl = String(firstEntryPoint.webApp.url).trim();
      }
      // Path 2: entryPoint.entryPointConfig.webApp.url (nested)
      else if (
        firstEntryPoint.entryPointConfig &&
        firstEntryPoint.entryPointConfig.webApp &&
        firstEntryPoint.entryPointConfig.webApp.url
      ) {
        ownerRelayUrl = String(firstEntryPoint.entryPointConfig.webApp.url).trim();
      }
    }
  }

  // Fallback: check if url is directly on deploymentData
  if (!ownerRelayUrl && deploymentData.url) {
    ownerRelayUrl = String(deploymentData.url).trim();
  }

  return ownerRelayUrl;
}

function getDeploymentWebAppConfig_(deploymentId) {
  var cleanDeploymentId = String(deploymentId || '').trim();
  if (!cleanDeploymentId) {
    return null;
  }

  try {
    var deploymentData = callAppsScriptApi_('get', '/deployments/' + encodeURIComponent(cleanDeploymentId));
    var entryPoints = deploymentData && deploymentData.entryPoints ? deploymentData.entryPoints : [];

    for (var i = 0; i < entryPoints.length; i++) {
      var entryPoint = entryPoints[i];
      if (entryPoint && entryPoint.webApp) {
        var webApp = entryPoint.webApp;
        var config = webApp.entryPointConfig || {};
        return {
          url: String(webApp.url || '').trim() || null,
          access: String(config.access || '').trim() || null,
          executeAs: String(config.executeAs || '').trim() || null,
        };
      }
    }

    return null;
  } catch (error) {
    return {
      error: String(error && error.message ? error.message : error),
    };
  }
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

function setupUiAccessDeployment(optionsJson) {
  try {
    ensurePengurusNizomAccess_();

    var options = {};
    if (typeof optionsJson === 'string' && optionsJson.trim()) {
      options = JSON.parse(optionsJson);
    } else if (optionsJson && typeof optionsJson === 'object') {
      options = optionsJson;
    }

    var forceCreate = !!options.forceCreate;
    var versionDescription =
      String(options.versionDescription || '').trim() ||
      'Auto version UI deployment ' +
        Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    var deploymentDescription =
      String(options.deploymentDescription || '').trim() || 'nizom RPH UI Deployment (USER_ACCESSING)';

    var schoolSheet = getSchoolInfoSheet_();
    var sheetDeploymentId = String(schoolSheet.getRange('B13').getValue() || '').trim();

    var versionData = createScriptVersion_(versionDescription);
    var versionNumber = Number(versionData.versionNumber || versionData.version || 0);
    if (!versionNumber) {
      throw new Error('Version number tidak diterima daripada Apps Script API.');
    }

    var deploymentAction = 'create';
    var deploymentData = null;
    var deploymentId = '';
    var updateWarning = '';

    if (sheetDeploymentId && !forceCreate) {
      try {
        deploymentAction = 'update';
        deploymentData = updateUiDeployment_(sheetDeploymentId, versionNumber, deploymentDescription);
        deploymentId = String(deploymentData.deploymentId || sheetDeploymentId).trim();
      } catch (updateError) {
        updateWarning = String(updateError && updateError.message ? updateError.message : updateError);
        deploymentAction = 'create_fallback';
        logOwnerRelayEvent_('ERROR', 'Update deployment UI gagal, fallback create deployment baru', {
          deploymentId: sheetDeploymentId,
          error: updateWarning,
        });
      }
    }

    if (!deploymentData) {
      deploymentData = createUiDeployment_(versionNumber, deploymentDescription);
      deploymentId = String(deploymentData.deploymentId || '').trim();
    }

    var deploymentUrl = extractOwnerRelayUrlFromDeployment_(deploymentData);
    if (!deploymentUrl || !isValidOwnerRelayExecUrl_(deploymentUrl)) {
      throw new Error('URL deployment UI tidak sah atau tidak ditemui dalam respons API.');
    }

    schoolSheet.getRange('B13').setValue(deploymentId);
    schoolSheet.getRange('B14').setValue(deploymentUrl);

    PropertiesService.getScriptProperties().setProperties({
      UI_WEBAPP_DEPLOYMENT_ID: deploymentId,
      UI_WEBAPP_URL: deploymentUrl,
      UI_WEBAPP_DEPLOYMENT_DESC: deploymentDescription,
    });

    logOwnerRelayEvent_('INFO', 'Setup deployment UI berjaya', {
      action: deploymentAction,
      deploymentId: deploymentId,
      versionNumber: versionNumber,
      url: deploymentUrl,
    });

    return {
      success: true,
      data: {
        action: deploymentAction,
        versionNumber: versionNumber,
        deploymentId: deploymentId,
        url: deploymentUrl,
        savedToSheet: {
          deploymentIdCell: 'MaklumatSekolah!B13',
          deploymentUrlCell: 'MaklumatSekolah!B14',
        },
        updateWarning: updateWarning || null,
        message:
          deploymentAction === 'update' ?
            'Deployment UI berjaya dikemaskini menggunakan deploymentId sedia ada (B13) dan URL baharu disimpan di B14.'
          : 'Deployment UI berjaya diwujudkan dan deploymentId/URL telah disimpan ke MaklumatSekolah B13:B14.',
      },
      error: null,
    };
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Setup deployment UI gagal', {
      error: String(error && error.message ? error.message : error),
    });
    return {
      success: false,
      data: null,
      error: 'Ralat setup deployment UI: ' + error.message,
    };
  }
}

function apiSetupUiAccessDeployment(optionsJson) {
  return setupUiAccessDeployment(optionsJson);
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

function installOrUpdateNizomRph_(options) {
  try {
    ensurePengurusNizomAccess_();

    var normalizedOptions = options || {};
    var steps = [];

    var uiDeploymentResult = setupUiAccessDeployment({
      deploymentDescription: 'nizom RPH UI Deployment (USER_ACCESSING)',
      versionDescription: 'Install/Update UI deployment',
      forceCreate: !!normalizedOptions.forceCreateUiDeployment,
    });
    steps.push({ step: 'setupUiAccessDeployment', result: uiDeploymentResult });
    if (!uiDeploymentResult.success) {
      throw new Error(uiDeploymentResult.error || 'Gagal setup deployment UI.');
    }

    var ownerRelayResult = setupOwnerRelayDeploymentAuto({
      access: OWNER_RELAY_EXPECTED_ACCESS,
      deploymentDescription: 'Owner Relay Deployment (Auto)',
      versionDescription: 'Install/Update owner relay deployment',
      forceCreate: !!normalizedOptions.forceCreateOwnerRelay,
    });
    steps.push({ step: 'setupOwnerRelayDeploymentAuto', result: ownerRelayResult });
    if (!ownerRelayResult.success) {
      throw new Error(ownerRelayResult.error || 'Gagal setup owner relay.');
    }

    var queueTriggerResult = null;
    if (normalizedOptions.setupQueueTriggers && typeof setupQueueSystemComplete === 'function') {
      queueTriggerResult = setupQueueSystemComplete();
      steps.push({
        step: 'setupQueueSystemComplete',
        result: { success: true, data: queueTriggerResult, error: null },
      });
    }

    var cacheRefreshResult = null;
    if (normalizedOptions.refreshUserCaches && typeof refreshAllUserCaches === 'function') {
      cacheRefreshResult = refreshAllUserCaches();
      steps.push({ step: 'refreshAllUserCaches', result: { success: true, data: cacheRefreshResult, error: null } });
    }

    var processQueueResult = null;
    if (normalizedOptions.processQueuesAfterSetup && typeof manualProcessAllQueues === 'function') {
      processQueueResult = manualProcessAllQueues();
      steps.push({ step: 'manualProcessAllQueues', result: { success: true, data: processQueueResult, error: null } });
    }

    var statusResult = apiGetOwnerRelayStatus();
    steps.push({ step: 'apiGetOwnerRelayStatus', result: statusResult });

    return {
      success: true,
      data: {
        message: 'Install/Update nizom RPH backend selesai.',
        steps: steps,
        queueTriggers: queueTriggerResult,
        cacheRefresh: cacheRefreshResult,
        queueProcessing: processQueueResult,
        status: statusResult.success ? statusResult.data : null,
      },
      error: null,
    };
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Install/Update nizom RPH gagal', {
      error: String(error && error.message ? error.message : error),
    });
    return {
      success: false,
      data: null,
      error: 'Ralat install/update nizom RPH: ' + error.message,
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
  showBackendTaskResult_('Install / Update nizom RPH', runInstallOrUpdateNizomRph());
}

function menuRunSetupUiAccessDeployment() {
  showBackendTaskResult_('Setup UI Deployment', runSetupUiAccessDeployment());
}

function menuRunSetupOwnerRelayDeploymentAuto() {
  showBackendTaskResult_('Setup Owner Relay', runSetupOwnerRelayDeploymentAuto());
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
    .createMenu('Deployment')
    .addItem('Install / Update Sistem', 'menuRunInstallOrUpdateNizomRph')
    .addItem('Setup UI Deployment', 'menuRunSetupUiAccessDeployment')
    .addItem('Setup Owner Relay', 'menuRunSetupOwnerRelayDeploymentAuto');

  var diagnosticsMenu = ui
    .createMenu('Diagnostics')
    .addItem('Semak Status Owner Relay', 'menuRunOwnerRelayStatusCheck')
    .addSeparator()
    .addItem('Debug Mode ON', 'menuEnableOwnerRelayDebugMode')
    .addItem('Debug Mode OFF', 'menuDisableOwnerRelayDebugMode');

  var operationsMenu = ui
    .createMenu('Operations')
    .addItem('Refresh Semua User Cache', 'menuRunRefreshAllUserCaches')
    .addItem('Setup Queue System', 'menuRunSetupQueueSystemComplete')
    .addItem('Process Semua Queue', 'menuRunManualProcessAllQueues');

  ui.createMenu('nizom RPH Admin')
    .addSubMenu(deploymentMenu)
    .addSubMenu(diagnosticsMenu)
    .addSubMenu(operationsMenu)
    .addToUi();
}

function setupOwnerRelayDeploymentAuto(optionsJson) {
  try {
    var options = {};
    if (typeof optionsJson === 'string' && optionsJson.trim()) {
      options = JSON.parse(optionsJson);
    } else if (optionsJson && typeof optionsJson === 'object') {
      options = optionsJson;
    }

    var requestedAccess = String(options.access || OWNER_RELAY_EXPECTED_ACCESS).toUpperCase();
    var access = OWNER_RELAY_EXPECTED_ACCESS;
    if (requestedAccess !== access) {
      logOwnerRelayEvent_('WARNING', 'Owner relay access dipaksa kepada ANYONE_ANONYMOUS untuk panggilan token-based', {
        requestedAccess: requestedAccess,
        effectiveAccess: access,
      });
    }

    var versionDescription =
      String(options.versionDescription || '').trim() ||
      'Auto version owner relay ' +
        Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    var deploymentDescription =
      String(options.deploymentDescription || '').trim() || 'Owner Relay Deployment (Auto, ' + access + ')';
    var forceCreate = !!options.forceCreate;
    var existingDeploymentId = String(
      PropertiesService.getScriptProperties().getProperty(OWNER_RELAY_DEPLOYMENT_ID_PROP) || '',
    ).trim();

    var versionData = createScriptVersion_(versionDescription);
    var versionNumber = Number(versionData.versionNumber || versionData.version || 0);
    if (!versionNumber) {
      throw new Error('Version number tidak diterima daripada Apps Script API.');
    }

    var deploymentAction = 'create';
    var deploymentData = null;
    var deploymentId = '';
    var updateErrorMessage = '';

    if (existingDeploymentId && !forceCreate) {
      try {
        deploymentAction = 'update';
        deploymentData = updateOwnerRelayDeployment_(existingDeploymentId, versionNumber, deploymentDescription);
        deploymentId = String(deploymentData.deploymentId || existingDeploymentId).trim();
      } catch (updateError) {
        updateErrorMessage = String(updateError && updateError.message ? updateError.message : updateError);
        logOwnerRelayEvent_('ERROR', 'Update deployment owner relay gagal, fallback create deployment baru', {
          deploymentId: existingDeploymentId,
          error: updateErrorMessage,
        });
        deploymentAction = 'create_fallback';
      }
    }

    if (!deploymentData) {
      deploymentData = createOwnerRelayDeployment_(versionNumber, access, deploymentDescription);
      deploymentId = String(deploymentData.deploymentId || '').trim();
      if (!deploymentAction || deploymentAction === 'create') {
        deploymentAction = 'create';
      }
    }

    var ownerRelayUrl = extractOwnerRelayUrlFromDeployment_(deploymentData);

    if (!ownerRelayUrl) {
      throw new Error('URL web app deployment owner tidak ditemui dalam respons API.');
    }

    ownerRelayUrl = persistOwnerRelayUrl_(ownerRelayUrl);
    persistOwnerRelayDeploymentMeta_(deploymentId, deploymentDescription);

    // Persist owner relay URL to MaklumatSekolah B15 untuk visual reference & recovery
    try {
      persistOwnerRelayUrlToSheet_(ownerRelayUrl);
      CacheService.getScriptCache().put(OWNER_RELAY_URL_CACHE_KEY, ownerRelayUrl, 21600);
    } catch (sheetPersistError) {
      logOwnerRelayEvent_('WARNING', 'Gagal simpan URL owner relay ke sheet B15', {
        error: sheetPersistError.message,
        url: ownerRelayUrl,
      });
    }

    var auditResult = null;
    try {
      if (typeof auditAndSyncPermissionsAsOwner_ === 'function') {
        auditResult = auditAndSyncPermissionsAsOwner_();
      }
    } catch (auditError) {
      auditResult = {
        message: 'Deployment owner berjaya, tetapi audit editor Sheet Utama gagal: ' + auditError.message,
      };
    }

    logOwnerRelayEvent_('INFO', 'Auto deployment owner relay berjaya', {
      action: deploymentAction,
      access: access,
      versionNumber: versionNumber,
      deploymentId: deploymentId,
      url: ownerRelayUrl,
    });

    return {
      success: true,
      data: {
        scriptId: ScriptApp.getScriptId(),
        action: deploymentAction,
        requestedAccess: requestedAccess,
        access: access,
        manifestFileName: OWNER_RELAY_MANIFEST_FILE_NAME,
        versionNumber: versionNumber,
        deploymentId: deploymentId,
        url: ownerRelayUrl,
        updateWarning: updateErrorMessage || null,
        audit: auditResult,
        message:
          deploymentAction === 'update' ?
            'Deployment owner relay berjaya dikemaskini menggunakan deploymentId sedia ada dan URL /exec telah disimpan semula.'
          : 'Deployment owner relay berjaya dicipta automatik melalui Apps Script API dan URL /exec telah disimpan ke ScriptProperties + ScriptCache.',
      },
      error: null,
    };
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Auto deployment owner relay gagal', {
      error: String(error && error.message ? error.message : error),
    });
    return {
      success: false,
      data: null,
      error:
        'Ralat automasi deployment owner relay: ' +
        error.message +
        '. Pastikan Script linked ke Standard GCP project, Apps Script API enabled, dan scopes script.projects + script.deployments telah diberi kebenaran.',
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
        message:
          'URL owner relay berjaya disimpan ke ScriptProperties dan ScriptCache. Jika ini bukan deployment owner khusus, deploy Web App owner dan jalankan setup ini semula dengan URL tersebut.',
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
    case 'VERIFY_RPH':
    case 'GET_PEMANTAUAN_STATISTICS':
      if (!isPantauAdmin) {
        throw new Error('Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.');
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
    throw new Error('Owner relay belum dikonfigurasi. Jalankan setupOwnerRelayDeployment() dahulu.');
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
    user: {
      authorized: !!userInfo.authorized,
      emel_guru: email,
      ia_pengesah_rph: !!userInfo.ia_pengesah_rph,
      ia_pentadbir_sekolah: !!userInfo.ia_pentadbir_sekolah,
      ia_pengurus_nizom: !!userInfo.ia_pengurus_nizom,
    },
  };

  CacheService.getScriptCache().put(
    OWNER_RELAY_TOKEN_PREFIX + token,
    JSON.stringify(tokenPayload),
    OWNER_RELAY_TOKEN_TTL_SECONDS,
  );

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

  var cache = CacheService.getScriptCache();
  var cacheKey = OWNER_RELAY_TOKEN_PREFIX + cleanToken;
  var rawPayload = cache.get(cacheKey);

  if (!rawPayload) {
    throw new Error('Token owner relay telah luput atau tidak dijumpai.');
  }

  cache.remove(cacheKey);

  var tokenPayload = JSON.parse(rawPayload);
  if (tokenPayload.operation !== operation) {
    throw new Error('Token owner relay tidak sepadan dengan operasi.');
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

function apiGetOwnerRelayStatus() {
  try {
    ensurePengurusNizomAccess_();

    var props = PropertiesService.getScriptProperties();
    var cache = CacheService.getScriptCache();

    var cachedUrl = String(cache.get(OWNER_RELAY_URL_CACHE_KEY) || '').trim();
    var propertyUrl = String(props.getProperty(OWNER_RELAY_URL_PROP) || '').trim();
    var deploymentId = String(props.getProperty(OWNER_RELAY_DEPLOYMENT_ID_PROP) || '').trim();
    var deploymentDescription = String(props.getProperty(OWNER_RELAY_DEPLOYMENT_DESC_PROP) || '').trim();
    var deploymentWebAppConfig = getDeploymentWebAppConfig_(deploymentId);
    var effectiveUrl = String(getOwnerRelayUrl() || '').trim();
    var debugEnabled = isOwnerRelayDebugEnabled_();
    var uiDeploymentStatus = getUiDeploymentStatus_();

    var urlToCheck = effectiveUrl || propertyUrl || cachedUrl;
    var urlValid = !!(urlToCheck && isValidOwnerRelayExecUrl_(urlToCheck));
    var looksLikeDevUrl = !!(urlToCheck && urlToCheck.indexOf('/dev') !== -1);
    var configured = !!urlToCheck;

    var source = 'none';
    if (cachedUrl) {
      source = 'cache';
    } else if (propertyUrl) {
      source = 'properties';
    }

    var warnings = [];
    if (!configured) {
      warnings.push(
        'URL owner relay belum diset. Jalankan setupOwnerRelayDeploymentAuto() atau setupOwnerRelayDeployment(url).',
      );
    }
    if (configured && !urlValid) {
      warnings.push('URL owner relay tidak mematuhi format /exec Apps Script yang sah.');
    }
    if (looksLikeDevUrl) {
      warnings.push('URL /dev dikesan. Gunakan URL production /exec.');
    }
    if (!deploymentId) {
      warnings.push(
        'Deployment ID belum disimpan. Auto-update deployment mungkin fallback kepada create deployment baru.',
      );
    }
    if (deploymentWebAppConfig && deploymentWebAppConfig.error) {
      warnings.push('Config deployment owner relay tidak dapat disahkan: ' + deploymentWebAppConfig.error);
    } else if (deploymentWebAppConfig) {
      if (deploymentWebAppConfig.executeAs !== OWNER_RELAY_EXPECTED_EXECUTE_AS) {
        warnings.push(
          'Owner relay tidak berjalan sebagai owner. ExecuteAs semasa: ' +
            (deploymentWebAppConfig.executeAs || 'UNKNOWN') +
            '. Dijangka: ' +
            OWNER_RELAY_EXPECTED_EXECUTE_AS +
            '.',
        );
      }
      if (deploymentWebAppConfig.access !== OWNER_RELAY_EXPECTED_ACCESS) {
        warnings.push(
          'Owner relay access semasa ialah ' +
            (deploymentWebAppConfig.access || 'UNKNOWN') +
            '. Untuk panggilan token-based server-to-server, dijangka: ' +
            OWNER_RELAY_EXPECTED_ACCESS +
            '.',
        );
      }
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
        deploymentId: deploymentId || null,
        deploymentDescription: deploymentDescription || null,
        deploymentWebAppConfig: deploymentWebAppConfig,
        uiDeployment: uiDeploymentStatus,
        debugEnabled: debugEnabled,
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
  Logger.log(JSON.stringify(result, null, 2));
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
  Logger.log(JSON.stringify(payload));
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

function callOwnerRelayWebApp_(url, requestBody, operation) {
  var serializedBody = JSON.stringify(requestBody);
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
  for (var i = 0; i < attempts.length; i++) {
    var attempt = attempts[i];
    var response = UrlFetchApp.fetch(url, {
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
    };

    logOwnerRelayEvent_('INFO', 'Owner relay HTTP attempt', {
      operation: operation,
      attempt: attempt.name,
      statusCode: parsed.statusCode,
      bodyPreview: parsed.text.substring(0, 160),
    });

    if (parsed.statusCode >= 200 && parsed.statusCode < 300 && parsed.data && parsed.data.success === true) {
      return lastResult;
    }
  }

  return lastResult;
}

function apiRelayOwnerOperation(payloadJson) {
  try {
    var payload = JSON.parse(String(payloadJson || '{}'));
    var operation = String(payload.operation || '').trim();
    if (!operation) {
      return { success: false, data: null, error: 'Operasi owner relay diperlukan.' };
    }

    var userInfo = getUserInfoLightweight();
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
      logOwnerRelayEvent_('ERROR', 'Owner relay operasi gagal diproses', {
        operation: operation,
        statusCode: statusCode,
        attempt: relayResult.attemptName,
        relayError: responseData.error || null,
      });
      return {
        success: false,
        data: null,
        error: responseData.error || 'Owner relay gagal memproses operasi.',
      };
    }

    return responseData;
  } catch (error) {
    logOwnerRelayEvent_('ERROR', 'Ralat relay owner server-side', {
      error: String(error && error.message ? error.message : error),
    });
    return { success: false, data: null, error: 'Ralat relay owner server-side: ' + error.message };
  }
}

// ==========================================
// HELPER FUNCTIONS FOR URUSNIZOM OPERATIONS
// ==========================================

function getSchoolSettingsAsOwner_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('MaklumatSekolah');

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
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SenaraiGuru');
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
  var sheet = getSheetKalendar();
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
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SenaraiGuru');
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
    case 'GET_PEMANTAUAN_DATA':
      return {
        success: true,
        data: buildPemantauanDataAsOwner_(payload.weekValue, payload.needWeeksData, payload.clientWeeksCount),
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
        data: verifyRPHAsOwner_(tokenPayload.user.emel_guru, payload.rphId, payload.shouldVerify),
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
    default:
      throw new Error('Operasi owner relay tidak dikenali: ' + operation);
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var operation = String(body.operation || '').trim();
    var tokenPayload = consumeOwnerRelayToken_(body.token, operation);
    var result = dispatchOwnerRelayOperation_(operation, body.payload || {}, tokenPayload);
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(
      JSON.stringify({ success: false, data: null, error: 'Owner relay gagal: ' + error.message }),
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
