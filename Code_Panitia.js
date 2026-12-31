// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk nRPH_Panitia.html
 * Mengurus konfigurasi MataPelajaran (subject/form/language/perkara_rph)
 * melalui owner relay untuk semua pengguna aktif.
 */

const PANITIA_LANGUAGE_CODE_TO_NAME = {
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

const PANITIA_LANGUAGE_NAME_TO_CODE = {
  bm: 'BM',
  'bahasa melayu': 'BM',
  'bahasa malaysia': 'BM',
  jawi: 'Jawi',
  ba: 'BA',
  'bahasa arab': 'BA',
  "al-lughah al-arabiah al-mu'asirah": 'BA',
  'اللغة العربية': 'BA',
  'اللغة العربية المعاصرة': 'BA',
  bi: 'BI',
  'bahasa inggeris': 'BI',
  english: 'BI',
  'english cefr': 'BI',
  bc: 'BC',
  'bahasa cina': 'BC',
  'bahasa cina komunikasi': 'BC',
  华文: 'BC',
  交际华语: 'BC',
  bt: 'BT',
  'bahasa tamil': 'BT',
  தமிழ்மொழி: 'BT',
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
  français: 'FR',
  francais: 'FR',
  french: 'FR',
  jp: 'JP',
  'bahasa jepun': 'JP',
  日本語: 'JP',
  japanese: 'JP',
  de: 'DE',
  'bahasa jerman': 'DE',
  deutsch: 'DE',
  german: 'DE',
  kr: 'KR',
  'bahasa korea': 'KR',
  한국어: 'KR',
  korean: 'KR',
};

const PANITIA_PERKARA_FOLDER_NAME = 'PerkaraRPH';
const PANITIA_PERKARA_FILE_EXT = '.json';
const PANITIA_PERKARA_SOURCE_PREFIX = 'source_';
const PANITIA_GITHUB_PERKARA_REPO = 'zaimuddin/PerkaraRPH';
const PANITIA_GITHUB_RELEASE_API_URL = 'https://api.github.com/repos/zaimuddin/PerkaraRPH/releases/latest';
const PANITIA_GITHUB_RELEASE_DOWNLOAD_BASE = 'https://github.com/zaimuddin/PerkaraRPH/releases/latest/download/';
const PANITIA_GITHUB_RAW_MAIN_BASE = 'https://raw.githubusercontent.com/zaimuddin/PerkaraRPH/main/';
const PANITIA_GITHUB_CATALOG_CACHE_KEY = 'PANITIA_GH_PERKARA_CATALOG_V2';
const PANITIA_MP_CATALOG_CACHE_KEY = 'PANITIA_MP_CATALOG_V2';
const PANITIA_MP_VERSION_PROP = 'PANITIA_MP_CATALOG_REV';
const PANITIA_MP_CATALOG_TTL_SECONDS = 21600;
const PANITIA_GITHUB_CATALOG_CACHE_TTL_SEC = 3600;
const PANITIA_EXTRACT_TEXT_MAX_CHARS = 180000;
const PANITIA_MAX_INLINE_FILE_BYTES = 18 * 1024 * 1024;
const PANITIA_GEMINI_MAX_OUTPUT_TOKENS = 65536;
const PANITIA_SCRIPT_CACHE_MAX_BYTES = 95000;
const PANITIA_SCRIPT_PROP_MAX_BYTES = 8800;

const PANITIA_SOURCE_MIME_GROUP = {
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

const PANITIA_JSON_KEYS = {
  DOC: 'Maklumat Dokumen',
  OPTIONS: 'Butiran Perkara RPH',
  META: 'Metadata Ekstrak',
};

const PANITIA_DOC_KEYS = {
  SUBJECT: 'Mata Pelajaran',
  FORM: 'Tahap Tingkatan Tahun',
  CURRICULUM: 'Jenis Kurikulum',
  LANGUAGE: 'Bahasa Dokumen',
};

const PANITIA_META_KEYS = {
  DATE: 'Tarikh Ekstrak',
  TOTAL_FIELDS: 'Jumlah Perkara RPH',
  TOTAL_ITEMS: 'Jumlah Item Keseluruhan',
  NOTES: 'Catatan',
  SOURCE_FILE: 'Sumber Fail',
};

const PANITIA_SOURCE_KEYS = {
  FILE_ID: 'File ID',
  FILE_NAME: 'Nama Fail',
  MIME_TYPE: 'MIME Type',
};

function panitiaGetTimeZone_() {
  return Session.getScriptTimeZone() || 'Asia/Kuching';
}

function panitiaFormatTodayYmd_() {
  return Utilities.formatDate(new Date(), panitiaGetTimeZone_(), 'yyyy-MM-dd');
}

function panitiaFormatNowYmdHm_() {
  return Utilities.formatDate(new Date(), panitiaGetTimeZone_(), 'yyyy-MM-dd HH:mm');
}

function panitiaUtf8ByteLength_(str) {
  return Utilities.newBlob(String(str ?? '')).getBytes().length;
}

function panitiaWithScriptLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    throw new Error('Sistem sedang memproses permintaan lain. Sila cuba sebentar lagi.');
  }
  try {
    return fn();
  } finally {
    try {
      lock.releaseLock();
    } catch (releaseErr) {
      Logger.log(`panitiaWithScriptLock_ amaran semasa melepaskan kunci: ${releaseErr}`);
    }
  }
}

function panitiaEnsureNotPelawatAsOwner_(actorInfo) {
  if (!actorInfo) {
    throw new Error('Akses ditolak. Maklumat pengguna tidak sah.');
  }
  if (actorInfo.ia_pelawat && !(actorInfo.ia_pentadbir_sekolah || actorInfo.ia_pengurus_nizom)) {
    throw new Error('Akses Ditolak. Akaun pelawat tidak dibenarkan mengubah data panitia.');
  }
}

function panitiaAssertFileInFolder_(file, folder, label = 'Fail') {
  if (!file || !folder) {
    throw new Error(`${label} tidak sah atau tidak dijumpai.`);
  }
  const targetFolderId = folder.getId();
  const parents = file.getParents();
  while (parents.hasNext()) {
    if (parents.next().getId() === targetFolderId) {
      return true;
    }
  }
  throw new Error(`Akses ditolak. ${label} berada di luar folder PerkaraRPH yang dibenarkan.`);
}

function panitiaGetAvailableSesiListForInvalidation_(extraSesi = '') {
  const sesiSet = new Set();
  const addSesi = val => {
    const clean = panitiaNormalizeText_(val);
    if (clean) sesiSet.add(clean);
  };
  addSesi(extraSesi);
  try {
    addSesi(getDefaultSesi_());
  } catch (dsErr) {}
  try {
    const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : null;
    const senaraiRaw = sysInfo?.senarai_sesi;
    const senaraiArr = Array.isArray(senaraiRaw) ? senaraiRaw : String(senaraiRaw || '').split('|');
    senaraiArr.forEach(addSesi);
  } catch (syErr) {}
  return Array.from(sesiSet);
}

function panitiaInvalidateRphAnalysisCaches_(subject, extraSesi = '') {
  const cleanSubject = panitiaNormalizeText_(subject).replace(/\s+/g, ' ');
  if (!cleanSubject) return;
  try {
    const cache = CacheService.getScriptCache();
    panitiaGetAvailableSesiListForInvalidation_(extraSesi).forEach(sKey => {
      try {
        cache.remove(panitiaGetRphAnalisisCacheKey_(cleanSubject, sKey));
      } catch (rmErr) {}
    });
  } catch (cErr) {}
}

function panitiaInvalidateRptCachesForSubject_(subject, formKeys = [], extraSesi = '') {
  const cleanSubject = panitiaNormalizeText_(subject);
  if (!cleanSubject) return;
  const uniqueForms = Array.from(
    new Set((Array.isArray(formKeys) ? formKeys : [formKeys]).map(f => panitiaNormalizeText_(f)).filter(Boolean)),
  );
  if (uniqueForms.length === 0) return;
  try {
    const cache = CacheService.getScriptCache();
    panitiaGetAvailableSesiListForInvalidation_(extraSesi).forEach(sKey => {
      uniqueForms.forEach(fKey => {
        try {
          cache.remove(panitiaGetRptCacheKey_(cleanSubject, fKey, sKey));
        } catch (rmErr) {}
      });
    });
  } catch (cErr) {}
}

function panitiaResolveUiRequestSesi_(payload, sesi) {
  const explicitSesi = panitiaNormalizeText_(sesi || payload?.sesi);
  if (explicitSesi) return explicitSesi;
  if (typeof getActiveSesiForUser_ === 'function') {
    try {
      return getActiveSesiForUser_('');
    } catch (e) {}
  }
  return '';
}

function panitiaFail_(message) {
  return { success: false, data: null, error: message };
}

function panitiaNormalizeText_(value) {
  return String(value ?? '').trim();
}

function panitiaNormalizeBooleanFlag_(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;

  const normalized = panitiaNormalizeText_(value).toLowerCase();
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
  let userInfo = getUserInfoLightweight();

  // Recovery path: if lightweight cache is stale/missing, try direct reload once.
  if ((!userInfo || !userInfo.authorized) && typeof loadUserInfoFromSheet === 'function') {
    try {
      const sessionEmail = Session.getActiveUser().getEmail();
      if (sessionEmail) {
        const refreshedUser = loadUserInfoFromSheet(sessionEmail);
        if (refreshedUser?.authorized) {
          userInfo = refreshedUser;
        }
      }
    } catch (reloadErr) {
      Logger.log(`panitiaGetAuthorizedUserInfo_ amaran muat semula: ${reloadErr}`);
    }
  }

  if (!userInfo?.authorized) {
    throw new Error('Akses ditolak. Pengguna tidak sah.');
  }

  userInfo.aktif = panitiaNormalizeBooleanFlag_(userInfo.aktif);
  return userInfo;
}

function panitiaParsePayloadJson_(payloadJson) {
  return typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
}

function panitiaRelayOwnerOperation_(operation, payload) {
  const userInfo = panitiaGetAuthorizedUserInfo_();
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation,
      payload: payload || {},
    }),
    JSON.stringify(userInfo),
  );
}

function panitiaNormalizeLanguageName_(codeOrName) {
  const raw = panitiaNormalizeText_(codeOrName);
  if (!raw) return PANITIA_LANGUAGE_CODE_TO_NAME.BM;

  if (PANITIA_LANGUAGE_CODE_TO_NAME[raw]) {
    return PANITIA_LANGUAGE_CODE_TO_NAME[raw];
  }

  const code = PANITIA_LANGUAGE_NAME_TO_CODE[raw.toLowerCase()];
  if (code && PANITIA_LANGUAGE_CODE_TO_NAME[code]) {
    return PANITIA_LANGUAGE_CODE_TO_NAME[code];
  }

  return PANITIA_LANGUAGE_CODE_TO_NAME.BM;
}

function panitiaNormalizeLanguageCode_(codeOrName) {
  const raw = panitiaNormalizeText_(codeOrName);
  if (!raw) return 'BM';

  if (PANITIA_LANGUAGE_CODE_TO_NAME[raw]) {
    return raw;
  }
  const upper = raw.toUpperCase();
  if (PANITIA_LANGUAGE_CODE_TO_NAME[upper]) {
    return upper;
  }

  return PANITIA_LANGUAGE_NAME_TO_CODE[raw.toLowerCase()] || 'BM';
}

function panitiaNormalizeItems_(items) {
  const rawItems = Array.isArray(items) ? items : [];
  const seen = new Set();
  const output = [];

  rawItems.forEach(item => {
    const clean = panitiaNormalizeText_(item);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    output.push(clean);
  });

  return output;
}

