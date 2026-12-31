// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk Modul Pentaksiran Bilik Darjah (nRPH_Pentaksiran.html)
 * Menguruskan CRUD rekod PBD peribadi guru, pautan ke Lembaran RPH (Lajur O & Lajur I),
 * bacaan senarai murid dari KelasMurid, serta penghantaran pukal QUEUE_PBD_ ke Sheet Sesi.
 */

const PBD_CACHE_PREFIX = 'PBD_LIST_';
const PBD_PENDING_CACHE_PREFIX = 'PBD_PENDING_SYNC_';
const PBD_KELAS_MURID_CACHE_PREFIX = 'KELAS_MURID_MAP_';
const PBD_CACHE_TTL_SECONDS = 21600; // 6 jam
const PBD_KELAS_CACHE_TTL_SECONDS = 900; // 15 minit
const PBD_TOKEN_PATTERN = /^[0-9a-f-]{8,}\|\d+\|\d+\|\d+\|\d+\|\d+\|\d+$/i;

function isPbdCacheSizeSafe_(json) {
  if (!json) return false;
  if (json.length < 45000) return true;
  return Utilities.newBlob(json).getBytes().length < 95000;
}

function getPbdListCacheKey_(sesi) {
  return `${PBD_CACHE_PREFIX}${getActiveSesiForUser_(sesi)}`;
}

function getPbdPendingSyncCacheKey_(sesi) {
  return `${PBD_PENDING_CACHE_PREFIX}${getActiveSesiForUser_(sesi)}`;
}

function getPbdKelasMuridCacheKey_(sesi) {
  return `${PBD_KELAS_MURID_CACHE_PREFIX}${resolveValidSesi_(sesi || getActiveSesiForUser_())}`;
}

function requireActivePbdUser_() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.authorized || !userInfo?.aktif || userInfo?.ia_pelawat) {
    throw new Error('Akses ditolak. Hanya guru aktif (bukan pelawat) dibenarkan mengakses modul Pentaksiran Bilik Darjah.');
  }
  const email = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error('Emel pengguna tidak dapat dikenal pasti.');
  }
  return { userInfo, email };
}

function parsePbdPipeList_(val) {
  const parts =
    Array.isArray(val) ? val
    : String(val ?? '').trim() ? String(val).trim().split('|')
    : [];
  const seen = new Set();
  const out = [];
  parts.forEach(rawItem => {
    const item = String(rawItem ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!item) return;
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  });
  return out;
}

function joinPbdPipeList_(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  const seen = new Set();
  const clean = [];
  arr.forEach(rawItem => {
    const item = String(rawItem ?? '')
      .replace(/\|/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!item) return;
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      clean.push(item);
    }
  });
  return clean.join('|');
}

function parseStandardPrestasiField_(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map(item => {
        if (!item || typeof item !== 'object') return null;
        const tpNum = parseInt(item.tp, 10);
        const text = String(item.text ?? '').trim();
        if (Number.isNaN(tpNum) || tpNum < 1 || tpNum > 6 || !text) return null;
        return { tp: tpNum, text };
      })
      .filter(Boolean);
  }

  const str = String(raw ?? '').trim();
  if (!str) return [];

  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return parseStandardPrestasiField_(parsed);
      }
    } catch (e) {
      Logger.log(`parseStandardPrestasiField_ amaran JSON: ${e}`);
    }
  }

  // Fallback jika input masih berbentuk teks/markdown baris demi baris
  const lines = str.split(/\r?\n/);
  const items = [];
  lines.forEach(rawLine => {
    const line = String(rawLine ?? '')
      .replace(/^[-*•]\s*/, '')
      .trim();
    if (!line) return;
    const m = line.match(/\bTP\s*([1-6])\b/i);
    if (m) {
      items.push({ tp: parseInt(m[1], 10), text: line });
    }
  });
  return items;
}

function serializeStandardPrestasiField_(raw) {
  const items = parseStandardPrestasiField_(raw);
  return JSON.stringify(items);
}

function buildPbdSummaryToken_(id, rec) {
  const cleanId = String(id ?? '').trim();
  if (!cleanId) return '';
  const counts = [];
  for (let tp = 1; tp <= 6; tp++) {
    const key = `TP${tp}`;
    const list = Array.isArray(rec?.[key]) ? rec[key] : parsePbdPipeList_(rec?.[key]);
    counts.push(list.length);
  }
  return `${cleanId}|${counts.join('|')}`;
}

function mapPbdRowToObject_(row, rowNumber = 0) {
  const id = String(row[0] ?? '').trim();
  const emel_guru = String(row[1] ?? '')
    .trim()
    .toLowerCase();
  const tarikh = normalizeRphDateToYMD_(row[2]);
  const mata_pelajaran = String(row[3] ?? '').trim();
  const kelas = String(row[4] ?? '').trim();
  const standard_prestasi = parseStandardPrestasiField_(row[5]);
  const TP1 = parsePbdPipeList_(row[6]);
  const TP2 = parsePbdPipeList_(row[7]);
  const TP3 = parsePbdPipeList_(row[8]);
  const TP4 = parsePbdPipeList_(row[9]);
  const TP5 = parsePbdPipeList_(row[10]);
  const TP6 = parsePbdPipeList_(row[11]);
  const TD = parsePbdPipeList_(row[12]);
  const id_rph = String(row[13] ?? '').trim();
  const tidak_terlibat = parsePbdPipeList_(row[14]);

  const obj = {
    id,
    rowNumber,
    emel_guru,
    tarikh,
    mata_pelajaran,
    kelas,
    standard_prestasi,
    TP1,
    TP2,
    TP3,
    TP4,
    TP5,
    TP6,
    TD,
    id_rph,
    rphId: id_rph,
    tidak_terlibat,
  };
  obj.summaryToken = buildPbdSummaryToken_(id, obj);
  return obj;
}

