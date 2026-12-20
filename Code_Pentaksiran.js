/**
 * Kod Pelayan untuk Modul Pentaksiran Bilik Darjah (RPH_Pentaksiran.html)
 * Menguruskan CRUD rekod PBD peribadi guru, pautan ke tabsheet RPH (Lajur O & Lajur I),
 * bacaan senarai murid dari KelasMurid, serta penghantaran pukal QUEUE_PBD_ ke Sheet Sesi.
 */

var PBD_CACHE_PREFIX = 'PBD_LIST_';
var PBD_PENDING_CACHE_PREFIX = 'PBD_PENDING_SYNC_';
var PBD_KELAS_MURID_CACHE_PREFIX = 'KELAS_MURID_MAP_';
var PBD_CACHE_TTL_SECONDS = 21600; // 6 jam
var PBD_KELAS_CACHE_TTL_SECONDS = 900; // 15 minit

function getPbdListCacheKey_(sesi) {
  return PBD_CACHE_PREFIX + getActiveSesiForUser_(sesi);
}

function getPbdPendingSyncCacheKey_(sesi) {
  return PBD_PENDING_CACHE_PREFIX + getActiveSesiForUser_(sesi);
}

function getPbdKelasMuridCacheKey_(sesi) {
  return PBD_KELAS_MURID_CACHE_PREFIX + resolveValidSesi_(sesi || getActiveSesiForUser_());
}

function requireActivePbdUser_() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo || !userInfo.authorized || !userInfo.aktif) {
    throw new Error('Akses ditolak. Hanya pengguna aktif dibenarkan mengakses modul Pentaksiran Bilik Darjah.');
  }
  var email = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error('Emel pengguna tidak dapat dikenal pasti.');
  }
  return { userInfo: userInfo, email: email };
}

function parsePbdPipeList_(val) {
  var raw = String(val || '').trim();
  if (!raw) return [];
  var parts = raw.split('|');
  var seen = {};
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var item = String(parts[i] || '').replace(/\s+/g, ' ').trim();
    if (!item) continue;
    var key = item.toLowerCase();
    if (!seen[key]) {
      seen[key] = true;
      out.push(item);
    }
  }
  return out;
}

function joinPbdPipeList_(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  var seen = {};
  var clean = [];
  for (var i = 0; i < arr.length; i++) {
    var item = String(arr[i] || '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
    if (!item) continue;
    var key = item.toLowerCase();
    if (!seen[key]) {
      seen[key] = true;
      clean.push(item);
    }
  }
  return clean.join('|');
}

function parseStandardPrestasiField_(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map(function (item) {
        if (!item || typeof item !== 'object') return null;
        var tpNum = parseInt(item.tp, 10);
        var txt = String(item.text || '').trim();
        if (isNaN(tpNum) || tpNum < 1 || tpNum > 6 || !txt) return null;
        return { tp: tpNum, text: txt };
      })
      .filter(Boolean);
  }

  var str = String(raw || '').trim();
  if (!str) return [];

  if (str.charAt(0) === '[') {
    try {
      var parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return parseStandardPrestasiField_(parsed);
      }
    } catch (e) { }
  }

  // Fallback jika input masih berbentuk teks/markdown baris demi baris
  var lines = str.split(/\r?\n/);
  var items = [];
  for (var i = 0; i < lines.length; i++) {
    var line = String(lines[i] || '').replace(/^[-*•]\s*/, '').trim();
    if (!line) continue;
    var m = line.match(/\bTP\s*([1-6])\b/i);
    if (m) {
      items.push({ tp: parseInt(m[1], 10), text: line });
    }
  }
  return items;
}

function serializeStandardPrestasiField_(raw) {
  var items = parseStandardPrestasiField_(raw);
  return JSON.stringify(items);
}

function buildPbdSummaryToken_(id, rec) {
  var cleanId = String(id || '').trim();
  if (!cleanId) return '';
  var counts = [];
  for (var tp = 1; tp <= 6; tp++) {
    var key = 'TP' + tp;
    var list = Array.isArray(rec[key]) ? rec[key] : parsePbdPipeList_(rec[key]);
    counts.push(list.length);
  }
  return cleanId + '|' + counts.join('|');
}