function panitiaSanitizeFileNamePart_(value) {
  return String(value ?? '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function panitiaGetArasKelas_() {
  try {
    const sysInfo = getSystemInfo_(false);
    const raw = String(sysInfo?.aras_kelas || '').trim();
    if (raw) return raw;
  } catch (e) {}
  return 'Tingkatan';
}

function panitiaGetFormDisplayName_(formKey) {
  const arasKelas = panitiaGetArasKelas_();
  const clean = panitiaNormalizeText_(formKey);
  if (/^\d+$/.test(clean)) {
    return `${arasKelas} ${clean}`;
  }
  return clean || arasKelas;
}

function panitiaBuildPerkaraFileName_(subject, formKey) {
  const arasKelas = panitiaGetArasKelas_();
  const cleanSubject = panitiaSanitizeFileNamePart_(subject) || 'Mata_Pelajaran';
  const cleanForm =
    panitiaSanitizeFileNamePart_(panitiaGetFormDisplayName_(formKey)) || `${panitiaSanitizeFileNamePart_(arasKelas)}_1`;
  return `${cleanSubject}@${cleanForm}${PANITIA_PERKARA_FILE_EXT}`;
}

function panitiaBuildSourceFileName_(fileName) {
  const raw = String(fileName ?? '').trim();
  const clean = panitiaSanitizeFileNamePart_(raw.replace(/\.[^.]+$/, ''));
  const extMatch = raw.match(/(\.[^.]+)$/);
  const ext = extMatch ? extMatch[1] : '';
  return `${clean || 'source'}${ext}`;
}

function panitiaIsMimeInGroup_(mimeType, groupMap) {
  const cleanMime = String(mimeType ?? '')
    .toLowerCase()
    .trim();
  return Boolean(cleanMime && groupMap && groupMap[cleanMime]);
}

function panitiaExtractGoogleDocTextAsOwner_(fileId) {
  const doc = DocumentApp.openById(fileId);
  const body = doc.getBody();
  return body ? body.getText() : '';
}

function panitiaExtractGoogleSheetTextAsOwner_(fileId) {
  const ss = SpreadsheetApp.openById(fileId);
  const parts = [];

  ss.getSheets().forEach(sheet => {
    parts.push(`[${sheet.getName()}]`);
    const values = sheet.getDataRange().getDisplayValues();
    values.forEach(row => {
      parts.push(row.join('\t'));
    });
    parts.push('');
  });

  return parts.join('\n');
}

function panitiaBuildMultipartUploadPayload_(metadataObj, blob, boundary) {
  const head1 = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadataObj || {})}\r\n`;
  const head2 = `--${boundary}\r\nContent-Type: ${blob.getContentType() || 'application/octet-stream'}\r\n\r\n`;
  const tail = `\r\n--${boundary}--`;

  // Gunakan concat (bukan spread) bagi elak RangeError pada fail blob besar.
  return []
    .concat(Utilities.newBlob(head1).getBytes())
    .concat(Utilities.newBlob(head2).getBytes())
    .concat(blob.getBytes())
    .concat(Utilities.newBlob(tail).getBytes());
}

function panitiaConvertFileForExtractionAsOwner_(file, targetGoogleMime, options) {
  const sourceBlob = file.getBlob();
  const boundary = `panitia_${Utilities.getUuid().replace(/-/g, '')}`;
  const metadata = {
    title: `tmp_extract_${String(file.getName() || 'source').replace(/\.[^.]+$/, '')}_${Date.now()}`,
    mimeType: targetGoogleMime,
  };
  const uploadPayload = panitiaBuildMultipartUploadPayload_(metadata, sourceBlob, boundary);
  const token = ScriptApp.getOAuthToken();
  const opt = options || {};

  let url = 'https://www.googleapis.com/upload/drive/v2/files?uploadType=multipart&convert=true&supportsAllDrives=true';
  if (opt.ocr === true) {
    url += '&ocr=true';
    if (opt.ocrLanguage) {
      url += `&ocrLanguage=${encodeURIComponent(String(opt.ocrLanguage))}`;
    }
  }

  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    muteHttpExceptions: true,
    contentType: `multipart/related; boundary=${boundary}`,
    headers: {
      Authorization: `Bearer ${token}`,
    },
    payload: uploadPayload,
  });

  const status = Number(response.getResponseCode());
  const bodyText = response.getContentText() || '';
  if (status < 200 || status >= 300) {
    throw new Error(
      `Gagal menukar fail sumber (HTTP ${status}). Pastikan akses Drive API sah. Butiran: ${bodyText.slice(0, 400)}`,
    );
  }

  let json;
  try {
    json = JSON.parse(bodyText);
  } catch (parseErr) {
    throw new Error('Respons penukaran API Drive tidak sah.');
  }

  if (!json?.id) {
    throw new Error('API Drive tidak memulangkan ID fail penukaran.');
  }

  return DriveApp.getFileById(json.id);
}

function panitiaFinalizeExtractedText_(text) {
  let clean = String(text ?? '')
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  if (clean.length > PANITIA_EXTRACT_TEXT_MAX_CHARS) {
    clean = `${clean.slice(0, PANITIA_EXTRACT_TEXT_MAX_CHARS)}\n\n[DIPENDEKKAN] Kandungan dipendekkan kepada ${PANITIA_EXTRACT_TEXT_MAX_CHARS} aksara untuk pemprosesan AI.`;
  }

  return clean;
}

function panitiaNormalizeGeminiModelName_(modelName) {
  if (typeof getConfiguredGeminiModelByRole_ === 'function') {
    const configured = getConfiguredGeminiModelByRole_('modelPanitiaDskp');
    if (configured) return configured;
  }
  const clean = panitiaNormalizeText_(modelName).replace(/^models\//i, '');
  return clean || 'gemini-flash-latest';
}

function panitiaExtractGeminiJsonFromHttpBody_(responseBody, modelName) {
  let data;
  try {
    data = JSON.parse(responseBody || '{}');
  } catch (parseErr) {
    return {
      success: false,
      message: `Gagal menghurai respons JSON Gemini: ${parseErr}`,
    };
  }

  let aiText = '';
  if (typeof extractGeminiTextFromResponseData === 'function') {
    aiText = extractGeminiTextFromResponseData(data);
  } else if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      const parts = data[i]?.candidates?.[0]?.content?.parts;
      if (Array.isArray(parts)) {
        parts.forEach(part => {
          if (typeof part?.text === 'string') aiText += part.text;
        });
      }
    }
  }

  if (!aiText || !String(aiText).trim()) {
    return {
      success: false,
      message: `Tiada kandungan respons sah dari model ${modelName}.`,
    };
  }

  try {
    return {
      success: true,
      data: typeof parseGeminiJsonText === 'function' ? parseGeminiJsonText(aiText) : JSON.parse(aiText),
    };
  } catch (parseAiErr) {
    return {
      success: false,
      message: `Gemini respons tidak boleh diproses sebagai JSON: ${parseAiErr}`,
    };
  }
}

function panitiaCallGeminiByTextAsOwner_(promptText, modelName) {
  const cleanModel = panitiaNormalizeGeminiModelName_(modelName);
  const finalPrompt = String(promptText ?? '');

  const httpResult = callGeminiHttpWithRetry_({
    modelName: cleanModel,
    endpointSuffix: ':streamGenerateContent',
    maxAttempts: 4,
    payloadBuilder: includeThinking => {
      const genCfg = {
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
      message: httpResult.message || `Ralat Gemini (${httpResult.code}) model ${cleanModel}`,
    };
  }

  return panitiaExtractGeminiJsonFromHttpBody_(httpResult.body, cleanModel);
}

function panitiaCallGeminiBySourceBlobAsOwner_(sourceBlob, sourceName, promptText, modelName) {
  const cleanModel = panitiaNormalizeGeminiModelName_(modelName);
  const blob = sourceBlob;
  const bytes = blob ? blob.getBytes() : null;

  if (!bytes || bytes.length === 0) {
    throw new Error('Fail sumber kosong atau gagal dibaca.');
  }
  if (bytes.length > PANITIA_MAX_INLINE_FILE_BYTES) {
    const sizeMb = Math.round((bytes.length / (1024 * 1024)) * 10) / 10;
    const maxMb = Math.round(PANITIA_MAX_INLINE_FILE_BYTES / (1024 * 1024));
    throw new Error(`Saiz fail sumber terlalu besar untuk pemprosesan terus AI (${sizeMb}MB). Had semasa: ${maxMb}MB.`);
  }

  let finalPrompt = String(promptText ?? '');
  if (sourceName) {
    finalPrompt += `\n\n[MAKLUMAT FAIL TERLAMPIR]\nNama fail: ${String(sourceName)}`;
  }

  const encodedData = Utilities.base64Encode(bytes);
  const blobMimeType = blob.getContentType() || 'application/octet-stream';

  const httpResult = callGeminiHttpWithRetry_({
    modelName: cleanModel,
    endpointSuffix: ':streamGenerateContent',
    maxAttempts: 4,
    payloadBuilder: includeThinking => {
      const genCfg = {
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
              { text: finalPrompt },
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
      message: httpResult.message || `Ralat Gemini (${httpResult.code}) model ${cleanModel}`,
    };
  }

  return panitiaExtractGeminiJsonFromHttpBody_(httpResult.body, cleanModel);
}

function panitiaCallGeminiBySourceFileAsOwner_(sourceFile, promptText, modelName) {
  const blob = sourceFile.getBlob();
  const sourceName = sourceFile?.getName ? sourceFile.getName() : '';
  return panitiaCallGeminiBySourceBlobAsOwner_(blob, sourceName, promptText, modelName);
}

function panitiaParsePerkaraJsonText_(text) {
  if (!text) {
    throw new Error('JSON kosong atau tidak sah.');
  }

  const parsed = typeof text === 'string' ? JSON.parse(text) : text;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Struktur JSON tidak sah.');
  }

  return parsed;
}

function panitiaExtractOptionsKeyOrder_(jsonText) {
  const result = {};
  if (!jsonText || typeof jsonText !== 'string') return result;

  const optIdx = jsonText.search(/"(?:options|Butiran Perkara RPH)"\s*:\s*\{/);
  if (optIdx === -1) return result;

  let depth = 0;
  let inString = false;
  let escape = false;
  let rawString = '';
  let currentPerkara = null;

  const decodeJsonString = raw => {
    try {
      return JSON.parse(`"${raw}"`);
    } catch (e) {
      return raw;
    }
  };

  const startPos = jsonText.indexOf('{', optIdx);
  for (let i = startPos; i < jsonText.length; i++) {
    const ch = jsonText[i];
    if (escape) {
      rawString += ch;
      escape = false;
      continue;
    }
    if (ch === '\\' && inString) {
      rawString += ch;
      escape = true;
      continue;
    }
    if (ch === '"') {
      if (inString) {
        inString = false;
        let nextNonWs = i + 1;
        while (nextNonWs < jsonText.length && /\s/.test(jsonText[nextNonWs])) nextNonWs++;
        if (jsonText[nextNonWs] === ':') {
          const decoded = decodeJsonString(rawString);
          if (depth === 1) {
            currentPerkara = decoded;
          } else if (depth === 2 && currentPerkara) {
            if (!result[currentPerkara]) result[currentPerkara] = [];
            result[currentPerkara].push(decoded);
          }
        }
        rawString = '';
      } else {
        inString = true;
        rawString = '';
      }
      continue;
    }
    if (inString) {
      rawString += ch;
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
  const props = PropertiesService.getScriptProperties();
  let sysFolderId = '';
  try {
    if (typeof getSystemInfo_ === 'function') {
      sysFolderId = panitiaNormalizeText_(getSystemInfo_(false)?.id_folder_perkara_rph);
    }
  } catch (sysErr) {}
  const storedFolderId = panitiaNormalizeText_(props.getProperty('ID_FOLDER_PERKARA_RPH'));
  const cachedFolderId = sysFolderId || storedFolderId;
  if (cachedFolderId) {
    try {
      const folder = DriveApp.getFolderById(cachedFolderId);
      if (cachedFolderId !== storedFolderId) {
        props.setProperty('ID_FOLDER_PERKARA_RPH', cachedFolderId);
      }
      return folder;
    } catch (cacheErr) {
      props.deleteProperty('ID_FOLDER_PERKARA_RPH');
    }
  }

  const masterSs = panitiaGetMasterSpreadsheetAsOwner_();
  const masterFile = DriveApp.getFileById(masterSs.getId());
  const parents = masterFile.getParents();
  const parentFolder = parents.hasNext() ? parents.next() : null;
  let folder = null;

  if (parentFolder) {
    const existing = parentFolder.getFoldersByName(PANITIA_PERKARA_FOLDER_NAME);
    folder = existing.hasNext() ? existing.next() : parentFolder.createFolder(PANITIA_PERKARA_FOLDER_NAME);
  } else {
    const rootExisting = DriveApp.getFoldersByName(PANITIA_PERKARA_FOLDER_NAME);
    folder = rootExisting.hasNext() ? rootExisting.next() : DriveApp.createFolder(PANITIA_PERKARA_FOLDER_NAME);
  }

  props.setProperty('ID_FOLDER_PERKARA_RPH', folder.getId());
  return folder;
}

const PANITIA_PERKARA_MANIFEST_KEY = 'PANITIA_PERKARA_MANIFEST';

function panitiaNormalizeManifestKey_(subject, formKey) {
  const s = String(subject ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  const f = String(formKey ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  return `${s}|${f}`;
}

function panitiaBuildManifestFromFilesList_(filesList) {
  const manifest = {};
  (Array.isArray(filesList) ? filesList : []).forEach(info => {
    if (info?.subject && info?.formKey) {
      manifest[panitiaNormalizeManifestKey_(info.subject, info.formKey)] = info.updatedAt;
      const digits = (String(info.formKey).match(/\d+/) || [''])[0];
      if (digits) {
        manifest[panitiaNormalizeManifestKey_(info.subject, digits)] = info.updatedAt;
      }
    }
  });
  return manifest;
}

function panitiaExtractManifestFilesFromRelay_(relayRes) {
  if (!relayRes?.success) return [];
  const d = relayRes.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.files)) return d.files;
  if (Array.isArray(d?.data?.files)) return d.data.files;
  return [];
}

function panitiaRebuildPerkaraManifestAsOwner_(folderOpt = null) {
  try {
    const folder = folderOpt || panitiaGetPerkaraJsonFolderAsOwner_();
    const files = folder.getFiles();
    const items = [];
    while (files.hasNext()) {
      const file = files.next();
      if (file.isTrashed()) continue;
      const name = String(file.getName() || '').trim();
      if (!/\.json$/i.test(name)) continue;
      items.push(panitiaCollectPerkaraFileInfo_(file));
    }
    const manifest = panitiaBuildManifestFromFilesList_(items);
    panitiaSetPerkaraManifestCache_(manifest);
    return manifest;
  } catch (err) {
    Logger.log(`panitiaRebuildPerkaraManifestAsOwner_ ralat: ${err}`);
    return {};
  }
}

function panitiaGetPerkaraManifest_(isOwnerContext = false) {
  try {
    const cached = CacheService.getScriptCache().get(PANITIA_PERKARA_MANIFEST_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {}

  try {
    const props = PropertiesService.getScriptProperties();
    const raw = props.getProperty(PANITIA_PERKARA_MANIFEST_KEY);
    if (raw) {
      try {
        if (panitiaUtf8ByteLength_(raw) < PANITIA_SCRIPT_CACHE_MAX_BYTES) {
          CacheService.getScriptCache().put(PANITIA_PERKARA_MANIFEST_KEY, raw, 21600);
        }
      } catch (cErr) {}
      return JSON.parse(raw);
    }
  } catch (pErr) {}

  // Dalam konteks Owner Relay, imbas folder secara terus untuk mengelakkan loopback relay.
  if (isOwnerContext) {
    return panitiaRebuildPerkaraManifestAsOwner_();
  }

  // Jika manifest belum wujud dalam cache/PropertiesService (USER_ACCESSING):
  // JANGAN buka DriveApp/SpreadsheetApp secara terus kerana regular user tiada kebenaran.
  try {
    if (typeof panitiaRelayOwnerOperation_ === 'function') {
      const relayRes = panitiaRelayOwnerOperation_('PANITIA_LIST_PERKARA_FILES', {});
      const filesList = panitiaExtractManifestFilesFromRelay_(relayRes);
      if (relayRes?.success) {
        const manifest = panitiaBuildManifestFromFilesList_(filesList);
        panitiaSetPerkaraManifestCache_(manifest);
        return manifest;
      }
    }
  } catch (scanErr) {
    if (typeof DEBUG_LOGS_ENABLED !== 'undefined' && DEBUG_LOGS_ENABLED) {
      Logger.log(`panitiaGetPerkaraManifest_ ralat relay: ${scanErr}`);
    }
  }

  return {};
}

function panitiaSetPerkaraManifestCache_(manifest) {
  if (!manifest || typeof manifest !== 'object') return;
  const jsonStr = JSON.stringify(manifest);
  const byteLen = panitiaUtf8ByteLength_(jsonStr);
  if (byteLen < PANITIA_SCRIPT_PROP_MAX_BYTES) {
    try {
      PropertiesService.getScriptProperties().setProperty(PANITIA_PERKARA_MANIFEST_KEY, jsonStr);
    } catch (pErr) {
      Logger.log(`panitiaSetPerkaraManifestCache_ amaran ScriptProperties: ${pErr}`);
    }
  } else {
    Logger.log(
      `panitiaSetPerkaraManifestCache_ melangkau ScriptProperties (${byteLen} bait > ${PANITIA_SCRIPT_PROP_MAX_BYTES}).`,
    );
  }
  if (byteLen < PANITIA_SCRIPT_CACHE_MAX_BYTES) {
    try {
      CacheService.getScriptCache().put(PANITIA_PERKARA_MANIFEST_KEY, jsonStr, 21600);
    } catch (cErr) {
      Logger.log(`panitiaSetPerkaraManifestCache_ amaran cache: ${cErr}`);
    }
  }
}

function panitiaUpdatePerkaraManifestAsOwner_(subject, formKey, updatedAt, isDeleted) {
  try {
    const manifest = { ...(panitiaGetPerkaraManifest_(true) || {}) };
    const key = panitiaNormalizeManifestKey_(subject, formKey);
    const digits = (String(formKey ?? '').match(/\d+/) || [''])[0];
    const digitKey = digits ? panitiaNormalizeManifestKey_(subject, digits) : null;

    if (isDeleted) {
      delete manifest[key];
      if (digitKey) delete manifest[digitKey];
    } else {
      const ts = updatedAt || new Date().toISOString();
      manifest[key] = ts;
      if (digitKey) manifest[digitKey] = ts;
    }

    panitiaSetPerkaraManifestCache_(manifest);
    return manifest;
  } catch (err) {
    Logger.log(`panitiaUpdatePerkaraManifestAsOwner_ ralat: ${err}`);
    return {};
  }
}

function panitiaDeleteFilesByNameInFolder_(folder, fileName, excludeFileId = '') {
  const files = folder.getFilesByName(fileName);
  let deletedCount = 0;
  while (files.hasNext()) {
    const file = files.next();
    if (excludeFileId && file.getId() === excludeFileId) continue;
    try {
      file.setTrashed(true);
      deletedCount++;
    } catch (trashErr) {
      Logger.log(`panitiaDeleteFilesByNameInFolder_ amaran: ${trashErr}`);
    }
  }
  return deletedCount;
}

function panitiaFindFileByNameInFolder_(folder, fileName) {
  const files = folder.getFilesByName(fileName);
  while (files.hasNext()) {
    const file = files.next();
    if (!file.isTrashed()) {
      return file;
    }
  }
  return null;
}

function panitiaFindSubjectFormFile_(folder, subject, formKey, preferredFileName) {
  if (!folder) return null;

  const candidates = [];
  if (preferredFileName) {
    candidates.push(preferredFileName);
  }

  const standardName = panitiaBuildPerkaraFileName_(subject, formKey);
  if (!candidates.includes(standardName)) {
    candidates.push(standardName);
  }

  const cleanSubject = panitiaSanitizeFileNamePart_(subject);
  const cleanForm = panitiaSanitizeFileNamePart_(formKey);
  if (cleanSubject && cleanForm) {
    const rawName = `${cleanSubject}@${cleanForm}${PANITIA_PERKARA_FILE_EXT}`;
    if (!candidates.includes(rawName)) candidates.push(rawName);

    if (/^\d+$/.test(cleanForm)) {
      const tingkatanName = `${cleanSubject}@Tingkatan_${cleanForm}${PANITIA_PERKARA_FILE_EXT}`;
      if (!candidates.includes(tingkatanName)) candidates.push(tingkatanName);

      const tahunName = `${cleanSubject}@Tahun_${cleanForm}${PANITIA_PERKARA_FILE_EXT}`;
      if (!candidates.includes(tahunName)) candidates.push(tahunName);
    }
  }

  // 1. Semak nama calon secara langsung (pantas)
  for (let i = 0; i < candidates.length; i++) {
    const file = panitiaFindFileByNameInFolder_(folder, candidates[i]);
    if (file) return file;
  }

  // 2. Semakan sandaran: imbas fail folder yang memadankan subjek dan formKey
  try {
    const files = folder.getFiles();
    const normSubj = cleanSubject.toLowerCase().replace(/_/g, '');
    const normForm = cleanForm.toLowerCase().replace(/_/g, '');
    const formDigits = (cleanForm.match(/\d+/) || [''])[0];

    while (files.hasNext()) {
      const f = files.next();
      if (f.isTrashed()) continue;
      const fName = String(f.getName() || '').trim();
      if (!/\.json$/i.test(fName)) continue;

      const atIdx = fName.indexOf('@');
      if (atIdx === -1) continue;

      const fileSubjPart = fName.slice(0, atIdx).toLowerCase().replace(/_/g, '');
      if (fileSubjPart !== normSubj) continue;

      const fileFormPart = fName
        .slice(atIdx + 1)
        .replace(/\.json$/i, '')
        .toLowerCase()
        .replace(/_/g, '');
      if (fileFormPart === normForm) return f;
      if (
        formDigits &&
        (fileFormPart === `tingkatan${formDigits}` ||
          fileFormPart === `tahun${formDigits}` ||
          fileFormPart === formDigits)
      ) {
        return f;
      }
    }
  } catch (scanErr) {
    Logger.log(`panitiaFindSubjectFormFile_ amaran imbasan: ${scanErr}`);
  }

  return null;
}

function panitiaNormalizePerkaraBundle_(bundle, subject, formKey, sourceInfo, rawJsonText) {
  const input = bundle && typeof bundle === 'object' ? bundle : {};
  const docInput =
    input[PANITIA_JSON_KEYS.DOC] && typeof input[PANITIA_JSON_KEYS.DOC] === 'object' ?
      input[PANITIA_JSON_KEYS.DOC]
    : {};
  const optionsInput =
    input[PANITIA_JSON_KEYS.OPTIONS] && typeof input[PANITIA_JSON_KEYS.OPTIONS] === 'object' ?
      input[PANITIA_JSON_KEYS.OPTIONS]
    : {};
  const metaInput =
    input[PANITIA_JSON_KEYS.META] && typeof input[PANITIA_JSON_KEYS.META] === 'object' ?
      { ...input[PANITIA_JSON_KEYS.META] }
    : {};
  const cleanSubject = panitiaNormalizeText_(subject || docInput[PANITIA_DOC_KEYS.SUBJECT]);
  const cleanForm = panitiaNormalizeText_(formKey || docInput[PANITIA_DOC_KEYS.FORM]);
  const rawKeyOrders = rawJsonText ? panitiaExtractOptionsKeyOrder_(rawJsonText) : {};

  const normalized = {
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

  Object.keys(optionsInput).forEach(perkaraLabel => {
    const items = optionsInput[perkaraLabel];
    if (Array.isArray(items)) {
      normalized[PANITIA_JSON_KEYS.OPTIONS][perkaraLabel] = panitiaNormalizeItems_(items);
    } else if (items && typeof items === 'object') {
      const grouped = {};
      let orderList;

      if (Array.isArray(rawKeyOrders?.[perkaraLabel]) && rawKeyOrders[perkaraLabel].length > 0) {
        orderList = rawKeyOrders[perkaraLabel].slice();
      } else if (Array.isArray(items._order) && items._order.length > 0) {
        orderList = items._order.filter(k => k !== '_order');
      } else {
        orderList = Object.keys(items).filter(k => k !== '_order');
      }

      const keySet = new Set(orderList);
      Object.keys(items).forEach(k => {
        if (k !== '_order' && !keySet.has(k)) {
          orderList.push(k);
          keySet.add(k);
        }
      });

      orderList.forEach(groupKey => {
        const groupItems = items[groupKey];
        if (Array.isArray(groupItems)) {
          grouped[groupKey] = panitiaNormalizeItems_(groupItems);
        } else if (groupItems && typeof groupItems === 'object') {
          grouped[groupKey] = groupItems;
        } else if (groupItems !== null && groupItems !== undefined) {
          const cleanText = panitiaNormalizeText_(groupItems);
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
    normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.DATE] || panitiaFormatTodayYmd_();

  const optionKeys = Object.keys(normalized[PANITIA_JSON_KEYS.OPTIONS]);
  if (optionKeys.length > 0) {
    normalized[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.TOTAL_FIELDS] = optionKeys.length;
    let totalItems = 0;
    optionKeys.forEach(key => {
      const val = normalized[PANITIA_JSON_KEYS.OPTIONS][key];
      if (Array.isArray(val)) {
        totalItems += val.length;
      } else if (val && typeof val === 'object') {
        Object.keys(val).forEach(subKey => {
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
  const merged = panitiaNormalizeItems_(existingItems);
  const seen = new Set(merged.map(item => String(item).toLowerCase()));

  panitiaNormalizeItems_(incomingItems).forEach(item => {
    const key = String(item).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(item);
  });

  return merged;
}

function panitiaMergePerkaraBundles_(existingBundle, incomingBundle, subject, formKey, sourceInfo) {
  const existingNormalized = panitiaNormalizePerkaraBundle_(existingBundle, subject, formKey);
  const incomingNormalized = panitiaNormalizePerkaraBundle_(incomingBundle, subject, formKey, sourceInfo);
  const existingOptions = existingNormalized[PANITIA_JSON_KEYS.OPTIONS] || {};
  const incomingOptions = incomingNormalized[PANITIA_JSON_KEYS.OPTIONS] || {};
  const mergedOptions = {};

  Object.keys(existingOptions).forEach(key => {
    const val = existingOptions[key];
    if (Array.isArray(val)) {
      mergedOptions[key] = panitiaNormalizeItems_(val);
    } else if (val && typeof val === 'object') {
      mergedOptions[key] = val;
    }
  });

  Object.keys(incomingOptions).forEach(key => {
    const val = incomingOptions[key];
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
      const mergedGroup = { ...mergedOptions[key] };
      Object.keys(val).forEach(subKey => {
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

  const jsonText = file.getBlob().getDataAsString();
  const parsed = panitiaParsePerkaraJsonText_(jsonText);
  const parsedDoc =
    parsed?.[PANITIA_JSON_KEYS.DOC] && typeof parsed[PANITIA_JSON_KEYS.DOC] === 'object' ?
      parsed[PANITIA_JSON_KEYS.DOC]
    : {};
  return panitiaNormalizePerkaraBundle_(
    parsed,
    parsedDoc[PANITIA_DOC_KEYS.SUBJECT],
    parsedDoc[PANITIA_DOC_KEYS.FORM],
    null,
    jsonText,
  );
}

function panitiaCollectPerkaraFileInfo_(file) {
  const fileName = String(file.getName() || '').trim();
  const match = fileName.match(/^(.*)@(.+)\.json$/i);
  const subject = match ? match[1].replace(/_/g, ' ') : '';
  const form = match ? match[2].replace(/_/g, ' ') : '';
  const fileDate = file.getDateUpdated ? file.getDateUpdated() : null;

  return {
    fileId: file.getId(),
    fileName,
    subject,
    formKey: form,
    updatedAt: fileDate ? fileDate.toISOString() : '',
  };
}

function panitiaLoadPerkaraBundleAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  const folder = panitiaGetPerkaraJsonFolderAsOwner_();

  // Sokongan mod batch jika payload mengandungi targets [...]
  if (Array.isArray(payload?.targets) && payload.targets.length > 0) {
    const resultMap = {};
    const manifest = { ...(panitiaGetPerkaraManifest_(true) || {}) };
    let manifestUpdated = false;

    payload.targets.forEach(tgt => {
      const s = panitiaNormalizeText_(tgt?.subject);
      const f = panitiaNormalizeText_(tgt?.formKey);
      const k = String(tgt?.key || `${s}|${f}`).trim();
      const fName = panitiaNormalizeText_(tgt?.fileName);
      const knownUpdatedAt = panitiaNormalizeText_(tgt?.knownUpdatedAt);

      if (!s || !f) {
        resultMap[k] = { found: false, exists: false, subject: s, formKey: f, bundle: null };
        return;
      }

      const file = panitiaFindSubjectFormFile_(folder, s, f, fName);
      if (!file) {
        resultMap[k] = { found: false, exists: false, subject: s, formKey: f, bundle: null };
        return;
      }

      try {
        const fileInfo = panitiaCollectPerkaraFileInfo_(file);
        fileInfo.exists = true;
        fileInfo.subject = s;
        fileInfo.formKey = f;

        // Selaraskan ke manifest
        if (fileInfo?.updatedAt) {
          manifest[panitiaNormalizeManifestKey_(s, f)] = fileInfo.updatedAt;
          manifest[panitiaNormalizeManifestKey_(fileInfo.subject, fileInfo.formKey)] = fileInfo.updatedAt;
          const digits = (String(f).match(/\d+/) || [''])[0];
          if (digits) manifest[panitiaNormalizeManifestKey_(s, digits)] = fileInfo.updatedAt;
          manifestUpdated = true;
        }

        // Jimat bacaan & payload: jika klien sudah memiliki versi updatedAt yang sama
        if (knownUpdatedAt && fileInfo.updatedAt && knownUpdatedAt === fileInfo.updatedAt) {
          resultMap[k] = {
            found: true,
            exists: true,
            unchanged: true,
            file: fileInfo,
            bundle: null,
          };
          return;
        }

        const bundle = panitiaReadPerkaraBundleFromFile_(file);
        resultMap[k] = {
          found: true,
          exists: true,
          unchanged: false,
          file: fileInfo,
          bundle,
        };
      } catch (readErr) {
        Logger.log(`panitiaLoadPerkaraBundleAsOwner_ ralat bacaan kelompok untuk ${k}: ${readErr}`);
        resultMap[k] = { found: false, exists: false, error: String(readErr), bundle: null };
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
  const subject = panitiaNormalizeText_(payload?.subject);
  const formKey = panitiaNormalizeText_(payload?.formKey);
  const fileName = panitiaNormalizeText_(payload?.fileName);
  const knownUpdatedAt = panitiaNormalizeText_(payload?.knownUpdatedAt);
  const file = panitiaFindSubjectFormFile_(folder, subject, formKey, fileName);
  const targetName = file ? file.getName() : fileName || panitiaBuildPerkaraFileName_(subject, formKey);

  if (!file) {
    return {
      found: false,
      exists: false,
      fileName: targetName,
      subject,
      formKey,
      bundle: null,
    };
  }

  const fileInfo = panitiaCollectPerkaraFileInfo_(file);
  fileInfo.exists = true;
  fileInfo.subject = subject;
  fileInfo.formKey = formKey;

  // Selaraskan ke manifest secara automatik
  if (fileInfo?.updatedAt) {
    try {
      const curManifest = { ...(panitiaGetPerkaraManifest_(true) || {}) };
      curManifest[panitiaNormalizeManifestKey_(subject, formKey)] = fileInfo.updatedAt;
      curManifest[panitiaNormalizeManifestKey_(fileInfo.subject, fileInfo.formKey)] = fileInfo.updatedAt;
      const d = (String(formKey).match(/\d+/) || [''])[0];
      if (d) curManifest[panitiaNormalizeManifestKey_(subject, d)] = fileInfo.updatedAt;
      panitiaSetPerkaraManifestCache_(curManifest);
    } catch (mErr) {
      Logger.log(`panitiaLoadPerkaraBundleAsOwner_ amaran manifest: ${mErr}`);
    }
  }

  if (knownUpdatedAt && fileInfo.updatedAt && knownUpdatedAt === fileInfo.updatedAt) {
    return {
      found: true,
      exists: true,
      unchanged: true,
      file: fileInfo,
      bundle: null,
    };
  }

  const bundle = panitiaReadPerkaraBundleFromFile_(file);

  return {
    found: true,
    exists: true,
    unchanged: false,
    file: fileInfo,
    bundle,
  };
}

function panitiaListPerkaraFilesAsOwner_(actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  const folder = panitiaGetPerkaraJsonFolderAsOwner_();
  const files = folder.getFiles();
  const items = [];

  while (files.hasNext()) {
    const file = files.next();
    if (file.isTrashed()) continue;
    const name = String(file.getName() || '').trim();
    if (!/\.json$/i.test(name)) continue;
    items.push(panitiaCollectPerkaraFileInfo_(file));
  }

  items.sort((a, b) => String(a.fileName).localeCompare(String(b.fileName)));

  // Segarkan manifest dalam ScriptProperties dan CacheService
  try {
    panitiaSetPerkaraManifestCache_(panitiaBuildManifestFromFilesList_(items));
  } catch (mErr) {
    Logger.log(`panitiaListPerkaraFilesAsOwner_ amaran manifest: ${mErr}`);
  }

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
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actorInfo);

  const subject = panitiaNormalizeText_(payload?.subject);
  const formKey = panitiaNormalizeText_(payload?.formKey);
  const rawBundle = payload?.bundle ?? payload?.json ?? payload?.data ?? null;

  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }
  if (!formKey) {
    throw new Error(`${panitiaGetArasKelas_()} diperlukan.`);
  }

  return panitiaWithScriptLock_(() => {
    const normalizedBundle = panitiaNormalizePerkaraBundle_(rawBundle, subject, formKey, payload?.sourceInfo);
    if (!normalizedBundle[PANITIA_JSON_KEYS.META] || typeof normalizedBundle[PANITIA_JSON_KEYS.META] !== 'object') {
      normalizedBundle[PANITIA_JSON_KEYS.META] = {};
    }
    normalizedBundle[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.DATE] = panitiaFormatTodayYmd_();

    const folder = panitiaGetPerkaraJsonFolderAsOwner_();
    const fileName = panitiaBuildPerkaraFileName_(subject, formKey);
    const blob = Utilities.newBlob(JSON.stringify(normalizedBundle, null, 2), 'application/json', fileName);

    // Cipta fail baharu dahulu sebelum buang fail lama bagi mengelakkan kehilangan data.
    const file = folder.createFile(blob);
    panitiaDeleteFilesByNameInFolder_(folder, fileName, file.getId());
    const fileInfo = panitiaCollectPerkaraFileInfo_(file);

    panitiaUpdatePerkaraManifestAsOwner_(subject, formKey, fileInfo.updatedAt, false);
    panitiaInvalidateRphAnalysisCaches_(subject, payload?.sesi || '');

    return {
      success: true,
      data: {
        file: fileInfo,
        bundle: normalizedBundle,
      },
      error: null,
    };
  });
}

function panitiaUploadSourceFileAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actorInfo);

  const folder = panitiaGetPerkaraJsonFolderAsOwner_();
  const originalFileName = panitiaBuildSourceFileName_(payload?.fileName);
  const subjectPart = panitiaSanitizeFileNamePart_(panitiaNormalizeText_(payload?.subject)) || 'Sumber';
  const formPart = panitiaSanitizeFileNamePart_(panitiaNormalizeText_(payload?.formKey)) || 'Am';
  const extensionMatch = String(originalFileName || '').match(/(\.[a-z0-9]{1,10})$/i);
  const extension = extensionMatch ? extensionMatch[1] : '';
  const baseName = String(originalFileName || '').replace(/(\.[a-z0-9]{1,10})$/i, '') || 'fail';
  const fileName = `${subjectPart}-${formPart}-${baseName}-${Utilities.getUuid().slice(0, 8)}${extension}`;
  const base64Data = panitiaNormalizeText_(payload?.base64Data || payload?.fileBase64 || payload?.fileData);
  const mimeType = panitiaNormalizeText_(payload?.mimeType) || 'application/octet-stream';

  if (!base64Data) {
    throw new Error('Data fail sumber diperlukan.');
  }

  if (!fileName) {
    throw new Error('Nama fail sumber diperlukan.');
  }

  const allowedMime = {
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

  let bytes;
  try {
    bytes = Utilities.base64Decode(base64Data);
  } catch (decodeErr) {
    throw new Error('Data fail sumber tidak sah.');
  }

  if (!bytes || bytes.length === 0) {
    throw new Error('Fail sumber kosong.');
  }

  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const file = folder.createFile(blob);

  return {
    success: true,
    data: {
      file: panitiaCollectPerkaraFileInfo_(file),
    },
    error: null,
  };
}

function panitiaDeletePerkaraJsonAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actorInfo);

  const subject = panitiaNormalizeText_(payload?.subject);
  const formKey = panitiaNormalizeText_(payload?.formKey);
  const fileName = panitiaNormalizeText_(payload?.fileName) || panitiaBuildPerkaraFileName_(subject, formKey);

  return panitiaWithScriptLock_(() => {
    const folder = panitiaGetPerkaraJsonFolderAsOwner_();
    const deleted = panitiaDeleteFilesByNameInFolder_(folder, fileName);

    panitiaUpdatePerkaraManifestAsOwner_(subject, formKey, null, true);
    panitiaInvalidateRphAnalysisCaches_(subject, payload?.sesi || '');

    return {
      success: true,
      data: {
        fileName,
        deletedCount: deleted,
      },
      error: null,
    };
  });
}

function panitiaDeletePerkaraSourceFileAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actorInfo);

  const fileId = panitiaNormalizeText_(payload?.fileId);
  if (!fileId) {
    throw new Error('ID fail sumber diperlukan.');
  }

  const folder = panitiaGetPerkaraJsonFolderAsOwner_();
  const file = DriveApp.getFileById(fileId);
  panitiaAssertFileInFolder_(file, folder, 'Fail sumber');
  file.setTrashed(true);

  return {
    success: true,
    data: {
      fileId,
      trashed: true,
    },
    error: null,
  };
}

function panitiaExtractSourceTextAsOwner_(file) {
  const mimeType = String(file.getMimeType() || '').toLowerCase();
  const fileId = file.getId();

  if (mimeType === 'application/vnd.google-apps.document') {
    return panitiaFinalizeExtractedText_(panitiaExtractGoogleDocTextAsOwner_(fileId));
  }

  if (mimeType === 'application/vnd.google-apps.spreadsheet') {
    return panitiaFinalizeExtractedText_(panitiaExtractGoogleSheetTextAsOwner_(fileId));
  }

  if (
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    mimeType === 'application/xml' ||
    mimeType === 'application/csv'
  ) {
    return panitiaFinalizeExtractedText_(file.getBlob().getDataAsString());
  }

  let convertedFile = null;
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
      } catch (cleanupErr) {
        Logger.log(`panitiaExtractSourceTextAsOwner_ amaran pembersihan: ${cleanupErr}`);
      }
    }
  }

  throw new Error(
    'Format fail tidak disokong untuk pengekstrakan teks automatik. Gunakan PDF, DOCX, XLSX, TXT, Google Docs, atau Google Sheets.',
  );
}

function panitiaBuildPromptItemList_(perkaraItems) {
  let cleanItems = panitiaNormalizeItems_(perkaraItems);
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

  return cleanItems.map(item => `- ${item}`);
}

function panitiaBuildExtractionPrompt_(subject, formKey, sourceFileName, perkaraItems, useExtractedTextFile) {
  const injectedItems = panitiaBuildPromptItemList_(perkaraItems);
  const inputModeText =
    useExtractedTextFile ? 'TXT hasil pengekstrakan daripada dokumen asal' : 'dokumen asal (PDF/DOCX/XLSX/TXT)';

  const perkaraList = injectedItems.map(item => item.replace(/^- /, ''));
  const arasKelas = panitiaGetArasKelas_();
  const firstPerkara = perkaraList[0] || 'Tajuk';
  const secondPerkara = perkaraList[1] || 'Perkara Kedua';

  if (typeof renderAiGesaan_ === 'function') {
    return renderAiGesaan_('panitiaProsesPerkaraJson', {
      subject,
      arasKelas,
      arasKelasLower: arasKelas.toLowerCase(),
      formKey,
      sourceFileName,
      inputModeText,
      injectedItems: injectedItems.join('\n'),
      firstPerkara,
      secondPerkara,
    });
  }

  return [
    '[PERANAN DAN OBJEKTIF]',
    'Anda adalah seorang Pakar Analisis Data Dokumen Kurikulum Malaysia dan Jurutera Struktur Data JSON.',
    'Tugas utama anda adalah membaca, menganalisis, dan mengekstrak maklumat terperinci daripada fail yang dimuat naik.',
    'Maklumat yang diekstrak ialah item-item pilihan dropdown yang digunakan dalam penulisan Rancangan Pengajaran Harian (RPH) bagi guru di Malaysia.',
    'Keluaran akhir mesti HANYA satu JSON sah, lengkap, konsisten, dan terus boleh digunakan oleh JavaScript sisi pelanggan.',
    '',
    '[KONTEKS TUGAS DAN FAIL MASUKAN]',
    `Mata pelajaran: ${subject}`,
    `${arasKelas}: ${formKey}`,
    `Fail sumber: ${sourceFileName}`,
    `Mod masukan: ${inputModeText}`,
    '',
    '[ELEMEN YANG WAJIB DIEKSTRAK - SUNTIKAN PERKARA RPH]',
    'Cari dan ekstrak item-item berikut daripada keseluruhan dokumen:',
    injectedItems.join('\n'),
    '',
    '[STRUKTUR KELUARAN - KRITIKAL]',
    'Keluaran JSON MESTI mengandungi medan "Butiran Perkara RPH" yang menyediakan senarai pilihan untuk SETIAP Perkara RPH yang disuntik di atas.',
    'Gunakan NAMA PERSIS daripada senarai Perkara RPH di atas sebagai kunci dalam "Butiran Perkara RPH".',
    'SETIAP nilai MESTI menggunakan bahasa yang sama seperti bahasa pada kunci. Jika kunci dalam Bahasa Melayu, semua nilai mesti dalam Bahasa Melayu.',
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
    'EKSTRAK SEMUA SP yang berkaitan dengan setiap SK - jangan langkau atau potong!',
    'Format SP: "SP [Kod SP] [Teks penuh huraian SP]" (contoh: "SP 1.1.1 Murid boleh...")',
    '',
    '[PERATURAN EKSTRAKSI STANDARD PRESTASI - SANGAT PENTING]',
    'STANDARD PRESTASI mempunyai Tahap Penguasaan (TP) 1-6 yang berbeza untuk setiap SK.',
    'Setiap Tahap Penguasaan mesti mempunyai deskripsi lengkap yang jelas dan spesifik.',
    'EKSTRAK SEMUA STANDARD PRESTASI (Tahap Penguasaan) yang berkaitan dengan setiap SK - jangan langkau atau potong!',
    'Format STANDARD PRESTASI: "(SK [Kod SK]) TP [N]: [Deskripsi lengkap]" (contoh: "(SK 1.1) TP 1: Menyatakan...")',
    '',
    'Jika mana-mana Perkara RPH tidak dijumpai dalam dokumen, cipta sekurang-kurangnya 10-25 item tambahan yang munasabah sebagai nilai untuk Perkara RPH tersebut.',
    `Pastikan semua item tambahan adalah berdasarkan mata pelajaran, ${arasKelas.toLowerCase()}, dan konteks kandungan.`,
    'Semua item tambahan mesti relevan, logik, dan sesuai untuk RPH guru di Malaysia.',
    'Jika Perkara RPH memerlukan item berupa senarai kod/nombor DAN tidak dijumpai dalam dokumen, JANGAN cipta item tambahan dengan kod/nombor rekaan, contohnya Nombor Muka Surat. Biarkan kosong jika tiada data sebenar.',
    'Semua nilai item tambahan mesti menggunakan bahasa/tulisan (atau diterjemah) mengikut bahasa/tulisan kunci yang sama.',
    '',
    '[PERATURAN KRITIKAL]',
    '1. Keluaran mestilah JSON sahaja tanpa mukadimah/penutup/pagar Markdown.',
    '2. JSON mesti sah sepenuhnya (tiada koma hujung dan tanda petikan mesti betul).',
    '3. Jangan guna null; jika tiada data, guna rentetan kosong atau tatasusunan kosong.',
    '4. Medan "Butiran Perkara RPH" adalah WAJIB dan mesti ada untuk semua Perkara RPH yang disuntik.',
    '5. Elakkan data terpotong - imbas seluruh dokumen dengan teliti.',
    '6. Untuk Standard Kandungan (SK): ekstrak teks penuh (bukan hanya kod seperti 1.1).',
    '7. Untuk Standard Pembelajaran (SP): ekstrak SEMUA SP yang ada - SP biasanya 2-3x lebih banyak dari SK. Jika SP mengandungi huraian terperinci dalam beberapa poin, gabungkan semua poin dalam satu huraian lengkap SP. Jangan ubah ayat huraian. Jangan langkau atau potong.',
    '8. Untuk Standard Prestasi: ekstrak deskripsi lengkap untuk setiap tahap BAGI SEMUA Standard Kandungan. Jika deskripsi lebih dari satu poin, gabungkan semua poin dalam satu deskripsi lengkap untuk setiap tahap. Jangan langkau atau potong.',
    '9. Jangan kumpulkan pelbagai item berbeza dalam satu rentetan - setiap item mesti dalam elemen tatasusunan berasingan.',
    '10. Semua item tambahan tidak perlu ada terjemahan dalam bahasa lain dalam kurungan. Cukuplah ia ditulis dengan sesuatu bahasa sahaja bagi sesuatu RPH. Contohnya dalam item RPH Bahasa Arab, tidak perlu "حل المشكلات (Penyelesaian Masalah)", cukup tulis "حل المشكلات".',
    '',
    '[SKEMA SASARAN - RINGKAS]',
    '{',
    '  "Maklumat Dokumen": {',
    `    "Mata Pelajaran": "${subject}",`,
    `    "Tahap Tingkatan Tahun": "${formKey}",`,
    '    "Jenis Kurikulum": "DSKP/KSSR/KSSM",',
    '    "Bahasa Dokumen": "Bahasa Melayu/Bahasa Arab/Bahasa Inggeris"',
    '  },',
    '  "Butiran Perkara RPH": {',
    `    "${firstPerkara}": ["Item 1", "Item 2", "Item 3", ...],`,
    `    "${secondPerkara}": ["Item 1", "Item 2", ...],`,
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

  let candidate = typeof result.data !== 'undefined' ? result.data : result;
  if (candidate?.bundle && typeof candidate.bundle === 'object') {
    candidate = candidate.bundle;
  }
  if (candidate?.data && typeof candidate.data === 'object' && !candidate[PANITIA_JSON_KEYS.DOC]) {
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

function panitiaHasPerkaraOptionsContent_(bundle) {
  const options = bundle?.[PANITIA_JSON_KEYS.OPTIONS];
  if (!options || typeof options !== 'object' || Array.isArray(options)) return false;
  const keys = Object.keys(options).filter(k => k !== '_order');
  for (let i = 0; i < keys.length; i++) {
    const val = options[keys[i]];
    if (Array.isArray(val)) {
      if (
        val.some(item => {
          if (typeof item === 'string') return item.trim() !== '';
          if (item && typeof item === 'object') return Object.keys(item).length > 0;
          return item !== null && item !== undefined && String(item).trim() !== '';
        })
      )
        return true;
    } else if (val && typeof val === 'object') {
      const subKeys = Object.keys(val).filter(sk => sk !== '_order');
      for (let j = 0; j < subKeys.length; j++) {
        const subVal = val[subKeys[j]];
        if (Array.isArray(subVal) && subVal.some(x => String(x ?? '').trim() !== '')) return true;
        if (!Array.isArray(subVal) && subVal !== null && subVal !== undefined && String(subVal).trim() !== '')
          return true;
      }
    } else if (val !== null && val !== undefined && String(val).trim() !== '') {
      return true;
    }
  }
  return false;
}

function panitiaProcessPerkaraSourceFileAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actorInfo);

  const fileId = panitiaNormalizeText_(payload?.fileId);
  const subject = panitiaNormalizeText_(payload?.subject);
  const formKey = panitiaNormalizeText_(payload?.formKey);
  const modelName = panitiaNormalizeGeminiModelName_(payload?.modelName);
  const useTextExtraction = Boolean(payload?.useTextExtraction);
  const perkaraItems = panitiaNormalizeItems_(payload?.perkaraItems);

  if (!fileId) {
    throw new Error('ID fail sumber diperlukan.');
  }

  const folder = panitiaGetPerkaraJsonFolderAsOwner_();
  const file = DriveApp.getFileById(fileId);
  panitiaAssertFileInFolder_(file, folder, 'Fail sumber');

  const prompt = panitiaBuildExtractionPrompt_(subject, formKey, file.getName(), perkaraItems, useTextExtraction);
  let aiResult;

  if (useTextExtraction) {
    const sourceText = panitiaExtractSourceTextAsOwner_(file);
    if (!sourceText || !String(sourceText).trim()) {
      throw new Error('Tiada teks dapat diekstrak daripada fail sumber.');
    }
    const textBlob = Utilities.newBlob(
      sourceText,
      'text/plain',
      `extracted_${String(file.getName() || 'source').replace(/\.[^.]+$/, '')}.txt`,
    );
    aiResult = panitiaCallGeminiBySourceBlobAsOwner_(textBlob, textBlob.getName(), prompt, modelName);
  } else {
    aiResult = panitiaCallGeminiBySourceFileAsOwner_(file, prompt, modelName);
  }

  if (!aiResult || aiResult.success === false) {
    throw new Error(aiResult?.message || aiResult?.error || 'AI gagal memproses fail sumber.');
  }

  const extractedJson = panitiaExtractAiJsonResult_(aiResult);
  const sourceMeta = {
    fileId,
    fileName: file.getName(),
    mimeType: file.getMimeType(),
  };
  const normalizedBundle = panitiaNormalizePerkaraBundle_(extractedJson, subject, formKey, sourceMeta);

  // Jangan auto-gabung di pelayan — pulangkan hasil AI mentah bersama JSON sedia ada
  // supaya guru dapat membanding dan memilih kunci/butiran secara manual di UI.
  let existingBundle = null;
  let hasExistingContent = false;
  const existingFile = panitiaFindSubjectFormFile_(folder, subject, formKey);
  if (existingFile) {
    try {
      const loadedExisting = panitiaReadPerkaraBundleFromFile_(existingFile);
      if (panitiaHasPerkaraOptionsContent_(loadedExisting)) {
        existingBundle = loadedExisting;
        hasExistingContent = true;
      }
    } catch (readExistingErr) {
      Logger.log(`panitiaProcessPerkaraSourceFileAsOwner_ amaran bacaan data sedia ada: ${readExistingErr}`);
    }
  }

  // Ensure extraction date reflects actual AI processing date, not AI-generated date text.
  if (!normalizedBundle[PANITIA_JSON_KEYS.META] || typeof normalizedBundle[PANITIA_JSON_KEYS.META] !== 'object') {
    normalizedBundle[PANITIA_JSON_KEYS.META] = {};
  }
  normalizedBundle[PANITIA_JSON_KEYS.META][PANITIA_META_KEYS.DATE] = panitiaFormatTodayYmd_();

  return {
    success: true,
    data: {
      bundle: normalizedBundle,
      existingBundle,
      hasExistingContent,
      processing: {
        mode: useTextExtraction ? 'text_extraction' : 'native_document',
        modelName,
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
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_GET_SUBJECT_DETAILS', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaCreateSubject(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_CREATE_SUBJECT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaRenameSubject(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_RENAME_SUBJECT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaDeleteSubject(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_DELETE_SUBJECT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSetSubjectActiveStatus(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_SET_SUBJECT_ACTIVE_STATUS', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSaveFormConfig(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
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
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_LOAD_PERKARA_JSON', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSavePerkaraJson(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_SAVE_PERKARA_JSON', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaDeletePerkaraJson(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_DELETE_PERKARA_JSON', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaUploadPerkaraSourceFile(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_UPLOAD_SOURCE_FILE', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaDeletePerkaraSourceFile(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_DELETE_SOURCE_FILE', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaProcessPerkaraSourceFile(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_PROCESS_SOURCE_FILE', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaCheckSubjectFilesStatus(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_CHECK_SUBJECT_FILES_STATUS', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaGetPerkaraManifest() {
  try {
    return {
      success: true,
      data: panitiaGetPerkaraManifest_(false),
      error: null,
    };
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function panitiaValidateGithubJsonFileName_(fileName) {
  const clean = panitiaNormalizeText_(fileName);
  if (!clean) return '';
  if (clean.indexOf('..') !== -1 || clean.indexOf('/') !== -1 || clean.indexOf('\\') !== -1) {
    return '';
  }
  if (!/\.json$/i.test(clean)) return '';
  return clean;
}

function panitiaValidateGithubDownloadUrl_(url) {
  const clean = panitiaNormalizeText_(url);
  if (!clean) return '';
  const allowedPrefixes = [
    `https://github.com/${PANITIA_GITHUB_PERKARA_REPO}/`,
    `https://raw.githubusercontent.com/${PANITIA_GITHUB_PERKARA_REPO}/`,
    'https://objects.githubusercontent.com/',
  ];
  const isAllowed = allowedPrefixes.some(prefix => clean.indexOf(prefix) === 0);
  return isAllowed ? clean : '';
}