function getPbdPendingSyncSet_(sesi) {
  try {
    const json = CacheService.getUserCache().get(getPbdPendingSyncCacheKey_(sesi));
    if (json) {
      const arr = JSON.parse(json);
      if (Array.isArray(arr)) {
        const map = {};
        arr.forEach(id => {
          const c = String(id ?? '').trim();
          if (c) map[c] = true;
        });
        return map;
      }
    }
  } catch (e) {
    Logger.log(`getPbdPendingSyncSet_ amaran: ${e}`);
  }
  return {};
}

function savePbdPendingSyncSet_(sesi, idMap) {
  try {
    const ids = Object.keys(idMap || {}).filter(k => Boolean(idMap[k]));
    const json = JSON.stringify(ids);
    if (isPbdCacheSizeSafe_(json)) {
      CacheService.getUserCache().put(getPbdPendingSyncCacheKey_(sesi), json, PBD_CACHE_TTL_SECONDS);
    }
    return ids;
  } catch (e) {
    Logger.log(`savePbdPendingSyncSet_ amaran: ${e}`);
    return [];
  }
}

function readAllTeacherPbdRecordsFromSheet_(email, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cleanEmail = String(email ?? '')
    .trim()
    .toLowerCase();
  const sheet = getTeacherSheetPBD(cleanEmail, targetSesi);
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (!values || values.length <= 1) return [];

  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0] ?? '').trim();
    const rowEmail = String(row[1] ?? '')
      .trim()
      .toLowerCase();
    if (!id) continue;
    if (rowEmail && rowEmail !== cleanEmail) continue;
    list.push(mapPbdRowToObject_(row, i + 1));
  }

  list.sort((a, b) => {
    const dCmp = String(b.tarikh || '').localeCompare(String(a.tarikh || ''));
    if (dCmp !== 0) return dCmp;
    return String(a.mata_pelajaran || '').localeCompare(String(b.mata_pelajaran || ''), 'ms');
  });

  return list;
}

function userPbdCacheWarmFromSheet_(email, sesi) {
  try {
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    const cleanEmail = String(email || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) return [];

    const records = readAllTeacherPbdRecordsFromSheet_(cleanEmail, targetSesi);
    try {
      const cache = CacheService.getUserCache();
      const cacheKey = getPbdListCacheKey_(targetSesi);
      const json = JSON.stringify(records);
      if (isPbdCacheSizeSafe_(json)) {
        cache.put(cacheKey, json, PBD_CACHE_TTL_SECONDS);
      } else {
        cache.remove(cacheKey);
      }
    } catch (cacheErr) {
      Logger.log(`AMARAN userPbdCacheWarmFromSheet_ penulisan cache: ${cacheErr}`);
      try {
        CacheService.getUserCache().remove(getPbdListCacheKey_(targetSesi));
      } catch (rmErr) {}
    }
    return records;
  } catch (e) {
    Logger.log(`AMARAN userPbdCacheWarmFromSheet_: ${e}`);
    return [];
  }
}

function invalidateUserPbdCache_(email, sesi) {
  try {
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    CacheService.getUserCache().remove(getPbdListCacheKey_(targetSesi));
  } catch (e) {
    Logger.log(`invalidateUserPbdCache_ amaran: ${e}`);
  }
}

function getTeacherPbdRecordsCached_(email, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  try {
    const cached = CacheService.getUserCache().get(getPbdListCacheKey_(targetSesi));
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    Logger.log(`getTeacherPbdRecordsCached_ amaran: ${e}`);
  }
  return userPbdCacheWarmFromSheet_(email, targetSesi);
}

function buildKelasMuridMapFromSheet_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const sheetKM = getSheetKelasMurid(targetSesi, { readOnly: true });
  const map = {};
  if (!sheetKM || sheetKM.getLastRow() <= 1) return map;

  const values = sheetKM.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    const namaKelas = String(values[i][1] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const muridStr = String(values[i][3] ?? '').trim();
    if (!namaKelas) continue;
    const key = namaKelas.toUpperCase();
    map[key] = {
      nama_kelas: namaKelas,
      students: parsePbdPipeList_(muridStr),
    };
  }
  return map;
}

function getKelasMuridMapAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const map = buildKelasMuridMapFromSheet_(targetSesi);
  try {
    const json = JSON.stringify(map);
    const kelasCacheKey = getPbdKelasMuridCacheKey_(targetSesi);
    if (isPbdCacheSizeSafe_(json)) {
      CacheService.getScriptCache().put(kelasCacheKey, json, PBD_KELAS_CACHE_TTL_SECONDS);
    } else {
      CacheService.getScriptCache().remove(kelasCacheKey);
    }
  } catch (e) {
    Logger.log(`getKelasMuridMapAsOwner_ amaran cache: ${e}`);
  }
  return { sesi: targetSesi, classStudentsMap: map };
}

