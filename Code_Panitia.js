/**
 * Kod Pelayan untuk RPH_Panitia.html
 * Mengurus konfigurasi MataPelajaran (subject/form/language/perkara_rph)
 * melalui owner relay untuk semua pengguna aktif.
 */

var PANITIA_LANGUAGE_CODE_TO_NAME = {
  BM: 'Bahasa Melayu',
  Jawi: 'Jawi',
  BA: 'Bahasa Arab',
  BI: 'Bahasa Inggeris',
  BC: 'Bahasa Cina',
  BT: 'Bahasa Tamil',
  IBN: 'Bahasa Iban',
  KDZ: 'Bahasa Kadazandusun',
  SEM: 'Bahasa Semai',
  FR: 'Bahasa Perancis',
  JP: 'Bahasa Jepun',
  DE: 'Bahasa Jerman',
  KR: 'Bahasa Korea',
};

var PANITIA_LANGUAGE_NAME_TO_CODE = {
  bm: 'BM',
  'bahasa melayu': 'BM',
  'bahasa malaysia': 'BM',
  jawi: 'Jawi',
  ba: 'BA',
  'bahasa arab': 'BA',
  'al-lughah al-arabiah al-mu\'asirah': 'BA',
  'اللغة العربية': 'BA',
  'اللغة العربية المعاصرة': 'BA',
  bi: 'BI',
  'bahasa inggeris': 'BI',
  english: 'BI',
  'english cefr': 'BI',
  bc: 'BC',
  'bahasa cina': 'BC',
  'bahasa cina komunikasi': 'BC',
  '华文': 'BC',
  '交际华语': 'BC',
  bt: 'BT',
  'bahasa tamil': 'BT',
  'தமிழ்மொழி': 'BT',
  ibn: 'IBN',
  'bahasa iban': 'IBN',
  'jaku iban': 'IBN',
  kdz: 'KDZ',
  'bahasa kadazandusun': 'KDZ',
  'boros kadazandusun': 'KDZ',
  kadazandusun: 'KDZ',
  sem: 'SEM',
  'bahasa semai': 'SEM',
  semai: 'SEM',
  fr: 'FR',
  'bahasa perancis': 'FR',
  'français': 'FR',
  francais: 'FR',
  french: 'FR',
  jp: 'JP',
  'bahasa jepun': 'JP',
  '日本語': 'JP',
  japanese: 'JP',
  de: 'DE',
  'bahasa jerman': 'DE',
  deutsch: 'DE',
  german: 'DE',
  kr: 'KR',
  'bahasa korea': 'KR',
  '한국어': 'KR',
  korean: 'KR',
};

var PANITIA_PERKARA_FOLDER_NAME = 'PerkaraRPH';
var PANITIA_PERKARA_FILE_EXT = '.json';
var PANITIA_PERKARA_SOURCE_PREFIX = 'source_';
var PANITIA_EXTRACT_TEXT_MAX_CHARS = 180000;
var PANITIA_MAX_INLINE_FILE_BYTES = 18 * 1024 * 1024;
var PANITIA_GEMINI_MAX_OUTPUT_TOKENS = 65536;

var PANITIA_SOURCE_MIME_GROUP = {
  PDF: {
    'application/pdf': true,
  },
  DOC: {
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': true,
    'application/msword': true,
    'application/rtf': true,
    'application/vnd.oasis.opendocument.text': true,
  },
  SHEET: {
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': true,
    'application/vnd.ms-excel': true,
    'application/vnd.oasis.opendocument.spreadsheet': true,
  },
};

var PANITIA_JSON_KEYS = {
  DOC: 'Maklumat Dokumen',
  OPTIONS: 'Butiran Perkara RPH',
  META: 'Metadata Ekstrak',
};

var PANITIA_DOC_KEYS = {
  SUBJECT: 'Mata Pelajaran',
  FORM: 'Tahap Tingkatan Tahun',
  CURRICULUM: 'Jenis Kurikulum',
  LANGUAGE: 'Bahasa Dokumen',
};

var PANITIA_META_KEYS = {
  DATE: 'Tarikh Ekstrak',
  TOTAL_FIELDS: 'Jumlah Perkara RPH',
  TOTAL_ITEMS: 'Jumlah Item Keseluruhan',
  NOTES: 'Catatan',
  SOURCE_FILE: 'Sumber Fail',
};

var PANITIA_SOURCE_KEYS = {
  FILE_ID: 'File ID',
  FILE_NAME: 'Nama Fail',
  MIME_TYPE: 'MIME Type',
};

function panitiaFail_(message) {
  return { success: false, data: null, error: message };
}

function panitiaNormalizeText_(value) {
  return String(value || '').trim();
}

function panitiaNormalizeBooleanFlag_(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;

  var normalized = panitiaNormalizeText_(value).toLowerCase();
  if (!normalized) return false;

  return (
    normalized === 'ya' ||
    normalized === 'y' ||
    normalized === 'yes' ||
    normalized === 'true' ||
    normalized === '1' ||
    normalized === 'aktif' ||
    normalized === 'active'
  );
}

function panitiaGetAuthorizedUserInfo_() {
  var userInfo = getUserInfoLightweight();

  // Recovery path: if lightweight cache is stale/missing, try direct reload once.
  if ((!userInfo || !userInfo.authorized) && typeof loadUserInfoFromSheet === 'function') {
    try {
      var sessionEmail = Session.getActiveUser().getEmail();
      if (sessionEmail) {
        var refreshedUser = loadUserInfoFromSheet(sessionEmail);
        if (refreshedUser && refreshedUser.authorized) {
          userInfo = refreshedUser;
        }
      }
    } catch (reloadErr) {}
  }

  if (!userInfo || !userInfo.authorized) {
    throw new Error('Akses ditolak. Pengguna tidak sah.');
  }

  userInfo.aktif = panitiaNormalizeBooleanFlag_(userInfo.aktif);
  return userInfo;
}

function panitiaParsePayloadJson_(payloadJson) {
  return typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
}

function panitiaRelayOwnerOperation_(operation, payload) {
  var userInfo = panitiaGetAuthorizedUserInfo_();
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: operation,
      payload: payload || {},
    }),
    JSON.stringify(userInfo),
  );
}

function panitiaNormalizeLanguageName_(codeOrName) {
  var raw = panitiaNormalizeText_(codeOrName);
  if (!raw) return PANITIA_LANGUAGE_CODE_TO_NAME.BM;

  if (PANITIA_LANGUAGE_CODE_TO_NAME[raw]) {
    return PANITIA_LANGUAGE_CODE_TO_NAME[raw];
  }

  var code = PANITIA_LANGUAGE_NAME_TO_CODE[raw.toLowerCase()];
  if (code && PANITIA_LANGUAGE_CODE_TO_NAME[code]) {
    return PANITIA_LANGUAGE_CODE_TO_NAME[code];
  }

  return PANITIA_LANGUAGE_CODE_TO_NAME.BM;
}

function panitiaNormalizeLanguageCode_(codeOrName) {
  var raw = panitiaNormalizeText_(codeOrName);
  if (!raw) return 'BM';

  if (PANITIA_LANGUAGE_CODE_TO_NAME[raw]) {
    return raw;
  }
  var upper = raw.toUpperCase();
  if (PANITIA_LANGUAGE_CODE_TO_NAME[upper]) {
    return upper;
  }

  return PANITIA_LANGUAGE_NAME_TO_CODE[raw.toLowerCase()] || 'BM';
}

function panitiaNormalizeItems_(items) {
  var rawItems = Array.isArray(items) ? items : [];
  var seen = {};
  var output = [];

  rawItems.forEach(function (item) {
    var clean = panitiaNormalizeText_(item);
    if (!clean) return;
    var key = clean.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    output.push(clean);
  });

  return output;
}

function panitiaSanitizeFileNamePart_(value) {
  return String(value || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function panitiaGetArasKelas_() {
  try {
    var sysInfo = getSystemInfo(false);
    var raw = String((sysInfo && sysInfo.aras_kelas) || '').trim();
    if (raw) return raw;
  } catch (e) {}
  return 'Tingkatan';
}

function panitiaGetFormDisplayName_(formKey) {
  var arasKelas = panitiaGetArasKelas_();
  var clean = panitiaNormalizeText_(formKey);
  if (/^\d+$/.test(clean)) {
    return arasKelas + ' ' + clean;
  }
  return clean || arasKelas;
}

function panitiaBuildPerkaraFileName_(subject, formKey) {
  var arasKelas = panitiaGetArasKelas_();
  var cleanSubject = panitiaSanitizeFileNamePart_(subject) || 'Mata_Pelajaran';
  var cleanForm = panitiaSanitizeFileNamePart_(panitiaGetFormDisplayName_(formKey)) || (panitiaSanitizeFileNamePart_(arasKelas) + '_1');
  return cleanSubject + '@' + cleanForm + PANITIA_PERKARA_FILE_EXT;
}

function panitiaBuildSourceFileName_(fileName) {
  var clean = panitiaSanitizeFileNamePart_(String(fileName || '').replace(/\.[^.]+$/, ''));
  var extMatch = String(fileName || '')
    .trim()
    .match(/(\.[^.]+)$/);
  var ext = extMatch ? extMatch[1] : '';
  return (clean || 'source') + ext;
}

function panitiaIsMimeInGroup_(mimeType, groupMap) {
  var cleanMime = String(mimeType || '')
    .toLowerCase()
    .trim();
  return !!(cleanMime && groupMap && groupMap[cleanMime]);
}

function panitiaExtractGoogleDocTextAsOwner_(fileId) {
  var doc = DocumentApp.openById(fileId);
  var body = doc.getBody();
  return body ? body.getText() : '';
}

function panitiaExtractGoogleSheetTextAsOwner_(fileId) {
  var ss = SpreadsheetApp.openById(fileId);
  var parts = [];

  ss.getSheets().forEach(function (sheet) {
    parts.push('[' + sheet.getName() + ']');
    var values = sheet.getDataRange().getDisplayValues();
    values.forEach(function (row) {
      parts.push(row.join('\t'));
    });
    parts.push('');
  });

  return parts.join('\n');
}

function panitiaBuildMultipartUploadPayload_(metadataObj, blob, boundary) {
  var head1 = '--' + boundary + '\r\n';
  head1 += 'Content-Type: application/json; charset=UTF-8\r\n\r\n';
  head1 += JSON.stringify(metadataObj || {}) + '\r\n';

  var head2 = '--' + boundary + '\r\n';
  head2 += 'Content-Type: ' + (blob.getContentType() || 'application/octet-stream') + '\r\n\r\n';

  var tail = '\r\n--' + boundary + '--';

  var bytes = [];
  bytes = bytes.concat(Utilities.newBlob(head1).getBytes());
  bytes = bytes.concat(Utilities.newBlob(head2).getBytes());
  bytes = bytes.concat(blob.getBytes());
  bytes = bytes.concat(Utilities.newBlob(tail).getBytes());
  return bytes;
}

function panitiaConvertFileForExtractionAsOwner_(file, targetGoogleMime, options) {
  var sourceBlob = file.getBlob();
  var boundary = 'panitia_' + Utilities.getUuid().replace(/-/g, '');
  var metadata = {
    title: 'tmp_extract_' + String(file.getName() || 'source').replace(/\.[^.]+$/, '') + '_' + Date.now(),
    mimeType: targetGoogleMime,
  };
  var uploadPayload = panitiaBuildMultipartUploadPayload_(metadata, sourceBlob, boundary);
  var token = ScriptApp.getOAuthToken();
  var opt = options || {};

  var url = 'https://www.googleapis.com/upload/drive/v2/files?uploadType=multipart&convert=true&supportsAllDrives=true';
  if (opt.ocr === true) {
    url += '&ocr=true';
    if (opt.ocrLanguage) {
      url += '&ocrLanguage=' + encodeURIComponent(String(opt.ocrLanguage));
    }
  }

  var response = UrlFetchApp.fetch(url, {
    method: 'post',
    muteHttpExceptions: true,
    contentType: 'multipart/related; boundary=' + boundary,
    headers: {
      Authorization: 'Bearer ' + token,
    },
    payload: uploadPayload,
  });

  var status = Number(response.getResponseCode());
  var bodyText = response.getContentText() || '';
  if (status < 200 || status >= 300) {
    throw new Error(
      'Gagal menukar fail sumber (HTTP ' +
        status +
        '). Pastikan akses Drive API sah. Butiran: ' +
        bodyText.slice(0, 400),
    );
  }

  var json;
  try {
    json = JSON.parse(bodyText);
  } catch (parseErr) {
    throw new Error('Respons conversion Drive API tidak sah.');
  }

  if (!json || !json.id) {
    throw new Error('Drive API tidak memulangkan ID fail conversion.');
  }

  return DriveApp.getFileById(json.id);
}

function panitiaFinalizeExtractedText_(text) {
  var clean = String(text || '')
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  if (clean.length > PANITIA_EXTRACT_TEXT_MAX_CHARS) {
    clean =
      clean.slice(0, PANITIA_EXTRACT_TEXT_MAX_CHARS) +
      '\n\n[TRUNCATED] Kandungan dipendekkan kepada ' +
      PANITIA_EXTRACT_TEXT_MAX_CHARS +
      ' aksara untuk pemprosesan AI.';
  }

  return clean;
}

function panitiaNormalizeGeminiModelName_(modelName) {
  if (typeof getConfiguredGeminiModelByRole_ === 'function') {
    var configured = getConfiguredGeminiModelByRole_('modelPanitiaDskp');
    if (configured) return configured;
  }
  var clean = panitiaNormalizeText_(modelName).replace(/^models\//i, '');
  return clean || 'gemini-flash-latest';
}

function panitiaExtractGeminiJsonFromHttpBody_(responseBody, modelName) {
  var data;
  try {
    data = JSON.parse(responseBody || '{}');
  } catch (parseErr) {
    return {
      success: false,
      message: 'Gemini response JSON parse failed: ' + parseErr,
    };
  }

  let aiText = '';
  if (typeof extractGeminiTextFromResponseData === 'function') {
    aiText = extractGeminiTextFromResponseData(data);
  } else {
    // fallback if helper is unavailable in runtime order
    if (Array.isArray(data)) {
      for (let i = 0; i < data.length; i++) {
        var chunk = data[i];
        if (
          chunk &&
          chunk.candidates &&
          chunk.candidates[0] &&
          chunk.candidates[0].content &&
          Array.isArray(chunk.candidates[0].content.parts)
        ) {
          chunk.candidates[0].content.parts.forEach(function (part) {
            if (part && typeof part.text === 'string') aiText += part.text;
          });
        }
      }
    }
  }

  if (!aiText || !String(aiText).trim()) {
    return {
      success: false,
      message: 'Tiada kandungan respons sah dari model ' + modelName + '.',
    };
  }

  try {
    if (typeof parseGeminiJsonText === 'function') {
      return {
        success: true,
        data: parseGeminiJsonText(aiText),
      };
    }

    return {
      success: true,
      data: JSON.parse(aiText),
    };
  } catch (parseAiErr) {
    return {
      success: false,
      message: 'Gemini respons tidak boleh diproses sebagai JSON: ' + parseAiErr,
    };
  }
}

function panitiaCallGeminiByTextAsOwner_(promptText, modelName) {
  var cleanModel = panitiaNormalizeGeminiModelName_(modelName);
  var finalPrompt = String(promptText || '');

  var httpResult = callGeminiHttpWithRetry_({
    modelName: cleanModel,
    endpointSuffix: ':streamGenerateContent',
    maxAttempts: 4,
    payloadBuilder: function (includeThinking) {
      var genCfg = {
        responseMimeType: 'application/json',
        maxOutputTokens: PANITIA_GEMINI_MAX_OUTPUT_TOKENS,
      };
      if (includeThinking) {
        genCfg.thinkingConfig = {
          thinkingLevel: 'HIGH',
        };
      }
      return {
        contents: [
          {
            role: 'user',
            parts: [{ text: finalPrompt }],
          },
        ],
        generationConfig: genCfg,
      };
    },
  });

  if (!httpResult.ok) {
    return {
      success: false,
      message: httpResult.message || 'Gemini Error (' + httpResult.code + ') model ' + cleanModel,
    };
  }

  return panitiaExtractGeminiJsonFromHttpBody_(httpResult.body, cleanModel);
}

function panitiaCallGeminiBySourceBlobAsOwner_(sourceBlob, sourceName, promptText, modelName) {
  var cleanModel = panitiaNormalizeGeminiModelName_(modelName);
  var blob = sourceBlob;
  var bytes = blob ? blob.getBytes() : null;

  if (!bytes || bytes.length === 0) {
    throw new Error('Fail sumber kosong atau gagal dibaca.');
  }
  if (bytes.length > PANITIA_MAX_INLINE_FILE_BYTES) {
    throw new Error(
      'Saiz fail sumber terlalu besar untuk pemprosesan terus AI (' +
        Math.round((bytes.length / (1024 * 1024)) * 10) / 10 +
        'MB). Had semasa: ' +
        Math.round(PANITIA_MAX_INLINE_FILE_BYTES / (1024 * 1024)) +
        'MB.',
    );
  }

  var finalPrompt = String(promptText || '');
  if (sourceName) {
    finalPrompt += '\n\n[MAKLUMAT FAIL TERLAMPIR]\nNama fail: ' + String(sourceName);
  }

  var encodedData = Utilities.base64Encode(bytes);
  var blobMimeType = blob.getContentType() || 'application/octet-stream';

  var httpResult = callGeminiHttpWithRetry_({
    modelName: cleanModel,
    endpointSuffix: ':streamGenerateContent',
    maxAttempts: 4,
    payloadBuilder: function (includeThinking) {
      var genCfg = {
        responseMimeType: 'application/json',
        maxOutputTokens: PANITIA_GEMINI_MAX_OUTPUT_TOKENS,
      };
      if (includeThinking) {
        genCfg.thinkingConfig = {
          thinkingLevel: 'HIGH',
        };
      }
      return {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: finalPrompt,
              },
              {
                inline_data: {
                  mime_type: blobMimeType,
                  data: encodedData,
                },
              },
            ],
          },
        ],
        generationConfig: genCfg,
      };
    },
  });

  if (!httpResult.ok) {
    return {
      success: false,
      message: httpResult.message || 'Gemini Error (' + httpResult.code + ') model ' + cleanModel,
    };
  }

  return panitiaExtractGeminiJsonFromHttpBody_(httpResult.body, cleanModel);
}

function panitiaCallGeminiBySourceFileAsOwner_(sourceFile, promptText, modelName) {
  var blob = sourceFile.getBlob();
  var sourceName = sourceFile && sourceFile.getName ? sourceFile.getName() : '';
  return panitiaCallGeminiBySourceBlobAsOwner_(blob, sourceName, promptText, modelName);
}

function panitiaParsePerkaraJsonText_(text) {
  if (!text) {
    throw new Error('JSON kosong atau tidak sah.');
  }

  var parsed = typeof text === 'string' ? JSON.parse(text) : text;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Struktur JSON tidak sah.');
  }

  return parsed;
}

function panitiaExtractOptionsKeyOrder_(jsonText) {
  var result = {};
  if (!jsonText || typeof jsonText !== 'string') return result;

  var optIdx = jsonText.search(/"(?:options|Butiran Perkara RPH)"\s*:\s*\{/);
  if (optIdx === -1) return result;

  var depth = 0;
  var inString = false;
  var escape = false;
  var currentString = '';
  var currentPerkara = null;

  var startPos = jsonText.indexOf('{', optIdx);
  for (var i = startPos; i < jsonText.length; i++) {
    var ch = jsonText[i];
    if (escape) {
      currentString += ch;
      escape = false;
      continue;
    }
    if (ch === '\\') {
      escape = true;
      continue;
    }
    if (ch === '"') {
      if (inString) {
        inString = false;
        var nextNonWs = i + 1;
        while (nextNonWs < jsonText.length && /\s/.test(jsonText[nextNonWs])) nextNonWs++;
        if (jsonText[nextNonWs] === ':') {
          if (depth === 1) {
            currentPerkara = currentString;
          } else if (depth === 2 && currentPerkara) {
            if (!result[currentPerkara]) result[currentPerkara] = [];
            result[currentPerkara].push(currentString);
          }
        }
        currentString = '';
      } else {
        inString = true;
        currentString = '';
      }
      continue;
    }
    if (inString) {
      currentString += ch;
      continue;
    }

    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) break;
      if (depth === 1) currentPerkara = null;
    }
  }

  return result;
}