function panitiaParseGithubAssetMeta_(asset) {
  const fileName = panitiaValidateGithubJsonFileName_(asset && asset.name);
  if (!fileName) return null;
  const baseName = fileName.replace(/\.json$/i, '');
  const parts = baseName.split('@');
  const rawSubject = parts[0] || baseName;
  const rawForm = parts.slice(1).join('@') || '';
  return {
    fileName,
    subjectLabel: rawSubject.replace(/_/g, ' ').trim(),
    formLabel: rawForm.replace(/_/g, ' ').trim(),
    size: Number(asset && asset.size) || 0,
    updatedAt: panitiaNormalizeText_(asset && asset.updated_at) || '',
    downloadUrl:
      panitiaValidateGithubDownloadUrl_(asset && asset.browser_download_url) ||
      `${PANITIA_GITHUB_RELEASE_DOWNLOAD_BASE}${encodeURIComponent(fileName)}`,
  };
}

function panitiaApplyExtractedOrderToBundle_(bundle, rawJsonText) {
  if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) return bundle;
  const optionsNode = bundle[PANITIA_JSON_KEYS.OPTIONS];
  if (!optionsNode || typeof optionsNode !== 'object' || Array.isArray(optionsNode)) return bundle;

  const extractedOrder = panitiaExtractOptionsKeyOrder_(rawJsonText);
  if (!Array.isArray(optionsNode._order) || optionsNode._order.length === 0) {
    const topKeys = Object.keys(optionsNode).filter(k => k !== '_order');
    if (topKeys.length > 0) {
      optionsNode._order = topKeys;
    }
  }
  Object.keys(optionsNode).forEach(k => {
    if (k === '_order') return;
    const child = optionsNode[k];
    if (child && typeof child === 'object' && !Array.isArray(child)) {
      if (!Array.isArray(child._order) || child._order.length === 0) {
        const orderedSubKeys =
          Array.isArray(extractedOrder[k]) && extractedOrder[k].length > 0 ?
            extractedOrder[k].filter(sk => sk !== '_order' && Object.prototype.hasOwnProperty.call(child, sk))
          : Object.keys(child).filter(sk => sk !== '_order');
        if (orderedSubKeys.length > 0) {
          child._order = orderedSubKeys;
        }
      }
    }
  });
  return bundle;
}