function getKelasMuridMapForPbd_(sesi, forceRefresh = false) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cacheKey = getPbdKelasMuridCacheKey_(targetSesi);

  if (!forceRefresh) {
    try {
      const cached = CacheService.getScriptCache().get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch (e) {
      Logger.log(`getKelasMuridMapForPbd_ amaran cache: ${e}`);
    }
  }

  try {
    const directMap = buildKelasMuridMapFromSheet_(targetSesi);
    if (Object.keys(directMap).length > 0) {
      try {
        const directJson = JSON.stringify(directMap);
        if (isPbdCacheSizeSafe_(directJson)) {
          CacheService.getScriptCache().put(cacheKey, directJson, PBD_KELAS_CACHE_TTL_SECONDS);
        } else {
          CacheService.getScriptCache().remove(cacheKey);
        }
      } catch (cErr) {
        Logger.log(`getKelasMuridMapForPbd_ amaran cache terus: ${cErr}`);
      }
      return directMap;
    }
  } catch (directErr) {
    Logger.log(`getKelasMuridMapForPbd_ bacaan terus beralih kepada Owner Relay: ${directErr}`);
  }

  if (typeof apiRelayOwnerOperation === 'function') {
    try {
      const relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'GET_KELAS_MURID_MAP_FOR_PBD',
          payload: { sesi: targetSesi },
        }),
      );
      if (relayRes?.success && relayRes.data?.classStudentsMap) {
        return relayRes.data.classStudentsMap;
      }
    } catch (relayErr) {
      Logger.log(`getKelasMuridMapForPbd_ amaran relay: ${relayErr}`);
    }
  }

  return {};
}

function getTeacherJadualSubjectsAndClasses_(email, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const subjectsSet = new Set();
  const classesSet = new Set();
  const schedulePairs = [];
  try {
    const sheetJ = getTeacherSheetJadual(email, targetSesi);
    if (sheetJ && sheetJ.getLastRow() > 1) {
      const rows = sheetJ.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const mata_pelajaran = String(r[6] ?? '').trim();
        const kelas = String(r[7] ?? '').trim();
        const hari = String(r[5] ?? '').trim();
        const masa = String(r[8] ?? '').trim();
        const tarikh_mula = normalizeRphDateToYMD_(r[3]);
        const tarikh_akhir = normalizeRphDateToYMD_(r[4]);
        if (mata_pelajaran) subjectsSet.add(mata_pelajaran);
        if (kelas) classesSet.add(kelas);
        if (mata_pelajaran && kelas) {
          schedulePairs.push({
            hari,
            mata_pelajaran,
            kelas,
            masa,
            tarikh_mula,
            tarikh_akhir,
          });
        }
      }
    }
  } catch (e) {
    Logger.log(`getTeacherJadualSubjectsAndClasses_ amaran: ${e}`);
  }

  const subjects = Array.from(subjectsSet).sort((a, b) => a.localeCompare(b, 'ms', { sensitivity: 'base' }));
  const classes = Array.from(classesSet).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
  );
  return { subjects, classes, schedulePairs };
}

function updateRphMarkdownPbdSection_(rphMarkdown, summaryToken, removeOnly = false, pbdId = '') {
  const md = String(rphMarkdown ?? '');
  if (!md) return md;
  const cleanPbdId = String(pbdId ?? '').trim();
  const lines = md.split('\n');
  const out = [];
  let inPbdSection = false;
  let replacedInPbd = false;
  let hasPbdHeader = false;

  lines.forEach(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith('## ')) {
      if (inPbdSection && !removeOnly && !replacedInPbd && summaryToken) {
        out.push(`- ${summaryToken}`);
        replacedInPbd = true;
      }
      const headerBody = trimmed.substring(3).trim();
      if (/\[PBD\]\s*$/i.test(headerBody)) {
        inPbdSection = true;
        hasPbdHeader = true;
        out.push(line);
        return;
      }
      inPbdSection = false;
    }

    if (inPbdSection && trimmed.startsWith('- ')) {
      const val = trimmed.substring(2).trim();
      const isToken = PBD_TOKEN_PATTERN.test(val);
      const matchesTarget = cleanPbdId ? val.startsWith(`${cleanPbdId}|`) : isToken;
      if (isToken && (!removeOnly || matchesTarget)) {
        if (!removeOnly && !replacedInPbd && summaryToken) {
          out.push(`- ${summaryToken}`);
          replacedInPbd = true;
        }
        return;
      }
    }

    out.push(line);
  });

  if (inPbdSection && !removeOnly && !replacedInPbd && summaryToken) {
    out.push(`- ${summaryToken}`);
  }

  return hasPbdHeader ? out.join('\n') : md;
}

function extractRphSprSectionFromMarkdown_(rphMarkdown) {
  const md = String(rphMarkdown ?? '');
  const emptyResult = {
    hasSpr: false,
    sprItems: [],
    sprByTp: { 1: '', 2: '', 3: '', 4: '', 5: '', 6: '' },
    sprRawText: '',
  };
  if (!md) return emptyResult;

  const lines = md.split(/\r?\n/);
  let inSpr = false;
  const bullets = [];
  let current = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith('## ')) {
      if (inSpr) {
        if (current) {
          bullets.push(current.trim());
          current = '';
        }
        break;
      }
      const headerBody = trimmed.substring(3).trim();
      if (/\[SPr\]\s*$/i.test(headerBody)) {
        inSpr = true;
      }
      continue;
    }

    if (!inSpr) continue;
    if (/^[-*•]\s+/.test(trimmed)) {
      if (current) bullets.push(current.trim());
      current = trimmed.replace(/^[-*•]\s+/, '').trim();
    } else if (trimmed) {
      current = current ? `${current}\n${trimmed}` : trimmed;
    }
  }
  if (inSpr && current) {
    bullets.push(current.trim());
  }

  if (bullets.length === 0) return emptyResult;

  const sprByTp = { 1: '', 2: '', 3: '', 4: '', 5: '', 6: '' };
  const sprItems = [];
  const rawLines = [];

  bullets.forEach(rawBullet => {
    const entry = String(rawBullet ?? '').trim();
    if (!entry) return;
    // Sokong satu bullet yang mengandungi banyak baris TP (cth. salin-tampal)
    const subLines = entry.split(/\r?\n/);
    subLines.forEach(rawSub => {
      const sl = String(rawSub ?? '')
        .replace(/^[-*•]\s*/, '')
        .trim();
      if (!sl) return;
      rawLines.push(sl);
      const m = sl.match(/\bTP\s*([1-6])\b/i);
      if (m) {
        const tpNum = parseInt(m[1], 10);
        const cleanBody = sl.replace(new RegExp(`^[-*•]?\\s*TP\\s*${tpNum}\\s*[:\\-–]?\\s*`, 'i'), '').trim() || sl;
        sprItems.push({ tp: tpNum, text: sl });
        sprByTp[tpNum] = sprByTp[tpNum] ? `${sprByTp[tpNum]}\n${cleanBody}` : cleanBody;
      }
    });
  });

  return {
    hasSpr: sprItems.length > 0,
    sprItems,
    sprByTp,
    sprRawText: rawLines.join('\n'),
  };
}