function panitiaGetPerkaraJsonFolderAsOwner_() {
  var props = PropertiesService.getScriptProperties();
  var sysFolderId = '';
  try {
    if (typeof getSystemInfo === 'function') {
      sysFolderId = panitiaNormalizeText_((getSystemInfo(false) || {}).id_folder_perkara_rph);
    }
  } catch (sysErr) {}
  var cachedFolderId = sysFolderId || panitiaNormalizeText_(props.getProperty('ID_FOLDER_PERKARA_RPH'));
  if (cachedFolderId) {
    try {
      props.setProperty('ID_FOLDER_PERKARA_RPH', cachedFolderId);
      return DriveApp.getFolderById(cachedFolderId);
    } catch (cacheErr) {
      props.deleteProperty('ID_FOLDER_PERKARA_RPH');
    }
  }

  var masterSs = panitiaGetMasterSpreadsheetAsOwner_();
  var masterFile = DriveApp.getFileById(masterSs.getId());
  var parents = masterFile.getParents();
  var parentFolder = parents.hasNext() ? parents.next() : null;
  var folder = null;

  if (parentFolder) {
    var existing = parentFolder.getFoldersByName(PANITIA_PERKARA_FOLDER_NAME);
    if (existing.hasNext()) {
      folder = existing.next();
    } else {
      folder = parentFolder.createFolder(PANITIA_PERKARA_FOLDER_NAME);
    }
  } else {
    var rootExisting = DriveApp.getFoldersByName(PANITIA_PERKARA_FOLDER_NAME);
    if (rootExisting.hasNext()) {
      folder = rootExisting.next();
    } else {
      folder = DriveApp.createFolder(PANITIA_PERKARA_FOLDER_NAME);
    }
  }

  props.setProperty('ID_FOLDER_PERKARA_RPH', folder.getId());
  return folder;
}

var PANITIA_PERKARA_MANIFEST_KEY = 'PANITIA_PERKARA_MANIFEST';

function panitiaNormalizeManifestKey_(subject, formKey) {
  var s = String(subject || '').trim().toLowerCase().replace(/\s+/g, '_');
  var f = String(formKey || '').trim().toLowerCase().replace(/\s+/g, '_');
  return s + '|' + f;
}

function panitiaGetPerkaraManifest_() {
  try {
    var cached = CacheService.getScriptCache().get(PANITIA_PERKARA_MANIFEST_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {}

  try {
    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty(PANITIA_PERKARA_MANIFEST_KEY);
    if (raw) {
      try {
        CacheService.getScriptCache().put(PANITIA_PERKARA_MANIFEST_KEY, raw, 21600);
      } catch (cErr) {}
      return JSON.parse(raw);
    }
  } catch (pErr) {}

  // Jika manifest belum wujud dalam cache/PropertiesService:
  // JANGAN buka DriveApp/SpreadsheetApp secara terus kerana regular user (USER_ACCESSING) tiada kebenaran.
  // Gunakan Owner Relay jika tersedia, atau kembalikan {} secara selamat.
  try {
    if (typeof panitiaRelayOwnerOperation_ === 'function') {
      var relayRes = panitiaRelayOwnerOperation_('PANITIA_LIST_PERKARA_FILES', {});
      if (relayRes && relayRes.success && Array.isArray(relayRes.data)) {
        var manifest = {};
        relayRes.data.forEach(function (info) {
          if (info && info.subject && info.formKey) {
            manifest[panitiaNormalizeManifestKey_(info.subject, info.formKey)] = info.updatedAt;
            var digits = (String(info.formKey).match(/\d+/) || [''])[0];
            if (digits) {
              manifest[panitiaNormalizeManifestKey_(info.subject, digits)] = info.updatedAt;
            }
          }
        });
        panitiaSetPerkaraManifestCache_(manifest);
        return manifest;
      }
    }
  } catch (scanErr) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('panitiaGetPerkaraManifest_ relay error: ' + scanErr.toString());
    }
  }

  return {};
}

function panitiaSetPerkaraManifestCache_(manifest) {
  if (!manifest || typeof manifest !== 'object') return;
  var jsonStr = JSON.stringify(manifest);
  try {
    PropertiesService.getScriptProperties().setProperty(PANITIA_PERKARA_MANIFEST_KEY, jsonStr);
  } catch (pErr) {}
  try {
    CacheService.getScriptCache().put(PANITIA_PERKARA_MANIFEST_KEY, jsonStr, 21600);
  } catch (cErr) {}
}

function panitiaUpdatePerkaraManifestAsOwner_(subject, formKey, updatedAt, isDeleted) {
  try {
    var manifest = panitiaGetPerkaraManifest_() || {};
    var key = panitiaNormalizeManifestKey_(subject, formKey);
    var digits = (String(formKey || '').match(/\d+/) || [''])[0];
    var digitKey = digits ? panitiaNormalizeManifestKey_(subject, digits) : null;

    if (isDeleted) {
      delete manifest[key];
      if (digitKey) delete manifest[digitKey];
    } else {
      var ts = updatedAt || new Date().toISOString();
      manifest[key] = ts;
      if (digitKey) manifest[digitKey] = ts;
    }

    panitiaSetPerkaraManifestCache_(manifest);
    return manifest;
  } catch (err) {
    Logger.log('panitiaUpdatePerkaraManifestAsOwner_ error: ' + err);
    return {};
  }
}

function panitiaDeleteFilesByNameInFolder_(folder, fileName) {
  var files = folder.getFilesByName(fileName);
  var deletedCount = 0;
  while (files.hasNext()) {
    var file = files.next();
    try {
      file.setTrashed(true);
      deletedCount++;
    } catch (trashErr) {}
  }
  return deletedCount;
}

function panitiaFindFileByNameInFolder_(folder, fileName) {
  var files = folder.getFilesByName(fileName);
  while (files.hasNext()) {
    var file = files.next();
    if (!file.isTrashed()) {
      return file;
    }
  }
  return null;
}

function panitiaFindSubjectFormFile_(folder, subject, formKey, preferredFileName) {
  if (!folder) return null;

  var candidates = [];
  if (preferredFileName) {
    candidates.push(preferredFileName);
  }

  var standardName = panitiaBuildPerkaraFileName_(subject, formKey);
  if (candidates.indexOf(standardName) === -1) {
    candidates.push(standardName);
  }

  var cleanSubject = panitiaSanitizeFileNamePart_(subject);
  var cleanForm = panitiaSanitizeFileNamePart_(formKey);
  if (cleanSubject && cleanForm) {
    var rawName = cleanSubject + '@' + cleanForm + PANITIA_PERKARA_FILE_EXT;
    if (candidates.indexOf(rawName) === -1) candidates.push(rawName);

    if (/^\d+$/.test(cleanForm)) {
      var tingkatanName = cleanSubject + '@Tingkatan_' + cleanForm + PANITIA_PERKARA_FILE_EXT;
      if (candidates.indexOf(tingkatanName) === -1) candidates.push(tingkatanName);

      var tahunName = cleanSubject + '@Tahun_' + cleanForm + PANITIA_PERKARA_FILE_EXT;
      if (candidates.indexOf(tahunName) === -1) candidates.push(tahunName);
    }
  }

  // 1. Semak nama calon secara langsung (pantas)
  for (var i = 0; i < candidates.length; i++) {
    var file = panitiaFindFileByNameInFolder_(folder, candidates[i]);
    if (file) return file;
  }

  // 2. Semakan sandaran: imbas fail folder yang memadankan subjek dan formKey
  try {
    var files = folder.getFiles();
    var normSubj = cleanSubject.toLowerCase().replace(/_/g, '');
    var normForm = cleanForm.toLowerCase().replace(/_/g, '');
    var formDigits = (cleanForm.match(/\d+/) || [''])[0];

    while (files.hasNext()) {
      var f = files.next();
      if (f.isTrashed()) continue;
      var fName = String(f.getName() || '').trim();
      if (!/\.json$/i.test(fName)) continue;

      var atIdx = fName.indexOf('@');
      if (atIdx === -1) continue;

      var fileSubjPart = fName.slice(0, atIdx).toLowerCase().replace(/_/g, '');
      if (fileSubjPart !== normSubj) continue;

      var fileFormPart = fName.slice(atIdx + 1).replace(/\.json$/i, '').toLowerCase().replace(/_/g, '');
      if (fileFormPart === normForm) return f;
      if (formDigits && (fileFormPart === 'tingkatan' + formDigits || fileFormPart === 'tahun' + formDigits || fileFormPart === formDigits)) {
        return f;
      }
    }
  } catch (scanErr) {}

  return null;
}

function panitiaNormalizePerkaraBundle_(bundle, subject, formKey, sourceInfo, rawJsonText) {
  var input = bundle && typeof bundle === 'object' ? bundle : {};
  var docInput =
    input[PANITIA_JSON_KEYS.DOC] && typeof input[PANITIA_JSON_KEYS.DOC] === 'object' ?
      input[PANITIA_JSON_KEYS.DOC]
    : {};
  var optionsInput =
    input[PANITIA_JSON_KEYS.OPTIONS] && typeof input[PANITIA_JSON_KEYS.OPTIONS] === 'object' ?
      input[PANITIA_JSON_KEYS.OPTIONS]
    : {};
  var metaInput =
    input[PANITIA_JSON_KEYS.META] && typeof input[PANITIA_JSON_KEYS.META] === 'object' ?
      input[PANITIA_JSON_KEYS.META]
    : {};
  var cleanSubject = panitiaNormalizeText_(subject || docInput[PANITIA_DOC_KEYS.SUBJECT]);
  var cleanForm = panitiaNormalizeText_(formKey || docInput[PANITIA_DOC_KEYS.FORM]);

  var rawKeyOrders = rawJsonText ? panitiaExtractOptionsKeyOrder_(rawJsonText) : {};

  var normalized = {
    [PANITIA_JSON_KEYS.DOC]: {
      [PANITIA_DOC_KEYS.SUBJECT]: cleanSubject,
      [PANITIA_DOC_KEYS.FORM]: cleanForm,
      [PANITIA_DOC_KEYS.CURRICULUM]: panitiaNormalizeText_(docInput[PANITIA_DOC_KEYS.CURRICULUM] || 'KSSM'),
      [PANITIA_DOC_KEYS.LANGUAGE]: panitiaNormalizeText_(
        docInput[PANITIA_DOC_KEYS.LANGUAGE] || PANITIA_LANGUAGE_CODE_TO_NAME.BM,
      ),
    },
    [PANITIA_JSON_KEYS.OPTIONS]: {},
    [PANITIA_JSON_KEYS.META]: metaInput,
  };

  Object.keys(optionsInput).forEach(function (perkaraLabel) {
    var items = optionsInput[perkaraLabel];
    if (Array.isArray(items)) {
      normalized[PANITIA_JSON_KEYS.OPTIONS][perkaraLabel] = panitiaNormalizeItems_(items);
    } else if (items && typeof items === 'object') {
      var grouped = {};
      var orderList = [];

      if (rawKeyOrders && rawKeyOrders[perkaraLabel] && Array.isArray(rawKeyOrders[perkaraLabel]) && rawKeyOrders[perkaraLabel].length > 0) {
        orderList = rawKeyOrders[perkaraLabel].slice();
      } else if (Array.isArray(items._order) && items._order.length > 0) {
        orderList = items._order.filter(function (k) { return k !== '_order'; });
      } else {
        orderList = Object.keys(items).filter(function (k) { return k !== '_order'; });
      }

      var set = {};
      orderList.forEach(function (k) { set[k] = true; });
      Object.keys(items).forEach(function (k) {
        if (k !== '_order' && !set[k]) {
          orderList.push(k);
          set[k] = true;
        }
      });

      orderList.forEach(function (groupKey) {
        var groupItems = items[groupKey];
        if (Array.isArray(groupItems)) {
          grouped[groupKey] = panitiaNormalizeItems_(groupItems);
        } else if (groupItems && typeof groupItems === 'object') {
          grouped[groupKey] = groupItems;
        } else if (groupItems !== null && groupItems !== undefined) {
          var cleanText = panitiaNormalizeText_(groupItems);
          grouped[groupKey] = cleanText ? [cleanText] : [];
        } else {
          grouped[groupKey] = [];
        }
      });
      grouped._order = orderList;
      normalized[PANITIA_JSON_KEYS.OPTIONS][perkaraLabel] = grouped;
    }
  });

  normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.DATE] =
    normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.DATE] ||
    Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');

  if (Object.keys(normalized[PANITIA_JSON_KEYS.OPTIONS]).length > 0) {
    normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.TOTAL_FIELDS] = Object.keys(
      normalized[PANITIA_JSON_KEYS.OPTIONS],
    ).length;
    var totalItems = 0;
    Object.keys(normalized[PANITIA_JSON_KEYS.OPTIONS]).forEach(function (key) {
      var val = normalized[PANITIA_JSON_KEYS.OPTIONS][key];
      if (Array.isArray(val)) {
        totalItems += val.length;
      } else if (val && typeof val === 'object') {
        Object.keys(val).forEach(function (subKey) {
          if (Array.isArray(val[subKey])) {
            totalItems += val[subKey].length;
          }
        });
      }
    });
    normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.TOTAL_ITEMS] = totalItems;
  }

  if (!panitiaNormalizeText_(normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.NOTES])) {
    normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.NOTES] = '';
  }

  if (sourceInfo && typeof sourceInfo === 'object') {
    normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.SOURCE_FILE] = {
      [PANITIA_SOURCE_KEYS.FILE_ID]: sourceInfo.fileId || '',
      [PANITIA_SOURCE_KEYS.FILE_NAME]: sourceInfo.fileName || '',
      [PANITIA_SOURCE_KEYS.MIME_TYPE]: sourceInfo.mimeType || '',
    };
  }

  return normalized;
}

function panitiaMergeUniqueItems_(existingItems, incomingItems) {
  var merged = panitiaNormalizeItems_(existingItems);
  var seen = {};

  merged.forEach(function (item) {
    seen[String(item).toLowerCase()] = true;
  });

  panitiaNormalizeItems_(incomingItems).forEach(function (item) {
    var key = String(item).toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    merged.push(item);
  });

  return merged;
}

function panitiaMergePerkaraBundles_(existingBundle, incomingBundle, subject, formKey, sourceInfo) {
  var existingNormalized = panitiaNormalizePerkaraBundle_(existingBundle, subject, formKey);
  var incomingNormalized = panitiaNormalizePerkaraBundle_(incomingBundle, subject, formKey, sourceInfo);
  var existingOptions = existingNormalized[PANITIA_JSON_KEYS.OPTIONS] || {};
  var incomingOptions = incomingNormalized[PANITIA_JSON_KEYS.OPTIONS] || {};
  var mergedOptions = {};

  Object.keys(existingOptions).forEach(function (key) {
    var val = existingOptions[key];
    if (Array.isArray(val)) {
      mergedOptions[key] = panitiaNormalizeItems_(val);
    } else if (val && typeof val === 'object') {
      mergedOptions[key] = val;
    }
  });

  Object.keys(incomingOptions).forEach(function (key) {
    var val = incomingOptions[key];
    if (!Object.prototype.hasOwnProperty.call(mergedOptions, key)) {
      if (Array.isArray(val)) {
        mergedOptions[key] = panitiaNormalizeItems_(val);
      } else if (val && typeof val === 'object') {
        mergedOptions[key] = val;
      }
      return;
    }
    if (Array.isArray(mergedOptions[key]) && Array.isArray(val)) {
      mergedOptions[key] = panitiaMergeUniqueItems_(mergedOptions[key], val);
    } else if (typeof mergedOptions[key] === 'object' && typeof val === 'object') {
      var mergedGroup = Object.assign({}, mergedOptions[key]);
      Object.keys(val).forEach(function (subKey) {
        if (Array.isArray(mergedGroup[subKey]) && Array.isArray(val[subKey])) {
          mergedGroup[subKey] = panitiaMergeUniqueItems_(mergedGroup[subKey], val[subKey]);
        } else {
          mergedGroup[subKey] = val[subKey];
        }
      });
      mergedOptions[key] = mergedGroup;
    } else {
      mergedOptions[key] = val;
    }
  });

  return panitiaNormalizePerkaraBundle_(
    {
      [PANITIA_JSON_KEYS.DOC]: incomingNormalized[PANITIA_JSON_KEYS.DOC],
      [PANITIA_JSON_KEYS.OPTIONS]: mergedOptions,
      [PANITIA_JSON_KEYS.META]: incomingNormalized[PANITIA_JSON_KEYS.META],
    },
    subject,
    formKey,
    sourceInfo,
  );
}

function panitiaReadPerkaraBundleFromFile_(file) {
  if (!file) {
    throw new Error('Fail JSON tidak dijumpai.');
  }

  var jsonText = file.getBlob().getDataAsString();
  var parsed = panitiaParsePerkaraJsonText_(jsonText);
  var parsedDoc =
    parsed && parsed[PANITIA_JSON_KEYS.DOC] && typeof parsed[PANITIA_JSON_KEYS.DOC] === 'object' ?
      parsed[PANITIA_JSON_KEYS.DOC]
    : {};
  return panitiaNormalizePerkaraBundle_(parsed, parsedDoc[PANITIA_DOC_KEYS.SUBJECT], parsedDoc[PANITIA_DOC_KEYS.FORM], null, jsonText);
}

function panitiaCollectPerkaraFileInfo_(file) {
  var fileName = String(file.getName() || '').trim();
  var match = fileName.match(/^(.*)@(.+)\.json$/i);
  var subject = match ? match[1].replace(/_/g, ' ') : '';
  var form = match ? match[2].replace(/_/g, ' ') : '';
  var fileInfo = file.getDateUpdated ? file.getDateUpdated() : null;

  return {
    fileId: file.getId(),
    fileName: fileName,
    subject: subject,
    formKey: form,
    updatedAt: fileInfo ? fileInfo.toISOString() : '',
  };
}

function panitiaLoadPerkaraBundleAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var folder = panitiaGetPerkaraJsonFolderAsOwner_();

  // Sokongan mod batch jika payload mengandungi targets [...]
  if (payload && Array.isArray(payload.targets) && payload.targets.length > 0) {
    var resultMap = {};
    var manifest = panitiaGetPerkaraManifest_() || {};
    var manifestUpdated = false;

    payload.targets.forEach(function (tgt) {
      var s = panitiaNormalizeText_(tgt && tgt.subject);
      var f = panitiaNormalizeText_(tgt && tgt.formKey);
      var k = String(tgt && (tgt.key || (s + '|' + f))).trim();
      var fName = panitiaNormalizeText_(tgt && tgt.fileName);

      if (!s || !f) {
        resultMap[k] = { found: false, subject: s, formKey: f, bundle: null };
        return;
      }

      var file = panitiaFindSubjectFormFile_(folder, s, f, fName);
      if (!file) {
        resultMap[k] = { found: false, subject: s, formKey: f, bundle: null };
        return;
      }

      try {
        var bundle = panitiaReadPerkaraBundleFromFile_(file);
        var fileInfo = panitiaCollectPerkaraFileInfo_(file);
        resultMap[k] = {
          found: true,
          file: fileInfo,
          bundle: bundle,
        };

        // Selaraskan ke manifest
        if (fileInfo && fileInfo.updatedAt) {
          var mk1 = panitiaNormalizeManifestKey_(s, f);
          var mk2 = panitiaNormalizeManifestKey_(fileInfo.subject, fileInfo.formKey);
          manifest[mk1] = fileInfo.updatedAt;
          manifest[mk2] = fileInfo.updatedAt;
          var digits = (String(f).match(/\d+/) || [''])[0];
          if (digits) manifest[panitiaNormalizeManifestKey_(s, digits)] = fileInfo.updatedAt;
          manifestUpdated = true;
        }
      } catch (readErr) {
        Logger.log('panitiaLoadPerkaraBundleAsOwner_ batch read error for ' + k + ': ' + readErr);
        resultMap[k] = { found: false, error: String(readErr), bundle: null };
      }
    });

    if (manifestUpdated) {
      panitiaSetPerkaraManifestCache_(manifest);
    }

    return {
      isBatch: true,
      results: resultMap,
    };
  }

  // Mod tunggal
  var subject = panitiaNormalizeText_(payload && payload.subject);
  var formKey = panitiaNormalizeText_(payload && payload.formKey);
  var fileName = panitiaNormalizeText_(payload && payload.fileName);
  var file = panitiaFindSubjectFormFile_(folder, subject, formKey, fileName);
  var targetName = file ? file.getName() : (fileName || panitiaBuildPerkaraFileName_(subject, formKey));

  if (!file) {
    return {
      found: false,
      fileName: targetName,
      subject: subject,
      formKey: formKey,
      bundle: null,
    };
  }

  var bundle = panitiaReadPerkaraBundleFromFile_(file);
  var fileInfo = panitiaCollectPerkaraFileInfo_(file);

  // Selaraskan ke manifest secara automatik
  if (fileInfo && fileInfo.updatedAt) {
    try {
      var curManifest = panitiaGetPerkaraManifest_() || {};
      var mk1 = panitiaNormalizeManifestKey_(subject, formKey);
      var mk2 = panitiaNormalizeManifestKey_(fileInfo.subject, fileInfo.formKey);
      curManifest[mk1] = fileInfo.updatedAt;
      curManifest[mk2] = fileInfo.updatedAt;
      var d = (String(formKey).match(/\d+/) || [''])[0];
      if (d) curManifest[panitiaNormalizeManifestKey_(subject, d)] = fileInfo.updatedAt;
      panitiaSetPerkaraManifestCache_(curManifest);
    } catch (mErr) {}
  }

  return {
    found: true,
    file: fileInfo,
    bundle: bundle,
  };
}