function apiPanitiaListGithubPerkaraCatalog(forceRefresh) {
  try {
    panitiaGetAuthorizedUserInfo_();
    const shouldRefresh = forceRefresh === true || String(forceRefresh).toLowerCase() === 'true';
    const cache = CacheService.getScriptCache();

    if (!shouldRefresh) {
      try {
        const cachedRaw = cache.get(PANITIA_GITHUB_CATALOG_CACHE_KEY);
        if (cachedRaw) {
          const parsedCache = JSON.parse(cachedRaw);
          if (parsedCache && Array.isArray(parsedCache.items)) {
            return {
              success: true,
              data: { ...parsedCache, cached: true },
              error: null,
            };
          }
        }
      } catch (cacheReadErr) {
        Logger.log(`apiPanitiaListGithubPerkaraCatalog amaran bacaan cache: ${cacheReadErr}`);
      }
    }

    const response = UrlFetchApp.fetch(PANITIA_GITHUB_RELEASE_API_URL, {
      method: 'get',
      muteHttpExceptions: true,
      followRedirects: true,
      headers: {
        'User-Agent': 'nizom-rph-gas',
        Accept: 'application/vnd.github+json',
      },
    });

    const status = Number(response.getResponseCode());
    const bodyText = response.getContentText() || '';

    if (status === 403 || status === 429) {
      return {
        success: true,
        data: {
          repo: PANITIA_GITHUB_PERKARA_REPO,
          releaseTag: 'latest',
          releaseName: 'PerkaraRPH (Terkini)',
          publishedAt: '',
          items: [],
          cached: false,
          rateLimited: true,
          message:
            'Had kadar GitHub API dicapai buat sementara waktu. Anda masih boleh mencuba muat turun terus mengikut nama fail.',
        },
        error: null,
      };
    }

    if (status < 200 || status >= 300) {
      return panitiaFail_(`Gagal mendapatkan katalog GitHub PerkaraRPH (HTTP ${status}).`);
    }

    const release = JSON.parse(bodyText || '{}');
    const rawAssets = Array.isArray(release.assets) ? release.assets : [];
    const items = rawAssets
      .map(asset => panitiaParseGithubAssetMeta_(asset))
      .filter(Boolean)
      .sort((a, b) => a.fileName.localeCompare(b.fileName, 'ms'));

    const payload = {
      repo: PANITIA_GITHUB_PERKARA_REPO,
      releaseTag: panitiaNormalizeText_(release.tag_name) || 'latest',
      releaseName: panitiaNormalizeText_(release.name) || 'PerkaraRPH',
      publishedAt: panitiaNormalizeText_(release.published_at) || '',
      items,
      cached: false,
      rateLimited: false,
    };

    try {
      const serialized = JSON.stringify(payload);
      if (panitiaUtf8ByteLength_(serialized) < PANITIA_SCRIPT_CACHE_MAX_BYTES) {
        cache.put(PANITIA_GITHUB_CATALOG_CACHE_KEY, serialized, PANITIA_GITHUB_CATALOG_CACHE_TTL_SEC);
      }
    } catch (cacheWriteErr) {
      Logger.log(`apiPanitiaListGithubPerkaraCatalog amaran penulisan cache: ${cacheWriteErr}`);
    }

    return {
      success: true,
      data: payload,
      error: null,
    };
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaFetchGithubPerkaraJson(payloadJson) {
  try {
    panitiaGetAuthorizedUserInfo_();
    const payload = panitiaParsePayloadJson_(payloadJson);
    const fileName = panitiaValidateGithubJsonFileName_(payload.fileName);
    const explicitUrl = panitiaValidateGithubDownloadUrl_(payload.downloadUrl);

    if (!fileName && !explicitUrl) {
      return panitiaFail_('Nama fail JSON GitHub tidak sah.');
    }

    const candidateUrls = [];
    if (explicitUrl) candidateUrls.push(explicitUrl);
    if (fileName) {
      const releaseUrl = `${PANITIA_GITHUB_RELEASE_DOWNLOAD_BASE}${encodeURIComponent(fileName)}`;
      if (candidateUrls.indexOf(releaseUrl) === -1) candidateUrls.push(releaseUrl);
      const rawMainUrl = `${PANITIA_GITHUB_RAW_MAIN_BASE}${encodeURIComponent(fileName)}`;
      if (candidateUrls.indexOf(rawMainUrl) === -1) candidateUrls.push(rawMainUrl);
    }

    let lastStatus = 0;
    let bodyText = '';
    let matchedUrl = '';

    for (let i = 0; i < candidateUrls.length; i++) {
      const targetUrl = candidateUrls[i];
      const res = UrlFetchApp.fetch(targetUrl, {
        method: 'get',
        muteHttpExceptions: true,
        followRedirects: true,
        headers: {
          'User-Agent': 'nizom-rph-gas',
          Accept: 'application/json, text/plain, */*',
        },
      });
      lastStatus = Number(res.getResponseCode());
      if (lastStatus >= 200 && lastStatus < 300) {
        bodyText = res.getContentText('UTF-8') || '';
        matchedUrl = targetUrl;
        break;
      }
    }

    if (!matchedUrl || !bodyText) {
      if (lastStatus === 404) {
        return panitiaFail_(`Fail "${fileName || 'JSON'}" tidak ditemui dalam repositori GitHub PerkaraRPH.`);
      }
      return panitiaFail_(`Gagal memuat turun fail JSON dari GitHub (HTTP ${lastStatus || 'Ralat Rangkaian'}).`);
    }

    const parsed = panitiaParsePerkaraJsonText_(bodyText);
    const orderedBundle = panitiaApplyExtractedOrderToBundle_(parsed, bodyText);

    return {
      success: true,
      data: {
        fileName: fileName || decodeURIComponent(matchedUrl.split('/').pop() || 'PerkaraRPH.json'),
        sourceUrl: matchedUrl,
        bundle: orderedBundle,
      },
      error: null,
    };
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaGetRPT(payloadJson, sesi) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    const resolvedSesi = panitiaResolveUiRequestSesi_(payload, sesi);
    if (resolvedSesi && !payload.sesi) payload.sesi = resolvedSesi;
    return panitiaRelayOwnerOperation_('PANITIA_GET_RPT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSaveRPT(payloadJson, sesi) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    const resolvedSesi = panitiaResolveUiRequestSesi_(payload, sesi);
    if (resolvedSesi && !payload.sesi) payload.sesi = resolvedSesi;
    return panitiaRelayOwnerOperation_('PANITIA_SAVE_RPT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaCopyRPTFromSession(payloadJson) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    return panitiaRelayOwnerOperation_('PANITIA_COPY_RPT', payload);
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

const PANITIA_PBD_CACHE_PREFIX = 'PANITIA_PBD_V1_';
const PANITIA_PBD_CACHE_TTL_SECONDS = 300;

function panitiaGetPbdCacheKey_(subject, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const digest = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.MD5,
      String(subject ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase(),
    ),
  );
  return `${PANITIA_PBD_CACHE_PREFIX}${targetSesi}_${digest}`;
}

function apiPanitiaGetPbdAnalysis(payloadJson, sesi) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    const resolvedSesi = panitiaResolveUiRequestSesi_(payload, sesi);
    if (resolvedSesi && !payload.sesi) payload.sesi = resolvedSesi;
    const relayRes = panitiaRelayOwnerOperation_('PANITIA_GET_PBD_ANALISIS', payload);
    if (relayRes?.success) {
      return relayRes;
    }

    const relayErrMsg = String(relayRes?.error || relayRes?.message || '').trim();
    if (!relayErrMsg.includes('Akses ditolak') && typeof getContainerSheetPBD === 'function') {
      try {
        const directUser = panitiaGetAuthorizedUserInfo_();
        const directData = panitiaGetPbdAnalysisAsOwner_(payload, directUser);
        return { success: true, data: directData, error: null };
      } catch (directErr) {
        Logger.log(`apiPanitiaGetPbdAnalysis amaran sandaran terus: ${directErr}`);
      }
    }

    return relayRes || panitiaFail_('Gagal memuatkan Analisis PBD Panitia.');
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

const PANITIA_RPH_ANALISIS_CACHE_PREFIX = 'PANITIA_RPH_V4_';
const PANITIA_RPH_ANALISIS_CACHE_TTL_SECONDS = 300;

function panitiaGetRphAnalisisCacheKey_(subject, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const digest = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.MD5,
      String(subject ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase(),
    ),
  );
  return `${PANITIA_RPH_ANALISIS_CACHE_PREFIX}${targetSesi}_${digest}`;
}

function apiPanitiaGetRphAnalysis(payloadJson, sesi) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    const resolvedSesi = panitiaResolveUiRequestSesi_(payload, sesi);
    if (resolvedSesi && !payload.sesi) payload.sesi = resolvedSesi;
    const relayRes = panitiaRelayOwnerOperation_('PANITIA_GET_RPH_ANALISIS', payload);
    if (relayRes?.success) {
      return relayRes;
    }

    const relayErrMsg = String(relayRes?.error || relayRes?.message || '').trim();
    if (!relayErrMsg.includes('Akses ditolak') && typeof getContainerSheetRPH === 'function') {
      try {
        const directUser = panitiaGetAuthorizedUserInfo_();
        const directData = panitiaGetRphAnalysisAsOwner_(payload, directUser);
        return { success: true, data: directData, error: null };
      } catch (directErr) {
        Logger.log(`apiPanitiaGetRphAnalysis amaran sandaran terus: ${directErr}`);
      }
    }

    return relayRes || panitiaFail_('Gagal memuatkan Analisis RPH Panitia.');
  } catch (error) {
    return panitiaFail_(error.toString());
  }
}

function apiPanitiaSaveRphAnalysisConfig(payloadJson, sesi) {
  try {
    const payload = panitiaParsePayloadJson_(payloadJson);
    const resolvedSesi = panitiaResolveUiRequestSesi_(payload, sesi);
    if (resolvedSesi && !payload.sesi) payload.sesi = resolvedSesi;
    const relayRes = panitiaRelayOwnerOperation_('PANITIA_SAVE_RPH_ANALISIS_CONFIG', payload);
    if (relayRes?.success) {
      return relayRes;
    }

    const relayErrMsg = String(relayRes?.error || relayRes?.message || '').trim();
    if (!relayErrMsg.includes('Akses ditolak') && typeof panitiaSaveRphAnalisisConfigAsOwner_ === 'function') {
      try {
        const directUser = panitiaGetAuthorizedUserInfo_();
        const directData = panitiaSaveRphAnalisisConfigAsOwner_(payload, directUser);
        return { success: true, data: directData, error: null };
      } catch (directErr) {
        return panitiaFail_(directErr?.message || directErr.toString());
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
  const masterSheetId = panitiaNormalizeText_(PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID'));
  if (masterSheetId) {
    return SpreadsheetApp.openById(masterSheetId);
  }

  if (typeof getMasterSpreadsheet_ === 'function') {
    return getMasterSpreadsheet_();
  }

  return getSystemSpreadsheet_();
}

function panitiaGetSheetMataPelajaranAsOwner_() {
  const ss = panitiaGetMasterSpreadsheetAsOwner_();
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

function panitiaValidateActiveActorAsOwner_(actorUser) {
  if (!actorUser?.authorized) {
    throw new Error('Akses ditolak. Pengguna tidak sah.');
  }

  const actorEmail = panitiaNormalizeText_(actorUser.emel_guru || actorUser.email).toLowerCase();
  if (!actorEmail) {
    throw new Error('Akses ditolak. Emel pengguna tidak sah.');
  }

  const ss = panitiaGetMasterSpreadsheetAsOwner_();
  const sheet = ss.getSheetByName('SenaraiGuru');
  if (!sheet) {
    throw new Error('Sheet SenaraiGuru tidak dijumpai.');
  }

  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const email = panitiaNormalizeText_(row[0]).toLowerCase();
    if (email !== actorEmail) continue;

    const aktif = panitiaNormalizeBooleanFlag_(row[11]);
    if (!aktif) {
      throw new Error('Akses ditolak. Pengguna tidak aktif.');
    }

    return {
      email: actorEmail,
      nama: panitiaNormalizeText_(row[1]),
      aktif,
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

  const isManager = Boolean(actorInfo.ia_pentadbir_sekolah || actorInfo.ia_pengurus_nizom);
  if (!isManager) {
    throw new Error('Akses ditolak. Hanya pentadbir sekolah atau pengurus nizom dibenarkan.');
  }
}

function panitiaParseAnalisisConfigJson_(rawVal) {
  const str = String(rawVal ?? '').trim();
  if (!str) return null;
  try {
    const parsed = JSON.parse(str);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
}

function panitiaReadRowsAsOwner_() {
  const sheet = panitiaGetSheetMataPelajaranAsOwner_();
  const values = sheet.getDataRange().getValues();
  if (!values || values.length <= 1) return [];

  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const isAktif =
      typeof isMataPelajaranRowActive_ === 'function' ?
        isMataPelajaranRowActive_(row[6])
      : String(row[6] ?? '').trim() !== '0';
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

function panitiaGetMpVersion_() {
  try {
    return String(PropertiesService.getScriptProperties().getProperty(PANITIA_MP_VERSION_PROP) || '').trim();
  } catch (e) {
    return '';
  }
}

function panitiaBuildSubjectsCatalogFromRows_(rows, mpVersion) {
  const byKey = {};
  const detailsBySubject = {};

  (Array.isArray(rows) ? rows : []).forEach(row => {
    if (!row || !row.subject) return;
    const key = row.subject.toLowerCase();
    if (!byKey[key]) {
      byKey[key] = { name: row.subject, hasActive: row.aktif !== false };
    } else if (row.aktif !== false) {
      if (!byKey[key].hasActive) {
        byKey[key].name = row.subject;
      }
      byKey[key].hasActive = true;
    }

    const subjName = byKey[key].name;
    if (!detailsBySubject[key]) {
      detailsBySubject[key] = { subject: subjName, formMap: {} };
    }
    const fKey = row.form || '1';
    detailsBySubject[key].formMap[fKey] = {
      id: row.id || '',
      formKey: fKey,
      formLabel: panitiaGetFormLabel_(fKey),
      languageCode: panitiaNormalizeLanguageCode_(row.languageName),
      languageName: panitiaNormalizeLanguageName_(row.languageName),
      items: (row.items || []).slice(),
      perkaraRptItems: (row.perkaraRptItems || []).slice(),
    };
  });

  const subjects = [];
  const inactiveSubjects = [];
  const finalDetails = {};

  Object.keys(byKey).forEach(key => {
    const subjName = byKey[key].name;
    if (byKey[key].hasActive) {
      subjects.push(subjName);
    } else {
      inactiveSubjects.push(subjName);
    }
    const formMap = (detailsBySubject[key] && detailsBySubject[key].formMap) || {};
    finalDetails[subjName] = Object.keys(formMap)
      .map(fk => formMap[fk])
      .sort(panitiaSortForms_);
  });

  subjects.sort((a, b) => a.localeCompare(b));
  inactiveSubjects.sort((a, b) => a.localeCompare(b));

  return {
    mpVersion: String(mpVersion || panitiaGetMpVersion_() || Date.now()),
    subjects,
    inactiveSubjects,
    detailsBySubject: finalDetails,
  };
}

function panitiaRebuildSubjectConfigCacheAsOwner_() {
  const rows = panitiaReadRowsAsOwner_();
  const activeMap = {};
  const inactiveMap = {};

  rows.forEach(row => {
    if (!row.subject || !row.form) return;

    const key = `${row.subject}|${row.form}`;
    const entry = {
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

  robustCacheSet_(CACHE_KEY_SUBJECT_CONFIG, activeMap, 21600);
  const inactiveCacheKey =
    typeof CACHE_KEY_SUBJECT_CONFIG_INACTIVE !== 'undefined' ?
      CACHE_KEY_SUBJECT_CONFIG_INACTIVE
    : 'subject_config_inactive';
  robustCacheSet_(inactiveCacheKey, inactiveMap, 21600);

  const cacheVersion = Date.now();
  const props = PropertiesService.getScriptProperties();
  props.setProperty('CACHE_VERSION', String(cacheVersion));
  props.setProperty(PANITIA_MP_VERSION_PROP, String(cacheVersion));

  try {
    const catalog = panitiaBuildSubjectsCatalogFromRows_(rows, String(cacheVersion));
    const serialized = JSON.stringify(catalog);
    if (serialized.length < 95000) {
      CacheService.getScriptCache().put(PANITIA_MP_CATALOG_CACHE_KEY, serialized, PANITIA_MP_CATALOG_TTL_SECONDS);
    } else {
      CacheService.getScriptCache().remove(PANITIA_MP_CATALOG_CACHE_KEY);
    }
  } catch (catErr) {}

  return { cacheVersion, mpVersion: String(cacheVersion) };
}

function panitiaGetFormLabel_(formKey) {
  const arasKelas = panitiaGetArasKelas_();
  const clean = panitiaNormalizeText_(formKey);
  if (/^\d+$/.test(clean)) {
    return `${arasKelas} ${clean}`;
  }
  return clean;
}

function panitiaSortForms_(a, b) {
  const aNum = /^\d+$/.test(a.formKey) ? parseInt(a.formKey, 10) : null;
  const bNum = /^\d+$/.test(b.formKey) ? parseInt(b.formKey, 10) : null;

  if (aNum !== null && bNum !== null) {
    return aNum - bNum;
  }
  if (aNum !== null) return -1;
  if (bNum !== null) return 1;

  return a.formKey.localeCompare(b.formKey);
}

function panitiaGetSubjectsAsOwner_(actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  const currentRev = panitiaGetMpVersion_();
  try {
    const cachedRaw = CacheService.getScriptCache().get(PANITIA_MP_CATALOG_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && Array.isArray(parsed.subjects) && (!currentRev || String(parsed.mpVersion || '') === currentRev)) {
        return parsed;
      }
    }
  } catch (cacheReadErr) {}

  const rows = panitiaReadRowsAsOwner_();
  const nextRev = currentRev || String(Date.now());
  if (!currentRev) {
    try {
      PropertiesService.getScriptProperties().setProperty(PANITIA_MP_VERSION_PROP, nextRev);
    } catch (pErr) {}
  }

  const catalog = panitiaBuildSubjectsCatalogFromRows_(rows, nextRev);
  try {
    const serialized = JSON.stringify(catalog);
    if (serialized.length < 95000) {
      CacheService.getScriptCache().put(PANITIA_MP_CATALOG_CACHE_KEY, serialized, PANITIA_MP_CATALOG_TTL_SECONDS);
    }
  } catch (cacheWriteErr) {}

  return catalog;
}

function panitiaGetSubjectDetailsAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  const subject = panitiaNormalizeText_(payload?.subject);
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  const rows = panitiaReadRowsAsOwner_();
  const normalizedSubject = subject.toLowerCase();
  const formMap = {};

  rows.forEach(row => {
    if (!row.subject) return;
    if (row.subject.toLowerCase() !== normalizedSubject) return;

    const key = row.form || '1';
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

  const forms = Object.keys(formMap)
    .map(key => formMap[key])
    .sort(panitiaSortForms_);

  const jsonMetaByFormKey = {};
  try {
    const folder = panitiaGetPerkaraJsonFolderAsOwner_();
    forms.forEach(formObj => {
      const expectedFileName = panitiaBuildPerkaraFileName_(subject, formObj.formKey);
      const file = panitiaFindSubjectFormFile_(folder, subject, formObj.formKey, expectedFileName);
      const actualFileName = file ? file.getName() : expectedFileName;
      if (file) {
        const info = panitiaCollectPerkaraFileInfo_(file);
        info.exists = true;
        info.subject = subject;
        info.formKey = formObj.formKey;
        info.fileName = actualFileName;
        jsonMetaByFormKey[formObj.formKey] = info;
      } else {
        jsonMetaByFormKey[formObj.formKey] = {
          exists: false,
          fileName: expectedFileName,
          subject,
          formKey: formObj.formKey,
          fileId: null,
          updatedAt: '',
        };
      }
    });
  } catch (scanErr) {
    Logger.log(`panitiaGetSubjectDetailsAsOwner_ amaran imbasan: ${scanErr}`);
  }

  return {
    subject,
    forms,
    jsonMetaByFormKey,
  };
}

function panitiaCheckSubjectFilesStatusAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);

  const subject = panitiaNormalizeText_(payload?.subject);
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  const formKeys = Array.isArray(payload?.forms) ? payload.forms : ['1', '2', '3', '4', '5'];
  const jsonMetaByFormKey = {};

  try {
    const folder = panitiaGetPerkaraJsonFolderAsOwner_();
    formKeys.forEach(formKeyRaw => {
      const formKey = panitiaNormalizeText_(formKeyRaw);
      if (!formKey) return;
      const expectedFileName = panitiaBuildPerkaraFileName_(subject, formKey);
      const file = panitiaFindSubjectFormFile_(folder, subject, formKey, expectedFileName);
      const actualFileName = file ? file.getName() : expectedFileName;
      if (file) {
        const info = panitiaCollectPerkaraFileInfo_(file);
        info.exists = true;
        info.subject = subject;
        info.formKey = formKey;
        info.fileName = actualFileName;
        jsonMetaByFormKey[formKey] = info;
      } else {
        jsonMetaByFormKey[formKey] = {
          exists: false,
          fileName: expectedFileName,
          subject,
          formKey,
          fileId: null,
          updatedAt: '',
        };
      }
    });
  } catch (scanErr) {
    Logger.log(`panitiaCheckSubjectFilesStatusAsOwner_ amaran imbasan: ${scanErr}`);
  }

  return {
    subject,
    jsonMetaByFormKey,
  };
}

function panitiaCreateSubjectAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actorInfo);

  const subject = panitiaNormalizeText_(payload?.subject);
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  return panitiaWithScriptLock_(() => {
    const rows = panitiaReadRowsAsOwner_();
    const normalizedSubject = subject.toLowerCase();
    const matchedRows = rows.filter(row => row.subject && row.subject.toLowerCase() === normalizedSubject);

    if (matchedRows.length > 0) {
      const activeMatch = matchedRows.find(r => r.aktif !== false) || null;
      const canonicalRow = activeMatch || matchedRows[0];
      const isMatchedActive = Boolean(activeMatch);

      return {
        subject: canonicalRow.subject,
        created: false,
        existed: true,
        isActive: isMatchedActive,
        message:
          isMatchedActive ?
            'Mata pelajaran telah wujud. Membuka data sedia ada.'
          : 'Mata pelajaran telah wujud dalam senarai tidak aktif. Membuka data sedia ada.',
      };
    }

    const sheet = panitiaGetSheetMataPelajaranAsOwner_();
    panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
    const nextRow = sheet.getLastRow() + 1;
    if (nextRow > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    }
    sheet
      .getRange(nextRow, 1, 1, 8)
      .setValues([[Utilities.getUuid(), subject, '1', PANITIA_LANGUAGE_CODE_TO_NAME.BM, '', '', 1, '']]);
    SpreadsheetApp.flush();

    panitiaRebuildSubjectConfigCacheAsOwner_();

    return {
      subject,
      created: true,
      existed: false,
      isActive: true,
      message: 'Mata pelajaran baharu berjaya dicipta.',
    };
  });
}

function panitiaRenameSubjectAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureSubjectManagerActorAsOwner_(actorInfo);

  const oldSubject = panitiaNormalizeText_(payload?.oldSubject);
  const newSubject = panitiaNormalizeText_(payload?.newSubject);

  if (!oldSubject || !newSubject) {
    throw new Error('Nama mata pelajaran asal dan baharu diperlukan.');
  }

  if (oldSubject === newSubject) {
    return {
      oldSubject,
      newSubject,
      updatedCount: 0,
      message: 'Tiada perubahan nama subjek.',
    };
  }

  return panitiaWithScriptLock_(() => {
    const sheet = panitiaGetSheetMataPelajaranAsOwner_();
    const values = sheet.getDataRange().getValues();
    const sourceRows = [];
    const affectedForms = new Set();
    let hasTargetConflict = false;

    for (let i = 1; i < values.length; i++) {
      const rowSubject = panitiaNormalizeText_(values[i][1]);
      if (!rowSubject) continue;

      if (rowSubject.toLowerCase() === oldSubject.toLowerCase()) {
        sourceRows.push(i + 1);
        const fKey = panitiaNormalizeText_(values[i][2]);
        if (fKey) affectedForms.add(fKey);
        continue;
      }

      if (rowSubject.toLowerCase() === newSubject.toLowerCase()) {
        hasTargetConflict = true;
      }
    }

    if (sourceRows.length === 0) {
      throw new Error('Mata pelajaran asal tidak dijumpai.');
    }

    if (hasTargetConflict) {
      throw new Error('Nama mata pelajaran baharu telah wujud. Sila guna nama lain.');
    }

    sourceRows.forEach(rowIndex => {
      sheet.getRange(rowIndex, 2).setValue(newSubject);
    });
    const sysInfo = loadSystemInfoFromSheet_();
    const affectedSessions = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
    affectedSessions.forEach(sesiKey => {
      const affectedTeacherEmails = new Set();
      const rphSheet = getContainerSheetRPH(sesiKey);
      if (rphSheet && rphSheet.getLastRow() > 1) {
        const rphValues = rphSheet.getRange(2, 3, rphSheet.getLastRow() - 1, 3).getValues();
        const rphUpdates = rphValues.map(row => {
          const matches = panitiaNormalizeText_(row[2]).toLowerCase() === oldSubject.toLowerCase();
          if (matches) {
            const teacherEmail = panitiaNormalizeText_(row[0]).toLowerCase();
            if (teacherEmail) affectedTeacherEmails.add(teacherEmail);
          }
          return [matches ? newSubject : row[2]];
        });
        rphSheet.getRange(2, 5, rphUpdates.length, 1).setValues(rphUpdates);
      }
      const pbdSheet = getContainerSheetPBD(sesiKey);
      if (pbdSheet && pbdSheet.getLastRow() > 1) {
        const pbdValues = pbdSheet.getRange(2, 2, pbdSheet.getLastRow() - 1, 3).getValues();
        const pbdUpdates = pbdValues.map(row => {
          const matches = panitiaNormalizeText_(row[2]).toLowerCase() === oldSubject.toLowerCase();
          if (matches) {
            const teacherEmail = panitiaNormalizeText_(row[0]).toLowerCase();
            if (teacherEmail) affectedTeacherEmails.add(teacherEmail);
          }
          return [matches ? newSubject : row[2]];
        });
        pbdSheet.getRange(2, 4, pbdUpdates.length, 1).setValues(pbdUpdates);
      }
      Array.from(affectedTeacherEmails).forEach(teacherEmail => {
        const privateRph = getTeacherSheetRPH(teacherEmail, sesiKey);
        if (privateRph && privateRph.getLastRow() > 1) {
          const privateRphValues = privateRph.getRange(2, 5, privateRph.getLastRow() - 1, 1).getValues();
          const changed = privateRphValues.map(row => [
            panitiaNormalizeText_(row[0]).toLowerCase() === oldSubject.toLowerCase() ? newSubject : row[0],
          ]);
          privateRph.getRange(2, 5, changed.length, 1).setValues(changed);
        }
        const privatePbd = getTeacherSheetPBD(teacherEmail, sesiKey);
        if (privatePbd && privatePbd.getLastRow() > 1) {
          const privatePbdValues = privatePbd.getRange(2, 4, privatePbd.getLastRow() - 1, 1).getValues();
          const changed = privatePbdValues.map(row => [
            panitiaNormalizeText_(row[0]).toLowerCase() === oldSubject.toLowerCase() ? newSubject : row[0],
          ]);
          privatePbd.getRange(2, 4, changed.length, 1).setValues(changed);
        }
      });
    });
    SpreadsheetApp.flush();

    let renamedFilesCount = 0;
    let folder = null;
    try {
      folder = panitiaGetPerkaraJsonFolderAsOwner_();
      const files = folder.getFiles();
      const oldSubjectClean = panitiaSanitizeFileNamePart_(oldSubject);
      const newSubjectClean = panitiaSanitizeFileNamePart_(newSubject);
      const oldJsonPrefix = `${oldSubjectClean}@`;
      const oldJsonPrefixLower = oldJsonPrefix.toLowerCase();
      const newJsonPrefix = `${newSubjectClean}@`;
      const oldSourcePrefix = `${oldSubjectClean}-`;
      const oldSourcePrefixLower = oldSourcePrefix.toLowerCase();
      const newSourcePrefix = `${newSubjectClean}-`;

      while (files.hasNext()) {
        const file = files.next();
        const fileName = String(file.getName() || '').trim();
        if (file.isTrashed()) continue;

        const lowerFileName = fileName.toLowerCase();
        if (lowerFileName.startsWith(oldJsonPrefixLower) && /\.json$/i.test(fileName)) {
          const newFileName = `${newJsonPrefix}${fileName.slice(oldJsonPrefix.length)}`;
          try {
            const bundle = panitiaReadPerkaraBundleFromFile_(file);
            if (bundle?.[PANITIA_JSON_KEYS.DOC]) {
              bundle[PANITIA_JSON_KEYS.DOC][PANITIA_DOC_KEYS.SUBJECT] = newSubject;
              file.setContent(JSON.stringify(bundle, null, 2));
            }
          } catch (updateContentErr) {
            Logger.log(`panitiaRenameSubjectAsOwner_ amaran kemas kini kandungan: ${updateContentErr}`);
          }

          file.setName(newFileName);
          renamedFilesCount++;
        } else if (lowerFileName.startsWith(oldSourcePrefixLower)) {
          const newFileName = `${newSourcePrefix}${fileName.slice(oldSourcePrefix.length)}`;
          file.setName(newFileName);
          renamedFilesCount++;
        }
      }
    } catch (fileRenameErr) {
      Logger.log(`panitiaRenameSubjectAsOwner_ amaran menamakan semula fail: ${fileRenameErr}`);
    }

    if (folder) {
      panitiaRebuildPerkaraManifestAsOwner_(folder);
    }
    panitiaRebuildSubjectConfigCacheAsOwner_();

    const formList = Array.from(affectedForms);
    panitiaInvalidateRptCachesForSubject_(oldSubject, formList);
    panitiaInvalidateRptCachesForSubject_(newSubject, formList);
    panitiaInvalidateRphAnalysisCaches_(oldSubject);
    panitiaInvalidateRphAnalysisCaches_(newSubject);

    return {
      oldSubject,
      newSubject,
      updatedCount: sourceRows.length,
      renamedFilesCount,
      message: 'Nama mata pelajaran berjaya dikemaskini.',
    };
  });
}

function panitiaSetSubjectActiveStatusAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureSubjectManagerActorAsOwner_(actorInfo);

  const subject = panitiaNormalizeText_(payload?.subject);
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  const rawAktif = payload ? payload.aktif : 0;
  const targetAktif = rawAktif === 0 || rawAktif === false || String(rawAktif).trim() === '0' ? 0 : 1;

  return panitiaWithScriptLock_(() => {
    const sheet = panitiaGetSheetMataPelajaranAsOwner_();
    panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
    const values = sheet.getDataRange().getValues();
    const matchedRows = [];
    let canonicalSubject = subject;

    for (let i = 1; i < values.length; i++) {
      const rowSubject = panitiaNormalizeText_(values[i][1]);
      if (!rowSubject) continue;
      if (rowSubject.toLowerCase() === subject.toLowerCase()) {
        if (matchedRows.length === 0) canonicalSubject = rowSubject;
        matchedRows.push(i + 1);
      }
    }

    if (matchedRows.length === 0) {
      throw new Error('Mata pelajaran tidak dijumpai.');
    }

    matchedRows.forEach(rowIndex => {
      sheet.getRange(rowIndex, 7).setValue(targetAktif);
    });
    SpreadsheetApp.flush();

    panitiaRebuildSubjectConfigCacheAsOwner_();

    return {
      subject: canonicalSubject,
      aktif: targetAktif,
      updatedRows: matchedRows.length,
      message:
        targetAktif === 0 ? 'Mata pelajaran berjaya dinyahaktifkan.' : 'Mata pelajaran berjaya diaktifkan semula.',
    };
  });
}

function panitiaDeleteSubjectAsOwner_(payload, actorUser) {
  return panitiaSetSubjectActiveStatusAsOwner_(
    {
      subject: payload?.subject,
      aktif: 0,
    },
    actorUser,
  );
}

function panitiaSaveFormConfigAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actorInfo);

  const subject = panitiaNormalizeText_(payload?.subject);
  const formKey = panitiaNormalizeText_(payload?.formKey);
  const languageName = panitiaNormalizeLanguageName_(payload?.languageCode);
  const items = panitiaNormalizeItems_(payload?.items);
  const recordId = panitiaNormalizeText_(payload?.id);

  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  if (!formKey) {
    throw new Error(`${panitiaGetArasKelas_()} diperlukan.`);
  }

  return panitiaWithScriptLock_(() => {
    const sheet = panitiaGetSheetMataPelajaranAsOwner_();
    const values = sheet.getDataRange().getValues();
    const targetRows = [];
    const affectedForms = new Set([formKey]);
    const subjectLower = subject.toLowerCase();

    if (recordId) {
      for (let i = 1; i < values.length; i++) {
        if (panitiaNormalizeText_(values[i][0]) === recordId) {
          targetRows.push(i + 1);
          const oldForm = panitiaNormalizeText_(values[i][2]);
          if (oldForm) affectedForms.add(oldForm);
        }
      }
    }

    // Fallback: jika recordId tiada atau lapuk, padankan mengikut (subjek, formKey) bagi elak pendua.
    if (targetRows.length === 0) {
      for (let i = 1; i < values.length; i++) {
        const rowSubject = panitiaNormalizeText_(values[i][1]);
        const rowForm = panitiaNormalizeText_(values[i][2]);
        if (rowSubject.toLowerCase() === subjectLower && rowForm === formKey) {
          targetRows.push(i + 1);
        }
      }
    }

    if (items.length === 0) {
      let finalId = recordId || '';
      if (targetRows.length > 0) {
        const targetRowIndex = targetRows[0];
        finalId = panitiaNormalizeText_(values[targetRowIndex - 1][0]) || finalId || Utilities.getUuid();
        sheet.getRange(targetRowIndex, 5).setValue('');
        sheet.getRange(targetRowIndex, 7).setValue(0);
        for (let d = targetRows.length - 1; d >= 1; d--) {
          sheet.deleteRow(targetRows[d]);
        }
      } else {
        finalId = Utilities.getUuid();
        const nextRow = sheet.getLastRow() + 1;
        if (nextRow > sheet.getMaxRows()) {
          sheet.insertRowsAfter(sheet.getMaxRows(), 1);
        }
        sheet.getRange(nextRow, 1, 1, 8).setValues([[finalId, subject, formKey, languageName, '', '', 0, '']]);
      }
      SpreadsheetApp.flush();

      panitiaRebuildSubjectConfigCacheAsOwner_();
      panitiaInvalidateRptCachesForSubject_(subject, Array.from(affectedForms));
      panitiaInvalidateRphAnalysisCaches_(subject);

      return {
        id: finalId,
        subject,
        formKey,
        deleted: false,
        inactive: true,
        saved: true,
        message: 'Konfigurasi kosong disimpan sebagai tidak aktif; sejarah RPT dikekalkan.',
      };
    }

    const perkaraValue = items.join('|');
    let finalId = '';

    if (targetRows.length > 0) {
      const targetRowIndex = targetRows[0];
      const existingRowId = panitiaNormalizeText_(values[targetRowIndex - 1][0]);
      finalId = existingRowId || recordId || Utilities.getUuid();

      sheet
        .getRange(targetRowIndex, 1, 1, 7)
        .setValues([[finalId, subject, formKey, languageName, perkaraValue, values[targetRowIndex - 1][5] || '', 1]]);

      for (let x = targetRows.length - 1; x >= 1; x--) {
        sheet.deleteRow(targetRows[x]);
      }
    } else {
      panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
      let inheritedAktif = 1;
      let hasSameSubjRow = false;
      let hasActiveSameSubjRow = false;
      for (let sIdx = 1; sIdx < values.length; sIdx++) {
        if (panitiaNormalizeText_(values[sIdx][1]).toLowerCase() === subjectLower) {
          hasSameSubjRow = true;
          const rowIsActive =
            typeof isMataPelajaranRowActive_ === 'function' ?
              isMataPelajaranRowActive_(values[sIdx][6])
            : String(values[sIdx][6] ?? '').trim() !== '0';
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
      const nextRow = sheet.getLastRow() + 1;
      if (nextRow > sheet.getMaxRows()) {
        sheet.insertRowsAfter(sheet.getMaxRows(), 1);
      }
      sheet
        .getRange(nextRow, 1, 1, 8)
        .setValues([[finalId, subject, formKey, languageName, perkaraValue, '', inheritedAktif, '']]);
    }
    SpreadsheetApp.flush();

    panitiaRebuildSubjectConfigCacheAsOwner_();
    panitiaInvalidateRptCachesForSubject_(subject, Array.from(affectedForms));
    panitiaInvalidateRphAnalysisCaches_(subject);

    return {
      id: finalId,
      subject,
      formKey,
      languageName,
      itemsCount: items.length,
      deleted: false,
      saved: true,
      message: `Konfigurasi ${panitiaGetArasKelas_()} berjaya disimpan.`,
    };
  });
}

const PANITIA_RPT_HEADERS = [
  'id',
  'id_mata_pelajaran',
  'minggu',
  'rpt',
  'tarikh_suntingan',
  'emel_penyunting',
  'status_minggu',
  'catatan_panitia',
];

const PANITIA_RPT_STATUS_CANONICAL = {
  pdp: 'PdP',
  ulangkaji: 'Ulangkaji',
  peperiksaan: 'Peperiksaan',
  'program sekolah': 'Program Sekolah',
  program: 'Program Sekolah',
};

function panitiaNormalizeRptStatus_(value) {
  const raw = panitiaNormalizeText_(value);
  if (!raw) return 'PdP';
  return PANITIA_RPT_STATUS_CANONICAL[raw.toLowerCase()] || 'PdP';
}

function panitiaEnsureMataPelajaranSchemaAsOwner_(sheet) {
  if (!sheet) return;
  if (sheet.getMaxColumns() < 8) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), 8 - sheet.getMaxColumns());
  }
  if (!panitiaNormalizeText_(sheet.getRange(1, 6).getValue())) {
    sheet.getRange(1, 6).setValue('perkara_rpt');
  }
  if (!panitiaNormalizeText_(sheet.getRange(1, 7).getValue())) {
    sheet.getRange(1, 7).setValue('aktif');
  }
  if (!panitiaNormalizeText_(sheet.getRange(1, 8).getValue())) {
    sheet.getRange(1, 8).setValue('tetapan_analisis_rph');
  }
}

function panitiaEnsureMataPelajaranPerkaraRptHeader_(sheet) {
  panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
}

function panitiaSavePerkaraRptForIdAsOwner_(idMataPelajaran, columnsList) {
  const cleanId = panitiaNormalizeText_(idMataPelajaran);
  if (!cleanId || !Array.isArray(columnsList)) {
    return { changed: false, perkara_rpt: [] };
  }
  const normalized = panitiaNormalizeItems_(columnsList);
  const joined = normalized.join('|');
  const sheet = panitiaGetSheetMataPelajaranAsOwner_();
  panitiaEnsureMataPelajaranPerkaraRptHeader_(sheet);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (panitiaNormalizeText_(values[i][0]) === cleanId) {
      const existingJoined = panitiaNormalizeItems_(panitiaNormalizeText_(values[i][5]).split('|')).join('|');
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
  const raw = String(emailsStr ?? '').trim();
  if (!raw) return [];
  const seen = new Set();
  const out = [];
  raw.split(',').forEach(part => {
    const em = String(part ?? '').trim();
    if (!em) return;
    const lower = em.toLowerCase();
    if (seen.has(lower)) return;
    seen.add(lower);
    out.push(em);
  });
  return out;
}

function panitiaMergeEditorEmails_(existingEmailsStr, latestEmail) {
  const cleanLatest = panitiaNormalizeText_(latestEmail);
  const existingList = panitiaSplitEditorEmails_(existingEmailsStr);
  if (!cleanLatest) return existingList.join(', ');
  const latestLower = cleanLatest.toLowerCase();
  const filtered = existingList.filter(em => em.toLowerCase() !== latestLower);
  filtered.push(cleanLatest);
  return filtered.join(', ');
}

function panitiaBuildTeacherNameMap_(targetSesi) {
  const teacherNameByEmail = {};
  try {
    const teachers = getPantauTeachers_(targetSesi);
    if (Array.isArray(teachers)) {
      teachers.forEach(t => {
        if (t?.email) {
          teacherNameByEmail[String(t.email).trim().toLowerCase()] = t.name || '';
        }
      });
    }
  } catch (tErr) {
    Logger.log(`panitiaBuildTeacherNameMap_ amaran: ${tErr}`);
  }
  return teacherNameByEmail;
}

function panitiaResolveEditorInfo_(emailsStr, teacherNameByEmail, fallbackEmail, fallbackName) {
  let list = panitiaSplitEditorEmails_(emailsStr);
  if (list.length === 0 && fallbackEmail) {
    list = [fallbackEmail];
  }
  const map = teacherNameByEmail || {};
  const penyuntingList = [];
  const names = [];
  for (let i = 0; i < list.length; i++) {
    const em = list[i];
    const lower = em.toLowerCase();
    const resolvedName =
      map[lower] ||
      (fallbackEmail && lower === String(fallbackEmail).toLowerCase() && fallbackName ? fallbackName : em);
    penyuntingList.push({ email: em, name: resolvedName });
    names.push(resolvedName);
  }
  const latestEntry = penyuntingList.length > 0 ? penyuntingList[penyuntingList.length - 1] : null;
  return {
    emel_penyunting: list.join(', '),
    penyunting_list: penyuntingList,
    nama_penyunting: names.join(', '),
    latest_penyunting_nama: latestEntry ? latestEntry.name : '',
    latest_penyunting_emel: latestEntry ? latestEntry.email : '',
  };
}

function panitiaGetRptCacheKey_(subject, formKey, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const digest = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.MD5,
      `${String(subject ?? '')
        .trim()
        .toLowerCase()}_${String(formKey ?? '')
        .trim()
        .toLowerCase()}`,
    ),
  );
  return `RPT_CACHE_V3_${targetSesi}_${digest}`;
}

function panitiaEnsureRptSheetSchemaAsOwner_(sheet) {
  if (!sheet) return;
  const colCount = PANITIA_RPT_HEADERS.length;
  const maxCols = sheet.getMaxColumns();
  if (maxCols < colCount) {
    sheet.insertColumnsAfter(maxCols, colCount - maxCols);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, colCount).setValues([PANITIA_RPT_HEADERS]);
    return;
  }
  const headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
  let needsUpdate = false;
  for (let c = 0; c < colCount; c++) {
    if (!String(headerRow[c] ?? '').trim()) {
      headerRow[c] = PANITIA_RPT_HEADERS[c];
      needsUpdate = true;
    }
  }
  if (needsUpdate) {
    sheet.getRange(1, 1, 1, colCount).setValues([headerRow]);
  }
}

function panitiaGetSheetRPTAsOwner_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const ss =
    typeof getSessionSpreadsheet_ === 'function' ?
      getSessionSpreadsheet_(targetSesi)
    : panitiaGetMasterSpreadsheetAsOwner_();
  let sheet = ss.getSheetByName('RPT');

  if (!sheet) {
    sheet = ss.insertSheet('RPT');
    sheet.getRange(1, 1, 1, PANITIA_RPT_HEADERS.length).setValues([PANITIA_RPT_HEADERS]);
  } else {
    panitiaEnsureRptSheetSchemaAsOwner_(sheet);
  }

  return sheet;
}

function panitiaFindMpRowForRpt_(idMataPelajaran, subject, formKey) {
  const mpRows = panitiaReadRowsAsOwner_();
  const cleanId = panitiaNormalizeText_(idMataPelajaran);
  if (cleanId) {
    const byId = mpRows.find(r => r.id === cleanId);
    if (byId) return byId;
  }
  if (!subject || !formKey) return null;
  const cleanSub = String(subject).trim().toLowerCase();
  const cleanForm = String(formKey).trim().toLowerCase();
  const formDigits = (cleanForm.match(/\d+/) || [''])[0];
  return (
    mpRows.find(r => {
      const rowSub = String(r.subject || '')
        .trim()
        .toLowerCase();
      const rowForm = String(r.form || '')
        .trim()
        .toLowerCase();
      return rowSub === cleanSub && (rowForm === cleanForm || (formDigits && rowForm === formDigits));
    }) || null
  );
}

function panitiaGetRptAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);
  const targetSesi = resolveValidSesi_(payload?.sesi || getDefaultSesi_());
  const subject = panitiaNormalizeText_(payload?.subject);
  const formKey = panitiaNormalizeText_(payload?.formKey);
  const mpRow = panitiaFindMpRowForRpt_(panitiaNormalizeText_(payload?.id_mata_pelajaran), subject, formKey);
  const idMataPelajaran = mpRow?.id || panitiaNormalizeText_(payload?.id_mata_pelajaran);

  const cacheSubject = mpRow?.subject || subject;
  const cacheFormKey = mpRow?.form || formKey;
  const cacheKey = panitiaGetRptCacheKey_(cacheSubject, cacheFormKey, targetSesi);
  if (!payload?.forceRefresh) {
    try {
      const cachedJson = CacheService.getScriptCache().get(cacheKey);
      if (cachedJson) {
        const cachedObj = JSON.parse(cachedJson);
        if (cachedObj?.rptByWeek && Array.isArray(cachedObj.weeks) && cachedObj.weeks.length > 0) {
          return cachedObj;
        }
      }
    } catch (cErr) {}
  }

  const schoolInfo = getSchoolInfo_(true, targetSesi) || {};
  let allWeeks = [];
  try {
    allWeeks = processCalendarWeeks(false, true, targetSesi);
  } catch (wErr) {
    try {
      allWeeks = generateCalendarWeeks(true, targetSesi);
    } catch (wErr2) {
      allWeeks = [];
    }
  }

  if (!Array.isArray(allWeeks) || allWeeks.length === 0) {
    allWeeks = [];
    for (let w = 1; w <= 43; w++) {
      allWeeks.push({
        label: `Minggu ${w}`,
        value: `week-${w}`,
        weekNumber: w,
        startDate: '',
        endDate: '',
        weekStart: '',
        weekEnd: '',
        days: [],
      });
    }
  }

  const teacherNameByEmail = panitiaBuildTeacherNameMap_(targetSesi);

  const rptByWeek = {};
  if (idMataPelajaran) {
    const sheet = panitiaGetSheetRPTAsOwner_(targetSesi);
    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      const rId = panitiaNormalizeText_(values[i][0]);
      const rMpId = panitiaNormalizeText_(values[i][1]);
      const rMinggu = parseInt(values[i][2], 10);
      const rRpt = String(values[i][3] ?? '').trim();
      const rTarikh = formatDateVal(values[i][4]) || String(values[i][4] ?? '').trim();
      const rEmel = panitiaNormalizeText_(values[i][5]);
      const rStatus = panitiaNormalizeRptStatus_(values[i][6]);
      const rCatatan = String(values[i][7] ?? '').trim();

      if (rMpId === idMataPelajaran && !isNaN(rMinggu) && rMinggu > 0) {
        const editorInfo = panitiaResolveEditorInfo_(rEmel, teacherNameByEmail);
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

  const resultPayload = {
    sesi: targetSesi,
    id_mata_pelajaran: idMataPelajaran,
    subject,
    formKey,
    languageCode: mpRow ? panitiaNormalizeLanguageCode_(mpRow.languageName) : 'BM',
    perkara_rph: Array.isArray(mpRow?.items) ? mpRow.items.slice() : [],
    perkara_rpt: Array.isArray(mpRow?.perkaraRptItems) ? mpRow.perkaraRptItems.slice() : [],
    weeks: allWeeks,
    rptByWeek,
    schoolName: schoolInfo.nama_sekolah || '',
    schoolYear: schoolInfo.tahun_persekolahan || targetSesi,
    id_logo_sekolah: schoolInfo.id_logo_sekolah || '',
  };

  try {
    const str = JSON.stringify(resultPayload);
    if (panitiaUtf8ByteLength_(str) < 90000) {
      CacheService.getScriptCache().put(cacheKey, str, 21600);
    }
  } catch (putErr) {
    Logger.log(`panitiaGetRptAsOwner_ amaran penulisan cache: ${putErr}`);
  }

  return resultPayload;
}

function panitiaSaveRptAsOwner_(payload, actorUser) {
  const actor = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actor);

  const targetSesi = assertSessionWritable_(payload?.sesi || getDefaultSesi_());
  const subject = panitiaNormalizeText_(payload?.subject);
  const formKey = panitiaNormalizeText_(payload?.formKey);
  const records = Array.isArray(payload?.records) ? payload.records : [];

  return panitiaWithScriptLock_(() => {
    const mpRow = panitiaFindMpRowForRpt_(panitiaNormalizeText_(payload?.id_mata_pelajaran), subject, formKey);
    const idMataPelajaran = mpRow?.id || panitiaNormalizeText_(payload?.id_mata_pelajaran);

    if (!idMataPelajaran) {
      throw new Error(
        `ID Mata Pelajaran tidak dijumpai bagi ${panitiaGetArasKelas_().toLowerCase()} dan mata pelajaran ini.`,
      );
    }

    let perkaraRptResult = {
      changed: false,
      perkara_rpt: Array.isArray(mpRow?.perkaraRptItems) ? mpRow.perkaraRptItems.slice() : [],
    };
    if (Array.isArray(payload?.perkara_rpt)) {
      perkaraRptResult = panitiaSavePerkaraRptForIdAsOwner_(idMataPelajaran, payload.perkara_rpt);
    }

    const editorEmail = panitiaNormalizeText_(actor.email);
    const editorName = panitiaNormalizeText_(actor.nama) || editorEmail;
    const editorDate = panitiaFormatTodayYmd_();

    const teacherNameByEmail = panitiaBuildTeacherNameMap_(targetSesi);
    if (editorEmail) {
      teacherNameByEmail[editorEmail.toLowerCase()] = editorName;
    }

    const sheet = panitiaGetSheetRPTAsOwner_(targetSesi);
    const values = sheet.getDataRange().getValues();

    const existingRowByWeek = {};
    for (let r = 1; r < values.length; r++) {
      const existingMpId = panitiaNormalizeText_(values[r][1]);
      const existingWeek = parseInt(values[r][2], 10);
      if (existingMpId === idMataPelajaran && !isNaN(existingWeek) && existingWeek > 0) {
        existingRowByWeek[existingWeek] = {
          rowIdx: r + 1,
          id: panitiaNormalizeText_(values[r][0]),
          rpt: String(values[r][3] ?? '').trim(),
          tarikh_suntingan: formatDateVal(values[r][4]) || String(values[r][4] ?? '').trim(),
          emel_penyunting: panitiaNormalizeText_(values[r][5]),
          status_minggu: panitiaNormalizeRptStatus_(values[r][6]),
          catatan_panitia: String(values[r][7] ?? '').trim(),
        };
      }
    }

    const updatedWeeks = {};
    const rowsToAppend = [];
    let changedCount = 0;
    let unchangedCount = 0;

    records.forEach(rec => {
      const wNum = parseInt(rec?.minggu, 10);
      if (isNaN(wNum) || wNum <= 0) return;

      const rptText = String(rec?.rpt ?? '').trim();
      const statusMinggu = panitiaNormalizeRptStatus_(rec?.status_minggu);
      const catatanPanitia = String(rec?.catatan_panitia ?? '').trim();
      const existing = existingRowByWeek[wNum];

      if (existing) {
        const hasChanged =
          existing.rpt !== rptText ||
          existing.status_minggu !== statusMinggu ||
          existing.catatan_panitia !== catatanPanitia;

        if (!hasChanged) {
          unchangedCount++;
          return;
        }

        const mergedEmails = panitiaMergeEditorEmails_(existing.emel_penyunting, editorEmail);
        sheet
          .getRange(existing.rowIdx, 4, 1, 5)
          .setValues([[rptText, editorDate, mergedEmails, statusMinggu, catatanPanitia]]);

        const editorInfo = panitiaResolveEditorInfo_(mergedEmails, teacherNameByEmail, editorEmail, editorName);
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
        const hasAnyData = Boolean(rptText || catatanPanitia || (statusMinggu && statusMinggu !== 'PdP'));
        if (!hasAnyData) {
          unchangedCount++;
          return;
        }

        const newId = Utilities.getUuid();
        const newEmails = panitiaMergeEditorEmails_('', editorEmail);
        rowsToAppend.push([newId, idMataPelajaran, wNum, rptText, editorDate, newEmails, statusMinggu, catatanPanitia]);

        const newEditorInfo = panitiaResolveEditorInfo_(newEmails, teacherNameByEmail, editorEmail, editorName);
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
      const startRow = sheet.getLastRow() + 1;
      const neededRows = startRow + rowsToAppend.length - 1;
      if (neededRows > sheet.getMaxRows()) {
        sheet.insertRowsAfter(sheet.getMaxRows(), neededRows - sheet.getMaxRows());
      }
      sheet.getRange(startRow, 1, rowsToAppend.length, PANITIA_RPT_HEADERS.length).setValues(rowsToAppend);
    }

    if (changedCount > 0 || perkaraRptResult.changed) {
      SpreadsheetApp.flush();
      try {
        const cache = CacheService.getScriptCache();
        const keysToRemove = new Set([panitiaGetRptCacheKey_(subject, formKey, targetSesi)]);
        if (mpRow) {
          keysToRemove.add(panitiaGetRptCacheKey_(mpRow.subject, mpRow.form, targetSesi));
        }
        keysToRemove.forEach(k => cache.remove(k));
      } catch (cRemErr) {}
    }

    return {
      success: true,
      sesi: targetSesi,
      id_mata_pelajaran: idMataPelajaran,
      savedCount: changedCount,
      unchangedCount,
      perkara_rpt: perkaraRptResult.perkara_rpt,
      perkaraRptChanged: perkaraRptResult.changed,
      tarikh_suntingan: editorDate,
      emel_penyunting: editorEmail,
      nama_penyunting: editorName,
      updatedWeeks,
      message:
        changedCount > 0 ? `${changedCount} baris minggu RPT yang berubah telah berjaya disimpan.`
        : perkaraRptResult.changed ? 'Susunan lajur Perkara RPT berjaya disimpan.'
        : 'Tiada perubahan baharu dikesan pada mana-mana minggu RPT.',
    };
  });
}

function panitiaCopyRptFromSessionAsOwner_(payload, actorUser) {
  const actor = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actor);

  const rawSourceSesi = panitiaNormalizeText_(payload?.sourceSesi);
  if (!rawSourceSesi) {
    throw new Error('Sesi sumber diperlukan untuk menyalin RPT.');
  }
  const availableSesi = typeof getAvailableSesiList_ === 'function' ? getAvailableSesiList_() : [];
  const sesiReg = typeof getSesiRegistryMap_ === 'function' ? getSesiRegistryMap_(false) : {};
  if (!availableSesi.includes(rawSourceSesi) && !sesiReg[rawSourceSesi]) {
    throw new Error(`Sesi sumber "${rawSourceSesi}" tidak sah atau tidak wujud.`);
  }

  const sourceSesi = rawSourceSesi;
  const targetSesi = assertSessionWritable_(payload?.targetSesi || payload?.sesi || getDefaultSesi_());
  if (sourceSesi === targetSesi) {
    throw new Error('Sesi sumber dan sesi sasaran mestilah berbeza.');
  }

  const subject = panitiaNormalizeText_(payload?.subject);
  const formKey = panitiaNormalizeText_(payload?.formKey);
  const requestedMpId = panitiaNormalizeText_(payload?.id_mata_pelajaran);
  const mode =
    (
      String(payload?.mode || 'skip')
        .trim()
        .toLowerCase() === 'overwrite'
    ) ?
      'overwrite'
    : 'skip';

  return panitiaWithScriptLock_(() => {
    const mpRow = panitiaFindMpRowForRpt_(requestedMpId, subject, formKey);
    const idMataPelajaran = mpRow?.id || requestedMpId;

    // Jika salinan adalah untuk satu subjek/aras tertentu tetapi tiada padanan ID, jangan salin semua subjek!
    if ((requestedMpId || subject || formKey) && !idMataPelajaran) {
      throw new Error(`Rekod mata pelajaran tidak dijumpai bagi ${subject || '-'} (${formKey || '-'}).`);
    }

    const srcSheet = panitiaGetSheetRPTAsOwner_(sourceSesi);
    const dstSheet = panitiaGetSheetRPTAsOwner_(targetSesi);
    const srcValues = srcSheet.getDataRange().getValues();
    const dstValues = dstSheet.getDataRange().getValues();

    const dstIndexMap = {};
    for (let d = 1; d < dstValues.length; d++) {
      const dMpId = panitiaNormalizeText_(dstValues[d][1]);
      const dW = parseInt(dstValues[d][2], 10);
      if (dMpId && !isNaN(dW) && dW > 0) {
        dstIndexMap[`${dMpId}|${dW}`] = {
          rowNum: d + 1,
          rpt: String(dstValues[d][3] ?? '').trim(),
          emel_penyunting: panitiaNormalizeText_(dstValues[d][5]),
          status_minggu: panitiaNormalizeRptStatus_(dstValues[d][6]),
          catatan_panitia: String(dstValues[d][7] ?? '').trim(),
        };
      }
    }

    const editorEmail = panitiaNormalizeText_(actor.email);
    const editorDate = panitiaFormatTodayYmd_();

    let copiedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const affectedMpIds = new Set();
    const rowsToAppend = [];

    for (let s = 1; s < srcValues.length; s++) {
      const sMpId = panitiaNormalizeText_(srcValues[s][1]);
      const sW = parseInt(srcValues[s][2], 10);
      const sRpt = String(srcValues[s][3] ?? '').trim();
      const sStatus = panitiaNormalizeRptStatus_(srcValues[s][6]);
      const sCatatan = String(srcValues[s][7] ?? '').trim();

      if (!sMpId || isNaN(sW) || sW <= 0) continue;
      if (!sRpt && !sCatatan && sStatus === 'PdP') continue;
      if (idMataPelajaran && sMpId !== idMataPelajaran) continue;

      const existingTarget = dstIndexMap[`${sMpId}|${sW}`];

      if (existingTarget) {
        const targetHasContent = Boolean(
          existingTarget.rpt || existingTarget.catatan_panitia || existingTarget.status_minggu !== 'PdP',
        );
        if (mode === 'overwrite' || !targetHasContent) {
          const hasDiff =
            existingTarget.rpt !== sRpt ||
            existingTarget.status_minggu !== sStatus ||
            existingTarget.catatan_panitia !== sCatatan;
          if (hasDiff) {
            const mergedCopyEmails = panitiaMergeEditorEmails_(existingTarget.emel_penyunting, editorEmail);
            dstSheet
              .getRange(existingTarget.rowNum, 4, 1, 5)
              .setValues([[sRpt, editorDate, mergedCopyEmails, sStatus, sCatatan]]);
            updatedCount++;
            affectedMpIds.add(sMpId);
          } else {
            skippedCount++;
          }
        } else {
          skippedCount++;
        }
      } else {
        rowsToAppend.push([Utilities.getUuid(), sMpId, sW, sRpt, editorDate, editorEmail, sStatus, sCatatan]);
        copiedCount++;
        affectedMpIds.add(sMpId);
      }
    }

    if (rowsToAppend.length > 0) {
      const startRow = dstSheet.getLastRow() + 1;
      const neededRows = startRow + rowsToAppend.length - 1;
      if (neededRows > dstSheet.getMaxRows()) {
        dstSheet.insertRowsAfter(dstSheet.getMaxRows(), neededRows - dstSheet.getMaxRows());
      }
      dstSheet.getRange(startRow, 1, rowsToAppend.length, PANITIA_RPT_HEADERS.length).setValues(rowsToAppend);
    }
    SpreadsheetApp.flush();

    try {
      const allMpRows = panitiaReadRowsAsOwner_();
      const cache = CacheService.getScriptCache();
      allMpRows.forEach(mp => {
        if (affectedMpIds.has(mp.id)) {
          cache.remove(panitiaGetRptCacheKey_(mp.subject, mp.form, targetSesi));
        }
      });
      if (subject && formKey) {
        cache.remove(panitiaGetRptCacheKey_(subject, formKey, targetSesi));
      }
    } catch (cErr) {}

    const totalChanged = copiedCount + updatedCount;
    const skipSuffix = skippedCount > 0 ? ` (${skippedCount} dilangkau).` : '.';
    const keepSuffix = skippedCount > 0 ? ` (${skippedCount} minggu sedia ada dikekalkan).` : '.';
    return {
      success: true,
      sourceSesi,
      targetSesi,
      copiedCount,
      updatedCount,
      skippedCount,
      message:
        totalChanged > 0 ?
          `Berjaya menyalin ${totalChanged} rekod RPT dari sesi ${sourceSesi} ke ${targetSesi}${skipSuffix}`
        : `Tiada rekod RPT baharu disalin dari sesi ${sourceSesi}${keepSuffix}`,
    };
  });
}

function panitiaGetPbdAnalysisAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);
  const targetSesi = resolveValidSesi_(payload?.sesi || getDefaultSesi_());
  const subject = panitiaNormalizeText_(payload?.subject).replace(/\s+/g, ' ');
  if (!subject) {
    throw new Error('Mata pelajaran diperlukan untuk Analisis PBD.');
  }

  const cacheKey = panitiaGetPbdCacheKey_(subject, targetSesi);
  if (!payload?.forceRefresh) {
    try {
      const cachedJson = CacheService.getScriptCache().get(cacheKey);
      if (cachedJson) {
        const cachedObj = JSON.parse(cachedJson);
        if (cachedObj && Array.isArray(cachedObj.records)) {
          return cachedObj;
        }
      }
    } catch (cErr) {}
  }

  const targetSubjectLower = subject.toLowerCase();
  const sheetPbd = getContainerSheetPBD(targetSesi);
  const teacherNameMap = panitiaBuildTeacherNameMap_(targetSesi);
  const records = [];

  if (sheetPbd && sheetPbd.getLastRow() > 1) {
    const values = sheetPbd.getDataRange().getValues();
    const missingEmails = new Set();
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (!String(row[0] ?? '').trim()) continue;
      const rowSubject = String(row[3] ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      if (rowSubject.toLowerCase() !== targetSubjectLower) continue;

      const obj = mapPbdRowToObject_(row, i + 1);
      const emLower = panitiaNormalizeText_(obj.emel_guru).toLowerCase();
      obj.emel_guru = emLower;
      if (emLower && !teacherNameMap[emLower]) {
        missingEmails.add(emLower);
      }
      records.push(obj);
    }

    if (missingEmails.size > 0) {
      try {
        const sgSheet = panitiaGetMasterSpreadsheetAsOwner_().getSheetByName('SenaraiGuru');
        if (sgSheet && sgSheet.getLastRow() > 1) {
          const sgRows = sgSheet.getDataRange().getValues();
          for (let s = 1; s < sgRows.length; s++) {
            const em = panitiaNormalizeText_(sgRows[s][0]).toLowerCase();
            const nm = panitiaNormalizeText_(sgRows[s][1]);
            if (em && nm && !teacherNameMap[em]) {
              teacherNameMap[em] = nm;
            }
          }
        }
      } catch (sgErr) {
        Logger.log(`panitiaGetPbdAnalysisAsOwner_ amaran sandaran SenaraiGuru: ${sgErr}`);
      }
    }

    records.forEach(rec => {
      rec.nama_guru = teacherNameMap[rec.emel_guru] || rec.emel_guru || '-';
    });

    records.sort((a, b) => {
      const dCmp = String(b.tarikh || '').localeCompare(String(a.tarikh || ''));
      if (dCmp !== 0) return dCmp;
      return String(a.kelas || '').localeCompare(String(b.kelas || ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    });
  }

  const classStudentsMap =
    typeof buildKelasMuridMapFromSheet_ === 'function' ? buildKelasMuridMapFromSheet_(targetSesi) : {};
  let weeks = [];
  try {
    weeks = processCalendarWeeks(true, true, targetSesi) || [];
  } catch (wErr) {
    try {
      weeks = generateCalendarWeeks(true, targetSesi) || [];
    } catch (wErr2) {
      weeks = [];
    }
  }

  const schoolInfo = getSchoolInfo_(true, targetSesi) || {};
  const arasKelas = panitiaGetArasKelas_();
  const fetchedAt = panitiaFormatNowYmdHm_();

  const result = {
    sesi: targetSesi,
    subject,
    isArchived: isSessionArchived_(targetSesi),
    arasKelas,
    schoolName: schoolInfo.nama_sekolah || '',
    idLogoSekolah: schoolInfo.id_logo_sekolah || '',
    records,
    classStudentsMap,
    teacherNameMap,
    weeks,
    fetchedAt,
  };

  try {
    const resultJson = JSON.stringify(result);
    if (panitiaUtf8ByteLength_(resultJson) < PANITIA_SCRIPT_CACHE_MAX_BYTES) {
      CacheService.getScriptCache().put(cacheKey, resultJson, PANITIA_PBD_CACHE_TTL_SECONDS);
    }
  } catch (putErr) {
    Logger.log(`panitiaGetPbdAnalysisAsOwner_ amaran penulisan cache: ${putErr}`);
  }

  return result;
}

function panitiaNormalizeRphMatchText_(val) {
  return String(val ?? '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function panitiaFormatRphDateYmd_(val) {
  if (!val) return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    return typeof formatDateYMD === 'function' ?
        formatDateYMD(val)
      : Utilities.formatDate(val, panitiaGetTimeZone_(), 'yyyy-MM-dd');
  }
  const str = String(val).trim();
  if (!str) return '';
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${String(isoMatch[2]).padStart(2, '0')}-${String(isoMatch[3]).padStart(2, '0')}`;
  }
  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${String(dmyMatch[2]).padStart(2, '0')}-${String(dmyMatch[1]).padStart(2, '0')}`;
  }
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return typeof formatDateYMD === 'function' ?
        formatDateYMD(d)
      : Utilities.formatDate(d, panitiaGetTimeZone_(), 'yyyy-MM-dd');
  }
  return str;
}