function apiCheckRphForPbdCreate(tarikh, mataPelajaran, kelas, sesi) {
  try {
    const auth = requireActivePbdUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const targetDate = normalizeRphDateToYMD_(tarikh);
    const targetMp = normalizeRphString_(mataPelajaran);
    const targetKelas = normalizeRphString_(kelas);

    if (!targetDate || !targetMp || !targetKelas) {
      return { success: true, sesi: targetSesi, found: false, rphCount: 0 };
    }

    const sheetRph = getTeacherSheetRPH(auth.email, targetSesi);
    if (!sheetRph || sheetRph.getLastRow() <= 1) {
      return { success: true, sesi: targetSesi, found: false, rphCount: 0 };
    }

    const data = sheetRph.getDataRange().getValues();
    const matches = [];
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const rEmail = String(row[2] ?? '')
        .trim()
        .toLowerCase();
      if (rEmail && rEmail !== auth.email) continue;
      const rDate = normalizeRphDateToYMD_(row[3]);
      const rMp = normalizeRphString_(row[4]);
      const rKelas = normalizeRphString_(row[5]);
      if (rDate === targetDate && rMp === targetMp && rKelas === targetKelas) {
        const rphId = String(row[0] ?? '').trim();
        const colO = String(row[14] ?? '').trim();
        const linkedPbdId = colO ? colO.split('|')[0].trim() : '';
        const sprMeta = extractRphSprSectionFromMarkdown_(row[8]);
        matches.push({
          rphId,
          masa: String(row[6] ?? '').trim(),
          colO,
          linkedPbdId,
          sprMeta,
        });
      }
    }

    if (matches.length === 0) {
      return { success: true, sesi: targetSesi, found: false, rphCount: 0 };
    }

    // Utamakan RPH yang sudah ada pautan PBD, kemudian yang ada [SPr]
    const chosen = matches.find(m => Boolean(m.linkedPbdId)) || matches.find(m => m.sprMeta?.hasSpr) || matches[0];

    let linkedPbdExists = false;
    let linkedPbdRecord = null;
    if (chosen.linkedPbdId) {
      const pbdList = getTeacherPbdRecordsCached_(auth.email, targetSesi);
      const foundRec = pbdList.find(rec => String(rec?.id ?? '').trim() === chosen.linkedPbdId) || null;
      if (foundRec) {
        linkedPbdExists = true;
        linkedPbdRecord = foundRec;
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      found: true,
      rphCount: matches.length,
      rphId: chosen.rphId,
      masa: chosen.masa,
      hasSpr: chosen.sprMeta.hasSpr,
      sprItems: chosen.sprMeta.sprItems,
      sprByTp: chosen.sprMeta.sprByTp,
      sprRawText: chosen.sprMeta.sprRawText,
      hasLinkedPbd: Boolean(chosen.linkedPbdId),
      linkedPbdId: chosen.linkedPbdId,
      linkedPbdSummaryToken: chosen.colO,
      linkedPbdExists,
      linkedPbdRecord,
    };
  } catch (e) {
    return {
      success: false,
      message: e?.message || String(e),
    };
  }
}