function panitiaListPerkaraFilesAsOwner_(actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var folder = panitiaGetPerkaraJsonFolderAsOwner_();
  var files = folder.getFiles();
  var items = [];

  while (files.hasNext()) {
    var file = files.next();
    var name = String(file.getName() || '').trim();
    if (!/\.json$/i.test(name)) continue;
    items.push(panitiaCollectPerkaraFileInfo_(file));
  }

  items.sort(function (a, b) {
    return String(a.fileName).localeCompare(String(b.fileName));
  });

  // Segarkan manifest dalam ScriptProperties dan CacheService
  try {
    var manifest = {};
    items.forEach(function (info) {
      if (info.subject && info.formKey) {
        manifest[panitiaNormalizeManifestKey_(info.subject, info.formKey)] = info.updatedAt;
        var digits = (String(info.formKey).match(/\d+/) || [''])[0];
        if (digits) {
          manifest[panitiaNormalizeManifestKey_(info.subject, digits)] = info.updatedAt;
        }
      }
    });
    panitiaSetPerkaraManifestCache_(manifest);
  } catch (mErr) {}

  return {
    success: true,
    data: {
      folderId: folder.getId(),
      folderName: folder.getName(),
      files: items,
    },
    error: null,
  };
}

function panitiaSavePerkaraBundleAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var subject = panitiaNormalizeText_(payload && payload.subject);
  var formKey = panitiaNormalizeText_(payload && payload.formKey);
  var rawBundle =
    payload && payload.bundle ? payload.bundle
    : payload && payload.json ? payload.json
    : payload && payload.data ? payload.data
    : null;

  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }
  if (!formKey) {
    throw new Error(panitiaGetArasKelas_() + ' diperlukan.');
  }

  var normalizedBundle = panitiaNormalizePerkaraBundle_(rawBundle, subject, formKey, payload && payload.sourceInfo);
  if (!normalizedBundle[PANITIA_JSON_KEYS.META] || typeof normalizedBundle[PANITIA_JSON_KEYS.META] !== 'object') {
    normalizedBundle[PANITIA_JSON_KEYS.META] = {};
  }
  normalizedBundle[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.DATE] = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur',
    'yyyy-MM-dd',
  );
  var folder = panitiaGetPerkaraJsonFolderAsOwner_();
  var fileName = panitiaBuildPerkaraFileName_(subject, formKey);
  panitiaDeleteFilesByNameInFolder_(folder, fileName);

  var blob = Utilities.newBlob(JSON.stringify(normalizedBundle, null, 2), 'application/json', fileName);
  var file = folder.createFile(blob);
  var fileInfo = panitiaCollectPerkaraFileInfo_(file);

  // Kemas kini tarikh fail terkini dalam manifest
  panitiaUpdatePerkaraManifestAsOwner_(subject, formKey, fileInfo.updatedAt, false);

  return {
    success: true,
    data: {
      file: fileInfo,
      bundle: normalizedBundle,
    },
    error: null,
  };
}

function panitiaUploadSourceFileAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var folder = panitiaGetPerkaraJsonFolderAsOwner_();
  var fileName = panitiaBuildSourceFileName_(payload && payload.fileName);
  var base64Data = panitiaNormalizeText_(payload && (payload.base64Data || payload.fileBase64 || payload.fileData));
  var mimeType = panitiaNormalizeText_(payload && payload.mimeType) || 'application/octet-stream';

  if (!base64Data) {
    throw new Error('Data fail sumber diperlukan.');
  }

  if (!fileName) {
    throw new Error('Nama fail sumber diperlukan.');
  }

  var allowedMime = {
    'application/pdf': true,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': true,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': true,
    'application/msword': true,
    'application/vnd.ms-excel': true,
    'application/rtf': true,
    'application/vnd.oasis.opendocument.text': true,
    'application/vnd.oasis.opendocument.spreadsheet': true,
    'text/plain': true,
    'application/txt': true,
    'text/html': true,
    'text/markdown': true,
    'text/x-markdown': true,
    'application/x-markdown': true,
  };

  if (!allowedMime[mimeType] && mimeType !== 'application/octet-stream') {
    throw new Error('Format fail tidak disokong. Gunakan PDF, DOCX, HTML, MD, atau TXT.');
  }

  var bytes;
  try {
    bytes = Utilities.base64Decode(base64Data);
  } catch (decodeErr) {
    throw new Error('Data fail sumber tidak sah.');
  }

  panitiaDeleteFilesByNameInFolder_(folder, fileName);

  var blob = Utilities.newBlob(bytes, mimeType, fileName);
  var file = folder.createFile(blob);

  return {
    success: true,
    data: {
      file: panitiaCollectPerkaraFileInfo_(file),
    },
    error: null,
  };
}

function panitiaDeletePerkaraJsonAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var subject = panitiaNormalizeText_(payload && payload.subject);
  var formKey = panitiaNormalizeText_(payload && payload.formKey);
  var fileName = panitiaNormalizeText_(payload && payload.fileName) || panitiaBuildPerkaraFileName_(subject, formKey);
  var folder = panitiaGetPerkaraJsonFolderAsOwner_();
  var deleted = panitiaDeleteFilesByNameInFolder_(folder, fileName);

  // Padam entri daripada manifest
  panitiaUpdatePerkaraManifestAsOwner_(subject, formKey, null, true);

  return {
    success: true,
    data: {
      fileName: fileName,
      deletedCount: deleted,
    },
    error: null,
  };
}

function panitiaDeletePerkaraSourceFileAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var fileId = panitiaNormalizeText_(payload && payload.fileId);
  if (!fileId) {
    throw new Error('ID fail sumber diperlukan.');
  }

  var file = DriveApp.getFileById(fileId);
  file.setTrashed(true);

  return {
    success: true,
    data: {
      fileId: fileId,
      trashed: true,
    },
    error: null,
  };
}

function panitiaExtractSourceTextAsOwner_(file) {
  var mimeType = String(file.getMimeType() || '').toLowerCase();
  var fileId = file.getId();

  if (mimeType === 'application/vnd.google-apps.document') {
    return panitiaFinalizeExtractedText_(panitiaExtractGoogleDocTextAsOwner_(fileId));
  }

  if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    return panitiaFinalizeExtractedText_(panitiaExtractGoogleSheetTextAsOwner_(fileId));
  }

  if (
    mimeType.indexOf('text/') === 0 ||
    mimeType === 'application/json' ||
    mimeType === 'application/xml' ||
    mimeType === 'application/csv'
  ) {
    return panitiaFinalizeExtractedText_(file.getBlob().getDataAsString());
  }

  var convertedFile = null;
  try {
    if (panitiaIsMimeInGroup_(mimeType, PANITIA_SOURCE_MIME_GROUP.PDF)) {
      convertedFile = panitiaConvertFileForExtractionAsOwner_(file, MimeType.GOOGLE_DOCS, {
        ocr: true,
        ocrLanguage: 'ms',
      });
      return panitiaFinalizeExtractedText_(panitiaExtractGoogleDocTextAsOwner_(convertedFile.getId()));
    }

    if (panitiaIsMimeInGroup_(mimeType, PANITIA_SOURCE_MIME_GROUP.DOC)) {
      convertedFile = panitiaConvertFileForExtractionAsOwner_(file, MimeType.GOOGLE_DOCS, { ocr: false });
      return panitiaFinalizeExtractedText_(panitiaExtractGoogleDocTextAsOwner_(convertedFile.getId()));
    }

    if (panitiaIsMimeInGroup_(mimeType, PANITIA_SOURCE_MIME_GROUP.SHEET)) {
      convertedFile = panitiaConvertFileForExtractionAsOwner_(file, MimeType.GOOGLE_SHEETS, { ocr: false });
      return panitiaFinalizeExtractedText_(panitiaExtractGoogleSheetTextAsOwner_(convertedFile.getId()));
    }
  } finally {
    if (convertedFile) {
      try {
        convertedFile.setTrashed(true);
      } catch (cleanupErr) {}
    }
  }

  throw new Error(
    'Format fail tidak disokong untuk pengekstrakan teks automatik. Gunakan PDF, DOCX, XLSX, TXT, Google Docs, atau Google Sheets.',
  );
}

function panitiaBuildPromptItemList_(perkaraItems) {
  var cleanItems = panitiaNormalizeItems_(perkaraItems);
  if (!cleanItems.length) {
    cleanItems = [
      'Bidang',
      'Tajuk',
      'Tema',
      'Standard Kandungan',
      'Standard Pembelajaran',
      'Standard Prestasi',
      'Strategi Pengajaran dan Pembelajaran',
      'Aktiviti',
      'Refleksi',
    ];
  }

  return cleanItems.map(function (item) {
    return '- ' + item;
  });
}

function panitiaBuildExtractionPrompt_(subject, formKey, sourceFileName, perkaraItems, useExtractedTextFile) {
  var injectedItems = panitiaBuildPromptItemList_(perkaraItems);
  var inputModeText =
    useExtractedTextFile ? 'TXT hasil extraction daripada dokumen asal' : 'dokumen asal (PDF/DOCX/XLSX/TXT)';

  var perkaraItemsForPrompt = injectedItems
    .map(function (item) {
      return item.replace(/^- /, '');
    })
    .join('|');
  var arasKelas = panitiaGetArasKelas_();
  var firstPerkara = perkaraItemsForPrompt.split('|')[0] || 'Tajuk';
  var secondPerkara = perkaraItemsForPrompt.split('|')[1] || 'Perkara Kedua';

  if (typeof renderAiGesaan_ === 'function') {
    return renderAiGesaan_('PANITIA_PROCESS_PERKARA_JSON', {
      subject: subject,
      arasKelas: arasKelas,
      arasKelasLower: arasKelas.toLowerCase(),
      formKey: formKey,
      sourceFileName: sourceFileName,
      inputModeText: inputModeText,
      injectedItems: injectedItems.join('\n'),
      firstPerkara: firstPerkara,
      secondPerkara: secondPerkara,
    });
  }

  return [
    '[PERANAN DAN OBJEKTIF]',
    'Anda adalah seorang Pakar Analisis Data Dokumen Kurikulum Malaysia dan Jurutera Struktur Data JSON.',
    'Tugas utama anda adalah membaca, menganalisis, dan mengekstrak maklumat terperinci daripada fail yang dimuat naik.',
    'Maklumat yang diekstrak ialah item-item pilihan dropdown yang digunakan dalam penulisan Rancangan Pengajaran Harian (RPH) bagi guru di Malaysia.',
    'Output akhir mesti HANYA satu JSON sah, lengkap, konsisten, dan terus boleh digunakan oleh client-side Javascript.',
    '',
    '[KONTEKS TUGAS DAN FAIL INPUT]',
    'Mata pelajaran: ' + subject,
    panitiaGetArasKelas_() + ': ' + formKey,
    'Fail sumber: ' + sourceFileName,
    'Mod input: ' + inputModeText,
    '',
    '[ELEMEN YANG WAJIB DIEKSTRAK - INJECTION PERKARA RPH]',
    'Cari dan ekstrak item-item berikut daripada keseluruhan dokumen:',
    injectedItems.join('\n'),
    '',
    '[STRUKTUR OUTPUT - KRITIKAL]',
    'Output JSON MESTI mengandungi field "Butiran Perkara RPH" yang menyediakan senarai pilihan dropdown untuk SETIAP Perkara RPH yang disuntik di atas.',
    'Gunakan NAMA PERSIS dari senarai Perkara RPH di atas sebagai key dalam "Butiran Perkara RPH".',
    'SETIAP values MESTI menggunakan bahasa yang sama seperti bahasa pada key. Jika key dalam Bahasa Melayu, semua values mesti dalam Bahasa Melayu.',
    '',
    'Contoh struktur "Butiran Perkara RPH":',
    '{',
    '  "Bidang": ["Bidang Membaca", "Bidang Menulis", "Bidang Mendengar"],',
    '  "Tajuk": ["1.0 Tajuk", "2.0 Tajuk", "3.0 Tajuk"],',
    '  "Standard Kandungan": ["SK 1.1 Teks Standard Kandungan pertama", "SK 1.2 Teks SK kedua"],',
    '  "Standard Pembelajaran": ["SP 1.1.1 Teks Standard Pembelajaran pertama", "SP 1.1.2 Teks SP kedua", "SP 1.1.3 Teks SP ketiga"],',
    '  "Standard Prestasi": ["(SK 1.1) TP 1: Deskripsi...", "(SK 1.1) TP 2: Deskripsi..."],',
    '  "Aktiviti": ["Aktiviti 1: Perbincangan kumpulan", "Aktiviti 2: Lakonan"],',
    '  "Strategi Pengajaran dan Pembelajaran": ["Strategi 1", "Strategi 2"]',
    '}',
    '',
    '[PERATURAN EKSTRAKSI STANDARD PEMBELAJARAN - SANGAT PENTING]',
    'STANDARD PEMBELAJARAN (SP) biasanya LEBIH BANYAK daripada STANDARD KANDUNGAN (SK).',
    'Setiap Standard Kandungan boleh mempunyai 2-10 Standard Pembelajaran yang menghuraikan SK tersebut.',
    'Contoh: Jika ada 30 Standard Kandungan, minimum perlu 60-100+ Standard Pembelajaran.',
    'EKSTRAK SEMUA SP yang berkaitan dengan setiap SK - jangan skip atau potong!',
    'Format SP: "SP [Kod SP] [Teks penuh huraian SP]" (contoh: "SP 1.1.1 Murid boleh...")',
    '',
    '[PERATURAN EKSTRAKSI STANDARD PRESTASI - SANGAT PENTING]',
    'STANDARD PRESTASI mempunyai Tahap Penguasaan (TP) 1-6 yang berbeza untuk setiap SK.',
    'Setiap Tahap Penguasaan mesti mempunyai deskripsi lengkap yang jelas dan spesifik.',
    'EKSTRAK SEMUA STANDARD PRESTASI (Tahap Penguasaan) yang berkaitan dengan setiap SK - jangan skip atau potong!',
    'Format STANDARD PRESTASI: "(SK [Kod SK]) TP [N]: [Deskripsi lengkap]" (contoh: "(SK 1.1) TP 1: Menyatakan...")',
    '',
    'Jika mana-mana Perkara RPH tidak dijumpai dalam dokumen, cipta sekurang-kurangnya 10-25 item tambahan yang munasabah sebagai values untuk Perkara RPH tersebut.',
    'Pastikan semua item tambahan adalah berdasarkan mata pelajaran, ' + panitiaGetArasKelas_().toLowerCase() + ', dan konteks kandungan.',
    'Semua item tambahan mesti relevan, logik, dan sesuai untuk RPH guru di Malaysia.',
    'Jika Perkara RPH memerlukan item berupa senarai kod/nombor DAN tidak dijumpai dalam dokumen, JANGAN cipta item tambahan dengan kod/nombor rekaan, contohnya Nombor Muka Surat. Biarkan kosong jika tiada data sebenar.',
    'Semua values item tambahan mesti menggunakan bahasa/tulisan (atau diterjemah) mengikut bahasa/tulisan key yang sama.',
    '',
    '[PERATURAN KRITIKAL]',
    '1. Output mestilah JSON sahaja tanpa mukadimah/penutup/markdown fence.',
    '2. JSON mesti valid sepenuhnya (tiada trailing comma, quote mesti betul).',
    '3. Jangan guna null; jika tiada data, guna string kosong atau array kosong.',
    '4. Field "Butiran Perkara RPH" adalah WAJIB dan mesti ada untuk semua Perkara RPH yang disuntik.',
    '5. Elakkan data terpotong - imbas seluruh dokumen dengan teliti.',
    '6. Untuk Standard Kandungan (SK): ekstrak teks penuh (bukan hanya kod seperti 1.1).',
    '7. Untuk Standard Pembelajaran (SP): ekstrak SEMUA SP yang ada - SP biasanya 2-3x lebih banyak dari SK. Jika SP mengandungi huraian terperinci dalam beberapa poin, gabungkan semua poin dalam satu huraian lengkap SP. Jangan ubah ayat huraian. Jangan skip atau potong.',
    '8. Untuk Standard Prestasi: ekstrak deskripsi lengkap untuk setiap tahap BAGI SEMUA Standard Kandungan. Jika deskripsi lebih dari satu poin, gabungkan semua poin dalam satu deskripsi lengkap untuk setiap tahap. Jangan skip atau potong.',
    '9. Jangan kumpulkan pelbagai item berbeza dalam satu string - setiap item mesti dalam array element berasingan.',
    '10. Semua item tambahan tidak perlu ada terjemahan dalam bahasa lain dalam kurungan. Cukuplah ia ditulis dengan sesuatu bahasa sahaja bagi sesuatu RPH. Contohnya dalam item RPH Bahasa Arab, tidak perlu "حل المشكلات (Problem Solving)", cukup tulis "حل المشكلات".',
    '',
    '[SKEMA SASARAN - SIMPLIFIED]',
    '{',
    '  "Maklumat Dokumen": {',
    '    "Mata Pelajaran": "' + subject + '",',
    '    "Tahap Tingkatan Tahun": "' + formKey + '",',
    '    "Jenis Kurikulum": "DSKP/KSSR/KSSM",',
    '    "Bahasa Dokumen": "Bahasa Melayu/Bahasa Arab/English"',
    '  },',
    '  "Butiran Perkara RPH": {',
    '    "' + perkaraItemsForPrompt.split('|')[0] + '": ["Item 1", "Item 2", "Item 3", ...],',
    '    "' + (perkaraItemsForPrompt.split('|')[1] || 'Perkara Kedua') + '": ["Item 1", "Item 2", ...],',
    '    ... (semua Perkara RPH yang disuntik mesti ada)',
    '  },',
    '  "Metadata Ekstrak": {',
    '    "Tarikh Ekstrak": "YYYY-MM-DD", // tarikh sebenar ekstrak',
    '    "Jumlah Perkara RPH": 9,',
    '    "Jumlah Item Keseluruhan": 150,',
    '    "Catatan": ""',
    '  }',
    '}',
  ].join('\n');
}

function panitiaExtractAiJsonResult_(result) {
  if (!result) {
    throw new Error('Respons AI kosong.');
  }

  if (result.success === false) {
    throw new Error(result.message || result.error || 'AI gagal memproses dokumen.');
  }

  var candidate = typeof result.data !== 'undefined' ? result.data : result;
  if (candidate && candidate.bundle && typeof candidate.bundle === 'object') {
    candidate = candidate.bundle;
  }
  if (candidate && candidate.data && typeof candidate.data === 'object' && !candidate[PANITIA_JSON_KEYS.DOC]) {
    candidate = candidate.data;
  }

  if (typeof candidate === 'string') {
    candidate = JSON.parse(candidate);
  }

  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new Error('AI tidak mengembalikan objek JSON yang sah.');
  }

  return candidate;
}

function panitiaProcessPerkaraSourceFileAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var fileId = panitiaNormalizeText_(payload && payload.fileId);
  var subject = panitiaNormalizeText_(payload && payload.subject);
  var formKey = panitiaNormalizeText_(payload && payload.formKey);
  var modelName = panitiaNormalizeGeminiModelName_(payload && payload.modelName);
  var useTextExtraction = !!(payload && payload.useTextExtraction);
  var perkaraItems = panitiaNormalizeItems_(payload && payload.perkaraItems);

  if (!fileId) {
    throw new Error('ID fail sumber diperlukan.');
  }

  var file = DriveApp.getFileById(fileId);
  var prompt = panitiaBuildExtractionPrompt_(subject, formKey, file.getName(), perkaraItems, useTextExtraction);
  var aiResult;

  if (useTextExtraction) {
    var sourceText = panitiaExtractSourceTextAsOwner_(file);
    if (!sourceText || !String(sourceText).trim()) {
      throw new Error('Tiada teks dapat diekstrak daripada fail sumber.');
    }
    var textBlob = Utilities.newBlob(
      sourceText,
      'text/plain',
      'extracted_' + String(file.getName() || 'source').replace(/\.[^.]+$/, '') + '.txt',
    );
    aiResult = panitiaCallGeminiBySourceBlobAsOwner_(textBlob, textBlob.getName(), prompt, modelName);
  } else {
    aiResult = panitiaCallGeminiBySourceFileAsOwner_(file, prompt, modelName);
  }

  if (!aiResult || aiResult.success === false) {
    throw new Error((aiResult && (aiResult.message || aiResult.error)) || 'AI gagal memproses fail sumber.');
  }

  var extractedJson = panitiaExtractAiJsonResult_(aiResult);
  var normalizedBundle = panitiaNormalizePerkaraBundle_(extractedJson, subject, formKey, {
    fileId: fileId,
    fileName: file.getName(),
    mimeType: file.getMimeType(),
  });

  var existingFile = panitiaFindFileByNameInFolder_(
    panitiaGetPerkaraJsonFolderAsOwner_(),
    panitiaBuildPerkaraFileName_(subject, formKey),
  );
  if (existingFile) {
    try {
      var existingBundle = panitiaReadPerkaraBundleFromFile_(existingFile);
      normalizedBundle = panitiaMergePerkaraBundles_(existingBundle, normalizedBundle, subject, formKey, {
        fileId: fileId,
        fileName: file.getName(),
        mimeType: file.getMimeType(),
      });
    } catch (mergeError) {}
  }

  // Ensure extraction date reflects actual AI processing date, not AI-generated date text.
  if (!normalizedBundle[PANITIA_JSON_KEYS.META] || typeof normalizedBundle[PANITIA_JSON_KEYS.META] !== 'object') {
    normalizedBundle[PANITIA_JSON_KEYS.META] = {};
  }
  normalizedBundle[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.DATE] = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur',
    'yyyy-MM-dd',
  );

  return {
    success: true,
    data: {
      bundle: normalizedBundle,
      processing: {
        mode: useTextExtraction ? 'text_extraction' : 'native_document',
        modelName: modelName,
      },
    },
    error: null,
  };
}

// ==========================================
// API PUBLIK (dipanggil dari frontend)
// ==========================================

function apiPanitiaGetSubjects() {
  try {
    return panitiaRelayOwnerOperation_('PANITIA_GET_SUBJECTS', {});
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaGetSubjectDetails(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_GET_SUBJECT_DETAILS', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaCreateSubject(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_CREATE_SUBJECT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaRenameSubject(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_RENAME_SUBJECT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaDeleteSubject(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_DELETE_SUBJECT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSetSubjectActiveStatus(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_SET_SUBJECT_ACTIVE_STATUS', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSaveFormConfig(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_SAVE_FORM_CONFIG', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaListPerkaraFiles() {
  try {
    return panitiaRelayOwnerOperation_('PANITIA_LIST_PERKARA_FILES', {});
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaLoadPerkaraJson(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_LOAD_PERKARA_JSON', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSavePerkaraJson(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_SAVE_PERKARA_JSON', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaDeletePerkaraJson(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_DELETE_PERKARA_JSON', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaUploadPerkaraSourceFile(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_UPLOAD_SOURCE_FILE', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaDeletePerkaraSourceFile(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_DELETE_SOURCE_FILE', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaProcessPerkaraSourceFile(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_PROCESS_SOURCE_FILE', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaCheckSubjectFilesStatus(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_CHECK_SUBJECT_FILES_STATUS', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaGetPerkaraManifest() {
  try {
    return {
      success: true,
      data: panitiaGetPerkaraManifest_(),
      error: null,
    };
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaGetRPT(payloadJson, sesi) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    if (sesi && !payload.sesi) payload.sesi = sesi;
    return panitiaRelayOwnerOperation_('PANITIA_GET_RPT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSaveRPT(payloadJson, sesi) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    if (sesi && !payload.sesi) payload.sesi = sesi;
    return panitiaRelayOwnerOperation_('PANITIA_SAVE_RPT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaCopyRPTFromSession(payloadJson) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_COPY_RPT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

var PANITIA_PBD_CACHE_PREFIX = 'PANITIA_PBD_V1_';
var PANITIA_PBD_CACHE_TTL_SECONDS = 300;

function panitiaGetPbdCacheKey_(subject, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  return (
    PANITIA_PBD_CACHE_PREFIX +
    targetSesi +
    '_' +
    Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(
        Utilities.DigestAlgorithm.MD5,
        String(subject || '').replace(/\s+/g, ' ').trim().toLowerCase(),
      ),
    )
  );
}

function apiPanitiaGetPbdAnalysis(payloadJson, sesi) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    if (sesi && !payload.sesi) payload.sesi = sesi;
    var relayRes = panitiaRelayOwnerOperation_('PANITIA_GET_PBD_ANALISIS', payload);
    if (relayRes && relayRes.success) {
      return relayRes;
    }

    var relayErrMsg = String((relayRes && (relayRes.error || relayRes.message)) || '').trim();
    if (relayErrMsg.indexOf('Akses ditolak') === -1 && typeof getContainerSheetPBD === 'function') {
      try {
        var directUser = panitiaGetAuthorizedUserInfo_();
        var directData = panitiaGetPbdAnalysisAsOwner_(payload, directUser);
        return { success: true, data: directData, error: null };
      } catch (directErr) {
        Logger.log('apiPanitiaGetPbdAnalysis direct fallback warning: ' + directErr.toString());
      }
    }

    return relayRes || panitiaFail_('Gagal memuatkan Analisis PBD Panitia.');
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

var PANITIA_RPH_ANALISIS_CACHE_PREFIX = 'PANITIA_RPH_V2_';
var PANITIA_RPH_ANALISIS_CACHE_TTL_SECONDS = 300;

function panitiaGetRphAnalisisCacheKey_(subject, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  return (
    PANITIA_RPH_ANALISIS_CACHE_PREFIX +
    targetSesi +
    '_' +
    Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(
        Utilities.DigestAlgorithm.MD5,
        String(subject || '').replace(/\s+/g, ' ').trim().toLowerCase(),
      ),
    )
  );
}

function apiPanitiaGetRphAnalysis(payloadJson, sesi) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    if (sesi && !payload.sesi) payload.sesi = sesi;
    var relayRes = panitiaRelayOwnerOperation_('PANITIA_GET_RPH_ANALISIS', payload);
    if (relayRes && relayRes.success) {
      return relayRes;
    }

    var relayErrMsg = String((relayRes && (relayRes.error || relayRes.message)) || '').trim();
    if (relayErrMsg.indexOf('Akses ditolak') === -1 && typeof getContainerSheetRPH === 'function') {
      try {
        var directUser = panitiaGetAuthorizedUserInfo_();
        var directData = panitiaGetRphAnalysisAsOwner_(payload, directUser);
        return { success: true, data: directData, error: null };
      } catch (directErr) {
        Logger.log('apiPanitiaGetRphAnalysis direct fallback warning: ' + directErr.toString());
      }
    }

    return relayRes || panitiaFail_('Gagal memuatkan Analisis RPH Panitia.');
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSaveRphAnalysisConfig(payloadJson, sesi) {
  try {
    var payload = panitiaParsePayloadJson_(payloadJson);
    if (sesi && !payload.sesi) payload.sesi = sesi;
    var relayRes = panitiaRelayOwnerOperation_('PANITIA_SAVE_RPH_ANALISIS_CONFIG', payload);
    if (relayRes && relayRes.success) {
      return relayRes;
    }

    var relayErrMsg = String((relayRes && (relayRes.error || relayRes.message)) || '').trim();
    if (relayErrMsg.indexOf('Akses ditolak') === -1 && typeof panitiaSaveRphAnalisisConfigAsOwner_ === 'function') {
      try {
        var directUser = panitiaGetAuthorizedUserInfo_();
        var directData = panitiaSaveRphAnalisisConfigAsOwner_(payload, directUser);
        return { success: true, data: directData, error: null };
      } catch (directErr) {
        return panitiaFail_(directErr && directErr.message ? directErr.message : directErr.toString());
      }
    }

    return relayRes || panitiaFail_('Gagal menyimpan tetapan Analisis RPH Panitia.');
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

// ==========================================
// OWNER CONTEXT HANDLERS (dipanggil dispatcher)
// ==========================================

function panitiaGetMasterSpreadsheetAsOwner_() {
  var masterSheetId = panitiaNormalizeText_(PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID'));
  if (masterSheetId) {
    return SpreadsheetApp.openById(masterSheetId);
  }

  if (typeof getMasterSpreadsheet_ === 'function') {
    return getMasterSpreadsheet_();
  }

  return getSystemSpreadsheet_();
}

function panitiaGetSheetMataPelajaranAsOwner_() {
  var ss = panitiaGetMasterSpreadsheetAsOwner_();
  var sheet = ss.getSheetByName('MataPelajaran');

  if (!sheet) {
    sheet = ss.insertSheet('MataPelajaran');
    sheet.getRange(1, 1, 1, 8).setValues([
      ['id', 'mata_pelajaran', 'tingkatan_tahun', 'bahasa_rph', 'perkara_rph', 'perkara_rpt', 'aktif', 'tetapan_analisis_rph'],
    ]);
  }

  return sheet;
}

function panitiaValidateActiveActorAsOwner_(actorUser) {
  if (!actorUser || !actorUser.authorized) {
    throw new Error('Akses ditolak. Pengguna tidak sah.');
  }

  var actorEmail = panitiaNormalizeText_(actorUser.emel_guru || actorUser.email).toLowerCase();
  if (!actorEmail) {
    throw new Error('Akses ditolak. Emel pengguna tidak sah.');
  }

  var ss = panitiaGetMasterSpreadsheetAsOwner_();
  var sheet = ss.getSheetByName('SenaraiGuru');
  if (!sheet) {
    throw new Error('Sheet SenaraiGuru tidak dijumpai.');
  }

  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    var email = panitiaNormalizeText_(row[0]).toLowerCase();
    if (email !== actorEmail) continue;

    var aktif = panitiaNormalizeBooleanFlag_(row[11]);
    if (!aktif) {
      throw new Error('Akses ditolak. Pengguna tidak aktif.');
    }

    return {
      email: actorEmail,
      nama: panitiaNormalizeText_(row[1]),
      aktif: aktif,
      ia_pentadbir_sekolah: panitiaNormalizeBooleanFlag_(row[7]),
      ia_pengurus_nizom: panitiaNormalizeBooleanFlag_(row[8]),
      ia_pelawat: panitiaNormalizeBooleanFlag_(row[9]),
    };
  }

  throw new Error('Akses ditolak. Pengguna tidak berdaftar dalam SenaraiGuru.');
}

function panitiaEnsureSubjectManagerActorAsOwner_(actorInfo) {
  if (!actorInfo) {
    throw new Error('Akses ditolak. Maklumat pengguna tidak sah.');
  }

  var isManager = !!(actorInfo.ia_pentadbir_sekolah || actorInfo.ia_pengurus_nizom);
  if (!isManager) {
    throw new Error('Akses ditolak. Hanya pentadbir sekolah atau pengurus nizom dibenarkan.');
  }
}

function panitiaParseAnalisisConfigJson_(rawVal) {
  var str = String(rawVal || '').trim();
  if (!str) return null;
  try {
    var parsed = JSON.parse(str);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
}

function panitiaReadRowsAsOwner_() {
  var sheet = panitiaGetSheetMataPelajaranAsOwner_();
  var values = sheet.getDataRange().getValues();
  if (!values || values.length <= 1) return [];

  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var isAktif =
      typeof isMataPelajaranRowActive_ === 'function'
        ? isMataPelajaranRowActive_(row[6])
        : String(row[6] === undefined || row[6] === null ? '' : row[6]).trim() !== '0';
    rows.push({
      rowIndex: i + 1,
      id: panitiaNormalizeText_(row[0]),
      subject: panitiaNormalizeText_(row[1]),
      form: panitiaNormalizeText_(row[2]),
      languageName: panitiaNormalizeLanguageName_(row[3]),
      items: panitiaNormalizeItems_(panitiaNormalizeText_(row[4]).split('|')),
      perkaraRptItems: panitiaNormalizeItems_(panitiaNormalizeText_(row[5]).split('|')),
      aktif: isAktif,
      tetapanAnalisisRph: panitiaParseAnalisisConfigJson_(row[7]),
    });
  }

  return rows;
}

function panitiaRebuildSubjectConfigCacheAsOwner_() {
  var rows = panitiaReadRowsAsOwner_();
  var activeMap = {};
  var inactiveMap = {};

  rows.forEach(function (row) {
    if (!row.subject || !row.form) return;

    var key = row.subject + '|' + row.form;
    var entry = {
      id: row.id || '',
      bahasa: row.languageName,
      perkara: row.items.slice(),
    };

    if (row.aktif !== false) {
      activeMap[key] = entry;
    } else {
      inactiveMap[key] = entry;
    }
  });

  robustCacheSet(CACHE_KEY_SUBJECT_CONFIG, activeMap, 21600);
  var inactiveCacheKey =
    typeof CACHE_KEY_SUBJECT_CONFIG_INACTIVE !== 'undefined'
      ? CACHE_KEY_SUBJECT_CONFIG_INACTIVE
      : 'subject_config_inactive';
  robustCacheSet(inactiveCacheKey, inactiveMap, 21600);

  var cacheVersion = new Date().getTime();
  PropertiesService.getScriptProperties().setProperty('CACHE_VERSION', String(cacheVersion));

  return { cacheVersion: cacheVersion };
}

function panitiaGetFormLabel_(formKey) {
  var arasKelas = panitiaGetArasKelas_();
  var clean = panitiaNormalizeText_(formKey);
  if (/^\d+$/.test(clean)) {
    return arasKelas + ' ' + clean;
  }
  return clean;
}

function panitiaSortForms_(a, b) {
  var aNum = /^\d+$/.test(a.formKey) ? parseInt(a.formKey, 10) : null;
  var bNum = /^\d+$/.test(b.formKey) ? parseInt(b.formKey, 10) : null;

  if (aNum !== null && bNum !== null) {
    return aNum - bNum;
  }
  if (aNum !== null) return -1;
  if (bNum !== null) return 1;

  return a.formKey.localeCompare(b.formKey);
}

function panitiaGetSubjectsAsOwner_(actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var rows = panitiaReadRowsAsOwner_();
  var byKey = {};

  rows.forEach(function (row) {
    if (!row.subject) return;
    var key = row.subject.toLowerCase();
    if (!byKey[key]) {
      byKey[key] = { name: row.subject, hasActive: row.aktif !== false };
    } else if (row.aktif !== false) {
      if (!byKey[key].hasActive) {
        byKey[key].name = row.subject;
      }
      byKey[key].hasActive = true;
    }
  });

  var subjects = [];
  var inactiveSubjects = [];

  Object.keys(byKey).forEach(function (key) {
    if (byKey[key].hasActive) {
      subjects.push(byKey[key].name);
    } else {
      inactiveSubjects.push(byKey[key].name);
    }
  });

  subjects.sort(function (a, b) {
    return a.localeCompare(b);
  });
  inactiveSubjects.sort(function (a, b) {
    return a.localeCompare(b);
  });

  return { subjects: subjects, inactiveSubjects: inactiveSubjects };
}

function panitiaGetSubjectDetailsAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var subject = panitiaNormalizeText_(payload && payload.subject);
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  var rows = panitiaReadRowsAsOwner_();
  var normalizedSubject = subject.toLowerCase();
  var formMap = {};

  rows.forEach(function (row) {
    if (!row.subject) return;
    if (row.subject.toLowerCase() !== normalizedSubject) return;

    var key = row.form || '1';
    formMap[key] = {
      id: row.id || '',
      formKey: key,
      formLabel: panitiaGetFormLabel_(key),
      languageCode: panitiaNormalizeLanguageCode_(row.languageName),
      languageName: panitiaNormalizeLanguageName_(row.languageName),
      items: row.items.slice(),
      perkaraRptItems: (row.perkaraRptItems || []).slice(),
    };
  });

  var forms = Object.keys(formMap)
    .map(function (key) {
      return formMap[key];
    })
    .sort(panitiaSortForms_);

  var jsonMetaByFormKey = {};
  try {
    var folder = panitiaGetPerkaraJsonFolderAsOwner_();
    forms.forEach(function (formObj) {
      var expectedFileName = panitiaBuildPerkaraFileName_(subject, formObj.formKey);
      var file = panitiaFindSubjectFormFile_(folder, subject, formObj.formKey, expectedFileName);
      var actualFileName = file ? file.getName() : expectedFileName;
      if (file) {
        var info = panitiaCollectPerkaraFileInfo_(file);
        info.exists = true;
        info.subject = subject;
        info.formKey = formObj.formKey;
        info.fileName = actualFileName;
        jsonMetaByFormKey[formObj.formKey] = info;
      } else {
        jsonMetaByFormKey[formObj.formKey] = {
          exists: false,
          fileName: expectedFileName,
          subject: subject,
          formKey: formObj.formKey,
          fileId: null,
          updatedAt: '',
        };
      }
    });
  } catch (scanErr) {}

  return {
    subject: subject,
    forms: forms,
    jsonMetaByFormKey: jsonMetaByFormKey,
  };
}

function panitiaCheckSubjectFilesStatusAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var subject = panitiaNormalizeText_(payload && payload.subject);
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  var formKeys = Array.isArray(payload && payload.forms) ? payload.forms : ['1', '2', '3', '4', '5'];
  var jsonMetaByFormKey = {};

  try {
    var folder = panitiaGetPerkaraJsonFolderAsOwner_();
    formKeys.forEach(function (formKeyRaw) {
      var formKey = panitiaNormalizeText_(formKeyRaw);
      if (!formKey) return;
      var expectedFileName = panitiaBuildPerkaraFileName_(subject, formKey);
      var file = panitiaFindSubjectFormFile_(folder, subject, formKey, expectedFileName);
      var actualFileName = file ? file.getName() : expectedFileName;
      if (file) {
        var info = panitiaCollectPerkaraFileInfo_(file);
        info.exists = true;
        info.subject = subject;
        info.formKey = formKey;
        info.fileName = actualFileName;
        jsonMetaByFormKey[formKey] = info;
      } else {
        jsonMetaByFormKey[formKey] = {
          exists: false,
          fileName: expectedFileName,
          subject: subject,
          formKey: formKey,
          fileId: null,
          updatedAt: '',
        };
      }
    });
  } catch (scanErr) {}

  return {
    subject: subject,
    jsonMetaByFormKey: jsonMetaByFormKey,
  };
}

function panitiaCreateSubjectAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var subject = panitiaNormalizeText_(payload && payload.subject);
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  var rows = panitiaReadRowsAsOwner_();
  var normalizedSubject = subject.toLowerCase();
  var matchedRows = rows.filter(function (row) {
    return row.subject && row.subject.toLowerCase() === normalizedSubject;
  });

  if (matchedRows.length > 0) {
    var activeMatch = null;
    for (var m = 0; m < matchedRows.length; m++) {
      if (matchedRows[m].aktif !== false) {
        activeMatch = matchedRows[m];
        break;
      }
    }
    var canonicalRow = activeMatch || matchedRows[0];
    var isMatchedActive = !!activeMatch;

    return {
      subject: canonicalRow.subject,
      created: false,
      existed: true,
      isActive: isMatchedActive,
      message: isMatchedActive
        ? 'Mata pelajaran telah wujud. Membuka data sedia ada.'
        : 'Mata pelajaran telah wujud dalam senarai tidak aktif. Membuka data sedia ada.',
    };
  }

  var sheet = panitiaGetSheetMataPelajaranAsOwner_();
  panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
  var nextRow = sheet.getLastRow() + 1;
  if (nextRow > sheet.getMaxRows()) {
    sheet.insertRowsAfter(sheet.getMaxRows(), 1);
  }
  sheet.getRange(nextRow, 1, 1, 8).setValues([
    [Utilities.getUuid(), subject, '1', PANITIA_LANGUAGE_CODE_TO_NAME.BM, '', '', 1, ''],
  ]);

  panitiaRebuildSubjectConfigCacheAsOwner_();

  return {
    subject: subject,
    created: true,
    existed: false,
    isActive: true,
    message: 'Mata pelajaran baharu berjaya dicipta.',
  };
}

function panitiaRenameSubjectAsOwner_(payload, actorUser) {
  var actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureSubjectManagerActorAsOwner_(actorInfo);

  var oldSubject = panitiaNormalizeText_(payload && payload.oldSubject);
  var newSubject = panitiaNormalizeText_(payload && payload.newSubject);

  if (!oldSubject || !newSubject) {
    throw new Error('Nama subjek asal dan baharu diperlukan.');
  }

  if (oldSubject === newSubject) {
    return {
      oldSubject: oldSubject,
      newSubject: newSubject,
      updatedCount: 0,
      message: 'Tiada perubahan nama subjek.',
    };
  }

  var sheet = panitiaGetSheetMataPelajaranAsOwner_();
  var values = sheet.getDataRange().getValues();
  var sourceRows = [];
  var hasTargetConflict = false;

  for (var i = 1; i < values.length; i++) {
    var rowSubject = panitiaNormalizeText_(values[i][1]);
    if (!rowSubject) continue;

    if (rowSubject.toLowerCase() === oldSubject.toLowerCase()) {
      sourceRows.push(i + 1);
      continue;
    }

    if (rowSubject.toLowerCase() === newSubject.toLowerCase()) {
      hasTargetConflict = true;
    }
  }

  if (sourceRows.length === 0) {
    throw new Error('Subjek asal tidak dijumpai.');
  }

  if (hasTargetConflict) {
    throw new Error('Nama subjek baharu telah wujud. Sila guna nama lain.');
  }

  sourceRows.forEach(function (rowIndex) {
    sheet.getRange(rowIndex, 2).setValue(newSubject);
  });

  var renamedFilesCount = 0;
  try {
    var folder = panitiaGetPerkaraJsonFolderAsOwner_();
    var files = folder.getFiles();
    var oldPrefix = panitiaSanitizeFileNamePart_(oldSubject) + '@';
    var oldPrefixLower = oldPrefix.toLowerCase();
    var newPrefix = panitiaSanitizeFileNamePart_(newSubject) + '@';

    while (files.hasNext()) {
      var file = files.next();
      var fileName = String(file.getName() || '').trim();
      if (!file.isTrashed() && fileName.toLowerCase().indexOf(oldPrefixLower) === 0 && /\.json$/i.test(fileName)) {
        var newFileName = newPrefix + fileName.slice(oldPrefix.length);
        try {
          var bundle = panitiaReadPerkaraBundleFromFile_(file);
          if (bundle && bundle[PANITIA_JSON_KEYS.DOC]) {
            bundle[PANITIA_JSON_KEYS.DOC][PANITIA_DOC_KEYS.SUBJECT] = newSubject;
            file.setContent(JSON.stringify(bundle, null, 2));
          }
        } catch (updateContentErr) {}

        file.setName(newFileName);
        renamedFilesCount++;
      }
    }
  } catch (fileRenameErr) {}

  panitiaRebuildSubjectConfigCacheAsOwner_();

  return {
    oldSubject: oldSubject,
    newSubject: newSubject,
    updatedCount: sourceRows.length,
    renamedFilesCount: renamedFilesCount,
    message: 'Nama mata pelajaran berjaya dikemaskini.',
  };
}

function panitiaSetSubjectActiveStatusAsOwner_(payload, actorUser) {
  var actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureSubjectManagerActorAsOwner_(actorInfo);

  var subject = panitiaNormalizeText_(payload && payload.subject);
  if (!subject) {
    throw new Error('Nama subjek diperlukan.');
  }

  var rawAktif = payload ? payload.aktif : 0;
  var targetAktif =
    rawAktif === 0 || rawAktif === false || String(rawAktif).trim() === '0' ? 0 : 1;

  var sheet = panitiaGetSheetMataPelajaranAsOwner_();
  panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
  var values = sheet.getDataRange().getValues();
  var matchedRows = [];
  var canonicalSubject = subject;

  for (var i = 1; i < values.length; i++) {
    var rowSubject = panitiaNormalizeText_(values[i][1]);
    if (!rowSubject) continue;
    if (rowSubject.toLowerCase() === subject.toLowerCase()) {
      if (matchedRows.length === 0) canonicalSubject = rowSubject;
      matchedRows.push(i + 1);
    }
  }

  if (matchedRows.length === 0) {
    throw new Error('Subjek tidak dijumpai.');
  }

  matchedRows.forEach(function (rowIndex) {
    sheet.getRange(rowIndex, 7).setValue(targetAktif);
  });

  panitiaRebuildSubjectConfigCacheAsOwner_();

  return {
    subject: canonicalSubject,
    aktif: targetAktif,
    updatedRows: matchedRows.length,
    message:
      targetAktif === 0
        ? 'Mata pelajaran berjaya dinyahaktifkan.'
        : 'Mata pelajaran berjaya diaktifkan semula.',
  };
}

function panitiaDeleteSubjectAsOwner_(payload, actorUser) {
  return panitiaSetSubjectActiveStatusAsOwner_(
    {
      subject: payload && payload.subject,
      aktif: 0,
    },
    actorUser,
  );
}

function panitiaSaveFormConfigAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  var subject = panitiaNormalizeText_(payload && payload.subject);
  var formKey = panitiaNormalizeText_(payload && payload.formKey);
  var languageName = panitiaNormalizeLanguageName_(payload && payload.languageCode);
  var items = panitiaNormalizeItems_(payload && payload.items);
  var recordId = panitiaNormalizeText_(payload && payload.id);

  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  if (!formKey) {
    throw new Error(panitiaGetArasKelas_() + ' diperlukan.');
  }

  var sheet = panitiaGetSheetMataPelajaranAsOwner_();
  var values = sheet.getDataRange().getValues();
  var targetRows = [];

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var rowId = panitiaNormalizeText_(row[0]);
    var rowSubject = panitiaNormalizeText_(row[1]);
    var rowForm = panitiaNormalizeText_(row[2]);

    if (
      (recordId && rowId === recordId) ||
      (!recordId && rowSubject.toLowerCase() === subject.toLowerCase() && rowForm === formKey)
    ) {
      targetRows.push(i + 1);
    }
  }

  if (items.length === 0) {
    for (var d = targetRows.length - 1; d >= 0; d--) {
      sheet.deleteRow(targetRows[d]);
    }

    panitiaRebuildSubjectConfigCacheAsOwner_();

    return {
      subject: subject,
      formKey: formKey,
      deleted: true,
      saved: false,
      message: 'Rekod dipadam kerana tiada perkara RPH.',
    };
  }

  var perkaraValue = items.join('|');
  var finalId = '';

  if (targetRows.length > 0) {
    var targetRowIndex = targetRows[0];
    var existingRowId = panitiaNormalizeText_(values[targetRowIndex - 1][0]);
    finalId = existingRowId || recordId || Utilities.getUuid();

    sheet.getRange(targetRowIndex, 1, 1, 5).setValues([[finalId, subject, formKey, languageName, perkaraValue]]);

    for (var x = targetRows.length - 1; x >= 1; x--) {
      sheet.deleteRow(targetRows[x]);
    }
  } else {
    panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
    var inheritedAktif = 1;
    var hasSameSubjRow = false;
    var hasActiveSameSubjRow = false;
    var subjectLower = subject.toLowerCase();
    for (var sIdx = 1; sIdx < values.length; sIdx++) {
      if (panitiaNormalizeText_(values[sIdx][1]).toLowerCase() === subjectLower) {
        hasSameSubjRow = true;
        var rowIsActive =
          typeof isMataPelajaranRowActive_ === 'function'
            ? isMataPelajaranRowActive_(values[sIdx][6])
            : String(values[sIdx][6] === undefined || values[sIdx][6] === null ? '' : values[sIdx][6]).trim() !== '0';
        if (rowIsActive) {
          hasActiveSameSubjRow = true;
          break;
        }
      }
    }
    if (hasSameSubjRow && !hasActiveSameSubjRow) {
      inheritedAktif = 0;
    }

    finalId = recordId || Utilities.getUuid();
    var nextRow = sheet.getLastRow() + 1;
    if (nextRow > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    }
    sheet.getRange(nextRow, 1, 1, 8).setValues([
      [finalId, subject, formKey, languageName, perkaraValue, '', inheritedAktif, ''],
    ]);
  }

  panitiaRebuildSubjectConfigCacheAsOwner_();

  return {
    id: finalId,
    subject: subject,
    formKey: formKey,
    languageName: languageName,
    itemsCount: items.length,
    deleted: false,
    saved: true,
    message: 'Konfigurasi ' + panitiaGetArasKelas_() + ' berjaya disimpan.',
  };
}

var PANITIA_RPT_HEADERS = [
  'id',
  'id_mata_pelajaran',
  'minggu',
  'rpt',
  'tarikh_suntingan',
  'emel_penyunting',
  'status_minggu',
  'catatan_panitia',
];

var PANITIA_RPT_STATUS_CANONICAL = {
  pdp: 'PdP',
  ulangkaji: 'Ulangkaji',
  peperiksaan: 'Peperiksaan',
  'program sekolah': 'Program Sekolah',
  program: 'Program Sekolah',
};

function panitiaNormalizeRptStatus_(value) {
  var raw = panitiaNormalizeText_(value);
  if (!raw) return 'PdP';
  var key = raw.toLowerCase();
  return PANITIA_RPT_STATUS_CANONICAL[key] || 'PdP';
}

function panitiaEnsureMataPelajaranSchemaAsOwner_(sheet) {
  if (!sheet) return;
  if (sheet.getMaxColumns() < 8) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), 8 - sheet.getMaxColumns());
  }
  var rptHeaderVal = panitiaNormalizeText_(sheet.getRange(1, 6).getValue());
  if (!rptHeaderVal) {
    sheet.getRange(1, 6).setValue('perkara_rpt');
  }
  var aktifHeaderVal = panitiaNormalizeText_(sheet.getRange(1, 7).getValue());
  if (!aktifHeaderVal) {
    sheet.getRange(1, 7).setValue('aktif');
  }
  var analisisHeaderVal = panitiaNormalizeText_(sheet.getRange(1, 8).getValue());
  if (!analisisHeaderVal) {
    sheet.getRange(1, 8).setValue('tetapan_analisis_rph');
  }
}

function panitiaEnsureMataPelajaranPerkaraRptHeader_(sheet) {
  panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
}

function panitiaSavePerkaraRptForIdAsOwner_(idMataPelajaran, columnsList) {
  var cleanId = panitiaNormalizeText_(idMataPelajaran);
  if (!cleanId || !Array.isArray(columnsList)) {
    return { changed: false, perkara_rpt: [] };
  }
  var normalized = panitiaNormalizeItems_(columnsList);
  var joined = normalized.join('|');
  var sheet = panitiaGetSheetMataPelajaranAsOwner_();
  panitiaEnsureMataPelajaranPerkaraRptHeader_(sheet);
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (panitiaNormalizeText_(values[i][0]) === cleanId) {
      var existingJoined = panitiaNormalizeItems_(panitiaNormalizeText_(values[i][5]).split('|')).join('|');
      if (existingJoined === joined) {
        return { changed: false, perkara_rpt: normalized };
      }
      sheet.getRange(i + 1, 6).setValue(joined);
      return { changed: true, perkara_rpt: normalized };
    }
  }
  return { changed: false, perkara_rpt: normalized };
}

function panitiaSplitEditorEmails_(emailsStr) {
  var raw = String(emailsStr || '').trim();
  if (!raw) return [];
  var parts = raw.split(',');
  var seen = {};
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var em = String(parts[i] || '').trim();
    if (!em) continue;
    var lower = em.toLowerCase();
    if (seen[lower]) continue;
    seen[lower] = true;
    out.push(em);
  }
  return out;
}

function panitiaMergeEditorEmails_(existingEmailsStr, latestEmail) {
  var cleanLatest = panitiaNormalizeText_(latestEmail);
  var existingList = panitiaSplitEditorEmails_(existingEmailsStr);
  if (!cleanLatest) return existingList.join(', ');
  var latestLower = cleanLatest.toLowerCase();
  var filtered = [];
  for (var i = 0; i < existingList.length; i++) {
    if (existingList[i].toLowerCase() !== latestLower) {
      filtered.push(existingList[i]);
    }
  }
  filtered.push(cleanLatest);
  return filtered.join(', ');
}

function panitiaBuildTeacherNameMap_(targetSesi) {
  var teacherNameByEmail = {};
  try {
    var teachers = getPantauTeachers_(targetSesi);
    if (teachers && Array.isArray(teachers)) {
      teachers.forEach(function (t) {
        if (t && t.email) {
          teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
        }
      });
    }
  } catch (tErr) {}
  return teacherNameByEmail;
}

function panitiaResolveEditorInfo_(emailsStr, teacherNameByEmail, fallbackEmail, fallbackName) {
  var list = panitiaSplitEditorEmails_(emailsStr);
  if (list.length === 0 && fallbackEmail) {
    list = [fallbackEmail];
  }
  var map = teacherNameByEmail || {};
  var penyuntingList = [];
  var names = [];
  for (var i = 0; i < list.length; i++) {
    var em = list[i];
    var lower = em.toLowerCase();
    var resolvedName = map[lower] || (fallbackEmail && lower === String(fallbackEmail).toLowerCase() && fallbackName ? fallbackName : em);
    penyuntingList.push({ email: em, name: resolvedName });
    names.push(resolvedName);
  }
  var latestEntry = penyuntingList.length > 0 ? penyuntingList[penyuntingList.length - 1] : null;
  return {
    emel_penyunting: list.join(', '),
    penyunting_list: penyuntingList,
    nama_penyunting: names.join(', '),
    latest_penyunting_nama: latestEntry ? latestEntry.name : '',
    latest_penyunting_emel: latestEntry ? latestEntry.email : '',
  };
}

function panitiaGetRptCacheKey_(subject, formKey, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  return (
    'RPT_CACHE_V3_' +
    targetSesi +
    '_' +
    Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(
        Utilities.DigestAlgorithm.MD5,
        String(subject || '').toLowerCase() + '_' + String(formKey || '').toLowerCase(),
      ),
    )
  );
}

function panitiaEnsureRptSheetSchemaAsOwner_(sheet) {
  if (!sheet) return;
  var colCount = PANITIA_RPT_HEADERS.length;
  var maxCols = sheet.getMaxColumns();
  if (maxCols < colCount) {
    sheet.insertColumnsAfter(maxCols, colCount - maxCols);
  }
  var lastRow = sheet.getLastRow();
  if (lastRow === 0) {
    sheet.getRange(1, 1, 1, colCount).setValues([PANITIA_RPT_HEADERS]);
    return;
  }
  var headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
  var needsUpdate = false;
  for (var c = 0; c < colCount; c++) {
    if (!String(headerRow[c] || '').trim()) {
      headerRow[c] = PANITIA_RPT_HEADERS[c];
      needsUpdate = true;
    }
  }
  if (needsUpdate) {
    sheet.getRange(1, 1, 1, colCount).setValues([headerRow]);
  }
}

function panitiaGetSheetRPTAsOwner_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var ss = typeof getSessionSpreadsheet_ === 'function' ? getSessionSpreadsheet_(targetSesi) : panitiaGetMasterSpreadsheetAsOwner_();
  var sheet = ss.getSheetByName('RPT');

  if (!sheet) {
    sheet = ss.insertSheet('RPT');
    sheet.getRange(1, 1, 1, PANITIA_RPT_HEADERS.length).setValues([PANITIA_RPT_HEADERS]);
  } else {
    panitiaEnsureRptSheetSchemaAsOwner_(sheet);
  }

  return sheet;
}