function panitiaClassifyRphPerkaraKey_(heading) {
  const norm = panitiaNormalizeRphMatchText_(heading);
  if (!norm) return null;

  // Kecualikan Catatan Standard Pembelajaran daripada dikira sebagai SP
  if (
    norm.includes('catatan standard pembelajaran') ||
    norm.includes('learning standard notes') ||
    norm.includes('ملاحظات معيار التعلم') ||
    norm.includes('学习标准备注') ||
    norm.includes('கற்றல் தரநிலைக் குறிப்புகள்') ||
    norm.includes('چاتتن ستندرد ڤمبلاجرن')
  ) {
    return null;
  }

  if (
    norm === 'sk' ||
    norm.includes('standard kandungan') ||
    norm.includes('content standard') ||
    norm.includes('معيار المحتوى') ||
    norm.includes('内容标准') ||
    norm.includes('உள்ளடக்கத் தரநிலை') ||
    norm.includes('ستندرد کاندوڠن')
  ) {
    return 'sk';
  }

  if (
    norm === 'sp' ||
    norm.includes('standard pembelajaran') ||
    norm.includes('learning standard') ||
    norm.includes('معيار التعلم') ||
    norm.includes('学习标准') ||
    norm.includes('கற்றல் தரநிலை') ||
    norm.includes('ستندرد ڤمبلاجرن')
  ) {
    return 'sp';
  }

  if (
    norm === 'spr' ||
    norm.includes('standard prestasi') ||
    norm.includes('performance standard') ||
    norm.includes('معيار التقويم') ||
    norm.includes('معيار الانجازات') ||
    norm.includes('معيار الاداء') ||
    norm.includes('表现标准') ||
    norm.includes('செயல்திறன் தரநிலை') ||
    norm.includes('ستندرد ڤريستاسي')
  ) {
    return 'spr';
  }

  if (
    norm === 'pak21' ||
    norm === 'pak-21' ||
    norm === 'pak 21' ||
    norm.includes('pembelajaran abad') ||
    norm.includes('pak-21') ||
    norm.includes('pak 21') ||
    norm.includes('pak21') ||
    norm.includes('21st century') ||
    norm.includes('التعلم للقرن') ||
    norm.includes('21世纪') ||
    norm.includes('21ஆம் நூற்றாண்டு') ||
    norm.includes('ڤمبلاجرن ابد')
  ) {
    return 'pak21';
  }

  if (
    norm === 'kbat' ||
    norm === 'hots' ||
    norm.includes('kemahiran berfikir') ||
    norm.includes('kbat') ||
    norm.includes('higher order thinking') ||
    norm.includes('مهارات التفكير') ||
    norm.includes('高层次思维') ||
    norm.includes('உயர் நிலை சிந்தனை') ||
    norm.includes('كماهيرن برفيکير')
  ) {
    return 'kbat';
  }

  if (
    norm.includes('strategi') ||
    norm.includes('teaching and learning strateg') ||
    norm.includes('teaching strateg') ||
    norm.includes('استراتيجيات التدريس') ||
    norm.includes('教学与学习策略') ||
    norm.includes('教学策略') ||
    norm.includes('கற்பித்தல் மற்றும் கற்றல் முறைகள்') ||
    norm.includes('ستراتيݢي')
  ) {
    return 'strategi';
  }

  if (
    norm === 'emk' ||
    norm === 'cce' ||
    norm.includes('elemen merentas') ||
    norm.includes('cross-curricular') ||
    norm.includes('cross curricular') ||
    norm.includes('العناصر عبر المناهج') ||
    norm.includes('跨课程元素') ||
    norm.includes('பாடத்தடை தாண்டிய') ||
    norm.includes('ايليمن مرنتس')
  ) {
    return 'emk';
  }

  if (
    norm === 'bbm' ||
    norm === 'abm' ||
    norm.includes('bahan bantu') ||
    norm.includes('alat bantu') ||
    norm.includes('teaching aids') ||
    norm.includes('مواد المساعدة') ||
    norm.includes('教学辅助') ||
    norm.includes('கற்பித்தல் உதவி') ||
    norm.includes('باهن بنتو')
  ) {
    return 'bbm';
  }

  if (
    norm === 'pbd' ||
    norm.includes('pentaksiran bilik darjah') ||
    norm.includes('classroom assessment') ||
    norm.includes('التقييم في الصف') ||
    norm.includes('课堂评估') ||
    norm.includes('வகுப்பு மதிப்பீடு') ||
    norm.includes('ڤنتکسيرن بيليق')
  ) {
    return 'pbd';
  }

  if (
    norm.includes('buku teks') ||
    norm.includes('textbook') ||
    norm.includes('صفحة الكتاب') ||
    norm.includes('课本页码') ||
    norm.includes('பாடநூல் பக்க') ||
    norm.includes('موک سورت بوكو')
  ) {
    return 'bukuTeks';
  }

  if (
    norm.includes('aktiviti') ||
    norm === 'activity' ||
    norm === 'activities' ||
    norm.includes('learning activities') ||
    norm.includes('الأنشطة') ||
    norm.includes('الانشطة') ||
    norm === '活动' ||
    norm.includes('செயற்பாடுகள்') ||
    norm.includes('اکتيۏيتي')
  ) {
    return 'aktiviti';
  }

  if (
    norm.includes('refleksi') ||
    norm.includes('reflection') ||
    norm.includes('impak') ||
    norm.includes('التامل') ||
    norm.includes('الملاحظة الذاتية') ||
    norm === '反思' ||
    norm.includes('பரிசீலனை') ||
    norm.includes('ريفليکسي')
  ) {
    return 'refleksi';
  }

  if (
    norm.includes('intervensi') ||
    norm.includes('intervention') ||
    norm.includes('التدخل') ||
    norm === '干预' ||
    norm.includes('இடையூறு') ||
    norm.includes('اينترۏينسي')
  ) {
    return 'intervensi';
  }

  if (
    norm.includes('objektif') ||
    norm.includes('objective') ||
    norm.includes('الاهداف') ||
    norm === '目标' ||
    norm.includes('நோக்கங்கள்') ||
    norm.includes('اوبجيکتيف')
  ) {
    return 'objektif';
  }

  if (
    norm === 'tema' ||
    norm === 'theme' ||
    norm.includes('الوحدة') ||
    norm.includes('المحور') ||
    norm === '主题' ||
    norm === 'கருத்து' ||
    norm === 'تيما'
  ) {
    return 'tema';
  }

  if (
    norm === 'bidang' ||
    norm === 'domain' ||
    norm.includes('bidang pembelajaran') ||
    norm.includes('learning area') ||
    norm.includes('المجال') ||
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
    norm.includes('الموضوع') ||
    norm.includes('العنوان') ||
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
    norm.includes('kemahiran') ||
    norm === 'skill' ||
    norm === 'skills' ||
    norm.includes('المهارات') ||
    norm === '技能' ||
    norm === 'திறன்' ||
    norm.includes('كماهيرن')
  ) {
    return 'kemahiran';
  }

  return null;
}