function syncPbdLinkToTeacherRphSheet_(email, sesi, opts) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cleanEmail = String(email ?? '')
    .trim()
    .toLowerCase();
  const clearMode = Boolean(opts?.clear);
  const rawTargetRphId = String(opts?.rphId ?? '').trim();
  const isStandalone =
    !clearMode &&
    (String(opts?.linkMode ?? '')
      .trim()
      .toUpperCase() === 'TAMBAHAN' ||
      rawTargetRphId.toUpperCase() === 'TAMBAHAN');

  if (isStandalone) {
    return { linkedRphId: '', isStandalone: true };
  }

  const sheetRph = getTeacherSheetRPH(cleanEmail, targetSesi);
  if (!sheetRph || sheetRph.getLastRow() <= 1) return { linkedRphId: '' };

  const data = sheetRph.getDataRange().getValues();
  const targetRphId = rawTargetRphId;
  const targetDate = normalizeRphDateToYMD_(opts?.tarikh);
  const targetMp = normalizeRphString_(opts?.mata_pelajaran);
  const targetKelas = normalizeRphString_(opts?.kelas);
  const pbdId = String(opts?.pbdId ?? '').trim();
  const summaryToken = String(opts?.summaryToken ?? '').trim();

  const matchedRows = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const rowId = String(row[0] ?? '').trim();
    const rowEmail = String(row[2] ?? '')
      .trim()
      .toLowerCase();
    if (rowEmail && rowEmail !== cleanEmail) continue;

    if (clearMode && pbdId) {
      const curPbdCol = String(row[14] ?? '').trim();
      if (curPbdCol === pbdId || curPbdCol.startsWith(`${pbdId}|`)) {
        matchedRows.push(i + 1);
      }
      continue;
    }

    if (targetRphId && rowId === targetRphId) {
      matchedRows.push(i + 1);
      break;
    }
  }

  if (!clearMode && matchedRows.length === 0 && targetDate && targetMp && targetKelas) {
    for (let j = 1; j < data.length; j++) {
      const r = data[j];
      const rEmail = String(r[2] ?? '')
        .trim()
        .toLowerCase();
      if (rEmail && rEmail !== cleanEmail) continue;
      const rDate = normalizeRphDateToYMD_(r[3]);
      const rMp = normalizeRphString_(r[4]);
      const rKelas = normalizeRphString_(r[5]);
      if (rDate === targetDate && rMp === targetMp && rKelas === targetKelas) {
        matchedRows.push(j + 1);
        break;
      }
    }
  }

  if (matchedRows.length === 0) {
    return { linkedRphId: '' };
  }

  // Sekat tulis ganti jika RPH ini sudah dipautkan kepada rekod PBD yang berbeza
  if (!clearMode && pbdId) {
    const candidateRow = data[matchedRows[0] - 1];
    const existingColO = String(candidateRow[14] ?? '').trim();
    const existingPbdId = existingColO ? existingColO.split('|')[0].trim() : '';
    if (existingPbdId && existingPbdId !== pbdId) {
      return {
        linkedRphId: '',
        skippedOverwrite: true,
        existingPbdId,
      };
    }
  }

  if (sheetRph.getMaxColumns() < 15) {
    sheetRph.insertColumnsAfter(sheetRph.getMaxColumns(), 15 - sheetRph.getMaxColumns());
  }

  const allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
  let linkedId = '';

  matchedRows.forEach(rowNum => {
    const rowArr = data[rowNum - 1].slice();
    if (!linkedId) linkedId = String(rowArr[0] ?? '').trim();

    const newPbdColVal = clearMode ? '' : summaryToken;
    const updatedMarkdown = updateRphMarkdownPbdSection_(rowArr[8], summaryToken, clearMode, pbdId);

    sheetRph.getRange(rowNum, 9).setValue(updatedMarkdown);
    sheetRph.getRange(rowNum, 15).setValue(newPbdColVal);

    const rDateStr = normalizeRphDateToYMD_(rowArr[3]);
    if (rDateStr) {
      const matchedWeek = allWeeks.find(
        wk => wk.startDate && wk.endDate && rDateStr >= wk.startDate && rDateStr <= wk.endDate,
      );
      if (matchedWeek) {
        invalidateCachedWeeklyRPH(cleanEmail, matchedWeek.value, targetSesi);
      }
    }
  });

  SpreadsheetApp.flush();
  return { linkedRphId: linkedId };
}

function apiGetPbdBootstrap(sesi) {
  try {
    const auth = requireActivePbdUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const records = userPbdCacheWarmFromSheet_(auth.email, targetSesi);
    const pendingMap = getPbdPendingSyncSet_(targetSesi);
    const classStudentsMap = getKelasMuridMapForPbd_(targetSesi, false);
    const studentEmailMap =
      typeof getStudentEmailMapForSession_ === 'function' ?
        getStudentEmailMapForSession_(targetSesi, false)
      : { byMykad: {}, byComposite: {} };
    const jadualMeta = getTeacherJadualSubjectsAndClasses_(auth.email, targetSesi);
    const weeks = processCalendarWeeks(false, true, targetSesi) || [];
    const subjectConfig = typeof getCachedMataPelajaranMap === 'function' ? getCachedMataPelajaranMap(true) : {};
    const tidakTerlibatPrefsMap =
      typeof getAllTeacherTidakTerlibatPrefsForSesi_ === 'function' ?
        getAllTeacherTidakTerlibatPrefsForSesi_(targetSesi)
      : {};

    return {
      success: true,
      sesi: targetSesi,
      isArchived: isSessionArchived_(targetSesi),
      records,
      pendingSyncIds: Object.keys(pendingMap),
      classStudentsMap,
      studentEmailMap,
      teacherSubjects: jadualMeta.subjects,
      teacherClasses: jadualMeta.classes,
      teacherSchedulePairs: jadualMeta.schedulePairs || [],
      weeks,
      subjectConfig: subjectConfig || {},
      tidakTerlibatPrefsMap,
    };
  } catch (e) {
    return {
      success: false,
      message: e?.message || String(e),
    };
  }
}