function panitiaFindMpRowForRpt_(idMataPelajaran, subject, formKey) {
  var mpRows = panitiaReadRowsAsOwner_();
  var cleanId = panitiaNormalizeText_(idMataPelajaran);
  if (cleanId) {
    for (var i = 0; i < mpRows.length; i++) {
      if (mpRows[i].id === cleanId) return mpRows[i];
    }
  }
  if (!subject || !formKey) return null;
  var cleanSub = String(subject).trim().toLowerCase();
  var cleanForm = String(formKey).trim().toLowerCase();
  var formDigits = (cleanForm.match(/\d+/) || [''])[0];
  for (var m = 0; m < mpRows.length; m++) {
    var rowSub = String(mpRows[m].subject || '').trim().toLowerCase();
    var rowForm = String(mpRows[m].form || '').trim().toLowerCase();
    if (rowSub === cleanSub && (rowForm === cleanForm || (formDigits && rowForm === formDigits))) {
      return mpRows[m];
    }
  }
  return null;
}

function panitiaGetRptAsOwner_(payload, actorUser) {
  var actor = panitiaValidateActiveActorAsOwner_(actorUser);
  var targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());
  var subject = panitiaNormalizeText_(payload && payload.subject);
  var formKey = panitiaNormalizeText_(payload && payload.formKey);
  var mpRow = panitiaFindMpRowForRpt_(panitiaNormalizeText_(payload && payload.id_mata_pelajaran), subject, formKey);
  var idMataPelajaran = (mpRow && mpRow.id) || panitiaNormalizeText_(payload && payload.id_mata_pelajaran);

  var cacheKey = panitiaGetRptCacheKey_(subject, formKey, targetSesi);
  if (!(payload && payload.forceRefresh)) {
    try {
      var cachedJson = CacheService.getScriptCache().get(cacheKey);
      if (cachedJson) {
        var cachedObj = JSON.parse(cachedJson);
        if (cachedObj && cachedObj.rptByWeek && cachedObj.weeks && cachedObj.weeks.length > 0) {
          return cachedObj;
        }
      }
    } catch (cErr) {}
  }

  var schoolInfo = getSchoolInfo(true, targetSesi);
  var allWeeks = [];
  try {
    allWeeks = processCalendarWeeks(false, true, targetSesi);
  } catch (wErr) {
    try {
      allWeeks = generateCalendarWeeks(true, targetSesi);
    } catch (wErr2) {
      allWeeks = [];
    }
  }

  if (!allWeeks || allWeeks.length === 0) {
    allWeeks = [];
    for (var w = 1; w <= 43; w++) {
      allWeeks.push({
        label: 'Minggu ' + w,
        value: 'week-' + w,
        weekNumber: w,
        startDate: '',
        endDate: '',
        weekStart: '',
        weekEnd: '',
        days: [],
      });
    }
  }

  var teacherNameByEmail = panitiaBuildTeacherNameMap_(targetSesi);

  var rptByWeek = {};
  if (idMataPelajaran) {
    var sheet = panitiaGetSheetRPTAsOwner_(targetSesi);
    var values = sheet.getDataRange().getValues();
    for (var i = 1; i < values.length; i++) {
      var rId = panitiaNormalizeText_(values[i][0]);
      var rMpId = panitiaNormalizeText_(values[i][1]);
      var rMinggu = parseInt(values[i][2], 10);
      var rRpt = String(values[i][3] || '').trim();
      var rTarikh = formatDateVal(values[i][4]) || String(values[i][4] || '').trim();
      var rEmel = panitiaNormalizeText_(values[i][5]);
      var rStatus = panitiaNormalizeRptStatus_(values[i][6]);
      var rCatatan = String(values[i][7] || '').trim();

      if (rMpId === idMataPelajaran && !isNaN(rMinggu) && rMinggu > 0) {
        var editorInfo = panitiaResolveEditorInfo_(rEmel, teacherNameByEmail);
        rptByWeek[rMinggu] = {
          id: rId,
          id_mata_pelajaran: rMpId,
          minggu: rMinggu,
          rpt: rRpt,
          tarikh_suntingan: rTarikh,
          emel_penyunting: editorInfo.emel_penyunting,
          nama_penyunting: editorInfo.nama_penyunting,
          latest_penyunting_nama: editorInfo.latest_penyunting_nama,
          latest_penyunting_emel: editorInfo.latest_penyunting_emel,
          penyunting_list: editorInfo.penyunting_list,
          status_minggu: rStatus,
          catatan_panitia: rCatatan,
        };
      }
    }
  }

  var resultPayload = {
    sesi: targetSesi,
    id_mata_pelajaran: idMataPelajaran,
    subject: subject,
    formKey: formKey,
    languageCode: mpRow ? panitiaNormalizeLanguageCode_(mpRow.languageName) : 'BM',
    perkara_rph: mpRow && Array.isArray(mpRow.items) ? mpRow.items.slice() : [],
    perkara_rpt: mpRow && Array.isArray(mpRow.perkaraRptItems) ? mpRow.perkaraRptItems.slice() : [],
    weeks: allWeeks,
    rptByWeek: rptByWeek,
    schoolName: schoolInfo.nama_sekolah || '',
    schoolYear: schoolInfo.tahun_persekolahan || targetSesi,
    id_logo_sekolah: schoolInfo.id_logo_sekolah || '',
  };

  try {
    var str = JSON.stringify(resultPayload);
    if (str.length < 90000) {
      CacheService.getScriptCache().put(cacheKey, str, 21600);
    }
  } catch (putErr) {}

  return resultPayload;
}