function mapPbdRowToObject_(row, rowNumber) {
  var id = String(row[0] || '').trim();
  var email = String(row[1] || '').trim().toLowerCase();
  var tarikh = normalizeRphDateToYMD_(row[2]);
  var mp = String(row[3] || '').trim();
  var kelas = String(row[4] || '').trim();
  var spItems = parseStandardPrestasiField_(row[5]);
  var tp1 = parsePbdPipeList_(row[6]);
  var tp2 = parsePbdPipeList_(row[7]);
  var tp3 = parsePbdPipeList_(row[8]);
  var tp4 = parsePbdPipeList_(row[9]);
  var tp5 = parsePbdPipeList_(row[10]);
  var tp6 = parsePbdPipeList_(row[11]);
  var td = parsePbdPipeList_(row[12]);
  var idRph = String(row[13] || '').trim();

  var obj = {
    id: id,
    rowNumber: rowNumber || 0,
    emel_guru: email,
    tarikh: tarikh,
    mata_pelajaran: mp,
    kelas: kelas,
    standard_prestasi: spItems,
    TP1: tp1,
    TP2: tp2,
    TP3: tp3,
    TP4: tp4,
    TP5: tp5,
    TP6: tp6,
    TD: td,
    id_rph: idRph,
    rphId: idRph,
  };
  obj.summaryToken = buildPbdSummaryToken_(id, obj);
  return obj;
}

function getPbdPendingSyncSet_(sesi) {
  try {
    var json = CacheService.getUserCache().get(getPbdPendingSyncCacheKey_(sesi));
    if (json) {
      var arr = JSON.parse(json);
      if (Array.isArray(arr)) {
        var map = {};
        arr.forEach(function (id) {
          var c = String(id || '').trim();
          if (c) map[c] = true;
        });
        return map;
      }
    }
  } catch (e) { }
  return {};
}

function savePbdPendingSyncSet_(sesi, idMap) {
  try {
    var ids = Object.keys(idMap || {}).filter(function (k) {
      return !!idMap[k];
    });
    CacheService.getUserCache().put(getPbdPendingSyncCacheKey_(sesi), JSON.stringify(ids), PBD_CACHE_TTL_SECONDS);
    return ids;
  } catch (e) {
    return [];
  }
}

function readAllTeacherPbdRecordsFromSheet_(email, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var sheet = getTeacherSheetPBD(cleanEmail, targetSesi);
  if (!sheet) return [];

  var values = sheet.getDataRange().getValues();
  if (!values || values.length <= 1) return [];

  var list = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || '').trim();
    var rowEmail = String(row[1] || '').trim().toLowerCase();
    if (!id) continue;
    if (rowEmail && rowEmail !== cleanEmail) continue;
    list.push(mapPbdRowToObject_(row, i + 1));
  }

  list.sort(function (a, b) {
    var dCmp = String(b.tarikh || '').localeCompare(String(a.tarikh || ''));
    if (dCmp !== 0) return dCmp;
    return String(a.mata_pelajaran || '').localeCompare(String(b.mata_pelajaran || ''), 'ms');
  });

  return list;
}

function userPbdCacheWarmFromSheet_(email, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    var cleanEmail = String(email || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) return [];

    var records = readAllTeacherPbdRecordsFromSheet_(cleanEmail, targetSesi);
    var json = JSON.stringify(records);
    if (json.length < 95000) {
      CacheService.getUserCache().put(getPbdListCacheKey_(targetSesi), json, PBD_CACHE_TTL_SECONDS);
    }
    return records;
  } catch (e) {
    Logger.log('WARNING userPbdCacheWarmFromSheet_: ' + e.toString());
    return [];
  }
}

function invalidateUserPbdCache_(email, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    CacheService.getUserCache().remove(getPbdListCacheKey_(targetSesi));
  } catch (e) { }
}

function getTeacherPbdRecordsCached_(email, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  try {
    var cached = CacheService.getUserCache().get(getPbdListCacheKey_(targetSesi));
    if (cached) {
      var parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) { }
  return userPbdCacheWarmFromSheet_(email, targetSesi);
}

function buildKelasMuridMapFromSheet_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var sheetKM = getSheetKelasMurid(targetSesi);
  var map = {};
  if (!sheetKM || sheetKM.getLastRow() <= 1) return map;

  var values = sheetKM.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    var namaKelas = String(values[i][1] || '').replace(/\s+/g, ' ').trim();
    var muridStr = String(values[i][3] || '').trim();
    if (!namaKelas) continue;
    var key = namaKelas.toUpperCase();
    map[key] = {
      nama_kelas: namaKelas,
      students: parsePbdPipeList_(muridStr),
    };
  }
  return map;
}

function getKelasMuridMapAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var map = buildKelasMuridMapFromSheet_(targetSesi);
  try {
    var json = JSON.stringify(map);
    if (json.length < 95000) {
      CacheService.getScriptCache().put(getPbdKelasMuridCacheKey_(targetSesi), json, PBD_KELAS_CACHE_TTL_SECONDS);
    }
  } catch (e) { }
  return { sesi: targetSesi, classStudentsMap: map };
}