function panitiaSplitPerkaraLines_(content) {
  const raw = String(content ?? '');
  if (!raw) return { items: [], imgCount: 0, plainText: '' };

  const imgMatches = raw.match(/\[\[IMG:[a-zA-Z0-9_-]{10,}\]\]/g);
  const imgCount = imgMatches ? imgMatches.length : 0;
  const cleanedRaw = raw.replace(/\[\[IMG:[a-zA-Z0-9_-]{10,}\]\]/g, '').trim();
  if (!cleanedRaw) return { items: [], imgCount, plainText: '' };

  const seen = new Set();
  const items = [];
  const plainParts = [];

  cleanedRaw.split(/\r?\n/).forEach(line => {
    const ln = String(line ?? '')
      .trim()
      .replace(/^[-•*]\s+/, '')
      .trim();
    if (!ln) return;
    plainParts.push(ln);
    const normKey = panitiaNormalizeRphMatchText_(ln);
    if (!seen.has(normKey)) {
      seen.add(normKey);
      items.push(ln);
    }
  });

  return {
    items,
    imgCount,
    plainText: plainParts.join(' | '),
  };
}

function panitiaParseRphMarkdownCompact_(mdText) {
  const out = {};
  const rawMd = String(mdText ?? '');
  if (!rawMd.trim()) return out;

  const sections = typeof parseRPHMarkdownSim === 'function' ? parseRPHMarkdownSim(rawMd) : [];
  if (!Array.isArray(sections) || sections.length === 0) return out;

  let totalImgs = 0;
  const lainMap = {};
  let lainCount = 0;

  const addUniqueToKey = (targetKey, list) => {
    if (!list || list.length === 0) return;
    if (!out[targetKey]) out[targetKey] = [];
    const existing = new Set(out[targetKey].map(v => panitiaNormalizeRphMatchText_(v)));
    list.forEach(val => {
      const norm = panitiaNormalizeRphMatchText_(val);
      if (norm && !existing.has(norm)) {
        existing.add(norm);
        out[targetKey].push(val);
      }
    });
  };

  sections.forEach(sec => {
    if (!sec?.key) return;
    const heading = String(sec.key).trim();
    const parsedSec = panitiaSplitPerkaraLines_(sec.content);
    totalImgs += parsedSec.imgCount;

    const canonical = panitiaClassifyRphPerkaraKey_(heading);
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
        if (lainCount >= 12) return;
        lainMap[heading] = [];
        lainCount++;
      }
      const targetArr = lainMap[heading];
      for (let li = 0; li < parsedSec.items.length && targetArr.length < 15; li++) {
        if (!targetArr.includes(parsedSec.items[li])) {
          targetArr.push(parsedSec.items[li]);
        }
      }
    }
  });

  if (totalImgs > 0) out.imgCount = totalImgs;
  if (Object.keys(lainMap).length > 0) out.lain = lainMap;
  return out;
}