function panitiaSaveRptAsOwner_(payload, actorUser) {
  var actor = panitiaValidateActiveActorAsOwner_(actorUser);
  var targetSesi = assertSessionWritable_((payload && payload.sesi) || getDefaultSesi_());
  var subject = panitiaNormalizeText_(payload && payload.subject);
  var formKey = panitiaNormalizeText_(payload && payload.formKey);
  var mpRow = panitiaFindMpRowForRpt_(panitiaNormalizeText_(payload && payload.id_mata_pelajaran), subject, formKey);
  var idMataPelajaran = (mpRow && mpRow.id) || panitiaNormalizeText_(payload && payload.id_mata_pelajaran);
  var records = (payload && payload.records) || [];

  if (!idMataPelajaran) {
    throw new Error('ID Mata Pelajaran tidak dijumpai bagi ' + panitiaGetArasKelas_().toLowerCase() + ' dan mata pelajaran ini.');
  }

  var perkaraRptResult = { changed: false, perkara_rpt: mpRow && Array.isArray(mpRow.perkaraRptItems) ? mpRow.perkaraRptItems.slice() : [] };
  if (payload && Array.isArray(payload.perkara_rpt)) {
    perkaraRptResult = panitiaSavePerkaraRptForIdAsOwner_(idMataPelajaran, payload.perkara_rpt);
  }

  var editorEmail = panitiaNormalizeText_(actor.email);
  var editorName = panitiaNormalizeText_(actor.nama) || editorEmail;
  var editorDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');

  var teacherNameByEmail = panitiaBuildTeacherNameMap_(targetSesi);
  if (editorEmail) {
    teacherNameByEmail[editorEmail.toLowerCase()] = editorName;
  }

  var sheet = panitiaGetSheetRPTAsOwner_(targetSesi);
  var values = sheet.getDataRange().getValues();

  var existingRowByWeek = {};
  for (var r = 1; r < values.length; r++) {
    var existingMpId = panitiaNormalizeText_(values[r][1]);
    var existingWeek = parseInt(values[r][2], 10);
    if (existingMpId === idMataPelajaran && !isNaN(existingWeek) && existingWeek > 0) {
      existingRowByWeek[existingWeek] = {
        rowIdx: r + 1,
        id: panitiaNormalizeText_(values[r][0]),
        rpt: String(values[r][3] || '').trim(),
        tarikh_suntingan: formatDateVal(values[r][4]) || String(values[r][4] || '').trim(),
        emel_penyunting: panitiaNormalizeText_(values[r][5]),
        status_minggu: panitiaNormalizeRptStatus_(values[r][6]),
        catatan_panitia: String(values[r][7] || '').trim(),
      };
    }
  }

  var updatedWeeks = {};
  var rowsToAppend = [];
  var changedCount = 0;
  var unchangedCount = 0;

  records.forEach(function (rec) {
    var wNum = parseInt(rec.minggu, 10);
    if (isNaN(wNum) || wNum <= 0) return;

    var rptText = String(rec.rpt || '').trim();
    var statusMinggu = panitiaNormalizeRptStatus_(rec.status_minggu);
    var catatanPanitia = String(rec.catatan_panitia || '').trim();
    var existing = existingRowByWeek[wNum];

    if (existing) {
      var hasChanged =
        existing.rpt !== rptText ||
        existing.status_minggu !== statusMinggu ||
        existing.catatan_panitia !== catatanPanitia;

      if (!hasChanged) {
        unchangedCount++;
        return;
      }

      var mergedEmails = panitiaMergeEditorEmails_(existing.emel_penyunting, editorEmail);
      sheet
        .getRange(existing.rowIdx, 4, 1, 5)
        .setValues([[rptText, editorDate, mergedEmails, statusMinggu, catatanPanitia]]);

      var editorInfo = panitiaResolveEditorInfo_(mergedEmails, teacherNameByEmail, editorEmail, editorName);
      updatedWeeks[wNum] = {
        id: existing.id,
        id_mata_pelajaran: idMataPelajaran,
        minggu: wNum,
        rpt: rptText,
        tarikh_suntingan: editorDate,
        emel_penyunting: editorInfo.emel_penyunting,
        nama_penyunting: editorInfo.nama_penyunting,
        latest_penyunting_nama: editorInfo.latest_penyunting_nama,
        latest_penyunting_emel: editorInfo.latest_penyunting_emel,
        penyunting_list: editorInfo.penyunting_list,
        status_minggu: statusMinggu,
        catatan_panitia: catatanPanitia,
      };
      changedCount++;
    } else {
      var hasAnyData = Boolean(rptText || catatanPanitia || (statusMinggu && statusMinggu !== 'PdP'));
      if (!hasAnyData) {
        unchangedCount++;
        return;
      }

      var newId = Utilities.getUuid();
      var newEmails = panitiaMergeEditorEmails_('', editorEmail);
      rowsToAppend.push([newId, idMataPelajaran, wNum, rptText, editorDate, newEmails, statusMinggu, catatanPanitia]);

      var newEditorInfo = panitiaResolveEditorInfo_(newEmails, teacherNameByEmail, editorEmail, editorName);
      updatedWeeks[wNum] = {
        id: newId,
        id_mata_pelajaran: idMataPelajaran,
        minggu: wNum,
        rpt: rptText,
        tarikh_suntingan: editorDate,
        emel_penyunting: newEditorInfo.emel_penyunting,
        nama_penyunting: newEditorInfo.nama_penyunting,
        latest_penyunting_nama: newEditorInfo.latest_penyunting_nama,
        latest_penyunting_emel: newEditorInfo.latest_penyunting_emel,
        penyunting_list: newEditorInfo.penyunting_list,
        status_minggu: statusMinggu,
        catatan_panitia: catatanPanitia,
      };
      changedCount++;
    }
  });

  if (rowsToAppend.length > 0) {
    var startRow = sheet.getLastRow() + 1;
    var neededRows = startRow + rowsToAppend.length - 1;
    if (neededRows > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), neededRows - sheet.getMaxRows());
    }
    sheet.getRange(startRow, 1, rowsToAppend.length, PANITIA_RPT_HEADERS.length).setValues(rowsToAppend);
  }

  if (changedCount > 0 || perkaraRptResult.changed) {
    SpreadsheetApp.flush();
    try {
      CacheService.getScriptCache().remove(panitiaGetRptCacheKey_(subject, formKey, targetSesi));
    } catch (cRemErr) {}
  }

  return {
    success: true,
    sesi: targetSesi,
    id_mata_pelajaran: idMataPelajaran,
    savedCount: changedCount,
    unchangedCount: unchangedCount,
    perkara_rpt: perkaraRptResult.perkara_rpt,
    perkaraRptChanged: perkaraRptResult.changed,
    tarikh_suntingan: editorDate,
    emel_penyunting: editorEmail,
    nama_penyunting: editorName,
    updatedWeeks: updatedWeeks,
    message:
      changedCount > 0
        ? changedCount + ' baris minggu RPT yang berubah telah berjaya disimpan.'
        : perkaraRptResult.changed
          ? 'Susunan lajur Perkara RPT berjaya disimpan.'
          : 'Tiada perubahan baharu dikesan pada mana-mana minggu RPT.',
  };
}

function panitiaCopyRptFromSessionAsOwner_(payload, actorUser) {
  var actor = panitiaValidateActiveActorAsOwner_(actorUser);
  var sourceSesi = resolveValidSesi_(payload && payload.sourceSesi);
  var targetSesi = assertSessionWritable_((payload && (payload.targetSesi || payload.sesi)) || getDefaultSesi_());
  var subject = panitiaNormalizeText_(payload && payload.subject);
  var formKey = panitiaNormalizeText_(payload && payload.formKey);
  var mpRow = panitiaFindMpRowForRpt_(panitiaNormalizeText_(payload && payload.id_mata_pelajaran), subject, formKey);
  var idMataPelajaran = (mpRow && mpRow.id) || panitiaNormalizeText_(payload && payload.id_mata_pelajaran);
  var mode = String((payload && payload.mode) || 'skip').trim().toLowerCase() === 'overwrite' ? 'overwrite' : 'skip';

  if (!sourceSesi || sourceSesi === targetSesi) {
    throw new Error('Sesi sumber dan sesi sasaran mestilah berbeza.');
  }

  var srcSheet = panitiaGetSheetRPTAsOwner_(sourceSesi);
  var dstSheet = panitiaGetSheetRPTAsOwner_(targetSesi);
  var srcValues = srcSheet.getDataRange().getValues();
  var dstValues = dstSheet.getDataRange().getValues();

  var dstIndexMap = {};
  for (var d = 1; d < dstValues.length; d++) {
    var dMpId = panitiaNormalizeText_(dstValues[d][1]);
    var dW = parseInt(dstValues[d][2], 10);
    if (dMpId && !isNaN(dW) && dW > 0) {
      dstIndexMap[dMpId + '|' + dW] = {
        rowNum: d + 1,
        rpt: String(dstValues[d][3] || '').trim(),
        emel_penyunting: panitiaNormalizeText_(dstValues[d][5]),
        status_minggu: panitiaNormalizeRptStatus_(dstValues[d][6]),
        catatan_panitia: String(dstValues[d][7] || '').trim(),
      };
    }
  }

  var editorEmail = panitiaNormalizeText_(actor.email);
  var editorDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');

  var copiedCount = 0;
  var updatedCount = 0;
  var skippedCount = 0;
  var affectedMpIds = {};
  var rowsToAppend = [];

  for (var s = 1; s < srcValues.length; s++) {
    var sMpId = panitiaNormalizeText_(srcValues[s][1]);
    var sW = parseInt(srcValues[s][2], 10);
    var sRpt = String(srcValues[s][3] || '').trim();
    var sStatus = panitiaNormalizeRptStatus_(srcValues[s][6]);
    var sCatatan = String(srcValues[s][7] || '').trim();

    if (!sMpId || isNaN(sW) || sW <= 0) continue;
    if (!sRpt && !sCatatan && sStatus === 'PdP') continue;
    if (idMataPelajaran && sMpId !== idMataPelajaran) continue;

    var compositeKey = sMpId + '|' + sW;
    var existingTarget = dstIndexMap[compositeKey];

    if (existingTarget) {
      var targetHasContent = Boolean(existingTarget.rpt || existingTarget.catatan_panitia || existingTarget.status_minggu !== 'PdP');
      if (mode === 'overwrite' || !targetHasContent) {
        var hasDiff =
          existingTarget.rpt !== sRpt ||
          existingTarget.status_minggu !== sStatus ||
          existingTarget.catatan_panitia !== sCatatan;
        if (hasDiff) {
          var mergedCopyEmails = panitiaMergeEditorEmails_(existingTarget.emel_penyunting, editorEmail);
          dstSheet
            .getRange(existingTarget.rowNum, 4, 1, 5)
            .setValues([[sRpt, editorDate, mergedCopyEmails, sStatus, sCatatan]]);
          updatedCount++;
          affectedMpIds[sMpId] = true;
        } else {
          skippedCount++;
        }
      } else {
        skippedCount++;
      }
    } else {
      rowsToAppend.push([Utilities.getUuid(), sMpId, sW, sRpt, editorDate, editorEmail, sStatus, sCatatan]);
      copiedCount++;
      affectedMpIds[sMpId] = true;
    }
  }

  if (rowsToAppend.length > 0) {
    var startRow = dstSheet.getLastRow() + 1;
    var neededRows = startRow + rowsToAppend.length - 1;
    if (neededRows > dstSheet.getMaxRows()) {
      dstSheet.insertRowsAfter(dstSheet.getMaxRows(), neededRows - dstSheet.getMaxRows());
    }
    dstSheet.getRange(startRow, 1, rowsToAppend.length, PANITIA_RPT_HEADERS.length).setValues(rowsToAppend);
  }
  SpreadsheetApp.flush();

  try {
    var allMpRows = panitiaReadRowsAsOwner_();
    var cache = CacheService.getScriptCache();
    allMpRows.forEach(function (mp) {
      if (affectedMpIds[mp.id]) {
        cache.remove(panitiaGetRptCacheKey_(mp.subject, mp.form, targetSesi));
      }
    });
  } catch (cErr) {}

  var totalChanged = copiedCount + updatedCount;
  return {
    success: true,
    sourceSesi: sourceSesi,
    targetSesi: targetSesi,
    copiedCount: copiedCount,
    updatedCount: updatedCount,
    skippedCount: skippedCount,
    message:
      totalChanged > 0
        ? 'Berjaya menyalin ' + totalChanged + ' rekod RPT dari sesi ' + sourceSesi + ' ke ' + targetSesi + (skippedCount > 0 ? ' (' + skippedCount + ' dilangkau).' : '.')
        : 'Tiada rekod RPT baharu disalin dari sesi ' + sourceSesi + (skippedCount > 0 ? ' (' + skippedCount + ' minggu sedia ada dikekalkan).' : '.'),
  };
}

function panitiaGetPbdAnalysisAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);
  var targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());
  var subject = panitiaNormalizeText_(payload && payload.subject).replace(/\s+/g, ' ');
  if (!subject) {
    throw new Error('Mata pelajaran diperlukan untuk Analisis PBD.');
  }

  var cacheKey = panitiaGetPbdCacheKey_(subject, targetSesi);
  if (!(payload && payload.forceRefresh)) {
    try {
      var cachedJson = CacheService.getScriptCache().get(cacheKey);
      if (cachedJson) {
        var cachedObj = JSON.parse(cachedJson);
        if (cachedObj && Array.isArray(cachedObj.records)) {
          return cachedObj;
        }
      }
    } catch (cErr) {}
  }

  var targetSubjectLower = subject.toLowerCase();
  var sheetPbd = getContainerSheetPBD(targetSesi);
  var teacherNameMap = panitiaBuildTeacherNameMap_(targetSesi);
  var records = [];

  if (sheetPbd && sheetPbd.getLastRow() > 1) {
    var values = sheetPbd.getDataRange().getValues();
    var missingEmails = {};
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      var id = String(row[0] || '').trim();
      if (!id) continue;
      var rowSubject = String(row[3] || '').replace(/\s+/g, ' ').trim();
      if (rowSubject.toLowerCase() !== targetSubjectLower) continue;

      var obj = mapPbdRowToObject_(row, i + 1);
      if (obj.emel_guru && !teacherNameMap[obj.emel_guru]) {
        missingEmails[obj.emel_guru] = true;
      }
      records.push(obj);
    }

    if (Object.keys(missingEmails).length > 0) {
      try {
        var sgSheet = panitiaGetMasterSpreadsheetAsOwner_().getSheetByName('SenaraiGuru');
        if (sgSheet && sgSheet.getLastRow() > 1) {
          var sgRows = sgSheet.getDataRange().getValues();
          for (var s = 1; s < sgRows.length; s++) {
            var em = panitiaNormalizeText_(sgRows[s][0]).toLowerCase();
            var nm = panitiaNormalizeText_(sgRows[s][1]);
            if (em && nm && !teacherNameMap[em]) {
              teacherNameMap[em] = nm;
            }
          }
        }
      } catch (sgErr) {}
    }

    for (var r = 0; r < records.length; r++) {
      var rec = records[r];
      rec.nama_guru = teacherNameMap[rec.emel_guru] || rec.emel_guru || '-';
    }

    records.sort(function (a, b) {
      var dCmp = String(b.tarikh || '').localeCompare(String(a.tarikh || ''));
      if (dCmp !== 0) return dCmp;
      return String(a.kelas || '').localeCompare(String(b.kelas || ''), undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  var classStudentsMap = typeof buildKelasMuridMapFromSheet_ === 'function' ? buildKelasMuridMapFromSheet_(targetSesi) : {};
  var weeks = [];
  try {
    weeks = processCalendarWeeks(false, true, targetSesi) || [];
  } catch (wErr) {
    try {
      weeks = generateCalendarWeeks(true, targetSesi) || [];
    } catch (wErr2) {
      weeks = [];
    }
  }

  var schoolInfo = getSchoolInfo(true, targetSesi) || {};
  var arasKelas = panitiaGetArasKelas_();
  var fetchedAt = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm');

  var result = {
    sesi: targetSesi,
    subject: subject,
    isArchived: isSessionArchived_(targetSesi),
    arasKelas: arasKelas,
    schoolName: schoolInfo.nama_sekolah || '',
    idLogoSekolah: schoolInfo.id_logo_sekolah || '',
    records: records,
    classStudentsMap: classStudentsMap,
    teacherNameMap: teacherNameMap,
    weeks: weeks,
    fetchedAt: fetchedAt,
  };

  try {
    var resultJson = JSON.stringify(result);
    if (resultJson.length < 95000) {
      CacheService.getScriptCache().put(cacheKey, resultJson, PANITIA_PBD_CACHE_TTL_SECONDS);
    }
  } catch (putErr) {}

  return result;
}

function panitiaNormalizeRphMatchText_(val) {
  return String(val || '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function panitiaFormatRphDateYmd_(val) {
  if (!val) return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    return typeof formatDateYMD === 'function'
      ? formatDateYMD(val)
      : Utilities.formatDate(val, Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  }
  var str = String(val).trim();
  if (!str) return '';
  var isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return (
      isoMatch[1] +
      '-' +
      String(isoMatch[2]).padStart(2, '0') +
      '-' +
      String(isoMatch[3]).padStart(2, '0')
    );
  }
  var dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmyMatch) {
    return (
      dmyMatch[3] +
      '-' +
      String(dmyMatch[2]).padStart(2, '0') +
      '-' +
      String(dmyMatch[1]).padStart(2, '0')
    );
  }
  var d = new Date(str);
  if (!isNaN(d.getTime())) {
    return typeof formatDateYMD === 'function'
      ? formatDateYMD(d)
      : Utilities.formatDate(d, Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  }
  return str;
}

function panitiaClassifyRphPerkaraKey_(heading) {
  var norm = panitiaNormalizeRphMatchText_(heading);
  if (!norm) return null;

  // Kecualikan Catatan Standard Pembelajaran daripada dikira sebagai SP
  if (
    norm.indexOf('catatan standard pembelajaran') !== -1 ||
    norm.indexOf('learning standard notes') !== -1 ||
    norm.indexOf('ملاحظات معيار التعلم') !== -1 ||
    norm.indexOf('学习标准备注') !== -1 ||
    norm.indexOf('கற்றல் தரநிலைக் குறிப்புகள்') !== -1 ||
    norm.indexOf('چاتتن ستندرد ڤمبلاجرن') !== -1
  ) {
    return null;
  }

  if (
    norm === 'sk' ||
    norm.indexOf('standard kandungan') !== -1 ||
    norm.indexOf('content standard') !== -1 ||
    norm.indexOf('معيار المحتوى') !== -1 ||
    norm.indexOf('内容标准') !== -1 ||
    norm.indexOf('உள்ளடக்கத் தரநிலை') !== -1 ||
    norm.indexOf('ستندرد کاندوڠن') !== -1
  ) {
    return 'sk';
  }

  if (
    norm === 'sp' ||
    norm.indexOf('standard pembelajaran') !== -1 ||
    norm.indexOf('learning standard') !== -1 ||
    norm.indexOf('معيار التعلم') !== -1 ||
    norm.indexOf('学习标准') !== -1 ||
    norm.indexOf('கற்றல் தரநிலை') !== -1 ||
    norm.indexOf('ستندرد ڤمبلاجرن') !== -1
  ) {
    return 'sp';
  }

  if (
    norm === 'spr' ||
    norm.indexOf('standard prestasi') !== -1 ||
    norm.indexOf('performance standard') !== -1 ||
    norm.indexOf('معيار التقويم') !== -1 ||
    norm.indexOf('معيار الانجازات') !== -1 ||
    norm.indexOf('معيار الاداء') !== -1 ||
    norm.indexOf('表现标准') !== -1 ||
    norm.indexOf('செயல்திறன் தரநிலை') !== -1 ||
    norm.indexOf('ستندرد ڤريستاسي') !== -1
  ) {
    return 'spr';
  }

  if (
    norm === 'pak21' ||
    norm === 'pak-21' ||
    norm === 'pak 21' ||
    norm.indexOf('pembelajaran abad') !== -1 ||
    norm.indexOf('pak-21') !== -1 ||
    norm.indexOf('pak 21') !== -1 ||
    norm.indexOf('pak21') !== -1 ||
    norm.indexOf('21st century') !== -1 ||
    norm.indexOf('التعلم للقرن') !== -1 ||
    norm.indexOf('21世纪') !== -1 ||
    norm.indexOf('21ஆம் நூற்றாண்டு') !== -1 ||
    norm.indexOf('ڤمبلاجرن ابد') !== -1
  ) {
    return 'pak21';
  }

  if (
    norm === 'kbat' ||
    norm === 'hots' ||
    norm.indexOf('kemahiran berfikir') !== -1 ||
    norm.indexOf('kbat') !== -1 ||
    norm.indexOf('higher order thinking') !== -1 ||
    norm.indexOf('مهارات التفكير') !== -1 ||
    norm.indexOf('高层次思维') !== -1 ||
    norm.indexOf('உயர் நிலை சிந்தனை') !== -1 ||
    norm.indexOf('كماهيرن برفيکير') !== -1
  ) {
    return 'kbat';
  }

  if (
    norm.indexOf('strategi') !== -1 ||
    norm.indexOf('teaching and learning strateg') !== -1 ||
    norm.indexOf('teaching strateg') !== -1 ||
    norm.indexOf('استراتيجيات التدريس') !== -1 ||
    norm.indexOf('教学与学习策略') !== -1 ||
    norm.indexOf('教学策略') !== -1 ||
    norm.indexOf('கற்பித்தல் மற்றும் கற்றல் முறைகள்') !== -1 ||
    norm.indexOf('ستراتيݢي') !== -1
  ) {
    return 'strategi';
  }

  if (
    norm === 'emk' ||
    norm === 'cce' ||
    norm.indexOf('elemen merentas') !== -1 ||
    norm.indexOf('cross-curricular') !== -1 ||
    norm.indexOf('cross curricular') !== -1 ||
    norm.indexOf('العناصر عبر المناهج') !== -1 ||
    norm.indexOf('跨课程元素') !== -1 ||
    norm.indexOf('பாடத்தடை தாண்டிய') !== -1 ||
    norm.indexOf('ايليمن مرنتس') !== -1
  ) {
    return 'emk';
  }

  if (
    norm === 'bbm' ||
    norm === 'abm' ||
    norm.indexOf('bahan bantu') !== -1 ||
    norm.indexOf('alat bantu') !== -1 ||
    norm.indexOf('teaching aids') !== -1 ||
    norm.indexOf('مواد المساعدة') !== -1 ||
    norm.indexOf('教学辅助') !== -1 ||
    norm.indexOf('கற்பித்தல் உதவி') !== -1 ||
    norm.indexOf('باهن بنتو') !== -1
  ) {
    return 'bbm';
  }

  if (
    norm === 'pbd' ||
    norm.indexOf('pentaksiran bilik darjah') !== -1 ||
    norm.indexOf('classroom assessment') !== -1 ||
    norm.indexOf('التقييم في الصف') !== -1 ||
    norm.indexOf('课堂评估') !== -1 ||
    norm.indexOf('வகுப்பு மதிப்பீடு') !== -1 ||
    norm.indexOf('ڤنتکسيرن بيليق') !== -1
  ) {
    return 'pbd';
  }

  if (
    norm.indexOf('buku teks') !== -1 ||
    norm.indexOf('textbook') !== -1 ||
    norm.indexOf('صفحة الكتاب') !== -1 ||
    norm.indexOf('课本页码') !== -1 ||
    norm.indexOf('பாடநூல் பக்க') !== -1 ||
    norm.indexOf('موک سورت بوكو') !== -1
  ) {
    return 'bukuTeks';
  }

  if (
    norm.indexOf('aktiviti') !== -1 ||
    norm === 'activity' ||
    norm === 'activities' ||
    norm.indexOf('learning activities') !== -1 ||
    norm.indexOf('الأنشطة') !== -1 ||
    norm.indexOf('الانشطة') !== -1 ||
    norm === '活动' ||
    norm.indexOf('செயற்பாடுகள்') !== -1 ||
    norm.indexOf('اکتيۏيتي') !== -1
  ) {
    return 'aktiviti';
  }

  if (
    norm.indexOf('refleksi') !== -1 ||
    norm.indexOf('reflection') !== -1 ||
    norm.indexOf('impak') !== -1 ||
    norm.indexOf('التامل') !== -1 ||
    norm.indexOf('الملاحظة الذاتية') !== -1 ||
    norm === '反思' ||
    norm.indexOf('பரிசீலனை') !== -1 ||
    norm.indexOf('ريفليکسي') !== -1
  ) {
    return 'refleksi';
  }

  if (
    norm.indexOf('intervensi') !== -1 ||
    norm.indexOf('intervention') !== -1 ||
    norm.indexOf('التدخل') !== -1 ||
    norm === '干预' ||
    norm.indexOf('இடையூறு') !== -1 ||
    norm.indexOf('اينترۏينسي') !== -1
  ) {
    return 'intervensi';
  }

  if (
    norm.indexOf('objektif') !== -1 ||
    norm.indexOf('objective') !== -1 ||
    norm.indexOf('الاهداف') !== -1 ||
    norm === '目标' ||
    norm.indexOf('நோக்கங்கள்') !== -1 ||
    norm.indexOf('اوبجيکتيف') !== -1
  ) {
    return 'objektif';
  }

  if (
    norm === 'tema' ||
    norm === 'theme' ||
    norm.indexOf('الوحدة') !== -1 ||
    norm.indexOf('المحور') !== -1 ||
    norm === '主题' ||
    norm === 'கருத்து' ||
    norm === 'تيما'
  ) {
    return 'tema';
  }

  if (
    norm === 'bidang' ||
    norm === 'domain' ||
    norm.indexOf('bidang pembelajaran') !== -1 ||
    norm.indexOf('learning area') !== -1 ||
    norm.indexOf('المجال') !== -1 ||
    norm === '领域' ||
    norm === 'துறை' ||
    norm === 'بيدڠ'
  ) {
    return 'bidang';
  }

  if (
    norm === 'tajuk' ||
    norm === 'topik' ||
    norm === 'title' ||
    norm === 'topic' ||
    norm.indexOf('الموضوع') !== -1 ||
    norm.indexOf('العنوان') !== -1 ||
    norm === '题目' ||
    norm === '课题' ||
    norm === 'தலைப்பு' ||
    norm === 'பாடப்பகுப்பு' ||
    norm === 'تاجوق' ||
    norm === 'توڤيک'
  ) {
    return 'tajuk';
  }

  if (
    norm.indexOf('kemahiran') !== -1 ||
    norm === 'skill' ||
    norm === 'skills' ||
    norm.indexOf('المهارات') !== -1 ||
    norm === '技能' ||
    norm === 'திறன்' ||
    norm.indexOf('كماهيرن') !== -1
  ) {
    return 'kemahiran';
  }

  return null;
}

function panitiaSplitPerkaraLines_(content) {
  var raw = String(content || '');
  if (!raw) return { items: [], imgCount: 0, plainText: '' };

  var imgMatches = raw.match(/\[\[IMG:[a-zA-Z0-9_-]{10,}\]\]/g);
  var imgCount = imgMatches ? imgMatches.length : 0;
  var cleanedRaw = raw.replace(/\[\[IMG:[a-zA-Z0-9_-]{10,}\]\]/g, '').trim();
  if (!cleanedRaw) return { items: [], imgCount: imgCount, plainText: '' };

  var lines = cleanedRaw.split(/\r?\n/);
  var seen = {};
  var items = [];
  var plainParts = [];

  for (var i = 0; i < lines.length; i++) {
    var ln = String(lines[i] || '').trim();
    if (!ln) continue;
    ln = ln.replace(/^[-•*]\s+/, '').trim();
    if (!ln) continue;
    plainParts.push(ln);
    var normKey = panitiaNormalizeRphMatchText_(ln);
    if (!seen[normKey]) {
      seen[normKey] = true;
      items.push(ln);
    }
  }

  return {
    items: items,
    imgCount: imgCount,
    plainText: plainParts.join(' | '),
  };
}

function panitiaParseRphMarkdownCompact_(mdText) {
  var out = {};
  var rawMd = String(mdText || '');
  if (!rawMd.trim()) return out;

  var sections = typeof parseRPHMarkdownSim === 'function' ? parseRPHMarkdownSim(rawMd) : [];
  if (!Array.isArray(sections) || sections.length === 0) return out;

  var totalImgs = 0;
  var lainMap = {};
  var lainCount = 0;

  var addUniqueToKey = function (targetKey, list) {
    if (!list || list.length === 0) return;
    if (!out[targetKey]) out[targetKey] = [];
    var existing = {};
    for (var k = 0; k < out[targetKey].length; k++) {
      existing[panitiaNormalizeRphMatchText_(out[targetKey][k])] = true;
    }
    for (var j = 0; j < list.length; j++) {
      var val = list[j];
      var norm = panitiaNormalizeRphMatchText_(val);
      if (norm && !existing[norm]) {
        existing[norm] = true;
        out[targetKey].push(val);
      }
    }
  };

  for (var s = 0; s < sections.length; s++) {
    var sec = sections[s];
    if (!sec || !sec.key) continue;
    var heading = String(sec.key).trim();
    var parsedSec = panitiaSplitPerkaraLines_(sec.content);
    totalImgs += parsedSec.imgCount;

    var canonical = panitiaClassifyRphPerkaraKey_(heading);
    if (canonical === 'aktiviti') {
      if (parsedSec.items.length > 0) {
        out.aktivitiCount = (out.aktivitiCount || 0) + parsedSec.items.length;
        if (!out.aktivitiPreview && parsedSec.plainText) {
          out.aktivitiPreview = parsedSec.plainText.slice(0, 240);
        }
      }
    } else if (canonical === 'refleksi') {
      if (parsedSec.plainText) {
        out.refleksiHas = true;
        if (!out.refleksiPreview) {
          out.refleksiPreview = parsedSec.plainText.slice(0, 260);
        }
      }
    } else if (canonical === 'intervensi') {
      if (parsedSec.plainText) {
        out.intervensiHas = true;
        if (!out.intervensiPreview) {
          out.intervensiPreview = parsedSec.plainText.slice(0, 240);
        }
      }
    } else if (canonical === 'objektif') {
      if (parsedSec.plainText) {
        out.objektifHas = true;
      }
    } else if (canonical) {
      addUniqueToKey(canonical, parsedSec.items);
    } else if (parsedSec.items.length > 0 && heading && heading.toLowerCase() !== 'catatan') {
      if (!lainMap[heading]) {
        if (lainCount >= 12) continue;
        lainMap[heading] = [];
        lainCount++;
      }
      var targetArr = lainMap[heading];
      for (var li = 0; li < parsedSec.items.length && targetArr.length < 15; li++) {
        if (targetArr.indexOf(parsedSec.items[li]) === -1) {
          targetArr.push(parsedSec.items[li]);
        }
      }
    }
  }

  if (totalImgs > 0) out.imgCount = totalImgs;
  if (Object.keys(lainMap).length > 0) out.lain = lainMap;
  return out;
}

function panitiaParseRphSectionsRaw_(mdText) {
  var sectionsMap = {};
  var totalImgs = 0;
  var rawMd = String(mdText || '');
  if (!rawMd.trim()) {
    return { sections: sectionsMap, imgCount: 0 };
  }

  var parsedSections = typeof parseRPHMarkdownSim === 'function' ? parseRPHMarkdownSim(rawMd) : [];
  if (!Array.isArray(parsedSections) || parsedSections.length === 0) {
    return { sections: sectionsMap, imgCount: 0 };
  }

  for (var s = 0; s < parsedSections.length; s++) {
    var sec = parsedSections[s];
    if (!sec || !sec.key) continue;
    var heading = String(sec.key).replace(/\s+/g, ' ').trim();
    if (!heading || heading.toLowerCase() === 'catatan') continue;

    var parsedSec = panitiaSplitPerkaraLines_(sec.content);
    totalImgs += parsedSec.imgCount;
    if (!parsedSec.items || parsedSec.items.length === 0) continue;

    var canonicalHint = panitiaClassifyRphPerkaraKey_(heading);
    var isNarrative = canonicalHint === 'aktiviti' || canonicalHint === 'refleksi' || canonicalHint === 'intervensi';
    var maxItemLen = isNarrative ? 260 : 420;

    if (!sectionsMap[heading]) sectionsMap[heading] = [];
    var targetArr = sectionsMap[heading];
    var seenNorm = {};
    for (var ex = 0; ex < targetArr.length; ex++) {
      seenNorm[panitiaNormalizeRphMatchText_(targetArr[ex])] = true;
    }

    for (var i = 0; i < parsedSec.items.length && targetArr.length < 25; i++) {
      var itemVal = String(parsedSec.items[i] || '').trim();
      if (!itemVal) continue;
      if (itemVal.length > maxItemLen) itemVal = itemVal.slice(0, maxItemLen) + '...';
      var norm = panitiaNormalizeRphMatchText_(itemVal);
      if (norm && !seenNorm[norm]) {
        seenNorm[norm] = true;
        targetArr.push(itemVal);
      }
    }
  }

  return {
    sections: sectionsMap,
    imgCount: totalImgs,
  };
}

var PANITIA_ALLOWED_ANALISIS_CATEGORIES = {
  sk: true,
  sp: true,
  spr: true,
  tajuk: true,
  bidang: true,
  tema: true,
  kemahiran: true,
  bukuTeks: true,
  pak21: true,
  kbat: true,
  strategi: true,
  emk: true,
  bbm: true,
  pbd: true,
  objektif: true,
  aktiviti: true,
  refleksi: true,
  intervensi: true,
};

var PANITIA_DEFAULT_DIM_COLORS = ['#7c3aed', '#c026d3', '#0ea5e9', '#f59e0b', '#10b981', '#e11d48', '#6366f1', '#14b8a6'];

function panitiaSanitizeStringArrayList_(arr, maxCount, maxLen) {
  if (!Array.isArray(arr)) return [];
  var out = [];
  var seen = {};
  for (var i = 0; i < arr.length && out.length < maxCount; i++) {
    var clean = panitiaNormalizeText_(arr[i]);
    if (!clean) continue;
    if (clean.length > maxLen) clean = clean.slice(0, maxLen);
    var norm = panitiaNormalizeRphMatchText_(clean);
    if (!norm || seen[norm]) continue;
    seen[norm] = true;
    out.push(clean);
  }
  return out;
}

function panitiaSanitizeRphAnalisisConfig_(rawConfig, actorEmail) {
  if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) {
    return null;
  }

  var sanitizeCatMap = function (inputMap) {
    var result = {};
    if (!inputMap || typeof inputMap !== 'object') return result;
    var keys = Object.keys(inputMap);
    for (var i = 0; i < keys.length; i++) {
      var catKey = keys[i];
      if (!PANITIA_ALLOWED_ANALISIS_CATEGORIES[catKey]) continue;
      var list = panitiaSanitizeStringArrayList_(inputMap[catKey], 50, 120);
      if (list.length > 0) result[catKey] = list;
    }
    return result;
  };

  var perkaraMap = sanitizeCatMap(rawConfig.perkaraMap);
  var excludedFromDefault = sanitizeCatMap(rawConfig.excludedFromDefault);

  var meaningfulOut = null;
  if (rawConfig.meaningful && typeof rawConfig.meaningful === 'object') {
    var rawDims = Array.isArray(rawConfig.meaningful.dimensions) ? rawConfig.meaningful.dimensions : [];
    var sanitizedDims = [];
    var seenIds = {};
    var enabledCount = 0;

    for (var d = 0; d < rawDims.length && sanitizedDims.length < 12; d++) {
      var dm = rawDims[d];
      if (!dm || typeof dm !== 'object') continue;
      var dimId = String(dm.id || ('dim_' + (d + 1)))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);
      if (!dimId || seenIds[dimId]) dimId = 'dim_' + (d + 1) + '_' + sanitizedDims.length;
      seenIds[dimId] = true;

      var dimLabel = panitiaNormalizeText_(dm.label).slice(0, 60);
      var isEnabled = dm.enabled !== false;
      if (!dimLabel) {
        if (isEnabled) {
          throw new Error('Setiap dimensi Pembelajaran Bermakna yang aktif mesti mempunyai nama/label.');
        }
        dimLabel = 'Dimensi ' + (d + 1);
      }

      var rawColor = panitiaNormalizeText_(dm.color);
      var dimColor = /^#[0-9a-fA-F]{6}$/.test(rawColor)
        ? rawColor
        : PANITIA_DEFAULT_DIM_COLORS[sanitizedDims.length % PANITIA_DEFAULT_DIM_COLORS.length];

      var src = dm.sources && typeof dm.sources === 'object' ? dm.sources : {};
      var catsRaw = Array.isArray(src.categories) ? src.categories : [];
      var catsClean = [];
      var seenCats = {};
      for (var c = 0; c < catsRaw.length; c++) {
        var ck = String(catsRaw[c] || '').trim();
        if (PANITIA_ALLOWED_ANALISIS_CATEGORIES[ck] && !seenCats[ck]) {
          seenCats[ck] = true;
          catsClean.push(ck);
        }
      }

      var rawHeadingsClean = panitiaSanitizeStringArrayList_(src.rawHeadings, 30, 100);
      var sysFlagsRaw = Array.isArray(src.systemFlags) ? src.systemFlags : [];
      var sysFlagsClean = [];
      for (var sf = 0; sf < sysFlagsRaw.length; sf++) {
        var flg = String(sysFlagsRaw[sf] || '').trim();
        if ((flg === 'hasPbdCol' || flg === 'hasImg') && sysFlagsClean.indexOf(flg) === -1) {
          sysFlagsClean.push(flg);
        }
      }

      if (isEnabled && catsClean.length === 0 && rawHeadingsClean.length === 0 && sysFlagsClean.length === 0) {
        throw new Error('Dimensi "' + dimLabel + '" mesti mempunyai sekurang-kurangnya satu sumber isyarat.');
      }

      if (isEnabled) enabledCount++;
      sanitizedDims.push({
        id: dimId,
        label: dimLabel,
        enabled: isEnabled,
        color: dimColor,
        sources: {
          categories: catsClean,
          rawHeadings: rawHeadingsClean,
          systemFlags: sysFlagsClean,
        },
      });
    }

    if (sanitizedDims.length > 0) {
      if (enabledCount < 3 || enabledCount > 8) {
        throw new Error('Bilangan dimensi Pembelajaran Bermakna yang aktif mestilah antara 3 hingga 8 dimensi.');
      }
      var rawMin = parseInt(rawConfig.meaningful.minScore, 10);
      if (isNaN(rawMin)) rawMin = Math.min(3, enabledCount);
      rawMin = Math.max(1, Math.min(enabledCount, rawMin));
      meaningfulOut = {
        minScore: rawMin,
        dimensions: sanitizedDims,
      };
    }
  }

  if (Object.keys(perkaraMap).length === 0 && Object.keys(excludedFromDefault).length === 0 && !meaningfulOut) {
    return null;
  }

  return {
    version: 1,
    perkaraMap: perkaraMap,
    excludedFromDefault: excludedFromDefault,
    meaningful: meaningfulOut,
    updatedAt: Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm'),
    updatedBy: panitiaNormalizeText_(actorEmail),
  };
}