function getKelasMuridMapForPbd_(sesi, forceRefresh) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cacheKey = getPbdKelasMuridCacheKey_(targetSesi);

  if (!forceRefresh) {
    try {
      var cached = CacheService.getScriptCache().get(cacheKey);
      if (cached) {
        var parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch (e) { }
  }

  try {
    var directMap = buildKelasMuridMapFromSheet_(targetSesi);
    if (Object.keys(directMap).length > 0) {
      try {
        var directJson = JSON.stringify(directMap);
        if (directJson.length < 95000) {
          CacheService.getScriptCache().put(cacheKey, directJson, PBD_KELAS_CACHE_TTL_SECONDS);
        }
      } catch (cErr) { }
      return directMap;
    }
  } catch (directErr) {
    Logger.log('getKelasMuridMapForPbd_ direct read fallback to Owner Relay: ' + directErr.toString());
  }

  if (typeof apiRelayOwnerOperation === 'function') {
    try {
      var relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'GET_KELAS_MURID_MAP_FOR_PBD',
          payload: { sesi: targetSesi },
        }),
      );
      if (relayRes && relayRes.success && relayRes.data && relayRes.data.classStudentsMap) {
        return relayRes.data.classStudentsMap;
      }
    } catch (relayErr) {
      Logger.log('getKelasMuridMapForPbd_ relay warning: ' + relayErr.toString());
    }
  }

  return {};
}

function getTeacherJadualSubjectsAndClasses_(email, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var subjectsMap = {};
  var classesMap = {};
  var schedulePairs = [];
  try {
    var sheetJ = getTeacherSheetJadual(email, targetSesi);
    if (sheetJ && sheetJ.getLastRow() > 1) {
      var rows = sheetJ.getDataRange().getValues();
      for (var i = 1; i < rows.length; i++) {
        var r = rows[i];
        var subj = String(r[6] || '').trim();
        var cls = String(r[7] || '').trim();
        var hari = String(r[5] || '').trim();
        var masa = String(r[8] || '').trim();
        var tarikhMula = normalizeRphDateToYMD_(r[3]);
        var tarikhAkhir = normalizeRphDateToYMD_(r[4]);
        if (subj) subjectsMap[subj] = true;
        if (cls) classesMap[cls] = true;
        if (subj && cls) {
          schedulePairs.push({
            hari: hari,
            mata_pelajaran: subj,
            kelas: cls,
            masa: masa,
            tarikh_mula: tarikhMula,
            tarikh_akhir: tarikhAkhir,
          });
        }
      }
    }
  } catch (e) { }

  var subjects = Object.keys(subjectsMap).sort(function (a, b) {
    return a.localeCompare(b, 'ms', { sensitivity: 'base' });
  });
  var classes = Object.keys(classesMap).sort(function (a, b) {
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  });
  return { subjects: subjects, classes: classes, schedulePairs: schedulePairs };
}

function updateRphMarkdownPbdSection_(rphMarkdown, summaryToken, removeOnly) {
  var md = String(rphMarkdown || '');
  if (!md) return md;
  var lines = md.split('\n');
  var out = [];
  var inPbdSection = false;
  var replacedInPbd = false;
  var hasPbdHeader = false;

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    var trimmed = line.trim();
    if (trimmed.indexOf('## ') === 0) {
      if (inPbdSection && !removeOnly && !replacedInPbd && summaryToken) {
        out.push('- ' + summaryToken);
        replacedInPbd = true;
      }
      var headerBody = trimmed.substring(3).trim();
      if (/\[PBD\]\s*$/i.test(headerBody)) {
        inPbdSection = true;
        hasPbdHeader = true;
        out.push(line);
        continue;
      } else {
        inPbdSection = false;
      }
    }

    if (inPbdSection && trimmed.indexOf('- ') === 0) {
      var val = trimmed.substring(2).trim();
      if (/^[0-9a-f-]{8,}\|\d+\|\d+\|\d+\|\d+\|\d+\|\d+$/i.test(val) || !replacedInPbd) {
        if (!removeOnly && !replacedInPbd && summaryToken) {
          out.push('- ' + summaryToken);
          replacedInPbd = true;
        }
        continue;
      }
    }

    out.push(line);
  }

  if (inPbdSection && !removeOnly && !replacedInPbd && summaryToken) {
    out.push('- ' + summaryToken);
  }

  if (!hasPbdHeader) {
    return md;
  }
  return out.join('\n');
}