function panitiaParseRphSectionsRaw_(mdText) {
  const sectionsMap = {};
  let totalImgs = 0;
  const rawMd = String(mdText ?? '');
  if (!rawMd.trim()) {
    return { sections: sectionsMap, imgCount: 0 };
  }

  const parsedSections = typeof parseRPHMarkdownSim === 'function' ? parseRPHMarkdownSim(rawMd) : [];
  if (!Array.isArray(parsedSections) || parsedSections.length === 0) {
    return { sections: sectionsMap, imgCount: 0 };
  }

  parsedSections.forEach(sec => {
    if (!sec?.key) return;
    const heading = String(sec.key).replace(/\s+/g, ' ').trim();
    if (!heading || heading.toLowerCase() === 'catatan') return;

    const parsedSec = panitiaSplitPerkaraLines_(sec.content);
    totalImgs += parsedSec.imgCount;
    if (!parsedSec.items || parsedSec.items.length === 0) return;

    const canonicalHint = panitiaClassifyRphPerkaraKey_(heading);
    const isNarrative = canonicalHint === 'aktiviti' || canonicalHint === 'refleksi' || canonicalHint === 'intervensi';
    const maxItemLen = isNarrative ? 260 : 420;

    if (!sectionsMap[heading]) sectionsMap[heading] = [];
    const targetArr = sectionsMap[heading];
    const seenNorm = new Set(targetArr.map(v => panitiaNormalizeRphMatchText_(v)));

    for (let i = 0; i < parsedSec.items.length && targetArr.length < 25; i++) {
      let itemVal = String(parsedSec.items[i] ?? '').trim();
      if (!itemVal) continue;
      if (itemVal.length > maxItemLen) itemVal = `${itemVal.slice(0, maxItemLen)}...`;
      const norm = panitiaNormalizeRphMatchText_(itemVal);
      if (norm && !seenNorm.has(norm)) {
        seenNorm.add(norm);
        targetArr.push(itemVal);
      }
    }
  });

  return {
    sections: sectionsMap,
    imgCount: totalImgs,
  };
}

const PANITIA_ALLOWED_ANALISIS_CATEGORIES = {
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

const PANITIA_DEFAULT_DIM_COLORS = [
  '#7c3aed',
  '#c026d3',
  '#0ea5e9',
  '#f59e0b',
  '#10b981',
  '#e11d48',
  '#6366f1',
  '#14b8a6',
];

function panitiaSanitizeStringArrayList_(arr, maxCount, maxLen) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  const seen = new Set();
  for (let i = 0; i < arr.length && out.length < maxCount; i++) {
    let clean = panitiaNormalizeText_(arr[i]);
    if (!clean) continue;
    if (clean.length > maxLen) clean = clean.slice(0, maxLen);
    const norm = panitiaNormalizeRphMatchText_(clean);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(clean);
  }
  return out;
}

function panitiaSanitizeRphAnalisisConfig_(rawConfig, actorEmail) {
  if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) {
    return null;
  }

  const sanitizeCatMap = inputMap => {
    const result = {};
    if (!inputMap || typeof inputMap !== 'object') return result;
    Object.keys(inputMap).forEach(catKey => {
      if (!PANITIA_ALLOWED_ANALISIS_CATEGORIES[catKey]) return;
      const list = panitiaSanitizeStringArrayList_(inputMap[catKey], 50, 120);
      if (list.length > 0) result[catKey] = list;
    });
    return result;
  };

  const perkaraMap = sanitizeCatMap(rawConfig.perkaraMap);
  const excludedFromDefault = sanitizeCatMap(rawConfig.excludedFromDefault);

  let meaningfulOut = null;
  if (rawConfig.meaningful && typeof rawConfig.meaningful === 'object') {
    const rawDims = Array.isArray(rawConfig.meaningful.dimensions) ? rawConfig.meaningful.dimensions : [];
    const sanitizedDims = [];
    const seenIds = new Set();
    let enabledCount = 0;

    for (let d = 0; d < rawDims.length && sanitizedDims.length < 12; d++) {
      const dm = rawDims[d];
      if (!dm || typeof dm !== 'object') continue;
      let dimId = String(dm.id || `dim_${d + 1}`)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);
      if (!dimId || seenIds.has(dimId)) dimId = `dim_${d + 1}_${sanitizedDims.length}`;
      seenIds.add(dimId);

      let dimLabel = panitiaNormalizeText_(dm.label).slice(0, 60);
      const isEnabled = dm.enabled !== false;
      if (!dimLabel) {
        if (isEnabled) {
          throw new Error('Setiap dimensi Pembelajaran Bermakna yang aktif mesti mempunyai nama/label.');
        }
        dimLabel = `Dimensi ${d + 1}`;
      }

      const rawColor = panitiaNormalizeText_(dm.color);
      const dimColor =
        /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : (
          PANITIA_DEFAULT_DIM_COLORS[sanitizedDims.length % PANITIA_DEFAULT_DIM_COLORS.length]
        );

      const src = dm.sources && typeof dm.sources === 'object' ? dm.sources : {};
      const catsRaw = Array.isArray(src.categories) ? src.categories : [];
      const catsClean = [];
      const seenCats = new Set();
      catsRaw.forEach(cVal => {
        const ck = String(cVal ?? '').trim();
        if (PANITIA_ALLOWED_ANALISIS_CATEGORIES[ck] && !seenCats.has(ck)) {
          seenCats.add(ck);
          catsClean.push(ck);
        }
      });

      const rawHeadingsClean = panitiaSanitizeStringArrayList_(src.rawHeadings, 30, 100);
      const sysFlagsRaw = Array.isArray(src.systemFlags) ? src.systemFlags : [];
      const sysFlagsClean = [];
      sysFlagsRaw.forEach(sfVal => {
        const flg = String(sfVal ?? '').trim();
        if ((flg === 'hasPbdCol' || flg === 'hasImg') && !sysFlagsClean.includes(flg)) {
          sysFlagsClean.push(flg);
        }
      });

      if (isEnabled && catsClean.length === 0 && rawHeadingsClean.length === 0 && sysFlagsClean.length === 0) {
        throw new Error(`Dimensi "${dimLabel}" mesti mempunyai sekurang-kurangnya satu sumber isyarat.`);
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
      let rawMin = parseInt(rawConfig.meaningful.minScore, 10);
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
    perkaraMap,
    excludedFromDefault,
    meaningful: meaningfulOut,
    updatedAt: panitiaFormatNowYmdHm_(),
    updatedBy: panitiaNormalizeText_(actorEmail),
  };
}