function panitiaSaveRphAnalisisConfigAsOwner_(payload, actorUser) {
  var actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  if (actorInfo.ia_pelawat && !(actorInfo.ia_pentadbir_sekolah || actorInfo.ia_pengurus_nizom)) {
    throw new Error('Akses Ditolak. Akaun pelawat tidak dibenarkan mengubah tetapan analisis panitia.');
  }

  var subject = panitiaNormalizeText_(payload && payload.subject).replace(/\s+/g, ' ');
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  var scope = String((payload && payload.scope) || 'form').trim().toLowerCase() === 'all' ? 'all' : 'form';
  var targetFormKey = panitiaNormalizeText_(payload && payload.formKey);
  if (scope === 'form' && !targetFormKey) {
    throw new Error('Sila pilih ' + panitiaGetArasKelas_() + ' bagi simpanan skop aras.');
  }

  var resetToDefault = Boolean(payload && payload.resetToDefault);
  var sanitized = resetToDefault ? null : panitiaSanitizeRphAnalisisConfig_(payload && payload.config, actorInfo.email);
  var jsonStr = sanitized ? JSON.stringify(sanitized) : '';

  var sheet = panitiaGetSheetMataPelajaranAsOwner_();
  panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
  var values = sheet.getDataRange().getValues();
  var targetSubjLower = subject.toLowerCase();
  var targetFormLower = targetFormKey.toLowerCase();
  var targetDigits = (targetFormKey.match(/\d+/) || [''])[0];

  var updatedRows = [];
  var updatedForms = [];

  for (var i = 1; i < values.length; i++) {
    var rowSubj = panitiaNormalizeText_(values[i][1]).replace(/\s+/g, ' ').toLowerCase();
    if (rowSubj !== targetSubjLower) continue;

    var rowForm = panitiaNormalizeText_(values[i][2]);
    if (scope === 'form') {
      var rowFormLower = rowForm.toLowerCase();
      var rowDigits = (rowForm.match(/\d+/) || [''])[0];
      var matchesForm =
        rowFormLower === targetFormLower ||
        (targetDigits && rowDigits && targetDigits === rowDigits);
      if (!matchesForm) continue;
    }

    sheet.getRange(i + 1, 8).setValue(jsonStr);
    updatedRows.push(i + 1);
    if (rowForm && updatedForms.indexOf(rowForm) === -1) {
      updatedForms.push(rowForm);
    }
  }

  if (updatedRows.length === 0) {
    throw new Error('Tiada rekod mata pelajaran dijumpai untuk dikemaskini dalam MataPelajaran.');
  }

  SpreadsheetApp.flush();

  // Kosongkan ScriptCache Analisis RPH bagi mata pelajaran ini merentas sesi
  try {
    var cache = CacheService.getScriptCache();
    var sesiSet = {};
    if (payload && payload.sesi) sesiSet[String(payload.sesi).trim()] = true;
    try {
      var defSesi = getDefaultSesi_();
      if (defSesi) sesiSet[String(defSesi).trim()] = true;
    } catch (dsErr) {}
    try {
      var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : null;
      var senaraiRaw = sysInfo && sysInfo.senarai_sesi;
      var senaraiArr = Array.isArray(senaraiRaw)
        ? senaraiRaw
        : String(senaraiRaw || '').split('|');
      for (var si = 0; si < senaraiArr.length; si++) {
        var sv = String(senaraiArr[si] || '').trim();
        if (sv) sesiSet[sv] = true;
      }
    } catch (syErr) {}

    Object.keys(sesiSet).forEach(function (sKey) {
      try {
        cache.remove(panitiaGetRphAnalisisCacheKey_(subject, sKey));
      } catch (rmErr) {}
    });
  } catch (cErr) {}

  // Bina peta analysisConfigByForm terkini untuk dikembalikan terus ke UI
  var allMpRows = panitiaReadRowsAsOwner_();
  var analysisConfigByForm = {};
  var seenFk = {};
  var subjectMpRows = allMpRows.filter(function (mp) {
    return String(mp.subject || '').replace(/\s+/g, ' ').trim().toLowerCase() === targetSubjLower;
  });
  subjectMpRows.sort(function (a, b) {
    if (a.aktif !== false && b.aktif === false) return -1;
    if (a.aktif === false && b.aktif !== false) return 1;
    return 0;
  });
  for (var m = 0; m < subjectMpRows.length; m++) {
    var mp = subjectMpRows[m];
    var fkNorm = String(mp.form || '').trim().toLowerCase();
    if (!mp.form || seenFk[fkNorm]) continue;
    seenFk[fkNorm] = true;
    analysisConfigByForm[mp.form] = mp.tetapanAnalisisRph || null;
  }

  return {
    success: true,
    subject: subject,
    scope: scope,
    resetToDefault: resetToDefault,
    updatedForms: updatedForms,
    analysisConfigByForm: analysisConfigByForm,
    message: resetToDefault
      ? 'Tetapan Analisis RPH telah dipulihkan ke tetapan lalai bagi ' + (scope === 'all' ? 'semua aras.' : panitiaGetFormLabel_(targetFormKey) + '.')
      : 'Tetapan tersuai Analisis RPH berjaya disimpan bagi ' + (scope === 'all' ? 'semua aras (' + updatedForms.length + ').' : panitiaGetFormLabel_(targetFormKey) + '.'),
  };
}

function panitiaFlattenPerkaraOptions_(rawVal, outArr, seenMap) {
  var list = outArr || [];
  var seen = seenMap || {};
  if (rawVal === null || rawVal === undefined) return list;

  if (Array.isArray(rawVal)) {
    for (var i = 0; i < rawVal.length; i++) {
      panitiaFlattenPerkaraOptions_(rawVal[i], list, seen);
    }
    return list;
  }

  if (typeof rawVal === 'object') {
    var orderList = Array.isArray(rawVal._order) ? rawVal._order : Object.keys(rawVal);
    var used = {};
    for (var o = 0; o < orderList.length; o++) {
      var k = orderList[o];
      if (k === '_order') continue;
      used[k] = true;
      if (Object.prototype.hasOwnProperty.call(rawVal, k)) {
        panitiaFlattenPerkaraOptions_(rawVal[k], list, seen);
      }
    }
    var allKeys = Object.keys(rawVal);
    for (var ak = 0; ak < allKeys.length; ak++) {
      var key = allKeys[ak];
      if (key === '_order' || used[key]) continue;
      panitiaFlattenPerkaraOptions_(rawVal[key], list, seen);
    }
    return list;
  }

  var text = panitiaNormalizeText_(rawVal);
  if (text) {
    var normKey = panitiaNormalizeRphMatchText_(text);
    if (normKey && !seen[normKey]) {
      seen[normKey] = true;
      list.push(text);
    }
  }
  return list;
}

function panitiaGetRphAnalysisAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);
  var targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());
  var subject = panitiaNormalizeText_(payload && payload.subject).replace(/\s+/g, ' ');
  if (!subject) {
    throw new Error('Mata pelajaran diperlukan untuk Analisis RPH.');
  }

  var cacheKey = panitiaGetRphAnalisisCacheKey_(subject, targetSesi);
  if (!(payload && payload.forceRefresh)) {
    try {
      var cachedJson = CacheService.getScriptCache().get(cacheKey);
      if (cachedJson) {
        var cachedObj = JSON.parse(cachedJson);
        if (cachedObj && Array.isArray(cachedObj.records)) {
          return cachedObj;
        }
      }
    } catch (cErr) {}
  }

  var targetSubjectLower = subject.toLowerCase();
  var ssSesi = typeof getSessionSpreadsheet_ === 'function' ? getSessionSpreadsheet_(targetSesi) : null;
  var sheetRph = ssSesi ? ssSesi.getSheetByName('RPH') : getContainerSheetRPH(targetSesi);
  var teacherNameMap = panitiaBuildTeacherNameMap_(targetSesi);
  var records = [];
  var missingEmails = {};
  var discoveredMap = {};

  var registerDiscoveredHeading_ = function (headingText, sourceType, formHint) {
    var cleanHeading = panitiaNormalizeText_(headingText).replace(/\s+/g, ' ');
    if (!cleanHeading || cleanHeading.toLowerCase() === 'catatan') return;
    var norm = panitiaNormalizeRphMatchText_(cleanHeading);
    if (!norm) return;
    if (!discoveredMap[norm]) {
      discoveredMap[norm] = {
        heading: cleanHeading,
        norm: norm,
        totalCount: 0,
        byFormCount: {},
        sources: { rph: false, config: false, json: false },
        defaultCategory: panitiaClassifyRphPerkaraKey_(cleanHeading),
      };
    }
    var entry = discoveredMap[norm];
    if (sourceType === 'rph') {
      entry.sources.rph = true;
      entry.totalCount += 1;
      if (formHint) {
        entry.byFormCount[formHint] = (entry.byFormCount[formHint] || 0) + 1;
      }
    } else if (sourceType === 'config') {
      entry.sources.config = true;
    } else if (sourceType === 'json') {
      entry.sources.json = true;
    }
  };

  var extractFormHintFromKelas_ = function (kelasStr) {
    var cleanK = String(kelasStr || '').replace(/\s+/g, ' ').trim();
    var m = cleanK.match(/^(?:(?:tingkatan|tahun|form|t|darjah)\s*)?([1-9]\d*)(?:\b|\s|[a-zA-Z])/i);
    return m ? String(parseInt(m[1], 10)) : 'LAIN';
  };

  if (sheetRph && sheetRph.getLastRow() > 1) {
    var values = sheetRph.getDataRange().getValues();
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      var rId = panitiaNormalizeText_(row[0]);
      var rTarikh = panitiaFormatRphDateYmd_(row[3]);
      if (!rId && !rTarikh) continue;

      var rowSubject = String(row[4] || '').replace(/\s+/g, ' ').trim();
      if (rowSubject.toLowerCase() !== targetSubjectLower) continue;

      var emelGuru = panitiaNormalizeText_(row[2]).toLowerCase();
      if (emelGuru && !teacherNameMap[emelGuru]) {
        missingEmails[emelGuru] = true;
      }

      var rphRaw = String(row[8] || '');
      var kelasStr = String(row[5] || '').replace(/\s+/g, ' ').trim();
      var penangguhanText = String(row[9] || '').replace(/\s+/g, ' ').trim();
      var catatanText = String(row[10] || '').replace(/\s+/g, ' ').trim();
      var pbdColVal = String(row[14] || '').trim();
      var rawSecObj = rphRaw.trim() ? panitiaParseRphSectionsRaw_(rphRaw) : { sections: {}, imgCount: 0 };

      var formHint = extractFormHintFromKelas_(kelasStr);
      var secKeys = Object.keys(rawSecObj.sections || {});
      for (var sk = 0; sk < secKeys.length; sk++) {
        registerDiscoveredHeading_(secKeys[sk], 'rph', formHint);
      }

      records.push({
        id: rId || ('row_' + (i + 1)),
        emel_guru: emelGuru,
        nama_guru: '',
        tarikh: rTarikh,
        kelas: kelasStr,
        masa: String(row[6] || '').replace(/\s+/g, ' ').trim(),
        bahasa: panitiaNormalizeText_(row[7]),
        penangguhan: penangguhanText,
        catatan: catatanText.length > 220 ? catatanText.slice(0, 220) + '...' : catatanText,
        tarikh_hantar: panitiaFormatRphDateYmd_(row[11]),
        tarikh_pengesahan: panitiaFormatRphDateYmd_(row[12]),
        hasPbdCol: Boolean(pbdColVal),
        imgCount: rawSecObj.imgCount || 0,
        sections: rawSecObj.sections || {},
      });
    }

    if (Object.keys(missingEmails).length > 0) {
      try {
        var sgSheet = panitiaGetMasterSpreadsheetAsOwner_().getSheetByName('SenaraiGuru');
        if (sgSheet && sgSheet.getLastRow() > 1) {
          var sgRows = sgSheet.getDataRange().getValues();
          for (var s = 1; s < sgRows.length; s++) {
            var em = panitiaNormalizeText_(sgRows[s][0]).toLowerCase();
            var nm = panitiaNormalizeText_(sgRows[s][1]);
            if (em && nm && !teacherNameMap[em]) {
              teacherNameMap[em] = nm;
            }
          }
        }
      } catch (sgErr) {}
    }

    for (var r = 0; r < records.length; r++) {
      var rec = records[r];
      rec.nama_guru = teacherNameMap[rec.emel_guru] || rec.emel_guru || '-';
    }

    records.sort(function (a, b) {
      var dCmp = String(a.tarikh || '').localeCompare(String(b.tarikh || ''));
      if (dCmp !== 0) return dCmp;
      var kCmp = String(a.kelas || '').localeCompare(String(b.kelas || ''), undefined, { numeric: true, sensitivity: 'base' });
      if (kCmp !== 0) return kCmp;
      return String(a.masa || '').localeCompare(String(b.masa || ''), undefined, { numeric: true, sensitivity: 'base' });
    });
  }

  // Baca senarai aras/form subjek dari MataPelajaran + Katalog JSON DSKP (PerkaraRPH)
  var allMpRows = panitiaReadRowsAsOwner_();
  var formsMeta = [];
  var formByMpId = {};
  var seenFormKeys = {};
  var analysisConfigByForm = {};

  var subjectMpRows = allMpRows.filter(function (mp) {
    return String(mp.subject || '').replace(/\s+/g, ' ').trim().toLowerCase() === targetSubjectLower;
  });

  // Utamakan baris aktif jika ada pertindihan formKey
  subjectMpRows.sort(function (a, b) {
    if (a.aktif !== false && b.aktif === false) return -1;
    if (a.aktif === false && b.aktif !== false) return 1;
    return 0;
  });

  for (var m = 0; m < subjectMpRows.length; m++) {
    var mp = subjectMpRows[m];
    if (mp.id && mp.form) {
      formByMpId[mp.id] = mp.form;
    }
    var formKeyNorm = String(mp.form || '').trim().toLowerCase();
    if (!mp.form || seenFormKeys[formKeyNorm]) continue;
    seenFormKeys[formKeyNorm] = true;

    var mpItems = Array.isArray(mp.items) ? mp.items.slice() : [];
    for (var mpi = 0; mpi < mpItems.length; mpi++) {
      registerDiscoveredHeading_(mpItems[mpi], 'config', mp.form);
    }

    analysisConfigByForm[mp.form] = mp.tetapanAnalisisRph || null;

    formsMeta.push({
      id: mp.id,
      formKey: mp.form,
      formLabel: panitiaGetFormLabel_(mp.form),
      languageName: mp.languageName,
      languageCode: panitiaNormalizeLanguageCode_(mp.languageName),
      items: mpItems,
      aktif: mp.aktif !== false,
    });
  }
  formsMeta.sort(panitiaSortForms_);

  var dskpCatalogByForm = {};
  var perkaraFolder = null;
  try {
    perkaraFolder = panitiaGetPerkaraJsonFolderAsOwner_();
  } catch (fErr) {
    perkaraFolder = null;
  }

  for (var fmIdx = 0; fmIdx < formsMeta.length; fmIdx++) {
    var fm = formsMeta[fmIdx];
    var catEntry = {
      formKey: fm.formKey,
      formLabel: fm.formLabel,
      languageCode: fm.languageCode,
      hasJsonFile: false,
      rawOptionsByHeading: {},
    };

    if (perkaraFolder) {
      try {
        var jsonFile = panitiaFindSubjectFormFile_(perkaraFolder, subject, fm.formKey);
        if (jsonFile) {
          var bundle = panitiaReadPerkaraBundleFromFile_(jsonFile);
          var optionsObj = (bundle && bundle[PANITIA_JSON_KEYS.OPTIONS]) || {};
          catEntry.hasJsonFile = true;

          var optionKeys = Object.keys(optionsObj);
          for (var ok = 0; ok < optionKeys.length; ok++) {
            var optLabel = panitiaNormalizeText_(optionKeys[ok]).replace(/\s+/g, ' ');
            if (!optLabel) continue;
            registerDiscoveredHeading_(optLabel, 'json', fm.formKey);
            var flattened = panitiaFlattenPerkaraOptions_(optionsObj[optionKeys[ok]]);
            if (flattened.length > 0) {
              if (!catEntry.rawOptionsByHeading[optLabel]) {
                catEntry.rawOptionsByHeading[optLabel] = [];
              }
              var existingMap = {};
              for (var ex = 0; ex < catEntry.rawOptionsByHeading[optLabel].length; ex++) {
                existingMap[panitiaNormalizeRphMatchText_(catEntry.rawOptionsByHeading[optLabel][ex])] = true;
              }
              for (var fl = 0; fl < flattened.length; fl++) {
                var flNorm = panitiaNormalizeRphMatchText_(flattened[fl]);
                if (flNorm && !existingMap[flNorm]) {
                  existingMap[flNorm] = true;
                  catEntry.rawOptionsByHeading[optLabel].push(flattened[fl]);
                }
              }
            }
          }
        }
      } catch (jsonErr) {
        Logger.log('panitiaGetRphAnalysisAsOwner_ JSON read warning (' + fm.formKey + '): ' + jsonErr);
      }
    }
    dskpCatalogByForm[fm.formKey] = catEntry;
  }

  // Baca RPT sesi bagi semua form mata pelajaran ini
  var rptByFormWeek = {};
  var mpIdSet = Object.keys(formByMpId);
  if (ssSesi && mpIdSet.length > 0) {
    try {
      var rptSheet = ssSesi.getSheetByName('RPT');
      if (rptSheet && rptSheet.getLastRow() > 1) {
        var rptValues = rptSheet.getDataRange().getValues();
        for (var rt = 1; rt < rptValues.length; rt++) {
          var rMpId = panitiaNormalizeText_(rptValues[rt][1]);
          var mappedFormKey = formByMpId[rMpId];
          if (!mappedFormKey) continue;
          var wNum = parseInt(rptValues[rt][2], 10);
          if (isNaN(wNum) || wNum <= 0) continue;

          var rptRaw = String(rptValues[rt][3] || '').trim();
          var rptStatus = panitiaNormalizeRptStatus_(rptValues[rt][6]);
          var rptCatatan = String(rptValues[rt][7] || '').trim();
          var parsedRptRaw = rptRaw ? panitiaParseRphSectionsRaw_(rptRaw) : { sections: {} };

          if (!rptByFormWeek[mappedFormKey]) rptByFormWeek[mappedFormKey] = {};
          rptByFormWeek[mappedFormKey][wNum] = {
            status_minggu: rptStatus,
            catatan_panitia: rptCatatan.length > 180 ? rptCatatan.slice(0, 180) + '...' : rptCatatan,
            sections: parsedRptRaw.sections || {},
            hasContent: Boolean(rptRaw),
          };
        }
      }
    } catch (rptErr) {
      Logger.log('panitiaGetRphAnalysisAsOwner_ RPT read warning: ' + rptErr);
    }
  }

  var discoveredHeadings = Object.keys(discoveredMap)
    .map(function (k) {
      return discoveredMap[k];
    })
    .sort(function (a, b) {
      if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
      return String(a.heading).localeCompare(String(b.heading), undefined, { sensitivity: 'base' });
    });

  var weeks = [];
  try {
    weeks = processCalendarWeeks(false, true, targetSesi) || [];
  } catch (wErr) {
    try {
      weeks = generateCalendarWeeks(true, targetSesi) || [];
    } catch (wErr2) {
      weeks = [];
    }
  }

  var schoolInfo = getSchoolInfo(true, targetSesi) || {};
  var arasKelas = panitiaGetArasKelas_();
  var fetchedAt = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm');

  var result = {
    sesi: targetSesi,
    subject: subject,
    isArchived: isSessionArchived_(targetSesi),
    arasKelas: arasKelas,
    schoolName: schoolInfo.nama_sekolah || '',
    idLogoSekolah: schoolInfo.id_logo_sekolah || '',
    formsMeta: formsMeta,
    records: records,
    dskpCatalogByForm: dskpCatalogByForm,
    rptByFormWeek: rptByFormWeek,
    analysisConfigByForm: analysisConfigByForm,
    discoveredHeadings: discoveredHeadings,
    teacherNameMap: teacherNameMap,
    weeks: weeks,
    fetchedAt: fetchedAt,
  };

  try {
    var resultJson = JSON.stringify(result);
    if (resultJson.length < 95000) {
      CacheService.getScriptCache().put(cacheKey, resultJson, PANITIA_RPH_ANALISIS_CACHE_TTL_SECONDS);
    }
  } catch (putErr) {}

  return result;
}