function extractRphSprSectionFromMarkdown_(rphMarkdown) {
  var md = String(rphMarkdown || '');
  var emptyResult = {
    hasSpr: false,
    sprItems: [],
    sprByTp: { 1: '', 2: '', 3: '', 4: '', 5: '', 6: '' },
    sprRawText: '',
  };
  if (!md) return emptyResult;

  var lines = md.split(/\r?\n/);
  var inSpr = false;
  var bullets = [];
  var current = '';

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    var trimmed = line.trim();
    if (trimmed.indexOf('## ') === 0) {
      if (inSpr) {
        if (current) {
          bullets.push(current.trim());
          current = '';
        }
        break;
      }
      var headerBody = trimmed.substring(3).trim();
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
      current = current ? current + '\n' + trimmed : trimmed;
    }
  }
  if (inSpr && current) {
    bullets.push(current.trim());
  }

  if (bullets.length === 0) return emptyResult;

  var sprByTp = { 1: '', 2: '', 3: '', 4: '', 5: '', 6: '' };
  var sprItems = [];
  var rawLines = [];

  for (var b = 0; b < bullets.length; b++) {
    var entry = String(bullets[b] || '').trim();
    if (!entry) continue;
    // Sokong satu bullet yang mengandungi banyak baris TP (cth. salin-tampal)
    var subLines = entry.split(/\r?\n/);
    for (var s = 0; s < subLines.length; s++) {
      var sl = String(subLines[s] || '').replace(/^[-*•]\s*/, '').trim();
      if (!sl) continue;
      rawLines.push(sl);
      var m = sl.match(/\bTP\s*([1-6])\b/i);
      if (m) {
        var tpNum = parseInt(m[1], 10);
        var cleanBody = sl.replace(new RegExp('^[-*•]?\\s*TP\\s*' + tpNum + '\\s*[:\\-–]?\\s*', 'i'), '').trim() || sl;
        sprItems.push({ tp: tpNum, text: sl });
        sprByTp[tpNum] = sprByTp[tpNum] ? sprByTp[tpNum] + '\n' + cleanBody : cleanBody;
      }
    }
  }

  return {
    hasSpr: sprItems.length > 0,
    sprItems: sprItems,
    sprByTp: sprByTp,
    sprRawText: rawLines.join('\n'),
  };
}

function apiCheckRphForPbdCreate(tarikh, mataPelajaran, kelas, sesi) {
  try {
    var auth = requireActivePbdUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var targetDate = normalizeRphDateToYMD_(tarikh);
    var targetMp = normalizeRphString_(mataPelajaran);
    var targetKelas = normalizeRphString_(kelas);

    if (!targetDate || !targetMp || !targetKelas) {
      return { success: true, sesi: targetSesi, found: false, rphCount: 0 };
    }

    var sheetRph = getTeacherSheetRPH(auth.email, targetSesi);
    if (!sheetRph || sheetRph.getLastRow() <= 1) {
      return { success: true, sesi: targetSesi, found: false, rphCount: 0 };
    }

    var data = sheetRph.getDataRange().getValues();
    var matches = [];
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var rEmail = String(row[2] || '').trim().toLowerCase();
      if (rEmail && rEmail !== auth.email) continue;
      var rDate = normalizeRphDateToYMD_(row[3]);
      var rMp = normalizeRphString_(row[4]);
      var rKelas = normalizeRphString_(row[5]);
      if (rDate === targetDate && rMp === targetMp && rKelas === targetKelas) {
        var rphId = String(row[0] || '').trim();
        var colO = String(row[14] || '').trim();
        var linkedPbdId = colO ? colO.split('|')[0].trim() : '';
        var sprMeta = extractRphSprSectionFromMarkdown_(row[8]);
        matches.push({
          rphId: rphId,
          masa: String(row[6] || '').trim(),
          colO: colO,
          linkedPbdId: linkedPbdId,
          sprMeta: sprMeta,
        });
      }
    }

    if (matches.length === 0) {
      return { success: true, sesi: targetSesi, found: false, rphCount: 0 };
    }

    // Utamakan RPH yang sudah ada pautan PBD, kemudian yang ada [SPr]
    var chosen =
      matches.find(function (m) {
        return !!m.linkedPbdId;
      }) ||
      matches.find(function (m) {
        return m.sprMeta && m.sprMeta.hasSpr;
      }) ||
      matches[0];

    var linkedPbdExists = false;
    var linkedPbdRecord = null;
    if (chosen.linkedPbdId) {
      var pbdList = getTeacherPbdRecordsCached_(auth.email, targetSesi);
      for (var p = 0; p < pbdList.length; p++) {
        if (String(pbdList[p].id || '').trim() === chosen.linkedPbdId) {
          linkedPbdExists = true;
          linkedPbdRecord = pbdList[p];
          break;
        }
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
      hasLinkedPbd: !!chosen.linkedPbdId,
      linkedPbdId: chosen.linkedPbdId,
      linkedPbdSummaryToken: chosen.colO,
      linkedPbdExists: linkedPbdExists,
      linkedPbdRecord: linkedPbdRecord,
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
    };
  }
}