function apiGetPbdById(pbdId, sesi) {
  try {
    const auth = requireActivePbdUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const cleanId = String(pbdId ?? '').trim();
    if (!cleanId) {
      return { success: false, message: 'ID rekod PBD tidak dibekalkan.' };
    }

    const records = getTeacherPbdRecordsCached_(auth.email, targetSesi);
    let found = records.find(r => r.id === cleanId) || null;

    if (!found) {
      const fresh = userPbdCacheWarmFromSheet_(auth.email, targetSesi);
      found = fresh.find(r => r.id === cleanId) || null;
    }

    if (!found) {
      return { success: false, message: 'Rekod PBD tidak dijumpai bagi akaun anda.' };
    }

    const classMap = getKelasMuridMapForPbd_(targetSesi, false);
    const clsKey = String(found.kelas ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
    const students = classMap[clsKey]?.students || [];

    return {
      success: true,
      sesi: targetSesi,
      isArchived: isSessionArchived_(targetSesi),
      record: found,
      students,
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}

function apiGetClassStudentsForPbd(className, sesi) {
  try {
    requireActivePbdUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const cleanClass = String(className ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanClass) {
      return { success: true, sesi: targetSesi, className: '', students: [] };
    }

    const classMap = getKelasMuridMapForPbd_(targetSesi, false);
    const clsKey = cleanClass.toUpperCase();
    const entry = classMap[clsKey] || null;
    return {
      success: true,
      sesi: targetSesi,
      className: entry ? entry.nama_kelas : cleanClass,
      students: entry ? entry.students : [],
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e), students: [] };
  }
}

function apiSavePbdRecord(payloadJson, sesi) {
  const lock = LockService.getUserLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    Logger.log(`apiSavePbdRecord amaran kunci: ${lockErr}`);
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    const auth = requireActivePbdUser_();
    const targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    const tarikh = normalizeRphDateToYMD_(payload.tarikh);
    const mp = String(payload.mata_pelajaran ?? '').trim();
    const kelas = String(payload.kelas ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const spItems = parseStandardPrestasiField_(payload.standard_prestasi);

    if (!tarikh || !mp || !kelas) {
      return { success: false, message: 'Tarikh, Mata Pelajaran, dan Kelas wajib diisi.' };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tarikh)) {
      return { success: false, message: 'Format tarikh tidak sah. Gunakan format YYYY-MM-DD.' };
    }
    if (spItems.length === 0) {
      return { success: false, message: 'Sekurang-kurangnya satu butiran Standard Prestasi (TP1–TP6) diperlukan.' };
    }

    const sheet = getTeacherSheetPBD(auth.email, targetSesi);
    if (!sheet) {
      return { success: false, message: `Sheet PBD peribadi guru tidak dapat diakses bagi sesi ${targetSesi}.` };
    }

    const data = sheet.getDataRange().getValues();
    const reqId = String(payload.id ?? '').trim();
    let matchedRowNum = -1;
    let existingRowIdRph = '';

    if (reqId) {
      for (let i = 1; i < data.length; i++) {
        const rId = String(data[i][0] ?? '').trim();
        const rEmail = String(data[i][1] ?? '')
          .trim()
          .toLowerCase();
        if (rId === reqId) {
          if (rEmail && rEmail !== auth.email) {
            return { success: false, message: 'Akses ditolak. Rekod PBD ini milik pengguna lain.' };
          }
          matchedRowNum = i + 1;
          existingRowIdRph = String(data[i][13] ?? '').trim();
          break;
        }
      }
    }

    const reqLinkMode = String(payload.linkMode ?? '')
      .trim()
      .toUpperCase();
    const reqRphId = String(payload.rphId || payload.id_rph || '').trim();
    const isStandalone =
      reqLinkMode === 'TAMBAHAN' ||
      reqRphId.toUpperCase() === 'TAMBAHAN' ||
      (!reqRphId && existingRowIdRph.toUpperCase() === 'TAMBAHAN');
    const initialIdRph = isStandalone ? 'TAMBAHAN' : reqRphId || existingRowIdRph || '';

    const finalId = reqId || Utilities.getUuid();
    const tpArrays = {};
    const assignedLower = new Set();
    // Deduplikasi merentas TP1..TP6 supaya seorang murid tidak tersimpan dalam berbilang tahap
    for (let tp = 1; tp <= 6; tp++) {
      const k = `TP${tp}`;
      const list = parsePbdPipeList_(payload[k]).filter(stu => {
        const lower = stu.toLowerCase();
        if (assignedLower.has(lower)) return false;
        assignedLower.add(lower);
        return true;
      });
      tpArrays[k] = list;
    }
    const rawTtArr = parsePbdPipeList_(payload.tidak_terlibat);
    const tidakTerlibatArray = rawTtArr.filter(stu => !assignedLower.has(stu.toLowerCase()));
    const assignedOrTtLower = new Set(assignedLower);
    tidakTerlibatArray.forEach(stu => assignedOrTtLower.add(stu.toLowerCase()));
    const rawTdArr = parsePbdPipeList_(payload.TD);
    const tdArray = rawTdArr.filter(stu => !assignedOrTtLower.has(stu.toLowerCase()));

    if (typeof ensurePbdSheetHeaders_ === 'function') {
      ensurePbdSheetHeaders_(sheet);
    }

    const rowData = [
      finalId,
      auth.email,
      tarikh,
      escapeSheetValue(mp),
      escapeSheetValue(kelas),
      serializeStandardPrestasiField_(spItems),
      escapeSheetValue(joinPbdPipeList_(tpArrays.TP1)),
      escapeSheetValue(joinPbdPipeList_(tpArrays.TP2)),
      escapeSheetValue(joinPbdPipeList_(tpArrays.TP3)),
      escapeSheetValue(joinPbdPipeList_(tpArrays.TP4)),
      escapeSheetValue(joinPbdPipeList_(tpArrays.TP5)),
      escapeSheetValue(joinPbdPipeList_(tpArrays.TP6)),
      escapeSheetValue(joinPbdPipeList_(tdArray)),
      escapeSheetValue(initialIdRph),
      escapeSheetValue(joinPbdPipeList_(tidakTerlibatArray)),
    ];

    const isExistingRecord = matchedRowNum > 0;
    if (isExistingRecord) {
      sheet.getRange(matchedRowNum, 1, 1, rowData.length).setValues([rowData]);
    } else {
      const targetRowNum = Math.max(sheet.getLastRow() + 1, data.length + 1, 2);
      if (targetRowNum > sheet.getMaxRows()) {
        sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(10, targetRowNum - sheet.getMaxRows()));
      }
      sheet.getRange(targetRowNum, 1, 1, rowData.length).setValues([rowData]);
      matchedRowNum = targetRowNum;
    }

    SpreadsheetApp.flush();

    const savedRecord = mapPbdRowToObject_(rowData, matchedRowNum);
    const { summaryToken } = savedRecord;

    // Kemas kini pautan pada Lembaran RPH (Lajur O & Lajur I) — kecualikan mod TAMBAHAN & elak tulis ganti
    let linkRes = { linkedRphId: '' };
    if (!isStandalone) {
      try {
        linkRes = syncPbdLinkToTeacherRphSheet_(auth.email, targetSesi, {
          rphId: initialIdRph,
          linkMode: reqLinkMode,
          tarikh,
          mata_pelajaran: mp,
          kelas,
          pbdId: finalId,
          summaryToken,
          clear: false,
        });
      } catch (linkErr) {
        Logger.log(`AMARAN syncPbdLinkToTeacherRphSheet_: ${linkErr}`);
      }
    }

    // Segerakkan lajur N (id_rph) dengan hasil pautan sebenar
    let finalIdRph = initialIdRph;
    if (isStandalone || linkRes?.skippedOverwrite) {
      finalIdRph = 'TAMBAHAN';
    } else if (linkRes?.linkedRphId) {
      finalIdRph = linkRes.linkedRphId;
    }
    if (finalIdRph !== initialIdRph) {
      sheet.getRange(matchedRowNum, 14).setValue(escapeSheetValue(finalIdRph));
      rowData[13] = finalIdRph;
      savedRecord.id_rph = finalIdRph;
      savedRecord.rphId = finalIdRph;
      SpreadsheetApp.flush();
    }

    // Simpan memori kongsi tidak_terlibat mengikut (sesi + mata_pelajaran + kelas); abaikan Jadual Ganti
    // Elak memadam memori TT sedia ada jika guru menyunting rekod lama tanpa menyentuh senarai TT
    const shouldUpdateTtPref =
      payload.updateTtPref === true ||
      (payload.updateTtPref !== false && (!isExistingRecord || tidakTerlibatArray.length > 0));
    if (shouldUpdateTtPref && typeof saveTeacherTidakTerlibatPref_ === 'function') {
      saveTeacherTidakTerlibatPref_(targetSesi, mp, kelas, tidakTerlibatArray);
    }

    // Tandakan sebagai belum segerak & segarkan UserCache PBD
    const pendingMap = getPbdPendingSyncSet_(targetSesi);
    pendingMap[finalId] = true;
    const pendingSyncIds = savePbdPendingSyncSet_(targetSesi, pendingMap);
    userPbdCacheWarmFromSheet_(auth.email, targetSesi);

    let saveMsg = 'Rekod PBD berjaya disimpan.';
    if (linkRes?.skippedOverwrite) {
      saveMsg =
        'Entri RPH sudah mempunyai rekod PBD lain; rekod ini disimpan secara selamat sebagai Rekod Tambahan (tidak dipautkan).';
    } else if (isStandalone) {
      saveMsg = 'Rekod PBD Tambahan (tidak dipautkan ke RPH) berjaya disimpan.';
    } else if (finalIdRph && finalIdRph !== 'TAMBAHAN') {
      saveMsg = 'Rekod PBD berjaya disimpan dan dipautkan ke entri RPH.';
    }

    return {
      success: true,
      sesi: targetSesi,
      record: savedRecord,
      summaryToken,
      linkedRphId: finalIdRph === 'TAMBAHAN' ? '' : finalIdRph || '',
      skippedOverwrite: Boolean(linkRes?.skippedOverwrite),
      pendingSyncIds,
      message: saveMsg,
    };
  } catch (e) {
    return {
      success: false,
      message: `Gagal menyimpan rekod PBD: ${e?.message || String(e)}`,
    };
  } finally {
    lock.releaseLock();
  }
}