function panitiaSaveRphAnalisisConfigAsOwner_(payload, actorUser) {
  const actorInfo = panitiaValidateActiveActorAsOwner_(actorUser);
  panitiaEnsureNotPelawatAsOwner_(actorInfo);

  const subject = panitiaNormalizeText_(payload?.subject).replace(/\s+/g, ' ');
  if (!subject) {
    throw new Error('Nama mata pelajaran diperlukan.');
  }

  const scope =
    (
      String(payload?.scope || 'form')
        .trim()
        .toLowerCase() === 'all'
    ) ?
      'all'
    : 'form';
  const targetFormKey = panitiaNormalizeText_(payload?.formKey);
  if (scope === 'form' && !targetFormKey) {
    throw new Error(`Sila pilih ${panitiaGetArasKelas_()} bagi simpanan skop aras.`);
  }

  const resetToDefault = Boolean(payload?.resetToDefault);
  const sanitized = resetToDefault ? null : panitiaSanitizeRphAnalisisConfig_(payload?.config, actorInfo.email);
  const jsonStr = sanitized ? JSON.stringify(sanitized) : '';

  return panitiaWithScriptLock_(() => {
    const sheet = panitiaGetSheetMataPelajaranAsOwner_();
    panitiaEnsureMataPelajaranSchemaAsOwner_(sheet);
    const values = sheet.getDataRange().getValues();
    const targetSubjLower = subject.toLowerCase();
    const targetFormLower = targetFormKey.toLowerCase();
    const targetDigits = (targetFormKey.match(/\d+/) || [''])[0];

    const updatedRows = [];
    const updatedForms = [];

    for (let i = 1; i < values.length; i++) {
      const rowSubj = panitiaNormalizeText_(values[i][1]).replace(/\s+/g, ' ').toLowerCase();
      if (rowSubj !== targetSubjLower) continue;

      const rowForm = panitiaNormalizeText_(values[i][2]);
      if (scope === 'form') {
        const rowFormLower = rowForm.toLowerCase();
        const rowDigits = (rowForm.match(/\d+/) || [''])[0];
        const matchesForm =
          rowFormLower === targetFormLower || (targetDigits && rowDigits && targetDigits === rowDigits);
        if (!matchesForm) continue;
      }

      sheet.getRange(i + 1, 8).setValue(jsonStr);
      updatedRows.push(i + 1);
      if (rowForm && !updatedForms.includes(rowForm)) {
        updatedForms.push(rowForm);
      }
    }

    if (updatedRows.length === 0) {
      throw new Error('Tiada rekod mata pelajaran dijumpai untuk dikemaskini dalam MataPelajaran.');
    }

    SpreadsheetApp.flush();
    panitiaInvalidateRphAnalysisCaches_(subject, payload?.sesi || '');

    // Bina peta analysisConfigByForm terkini untuk dikembalikan terus ke UI
    const allMpRows = panitiaReadRowsAsOwner_();
    const analysisConfigByForm = {};
    const seenFk = new Set();
    const subjectMpRows = allMpRows
      .filter(
        mp =>
          String(mp.subject || '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase() === targetSubjLower,
      )
      .sort((a, b) => {
        if (a.aktif !== false && b.aktif === false) return -1;
        if (a.aktif === false && b.aktif !== false) return 1;
        return 0;
      });
    subjectMpRows.forEach(mp => {
      const fkNorm = String(mp.form || '')
        .trim()
        .toLowerCase();
      if (!mp.form || seenFk.has(fkNorm)) return;
      seenFk.add(fkNorm);
      analysisConfigByForm[mp.form] = mp.tetapanAnalisisRph || null;
    });

    const scopeLabel = scope === 'all' ? 'semua aras.' : `${panitiaGetFormLabel_(targetFormKey)}.`;
    const savedScopeLabel =
      scope === 'all' ? `semua aras (${updatedForms.length}).` : `${panitiaGetFormLabel_(targetFormKey)}.`;

    return {
      success: true,
      subject,
      scope,
      resetToDefault,
      updatedForms,
      analysisConfigByForm,
      message:
        resetToDefault ?
          `Tetapan Analisis RPH telah dipulihkan ke tetapan lalai bagi ${scopeLabel}`
        : `Tetapan tersuai Analisis RPH berjaya disimpan bagi ${savedScopeLabel}`,
    };
  });
}

function panitiaFlattenPerkaraOptions_(rawVal, outArr = [], seenMap = new Set()) {
  if (rawVal === null || rawVal === undefined) return outArr;
  const seen = seenMap instanceof Set ? seenMap : new Set(Object.keys(seenMap || {}));

  if (Array.isArray(rawVal)) {
    rawVal.forEach(item => panitiaFlattenPerkaraOptions_(item, outArr, seen));
    return outArr;
  }

  if (typeof rawVal === 'object') {
    const orderList = Array.isArray(rawVal._order) ? rawVal._order : Object.keys(rawVal);
    const used = new Set();
    orderList.forEach(k => {
      if (k === '_order') return;
      used.add(k);
      if (Object.prototype.hasOwnProperty.call(rawVal, k)) {
        panitiaFlattenPerkaraOptions_(rawVal[k], outArr, seen);
      }
    });
    Object.keys(rawVal).forEach(key => {
      if (key === '_order' || used.has(key)) return;
      panitiaFlattenPerkaraOptions_(rawVal[key], outArr, seen);
    });
    return outArr;
  }

  const text = panitiaNormalizeText_(rawVal);
  if (text) {
    const normKey = panitiaNormalizeRphMatchText_(text);
    if (normKey && !seen.has(normKey)) {
      seen.add(normKey);
      outArr.push(text);
    }
  }
  return outArr;
}

function panitiaGetRphAnalysisAsOwner_(payload, actorUser) {
  panitiaValidateActiveActorAsOwner_(actorUser);
  const targetSesi = resolveValidSesi_(payload?.sesi || getDefaultSesi_());
  const subject = panitiaNormalizeText_(payload?.subject).replace(/\s+/g, ' ');
  if (!subject) {
    throw new Error('Mata pelajaran diperlukan untuk Analisis RPH.');
  }

  const cacheKey = panitiaGetRphAnalisisCacheKey_(subject, targetSesi);
  if (!payload?.forceRefresh) {
    try {
      const cachedJson = CacheService.getScriptCache().get(cacheKey);
      if (cachedJson) {
        const cachedObj = JSON.parse(cachedJson);
        if (cachedObj && Array.isArray(cachedObj.records)) {
          return cachedObj;
        }
      }
    } catch (cErr) {}
  }

  const targetSubjectLower = subject.toLowerCase();
  const ssSesi = typeof getSessionSpreadsheet_ === 'function' ? getSessionSpreadsheet_(targetSesi) : null;
  const sheetRph = ssSesi ? ssSesi.getSheetByName('RPH') : getContainerSheetRPH(targetSesi);
  const teacherNameMap = panitiaBuildTeacherNameMap_(targetSesi);
  const records = [];
  const missingEmails = new Set();
  const discoveredMap = {};

  const registerDiscoveredHeading_ = (headingText, sourceType, formHint) => {
    const cleanHeading = panitiaNormalizeText_(headingText).replace(/\s+/g, ' ');
    if (!cleanHeading || cleanHeading.toLowerCase() === 'catatan') return;
    const norm = panitiaNormalizeRphMatchText_(cleanHeading);
    if (!norm) return;
    if (!discoveredMap[norm]) {
      discoveredMap[norm] = {
        heading: cleanHeading,
        norm,
        totalCount: 0,
        byFormCount: {},
        sources: { rph: false, config: false, json: false },
        defaultCategory: panitiaClassifyRphPerkaraKey_(cleanHeading),
      };
    }
    const entry = discoveredMap[norm];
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

  const extractFormHintFromKelas_ = kelasStr => {
    const cleanK = String(kelasStr ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const m = cleanK.match(/^(?:(?:tingkatan|tahun|form|t|darjah)\s*)?([1-9]\d*)(?:\b|\s|[a-zA-Z])/i);
    return m ? String(parseInt(m[1], 10)) : 'LAIN';
  };

  if (sheetRph && sheetRph.getLastRow() > 1) {
    const values = sheetRph.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const rId = panitiaNormalizeText_(row[0]);
      const rTarikh = panitiaFormatRphDateYmd_(row[3]);
      if (!rId && !rTarikh) continue;

      const rowSubject = String(row[4] ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      if (rowSubject.toLowerCase() !== targetSubjectLower) continue;

      const emelGuru = panitiaNormalizeText_(row[2]).toLowerCase();
      if (emelGuru && !teacherNameMap[emelGuru]) {
        missingEmails.add(emelGuru);
      }

      const rphRaw = String(row[8] ?? '');
      const kelasStr = String(row[5] ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      const penangguhanText = String(row[9] ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      const catatanText = String(row[10] ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      const pbdColVal = String(row[14] ?? '').trim();
      const rawSecObj = rphRaw.trim() ? panitiaParseRphSectionsRaw_(rphRaw) : { sections: {}, imgCount: 0 };

      const formHint = extractFormHintFromKelas_(kelasStr);
      Object.keys(rawSecObj.sections || {}).forEach(secKey => {
        registerDiscoveredHeading_(secKey, 'rph', formHint);
      });

      records.push({
        id: rId || `row_${i + 1}`,
        emel_guru: emelGuru,
        nama_guru: '',
        tarikh: rTarikh,
        kelas: kelasStr,
        masa: String(row[6] ?? '')
          .replace(/\s+/g, ' ')
          .trim(),
        bahasa: panitiaNormalizeText_(row[7]),
        penangguhan: penangguhanText,
        catatan: catatanText.length > 220 ? `${catatanText.slice(0, 220)}...` : catatanText,
        tarikh_hantar: panitiaFormatRphDateYmd_(row[11]),
        tarikh_pengesahan: panitiaFormatRphDateYmd_(row[12]),
        hasPbdCol: Boolean(pbdColVal),
        imgCount: rawSecObj.imgCount || 0,
        sections: rawSecObj.sections || {},
      });
    }

    if (missingEmails.size > 0) {
      try {
        const sgSheet = panitiaGetMasterSpreadsheetAsOwner_().getSheetByName('SenaraiGuru');
        if (sgSheet && sgSheet.getLastRow() > 1) {
          const sgRows = sgSheet.getDataRange().getValues();
          for (let s = 1; s < sgRows.length; s++) {
            const em = panitiaNormalizeText_(sgRows[s][0]).toLowerCase();
            const nm = panitiaNormalizeText_(sgRows[s][1]);
            if (em && nm && !teacherNameMap[em]) {
              teacherNameMap[em] = nm;
            }
          }
        }
      } catch (sgErr) {
        Logger.log(`panitiaGetRphAnalysisAsOwner_ amaran sandaran SenaraiGuru: ${sgErr}`);
      }
    }

    records.forEach(rec => {
      rec.nama_guru = teacherNameMap[rec.emel_guru] || rec.emel_guru || '-';
    });

    records.sort((a, b) => {
      const dCmp = String(a.tarikh || '').localeCompare(String(b.tarikh || ''));
      if (dCmp !== 0) return dCmp;
      const kCmp = String(a.kelas || '').localeCompare(String(b.kelas || ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      if (kCmp !== 0) return kCmp;
      return String(a.masa || '').localeCompare(String(b.masa || ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
    });
  }

  // Lengkapkan peta nama guru daripada SenaraiGuru (untuk guru dalam JadualGuru yang mungkin belum ada RPH)
  try {
    const sgSheetAll = panitiaGetMasterSpreadsheetAsOwner_().getSheetByName('SenaraiGuru');
    if (sgSheetAll && sgSheetAll.getLastRow() > 1) {
      const sgRows = sgSheetAll.getDataRange().getValues();
      for (let s = 1; s < sgRows.length; s++) {
        const em = panitiaNormalizeText_(sgRows[s][0]).toLowerCase();
        if (!em) continue;
        const nm = panitiaNormalizeText_(sgRows[s][1]);
        if (nm && !teacherNameMap[em]) {
          teacherNameMap[em] = nm;
        }
      }
    }
  } catch (sgActErr) {
    Logger.log(`panitiaGetRphAnalysisAsOwner_ amaran bacaan SenaraiGuru: ${sgActErr}`);
  }

  // Baca jadual sasaran (JadualGuru) bagi semua guru sesi bagi mata pelajaran ini
  // Selaras Code_Pantau.js (getPantauTeachers_ + buildAndCacheSingleWeekStats_): tidak menggugurkan guru
  // tidak aktif kerana tempoh sah jadual dikawal oleh tarikh_mula..tarikh_tamat
  const normalizeScheduleClass_ = rawCls => {
    const clean = String(rawCls ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return 'Tanpa Kelas';
    if (clean.includes(',')) {
      const parts = clean
        .split(',')
        .map(p => p.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      if (parts.length > 0) return parts.join(', ');
    }
    return clean;
  };

  const schedules = [];
  if (ssSesi) {
    try {
      const sheetJadual = ssSesi.getSheetByName('JadualGuru');
      if (sheetJadual && sheetJadual.getLastRow() > 1) {
        const jValues = sheetJadual.getDataRange().getValues();
        const validDays = {
          AHAD: true,
          ISNIN: true,
          SELASA: true,
          RABU: true,
          KHAMIS: true,
          JUMAAT: true,
          SABTU: true,
        };
        for (let j = 1; j < jValues.length; j++) {
          const jRow = jValues[j];
          const jSubj = String(jRow[6] ?? '')
            .replace(/\s+/g, ' ')
            .trim();
          if (jSubj.toLowerCase() !== targetSubjectLower) continue;

          const em = panitiaNormalizeText_(jRow[1]).toLowerCase();
          if (!em) continue;

          const sStart = panitiaFormatRphDateYmd_(jRow[3]);
          const sEnd = panitiaFormatRphDateYmd_(jRow[4]);
          const hariKey = String(jRow[5] ?? '')
            .trim()
            .toUpperCase();
          if (!sStart || !sEnd || !validDays[hariKey]) continue;

          const kelasStr = normalizeScheduleClass_(jRow[7]);
          schedules.push({
            emel_guru: em,
            tarikh_mula: sStart,
            tarikh_tamat: sEnd,
            hari: hariKey,
            kelas: kelasStr,
          });
        }
      }
    } catch (jErr) {
      Logger.log(`panitiaGetRphAnalysisAsOwner_ amaran bacaan JadualGuru: ${jErr}`);
    }
  }

  // Baca senarai aras/form subjek dari MataPelajaran + Katalog JSON DSKP (PerkaraRPH)
  const allMpRows = panitiaReadRowsAsOwner_();
  const formsMeta = [];
  const formByMpId = {};
  const seenFormKeys = new Set();
  const analysisConfigByForm = {};

  const subjectMpRows = allMpRows
    .filter(
      mp =>
        String(mp.subject || '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase() === targetSubjectLower,
    )
    // Utamakan baris aktif jika ada pertindihan formKey
    .sort((a, b) => {
      if (a.aktif !== false && b.aktif === false) return -1;
      if (a.aktif === false && b.aktif !== false) return 1;
      return 0;
    });

  subjectMpRows.forEach(mp => {
    if (mp.id && mp.form) {
      formByMpId[mp.id] = mp.form;
    }
    const formKeyNorm = String(mp.form || '')
      .trim()
      .toLowerCase();
    if (!mp.form || seenFormKeys.has(formKeyNorm)) return;
    seenFormKeys.add(formKeyNorm);

    const mpItems = Array.isArray(mp.items) ? mp.items.slice() : [];
    mpItems.forEach(item => registerDiscoveredHeading_(item, 'config', mp.form));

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
  });
  formsMeta.sort(panitiaSortForms_);

  const dskpCatalogByForm = {};
  let perkaraFolder = null;
  try {
    perkaraFolder = panitiaGetPerkaraJsonFolderAsOwner_();
  } catch (fErr) {
    perkaraFolder = null;
  }

  formsMeta.forEach(fm => {
    const catEntry = {
      formKey: fm.formKey,
      formLabel: fm.formLabel,
      languageCode: fm.languageCode,
      hasJsonFile: false,
      rawOptionsByHeading: {},
    };

    if (perkaraFolder) {
      try {
        const jsonFile = panitiaFindSubjectFormFile_(perkaraFolder, subject, fm.formKey);
        if (jsonFile) {
          const bundle = panitiaReadPerkaraBundleFromFile_(jsonFile);
          const optionsObj = bundle?.[PANITIA_JSON_KEYS.OPTIONS] || {};
          catEntry.hasJsonFile = true;

          Object.keys(optionsObj).forEach(optKey => {
            const optLabel = panitiaNormalizeText_(optKey).replace(/\s+/g, ' ');
            if (!optLabel) return;
            registerDiscoveredHeading_(optLabel, 'json', fm.formKey);
            const flattened = panitiaFlattenPerkaraOptions_(optionsObj[optKey]);
            if (flattened.length > 0) {
              if (!catEntry.rawOptionsByHeading[optLabel]) {
                catEntry.rawOptionsByHeading[optLabel] = [];
              }
              const targetArr = catEntry.rawOptionsByHeading[optLabel];
              const existingSet = new Set(targetArr.map(v => panitiaNormalizeRphMatchText_(v)));
              flattened.forEach(flVal => {
                const flNorm = panitiaNormalizeRphMatchText_(flVal);
                if (flNorm && !existingSet.has(flNorm)) {
                  existingSet.add(flNorm);
                  targetArr.push(flVal);
                }
              });
            }
          });
        }
      } catch (jsonErr) {
        Logger.log(`panitiaGetRphAnalysisAsOwner_ amaran bacaan JSON (${fm.formKey}): ${jsonErr}`);
      }
    }
    dskpCatalogByForm[fm.formKey] = catEntry;
  });

  // Baca RPT sesi bagi semua form mata pelajaran ini
  const rptByFormWeek = {};
  if (ssSesi && Object.keys(formByMpId).length > 0) {
    try {
      const rptSheet = ssSesi.getSheetByName('RPT');
      if (rptSheet && rptSheet.getLastRow() > 1) {
        const rptValues = rptSheet.getDataRange().getValues();
        for (let rt = 1; rt < rptValues.length; rt++) {
          const rMpId = panitiaNormalizeText_(rptValues[rt][1]);
          const mappedFormKey = formByMpId[rMpId];
          if (!mappedFormKey) continue;
          const wNum = parseInt(rptValues[rt][2], 10);
          if (isNaN(wNum) || wNum <= 0) continue;

          const rptRaw = String(rptValues[rt][3] ?? '').trim();
          const rptStatus = panitiaNormalizeRptStatus_(rptValues[rt][6]);
          const rptCatatan = String(rptValues[rt][7] ?? '').trim();
          const parsedRptRaw = rptRaw ? panitiaParseRphSectionsRaw_(rptRaw) : { sections: {} };

          if (!rptByFormWeek[mappedFormKey]) rptByFormWeek[mappedFormKey] = {};
          rptByFormWeek[mappedFormKey][wNum] = {
            status_minggu: rptStatus,
            catatan_panitia: rptCatatan.length > 180 ? `${rptCatatan.slice(0, 180)}...` : rptCatatan,
            sections: parsedRptRaw.sections || {},
            hasContent: Boolean(rptRaw),
          };
        }
      }
    } catch (rptErr) {
      Logger.log(`panitiaGetRphAnalysisAsOwner_ amaran bacaan RPT: ${rptErr}`);
    }
  }

  const discoveredHeadings = Object.values(discoveredMap).sort((a, b) => {
    if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
    return String(a.heading).localeCompare(String(b.heading), undefined, { sensitivity: 'base' });
  });

  let weeks = [];
  try {
    weeks = processCalendarWeeks(true, true, targetSesi) || [];
  } catch (wErr) {
    try {
      weeks = generateCalendarWeeks(true, targetSesi) || [];
    } catch (wErr2) {
      weeks = [];
    }
  }

  const schoolInfo = getSchoolInfo_(true, targetSesi) || {};
  const arasKelas = panitiaGetArasKelas_();
  const fetchedAt = panitiaFormatNowYmdHm_();

  const result = {
    sesi: targetSesi,
    subject,
    isArchived: isSessionArchived_(targetSesi),
    arasKelas,
    schoolName: schoolInfo.nama_sekolah || '',
    idLogoSekolah: schoolInfo.id_logo_sekolah || '',
    formsMeta,
    records,
    schedules,
    dskpCatalogByForm,
    rptByFormWeek,
    analysisConfigByForm,
    discoveredHeadings,
    teacherNameMap,
    weeks,
    fetchedAt,
  };

  try {
    const resultJson = JSON.stringify(result);
    if (panitiaUtf8ByteLength_(resultJson) < PANITIA_SCRIPT_CACHE_MAX_BYTES) {
      CacheService.getScriptCache().put(cacheKey, resultJson, PANITIA_RPH_ANALISIS_CACHE_TTL_SECONDS);
    }
  } catch (putErr) {
    Logger.log(`panitiaGetRphAnalysisAsOwner_ amaran penulisan cache: ${putErr}`);
  }

  return result;
}