function syncPbdLinkToTeacherRphSheet_(email, sesi, opts) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var clearMode = !!(opts && opts.clear);
  var rawTargetRphId = String((opts && opts.rphId) || '').trim();
  var isStandalone =
    !clearMode &&
    (String((opts && opts.linkMode) || '').trim().toUpperCase() === 'TAMBAHAN' ||
      rawTargetRphId.toUpperCase() === 'TAMBAHAN');

  if (isStandalone) {
    return { linkedRphId: '', isStandalone: true };
  }

  var sheetRph = getTeacherSheetRPH(cleanEmail, targetSesi);
  if (!sheetRph || sheetRph.getLastRow() <= 1) return { linkedRphId: '' };

  var data = sheetRph.getDataRange().getValues();
  var targetRphId = rawTargetRphId;
  var targetDate = normalizeRphDateToYMD_(opts && opts.tarikh);
  var targetMp = normalizeRphString_(opts && opts.mata_pelajaran);
  var targetKelas = normalizeRphString_(opts && opts.kelas);
  var pbdId = String((opts && opts.pbdId) || '').trim();
  var summaryToken = String((opts && opts.summaryToken) || '').trim();

  var matchedRows = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var rowId = String(row[0] || '').trim();
    var rowEmail = String(row[2] || '').trim().toLowerCase();
    if (rowEmail && rowEmail !== cleanEmail) continue;

    if (clearMode && pbdId) {
      var curPbdCol = String(row[14] || '').trim();
      if (curPbdCol === pbdId || curPbdCol.indexOf(pbdId + '|') === 0) {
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
    for (var j = 1; j < data.length; j++) {
      var r = data[j];
      var rEmail = String(r[2] || '').trim().toLowerCase();
      if (rEmail && rEmail !== cleanEmail) continue;
      var rDate = normalizeRphDateToYMD_(r[3]);
      var rMp = normalizeRphString_(r[4]);
      var rKelas = normalizeRphString_(r[5]);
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
    var candidateRow = data[matchedRows[0] - 1];
    var existingColO = String(candidateRow[14] || '').trim();
    var existingPbdId = existingColO ? existingColO.split('|')[0].trim() : '';
    if (existingPbdId && existingPbdId !== pbdId) {
      return {
        linkedRphId: '',
        skippedOverwrite: true,
        existingPbdId: existingPbdId,
      };
    }
  }

  var allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
  var linkedId = '';

  matchedRows.forEach(function (rowNum) {
    var rowArr = data[rowNum - 1].slice();
    if (!linkedId) linkedId = String(rowArr[0] || '').trim();

    var newPbdColVal = clearMode ? '' : summaryToken;
    var updatedMarkdown = updateRphMarkdownPbdSection_(rowArr[8], summaryToken, clearMode);

    sheetRph.getRange(rowNum, 9).setValue(updatedMarkdown);
    sheetRph.getRange(rowNum, 15).setValue(newPbdColVal);

    var rDateStr = normalizeRphDateToYMD_(rowArr[3]);
    if (rDateStr) {
      for (var w = 0; w < allWeeks.length; w++) {
        var wk = allWeeks[w];
        if (wk.startDate && wk.endDate && rDateStr >= wk.startDate && rDateStr <= wk.endDate) {
          invalidateCachedWeeklyRPH(cleanEmail, wk.value, targetSesi);
          break;
        }
      }
    }
  });

  SpreadsheetApp.flush();
  return { linkedRphId: linkedId };
}

function apiGetPbdBootstrap(sesi) {
  try {
    var auth = requireActivePbdUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var records = userPbdCacheWarmFromSheet_(auth.email, targetSesi);
    var pendingMap = getPbdPendingSyncSet_(targetSesi);
    var classStudentsMap = getKelasMuridMapForPbd_(targetSesi, false);
    var studentEmailMap =
      typeof getStudentEmailMapForSession_ === 'function'
        ? getStudentEmailMapForSession_(targetSesi, false)
        : { byMykad: {}, byComposite: {} };
    var jadualMeta = getTeacherJadualSubjectsAndClasses_(auth.email, targetSesi);
    var weeks = processCalendarWeeks(false, true, targetSesi) || [];
    var subjectConfig = typeof getCachedMataPelajaranMap === 'function' ? getCachedMataPelajaranMap(true) : {};

    return {
      success: true,
      sesi: targetSesi,
      isArchived: isSessionArchived_(targetSesi),
      records: records,
      pendingSyncIds: Object.keys(pendingMap),
      classStudentsMap: classStudentsMap,
      studentEmailMap: studentEmailMap,
      teacherSubjects: jadualMeta.subjects,
      teacherClasses: jadualMeta.classes,
      teacherSchedulePairs: jadualMeta.schedulePairs || [],
      weeks: weeks,
      subjectConfig: subjectConfig || {},
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
    };
  }
}

function apiGetPbdById(pbdId, sesi) {
  try {
    var auth = requireActivePbdUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var cleanId = String(pbdId || '').trim();
    if (!cleanId) {
      return { success: false, message: 'ID rekod PBD tidak dibekalkan.' };
    }

    var records = getTeacherPbdRecordsCached_(auth.email, targetSesi);
    var found = null;
    for (var i = 0; i < records.length; i++) {
      if (records[i].id === cleanId) {
        found = records[i];
        break;
      }
    }

    if (!found) {
      var fresh = userPbdCacheWarmFromSheet_(auth.email, targetSesi);
      for (var j = 0; j < fresh.length; j++) {
        if (fresh[j].id === cleanId) {
          found = fresh[j];
          break;
        }
      }
    }

    if (!found) {
      return { success: false, message: 'Rekod PBD tidak dijumpai bagi akaun anda.' };
    }

    var classMap = getKelasMuridMapForPbd_(targetSesi, false);
    var clsKey = String(found.kelas || '').replace(/\s+/g, ' ').trim().toUpperCase();
    var students = classMap[clsKey] ? classMap[clsKey].students : [];

    return {
      success: true,
      sesi: targetSesi,
      isArchived: isSessionArchived_(targetSesi),
      record: found,
      students: students,
    };
  } catch (e) {
    return { success: false, message: e.message || e.toString() };
  }
}

function apiGetClassStudentsForPbd(className, sesi) {
  try {
    requireActivePbdUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var cleanClass = String(className || '').replace(/\s+/g, ' ').trim();
    if (!cleanClass) {
      return { success: true, sesi: targetSesi, className: '', students: [] };
    }

    var classMap = getKelasMuridMapForPbd_(targetSesi, false);
    var clsKey = cleanClass.toUpperCase();
    var entry = classMap[clsKey] || null;
    return {
      success: true,
      sesi: targetSesi,
      className: entry ? entry.nama_kelas : cleanClass,
      students: entry ? entry.students : [],
    };
  } catch (e) {
    return { success: false, message: e.message || e.toString(), students: [] };
  }
}

function apiSavePbdRecord(payloadJson, sesi) {
  var lock = LockService.getUserLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    var auth = requireActivePbdUser_();
    var targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    var tarikh = normalizeRphDateToYMD_(payload.tarikh);
    var mp = String(payload.mata_pelajaran || '').trim();
    var kelas = String(payload.kelas || '').replace(/\s+/g, ' ').trim();
    var spItems = parseStandardPrestasiField_(payload.standard_prestasi);

    if (!tarikh || !mp || !kelas) {
      return { success: false, message: 'Tarikh, Mata Pelajaran, dan Kelas wajib diisi.' };
    }
    if (spItems.length === 0) {
      return { success: false, message: 'Sekurang-kurangnya satu butiran Standard Prestasi (TP1–TP6) diperlukan.' };
    }

    var sheet = getTeacherSheetPBD(auth.email, targetSesi);
    if (!sheet) {
      return { success: false, message: 'Sheet PBD peribadi guru tidak dapat diakses bagi sesi ' + targetSesi + '.' };
    }

    var data = sheet.getDataRange().getValues();
    var reqId = String(payload.id || '').trim();
    var matchedRowNum = -1;
    var existingRowIdRph = '';

    if (reqId) {
      for (var i = 1; i < data.length; i++) {
        var rId = String(data[i][0] || '').trim();
        var rEmail = String(data[i][1] || '').trim().toLowerCase();
        if (rId === reqId) {
          if (rEmail && rEmail !== auth.email) {
            return { success: false, message: 'Akses ditolak. Rekod PBD ini milik pengguna lain.' };
          }
          matchedRowNum = i + 1;
          existingRowIdRph = String(data[i][13] || '').trim();
          break;
        }
      }
    }

    var reqLinkMode = String(payload.linkMode || '').trim().toUpperCase();
    var reqRphId = String(payload.rphId || payload.id_rph || '').trim();
    var isStandalone =
      reqLinkMode === 'TAMBAHAN' ||
      reqRphId.toUpperCase() === 'TAMBAHAN' ||
      (!reqRphId && existingRowIdRph.toUpperCase() === 'TAMBAHAN');
    var initialIdRph = isStandalone ? 'TAMBAHAN' : (reqRphId || existingRowIdRph || '');

    var finalId = reqId || Utilities.getUuid();
    var tpArrays = {};
    var assignedLower = {};
    for (var tp = 1; tp <= 6; tp++) {
      var k = 'TP' + tp;
      tpArrays[k] = parsePbdPipeList_(Array.isArray(payload[k]) ? payload[k].join('|') : payload[k]);
      tpArrays[k].forEach(function (stu) {
        assignedLower[stu.toLowerCase()] = true;
      });
    }
    var rawTdArr = parsePbdPipeList_(Array.isArray(payload.TD) ? payload.TD.join('|') : payload.TD);
    var tdArray = rawTdArr.filter(function (stu) {
      return !assignedLower[stu.toLowerCase()];
    });

    if (typeof ensurePbdSheetHeaders_ === 'function') {
      ensurePbdSheetHeaders_(sheet);
    }

    var rowData = [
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
    ];

    if (matchedRowNum > 0) {
      sheet.getRange(matchedRowNum, 1, 1, rowData.length).setValues([rowData]);
    } else {
      var targetRowNum = Math.max(sheet.getLastRow() + 1, data.length + 1, 2);
      if (targetRowNum > sheet.getMaxRows()) {
        sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(10, targetRowNum - sheet.getMaxRows()));
      }
      sheet.getRange(targetRowNum, 1, 1, rowData.length).setValues([rowData]);
      matchedRowNum = targetRowNum;
    }

    SpreadsheetApp.flush();

    var savedRecord = mapPbdRowToObject_(rowData, matchedRowNum);
    var summaryToken = savedRecord.summaryToken;

    // Kemas kini pautan pada tabsheet RPH (Lajur O & Lajur I) — kecualikan mod TAMBAHAN & elak tulis ganti
    var linkRes = { linkedRphId: '' };
    if (!isStandalone) {
      try {
        linkRes = syncPbdLinkToTeacherRphSheet_(auth.email, targetSesi, {
          rphId: initialIdRph,
          linkMode: reqLinkMode,
          tarikh: tarikh,
          mata_pelajaran: mp,
          kelas: kelas,
          pbdId: finalId,
          summaryToken: summaryToken,
          clear: false,
        });
      } catch (linkErr) {
        Logger.log('WARNING syncPbdLinkToTeacherRphSheet_: ' + linkErr.toString());
      }
    }

    // Segerakkan lajur N (id_rph) dengan hasil pautan sebenar
    var finalIdRph = initialIdRph;
    if (isStandalone || (linkRes && linkRes.skippedOverwrite)) {
      finalIdRph = 'TAMBAHAN';
    } else if (linkRes && linkRes.linkedRphId) {
      finalIdRph = linkRes.linkedRphId;
    }
    if (finalIdRph !== initialIdRph) {
      sheet.getRange(matchedRowNum, 14).setValue(escapeSheetValue(finalIdRph));
      rowData[13] = finalIdRph;
      savedRecord.id_rph = finalIdRph;
      savedRecord.rphId = finalIdRph;
      SpreadsheetApp.flush();
    }

    // Tandakan sebagai belum segerak & segarkan UserCache PBD
    var pendingMap = getPbdPendingSyncSet_(targetSesi);
    pendingMap[finalId] = true;
    var pendingSyncIds = savePbdPendingSyncSet_(targetSesi, pendingMap);
    userPbdCacheWarmFromSheet_(auth.email, targetSesi);

    var saveMsg = 'Rekod PBD berjaya disimpan.';
    if (linkRes && linkRes.skippedOverwrite) {
      saveMsg = 'Entri RPH sudah mempunyai rekod PBD lain; rekod ini disimpan secara selamat sebagai Rekod Tambahan (tidak dipautkan).';
    } else if (isStandalone) {
      saveMsg = 'Rekod PBD Tambahan (tidak dipautkan ke RPH) berjaya disimpan.';
    } else if (finalIdRph && finalIdRph !== 'TAMBAHAN') {
      saveMsg = 'Rekod PBD berjaya disimpan dan dipautkan ke entri RPH.';
    }

    return {
      success: true,
      sesi: targetSesi,
      record: savedRecord,
      summaryToken: summaryToken,
      linkedRphId: finalIdRph === 'TAMBAHAN' ? '' : (finalIdRph || ''),
      skippedOverwrite: !!(linkRes && linkRes.skippedOverwrite),
      pendingSyncIds: pendingSyncIds,
      message: saveMsg,
    };
  } catch (e) {
    return {
      success: false,
      message: 'Gagal menyimpan rekod PBD: ' + (e.message || e.toString()),
    };
  } finally {
    lock.releaseLock();
  }
}