function apiDeletePbdRecord(pbdId, optionsJson, sesi) {
  const lock = LockService.getUserLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    Logger.log(`apiDeletePbdRecord amaran kunci: ${lockErr}`);
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    const auth = requireActivePbdUser_();
    const targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    const cleanId = String(pbdId ?? '').trim();
    if (!cleanId) {
      return { success: false, message: 'ID rekod PBD diperlukan.' };
    }

    const sheet = getTeacherSheetPBD(auth.email, targetSesi);
    if (!sheet) {
      return { success: false, message: 'Sheet PBD peribadi guru tidak dijumpai.' };
    }

    const data = sheet.getDataRange().getValues();
    let deletedRow = false;
    for (let i = data.length - 1; i >= 1; i--) {
      const rId = String(data[i][0] ?? '').trim();
      const rEmail = String(data[i][1] ?? '')
        .trim()
        .toLowerCase();
      if (rId === cleanId) {
        if (rEmail && rEmail !== auth.email) {
          return { success: false, message: 'Akses ditolak. Rekod PBD ini milik pengguna lain.' };
        }
        sheet.deleteRow(i + 1);
        deletedRow = true;
      }
    }

    SpreadsheetApp.flush();

    try {
      syncPbdLinkToTeacherRphSheet_(auth.email, targetSesi, {
        pbdId: cleanId,
        clear: true,
      });
    } catch (linkErr) {
      Logger.log(`AMARAN pengosongan RPH apiDeletePbdRecord: ${linkErr}`);
    }

    const pendingMap = getPbdPendingSyncSet_(targetSesi);
    delete pendingMap[cleanId];
    const pendingSyncIds = savePbdPendingSyncSet_(targetSesi, pendingMap);
    userPbdCacheWarmFromSheet_(auth.email, targetSesi);

    // Jadualkan pemadaman pada Sheet Sesi dan semak keputusan queue
    const queueRes = queuePbdDelete(auth.email, cleanId, targetSesi);
    const queueFailed = !queueRes?.success;
    const message =
      queueFailed ?
        `Rekod PBD telah dipadam daripada Sheet Persendirian, tetapi gagal menjadualkan pemadaman Sheet Sesi: ${queueRes?.message || 'Ralat baris gilir.'}`
      : 'Rekod PBD berjaya dipadam dan dijadualkan untuk segerak pemadaman.';

    return {
      success: true,
      sesi: targetSesi,
      deleted: deletedRow,
      queueFailed,
      pendingSyncIds,
      message,
    };
  } catch (e) {
    return {
      success: false,
      message: `Gagal memadam rekod PBD: ${e?.message || String(e)}`,
    };
  } finally {
    lock.releaseLock();
  }
}