function apiDeletePbdRecord(pbdId, optionsJson, sesi) {
  var lock = LockService.getUserLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    var auth = requireActivePbdUser_();
    var targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    var cleanId = String(pbdId || '').trim();
    if (!cleanId) {
      return { success: false, message: 'ID rekod PBD diperlukan.' };
    }

    var sheet = getTeacherSheetPBD(auth.email, targetSesi);
    if (!sheet) {
      return { success: false, message: 'Sheet PBD peribadi guru tidak dijumpai.' };
    }

    var data = sheet.getDataRange().getValues();
    var deletedRow = false;
    for (var i = data.length - 1; i >= 1; i--) {
      var rId = String(data[i][0] || '').trim();
      var rEmail = String(data[i][1] || '').trim().toLowerCase();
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
      Logger.log('WARNING apiDeletePbdRecord RPH clear: ' + linkErr.toString());
    }

    var pendingMap = getPbdPendingSyncSet_(targetSesi);
    delete pendingMap[cleanId];
    var pendingSyncIds = savePbdPendingSyncSet_(targetSesi, pendingMap);
    userPbdCacheWarmFromSheet_(auth.email, targetSesi);

    // Jadualkan pemadaman pada Sheet Sesi
    queuePbdDelete(auth.email, cleanId, targetSesi);

    return {
      success: true,
      sesi: targetSesi,
      deleted: deletedRow,
      pendingSyncIds: pendingSyncIds,
      message: 'Rekod PBD berjaya dipadam dan dijadualkan untuk segerak pemadaman.',
    };
  } catch (e) {
    return {
      success: false,
      message: 'Gagal memadam rekod PBD: ' + (e.message || e.toString()),
    };
  } finally {
    lock.releaseLock();
  }
}

function apiSyncPbdBulk(payloadJson, sesi) {
  try {
    var auth = requireActivePbdUser_();
    var targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    var scope = String(payload.scope || 'pending').trim().toLowerCase();
    var records = readAllTeacherPbdRecordsFromSheet_(auth.email, targetSesi);
    if (records.length === 0) {
      return { success: true, sesi: targetSesi, count: 0, message: 'Tiada rekod PBD untuk dihantar.' };
    }

    var pendingMap = getPbdPendingSyncSet_(targetSesi);
    var matchedIds = [];

    if (scope === 'ids' && Array.isArray(payload.ids)) {
      var reqSet = {};
      payload.ids.forEach(function (id) {
        var c = String(id || '').trim();
        if (c) reqSet[c] = true;
      });
      records.forEach(function (rec) {
        if (reqSet[rec.id]) matchedIds.push(rec.id);
      });
    } else if (scope === 'pending') {
      var pendingKeys = Object.keys(pendingMap).filter(function (k) {
        return !!pendingMap[k];
      });
      if (pendingKeys.length > 0) {
        records.forEach(function (rec) {
          if (pendingMap[rec.id]) matchedIds.push(rec.id);
        });
      } else {
        // Jika pending map kosong (cth. cache tamat), segerak semua rekod milik guru
        records.forEach(function (rec) {
          matchedIds.push(rec.id);
        });
      }
    } else if (scope === 'week') {
      var startDate = normalizeRphDateToYMD_(payload.startDate);
      var endDate = normalizeRphDateToYMD_(payload.endDate);
      records.forEach(function (rec) {
        if (rec.tarikh && (!startDate || rec.tarikh >= startDate) && (!endDate || rec.tarikh <= endDate)) {
          matchedIds.push(rec.id);
        }
      });
    } else if (scope === 'subject') {
      var targetMp = normalizeRphString_(payload.mata_pelajaran);
      records.forEach(function (rec) {
        if (normalizeRphString_(rec.mata_pelajaran) === targetMp) {
          matchedIds.push(rec.id);
        }
      });
    } else if (scope === 'class') {
      var targetKelas = normalizeRphString_(payload.kelas);
      records.forEach(function (rec) {
        if (normalizeRphString_(rec.kelas) === targetKelas) {
          matchedIds.push(rec.id);
        }
      });
    } else {
      records.forEach(function (rec) {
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

    var queueRes = queuePbdSync(
      auth.email,
      {
        scope: scope,
        ids: matchedIds,
      },
      targetSesi,
    );

    if (!queueRes || !queueRes.success) {
      return {
        success: false,
        message: (queueRes && queueRes.message) || 'Gagal menjadualkan penghantaran PBD.',
      };
    }

    matchedIds.forEach(function (id) {
      delete pendingMap[id];
    });
    var remainingPending = savePbdPendingSyncSet_(targetSesi, pendingMap);

    return {
      success: true,
      sesi: targetSesi,
      count: matchedIds.length,
      queueKey: queueRes.queueKey,
      pendingSyncIds: remainingPending,
      message:
        matchedIds.length +
        ' rekod PBD berjaya dijadualkan untuk penghantaran ke Sheet Sesi ' +
        targetSesi +
        ' (diproses automatik oleh sistem setiap 5 minit).',
    };
  } catch (e) {
    return {
      success: false,
      message: 'Ralat segerak PBD: ' + (e.message || e.toString()),
    };
  }
}