function apiSyncPbdBulk(payloadJson, sesi) {
  try {
    const auth = requireActivePbdUser_();
    const targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    const scope = String(payload.scope || 'pending')
      .trim()
      .toLowerCase();
    const records = readAllTeacherPbdRecordsFromSheet_(auth.email, targetSesi);
    if (records.length === 0) {
      return { success: true, sesi: targetSesi, count: 0, message: 'Tiada rekod PBD untuk dihantar.' };
    }

    const pendingMap = getPbdPendingSyncSet_(targetSesi);
    const matchedIds = [];

    if (scope === 'ids' && Array.isArray(payload.ids)) {
      const reqSet = new Set(payload.ids.map(id => String(id ?? '').trim()).filter(Boolean));
      records.forEach(rec => {
        if (reqSet.has(rec.id)) matchedIds.push(rec.id);
      });
    } else if (scope === 'pending') {
      const pendingKeys = Object.keys(pendingMap).filter(k => Boolean(pendingMap[k]));
      if (pendingKeys.length > 0) {
        records.forEach(rec => {
          if (pendingMap[rec.id]) matchedIds.push(rec.id);
        });
      } else {
        // Jika pending map kosong (cth. cache tamat), segerak semua rekod milik guru
        records.forEach(rec => {
          matchedIds.push(rec.id);
        });
      }
    } else if (scope === 'week') {
      const startDate = normalizeRphDateToYMD_(payload.startDate);
      const endDate = normalizeRphDateToYMD_(payload.endDate);
      if (startDate || endDate) {
        records.forEach(rec => {
          if (rec.tarikh && (!startDate || rec.tarikh >= startDate) && (!endDate || rec.tarikh <= endDate)) {
            matchedIds.push(rec.id);
          }
        });
      }
    } else if (scope === 'subject') {
      const targetMp = normalizeRphString_(payload.mata_pelajaran);
      if (targetMp) {
        records.forEach(rec => {
          if (normalizeRphString_(rec.mata_pelajaran) === targetMp) {
            matchedIds.push(rec.id);
          }
        });
      }
    } else if (scope === 'class') {
      const targetKelas = normalizeRphString_(payload.kelas);
      if (targetKelas) {
        records.forEach(rec => {
          if (normalizeRphString_(rec.kelas) === targetKelas) {
            matchedIds.push(rec.id);
          }
        });
      }
    } else {
      records.forEach(rec => {
        matchedIds.push(rec.id);
      });
    }

    if (matchedIds.length === 0) {
      return {
        success: true,
        sesi: targetSesi,
        count: 0,
        pendingSyncIds: Object.keys(pendingMap),
        message: 'Tiada rekod PBD yang sepadan dengan pilihan segerak anda.',
      };
    }

    const CHUNK_SIZE = 150;
    const isSyncAll = matchedIds.length === records.length;
    let queueRes = { success: true };
    if (isSyncAll) {
      queueRes = queuePbdSync(
        auth.email,
        {
          scope: 'all',
          ids: [],
        },
        targetSesi,
      );
    } else if (matchedIds.length > CHUNK_SIZE) {
      for (let i = 0; i < matchedIds.length; i += CHUNK_SIZE) {
        const chunkRes = queuePbdSync(
          auth.email,
          {
            scope,
            ids: matchedIds.slice(i, i + CHUNK_SIZE),
          },
          targetSesi,
        );
        if (!chunkRes?.success) {
          queueRes = chunkRes;
          break;
        }
      }
    } else {
      queueRes = queuePbdSync(
        auth.email,
        {
          scope,
          ids: matchedIds,
        },
        targetSesi,
      );
    }

    if (!queueRes?.success) {
      return {
        success: false,
        message: queueRes?.message || 'Gagal menjadualkan penghantaran PBD.',
      };
    }

    matchedIds.forEach(id => {
      delete pendingMap[id];
    });
    const remainingPending = savePbdPendingSyncSet_(targetSesi, pendingMap);

    return {
      success: true,
      sesi: targetSesi,
      count: matchedIds.length,
      queueKey: queueRes.queueKey,
      pendingSyncIds: remainingPending,
      message: `${matchedIds.length} rekod PBD berjaya dijadualkan untuk penghantaran ke Sheet Sesi ${targetSesi} (diproses automatik oleh sistem setiap 5 minit).`,
    };
  } catch (e) {
    return {
      success: false,
      message: `Ralat segerak PBD: ${e?.message || String(e)}`,
    };
  }
}
