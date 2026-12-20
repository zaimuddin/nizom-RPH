/**
 * Kod Pelayan untuk Modul Catatan & Analisis Kehadiran Murid (RPH_Kehadiran.html & SharedKehadiranModal.html)
 * Menguruskan rekod KehadiranMurid peribadi guru, pautan kolum P pada tabsheet RPH,
 * bacaan senarai murid berserta jantina (Murid + KelasMurid), penyegerakan segera ke Sheet Sesi
 * melalui Owner Relay (dengan sandaran QUEUE_KEHADIRAN_), serta papan pemuka statistik Sheet Sesi.
 */

var KEHADIRAN_CACHE_PREFIX = 'KEHADIRAN_LIST_';
var KEHADIRAN_PENDING_CACHE_PREFIX = 'KEHADIRAN_PENDING_SYNC_';
var KEHADIRAN_KELAS_GENDER_CACHE_PREFIX = 'KELAS_MURID_GENDER_MAP_';
var KEHADIRAN_CACHE_TTL_SECONDS = 21600; // 6 jam
var KEHADIRAN_KELAS_CACHE_TTL_SECONDS = 900; // 15 minit

function getKehadiranListCacheKey_(sesi) {
  return KEHADIRAN_CACHE_PREFIX + getActiveSesiForUser_(sesi);
}

function getKehadiranPendingSyncCacheKey_(sesi) {
  return KEHADIRAN_PENDING_CACHE_PREFIX + getActiveSesiForUser_(sesi);
}

function getKehadiranKelasGenderCacheKey_(sesi) {
  return KEHADIRAN_KELAS_GENDER_CACHE_PREFIX + resolveValidSesi_(sesi || getActiveSesiForUser_());
}

function requireActiveKehadiranUser_() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo || !userInfo.authorized || !userInfo.aktif) {
    throw new Error('Akses ditolak. Hanya pengguna aktif dibenarkan mengakses modul Kehadiran Murid.');
  }
  var email = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error('Emel pengguna tidak dapat dikenal pasti.');
  }
  return { userInfo: userInfo, email: email };
}

function getNowDateTimeMY_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
}

function formatKehadiranTimestamp_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
  }
  var s = String(val).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(s)) {
    return s.length >= 19 ? s.substring(0, 19) : (s.substring(0, 16) + ':00');
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    var dIso = new Date(s);
    if (!isNaN(dIso.getTime())) {
      return Utilities.formatDate(dIso, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s + ' 00:00:00';
  }
  var d = new Date(s);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(d, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
  }
  return s;
}

function parseKehadiranPipeList_(val) {
  if (Array.isArray(val)) {
    var seenArr = {};
    var outArr = [];
    for (var i = 0; i < val.length; i++) {
      var item = String(val[i] || '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
      if (!item) continue;
      var k = item.toLowerCase();
      if (!seenArr[k]) {
        seenArr[k] = true;
        outArr.push(item);
      }
    }
    return outArr;
  }
  var raw = String(val || '').trim();
  if (!raw) return [];
  return parseKehadiranPipeList_(raw.split('|'));
}

function joinKehadiranPipeList_(arr) {
  var list = parseKehadiranPipeList_(arr);
  return list.join('|');
}

function splitStudentEntryNameAndMykad_(rawEntry) {
  var clean = String(rawEntry || '').replace(/\s+/g, ' ').trim();
  if (!clean) {
    return { value: '', nama: '', mykad: '' };
  }
  var idx = clean.lastIndexOf(' ');
  if (idx <= 0) {
    return { value: clean, nama: clean, mykad: '' };
  }
  var maybeId = clean.substring(idx + 1).trim();
  var maybeName = clean.substring(0, idx).trim();
  return {
    value: clean,
    nama: maybeName || clean,
    mykad: maybeId,
  };
}

function normalizeGenderLabel_(rawGender, mykad) {
  var g = String(rawGender || '').trim().toLowerCase();
  if (g === 'lelaki' || g === 'l' || g === 'male' || g === 'm') return 'Lelaki';
  if (g === 'perempuan' || g === 'p' || g === 'female' || g === 'f') return 'Perempuan';
  if (mykad && typeof inferJantinaFromMyKadServer_ === 'function') {
    var inferred = inferJantinaFromMyKadServer_(mykad);
    if (inferred) return inferred;
  }
  return '';
}

function mapKehadiranRowToObject_(row, rowNumber) {
  var id = String(row[0] || '').trim();
  var idRph = String(row[1] || '').trim();
  var email = String(row[2] || '').trim().toLowerCase();
  var tarikhPdp = normalizeRphDateToYMD_(row[3]);
  var masa = String(row[4] || '').trim();
  var tarikhLaporan = formatKehadiranTimestamp_(row[5]);
  var mp = String(row[6] || '').trim();
  var kelas = String(row[7] || '').replace(/\s+/g, ' ').trim();
  var hadir = parseKehadiranPipeList_(row[8]);
  var tidakHadir = parseKehadiranPipeList_(row[9]);
  var jmlHadirRaw = parseInt(row[10], 10);
  var jmlThRaw = parseInt(row[11], 10);
  var jumlahHadir = !isNaN(jmlHadirRaw) ? jmlHadirRaw : hadir.length;
  var jumlahTidakHadir = !isNaN(jmlThRaw) ? jmlThRaw : tidakHadir.length;

  return {
    id: id,
    rowNumber: rowNumber || 0,
    id_rph: idRph,
    emel_guru: email,
    tarikh_pdp: tarikhPdp,
    masa: masa,
    tarikh_laporan: tarikhLaporan,
    mata_pelajaran: mp,
    kelas: kelas,
    hadir: hadir,
    tidak_hadir: tidakHadir,
    jumlah_hadir: jumlahHadir,
    jumlah_tidak_hadir: jumlahTidakHadir,
  };
}

// ==========================================
// 1. PETA MURID + JANTINA (KelasMurid + Murid)
// ==========================================

function buildKelasMuridWithGenderMapFromSheet_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var ss = getSessionSpreadsheet_(targetSesi);
  var genderByMykad = {};
  var genderByComposite = {};
  var emailByMykad = {};
  var emailByComposite = {};

  try {
    var shMurid = ss.getSheetByName('Murid');
    if (shMurid && shMurid.getLastRow() > 1) {
      var muridData = typeof readAllMuridRows_ === 'function' ? readAllMuridRows_(shMurid).rows : [];
      for (var m = 0; m < muridData.length; m++) {
        var st = muridData[m];
        if (!st || Number(st.aktif) !== 1) continue;
        var mk = String(st.mykad || '').replace(/\s+/g, '').trim().toUpperCase();
        var nm = String(st.nama_murid || '').replace(/\s+/g, ' ').trim().toUpperCase();
        var em = String(st.emel_murid || '').trim().toLowerCase();
        var jnt = normalizeGenderLabel_(st.jantina, mk);
        if (mk && jnt) {
          genderByMykad[mk] = jnt;
        }
        if (nm && mk && jnt) {
          genderByComposite[(nm + ' ' + mk).toUpperCase()] = jnt;
        }
        if (mk && em) {
          emailByMykad[mk] = em;
        }
        if (nm && mk && em) {
          emailByComposite[(nm + ' ' + mk).toUpperCase()] = em;
        }
      }
    }
  } catch (mErr) {
    Logger.log('buildKelasMuridWithGenderMapFromSheet_ Murid read warning: ' + mErr.toString());
  }

  var map = {};
  var shKM = getSheetKelasMurid(targetSesi);
  if (!shKM || shKM.getLastRow() <= 1) return map;

  var values = shKM.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    var namaKelas = String(values[i][1] || '').replace(/\s+/g, ' ').trim();
    var guruKelas = String(values[i][2] || '').trim();
    var muridStr = String(values[i][3] || '').trim();
    if (!namaKelas) continue;

    var rawList = parseKehadiranPipeList_(muridStr);
    var enrichedStudents = rawList.map(function (entryStr) {
      var parts = splitStudentEntryNameAndMykad_(entryStr);
      var mkKey = String(parts.mykad || '').replace(/\s+/g, '').trim().toUpperCase();
      var compKey = String(parts.value || '').toUpperCase();
      var gender = genderByComposite[compKey] || genderByMykad[mkKey] || normalizeGenderLabel_('', mkKey);
      var emelMurid = emailByComposite[compKey] || emailByMykad[mkKey] || '';
      return {
        value: parts.value,
        nama: parts.nama,
        mykad: parts.mykad,
        jantina: gender || '',
        emel_murid: emelMurid,
      };
    });

    var key = namaKelas.toUpperCase();
    map[key] = {
      nama_kelas: namaKelas,
      nama_guru_kelas: guruKelas,
      students: enrichedStudents,
    };
  }
  return map;
}

function getKelasMuridWithGenderMapAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var map = buildKelasMuridWithGenderMapFromSheet_(targetSesi);
  try {
    var json = JSON.stringify(map);
    if (json.length < 95000) {
      CacheService.getScriptCache().put(
        getKehadiranKelasGenderCacheKey_(targetSesi),
        json,
        KEHADIRAN_KELAS_CACHE_TTL_SECONDS,
      );
    }
  } catch (e) { }
  return { sesi: targetSesi, classStudentsGenderMap: map };
}

function getKelasMuridWithGenderMap_(sesi, forceRefresh) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cacheKey = getKehadiranKelasGenderCacheKey_(targetSesi);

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
    var directMap = buildKelasMuridWithGenderMapFromSheet_(targetSesi);
    if (Object.keys(directMap).length > 0) {
      try {
        var directJson = JSON.stringify(directMap);
        if (directJson.length < 95000) {
          CacheService.getScriptCache().put(cacheKey, directJson, KEHADIRAN_KELAS_CACHE_TTL_SECONDS);
        }
      } catch (cErr) { }
      return directMap;
    }
  } catch (directErr) {
    Logger.log('getKelasMuridWithGenderMap_ direct fallback to Owner Relay: ' + directErr.toString());
  }

  if (typeof apiRelayOwnerOperation === 'function') {
    try {
      var relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'GET_KELAS_MURID_WITH_GENDER_MAP',
          payload: { sesi: targetSesi },
        }),
      );
      if (relayRes && relayRes.success && relayRes.data && relayRes.data.classStudentsGenderMap) {
        return relayRes.data.classStudentsGenderMap;
      }
    } catch (relayErr) {
      Logger.log('getKelasMuridWithGenderMap_ relay warning: ' + relayErr.toString());
    }
  }

  return {};
}

// ==========================================
// 2. USERCACHE & PEMBACAAN SHEET PERIBADI
// ==========================================

function getKehadiranPendingSyncSet_(sesi) {
  try {
    var json = CacheService.getUserCache().get(getKehadiranPendingSyncCacheKey_(sesi));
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

function saveKehadiranPendingSyncSet_(sesi, idMap) {
  try {
    var ids = Object.keys(idMap || {}).filter(function (k) {
      return !!idMap[k];
    });
    CacheService.getUserCache().put(
      getKehadiranPendingSyncCacheKey_(sesi),
      JSON.stringify(ids),
      KEHADIRAN_CACHE_TTL_SECONDS,
    );
    return ids;
  } catch (e) {
    return [];
  }
}

function readAllTeacherKehadiranRecordsFromSheet_(email, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var sheet = getTeacherSheetKehadiran(cleanEmail, targetSesi);
  if (!sheet) return [];

  var values = sheet.getDataRange().getValues();
  if (!values || values.length <= 1) return [];

  var list = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || '').trim();
    var rowEmail = String(row[2] || '').trim().toLowerCase();
    if (!id) continue;
    if (rowEmail && rowEmail !== cleanEmail) continue;
    list.push(mapKehadiranRowToObject_(row, i + 1));
  }

  list.sort(function (a, b) {
    var dCmp = String(b.tarikh_pdp || '').localeCompare(String(a.tarikh_pdp || ''));
    if (dCmp !== 0) return dCmp;
    var tCmp = String(b.tarikh_laporan || '').localeCompare(String(a.tarikh_laporan || ''));
    if (tCmp !== 0) return tCmp;
    return String(a.kelas || '').localeCompare(String(b.kelas || ''), undefined, { numeric: true, sensitivity: 'base' });
  });

  return list;
}

function userKehadiranCacheWarmFromSheet_(email, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    var cleanEmail = String(email || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) return [];

    var records = readAllTeacherKehadiranRecordsFromSheet_(cleanEmail, targetSesi);
    var json = JSON.stringify(records);
    if (json.length < 95000) {
      CacheService.getUserCache().put(getKehadiranListCacheKey_(targetSesi), json, KEHADIRAN_CACHE_TTL_SECONDS);
    }
    return records;
  } catch (e) {
    Logger.log('WARNING userKehadiranCacheWarmFromSheet_: ' + e.toString());
    return [];
  }
}

function invalidateUserKehadiranCache_(email, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    CacheService.getUserCache().remove(getKehadiranListCacheKey_(targetSesi));
  } catch (e) { }
}

function getTeacherKehadiranRecordsCached_(email, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  try {
    var cached = CacheService.getUserCache().get(getKehadiranListCacheKey_(targetSesi));
    if (cached) {
      var parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) { }
  return userKehadiranCacheWarmFromSheet_(email, targetSesi);
}

// ==========================================
// 3. PAUTAN DUA HALA KEHADIRAN <-> RPH (KOLUM P)
// ==========================================

function syncKehadiranLinkToTeacherRphSheet_(email, sesi, opts) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var sheetRph = getTeacherSheetRPH(cleanEmail, targetSesi);
  if (!sheetRph || sheetRph.getLastRow() <= 1) return { linkedRphId: '', linkedMasa: '' };

  if (typeof ensureRphSheetHeaders_ === 'function') {
    ensureRphSheetHeaders_(sheetRph);
  }

  var data = sheetRph.getDataRange().getValues();
  var targetRphId = String((opts && opts.rphId) || '').trim();
  var targetDate = normalizeRphDateToYMD_(opts && opts.tarikh_pdp);
  var targetMp = normalizeRphString_(opts && opts.mata_pelajaran);
  var targetKelas = normalizeRphString_(opts && opts.kelas);
  var targetMasa = normalizeRphMasa_(opts && opts.masa);
  var kehadiranId = String((opts && opts.kehadiranId) || '').trim();
  var clearMode = !!(opts && opts.clear);

  var matchedRows = [];
  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var rowId = String(row[0] || '').trim();
    var rowEmail = String(row[2] || '').trim().toLowerCase();
    if (rowEmail && rowEmail !== cleanEmail) continue;

    if (clearMode && kehadiranId) {
      var curKehadCol = String(row[15] || '').trim();
      if (curKehadCol === kehadiranId) {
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
    var fallbackRow = -1;
    for (var j = 1; j < data.length; j++) {
      var r = data[j];
      var rEmail = String(r[2] || '').trim().toLowerCase();
      if (rEmail && rEmail !== cleanEmail) continue;
      var rDate = normalizeRphDateToYMD_(r[3]);
      var rMp = normalizeRphString_(r[4]);
      var rKelas = normalizeRphString_(r[5]);
      var rMasa = normalizeRphMasa_(r[6]);
      if (rDate === targetDate && rMp === targetMp && rKelas === targetKelas) {
        if (!targetMasa || rMasa === targetMasa) {
          matchedRows.push(j + 1);
          break;
        }
        if (fallbackRow === -1) fallbackRow = j + 1;
      }
    }
    if (matchedRows.length === 0 && fallbackRow !== -1 && !targetMasa) {
      matchedRows.push(fallbackRow);
    }
  }

  if (matchedRows.length === 0) {
    return { linkedRphId: '', linkedMasa: '' };
  }

  var allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
  var linkedId = '';
  var linkedMasa = '';

  matchedRows.forEach(function (rowNum) {
    var rowArr = data[rowNum - 1].slice();
    if (!linkedId) linkedId = String(rowArr[0] || '').trim();
    if (!linkedMasa) linkedMasa = String(rowArr[6] || '').trim();

    var newColVal = clearMode ? '' : kehadiranId;
    sheetRph.getRange(rowNum, 16).setValue(newColVal);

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
  return { linkedRphId: linkedId, linkedMasa: linkedMasa };
}

function findAndLinkKehadiranForRph_(email, sesi, opts) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var rphId = String((opts && opts.rphId) || '').trim();
  var targetDate = normalizeRphDateToYMD_(opts && opts.tarikh);
  var targetMp = normalizeRphString_(opts && opts.mata_pelajaran);
  var targetKelas = normalizeRphString_(opts && opts.kelas);
  var targetMasa = normalizeRphMasa_(opts && opts.masa);
  if (!targetDate || !targetMp || !targetKelas) return '';

  var sheetKehad = getTeacherSheetKehadiran(cleanEmail, targetSesi);
  if (!sheetKehad || sheetKehad.getLastRow() <= 1) return '';

  var data = sheetKehad.getDataRange().getValues();
  var matchedRowNum = -1;
  var matchedId = '';
  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    var kId = String(r[0] || '').trim();
    if (!kId) continue;
    var kEmail = String(r[2] || '').trim().toLowerCase();
    if (kEmail && kEmail !== cleanEmail) continue;
    var kIdRph = String(r[1] || '').trim();
    if (rphId && kIdRph === rphId) {
      matchedRowNum = i + 1;
      matchedId = kId;
      break;
    }
    var kDate = normalizeRphDateToYMD_(r[3]);
    var kMasa = normalizeRphMasa_(r[4]);
    var kMp = normalizeRphString_(r[6]);
    var kKelas = normalizeRphString_(r[7]);
    if (kDate === targetDate && kMp === targetMp && kKelas === targetKelas) {
      if (!targetMasa || !kMasa || kMasa === targetMasa) {
        matchedRowNum = i + 1;
        matchedId = kId;
        break;
      }
    }
  }

  if (matchedId && matchedRowNum > 0 && rphId) {
    if (String(data[matchedRowNum - 1][1] || '').trim() !== rphId) {
      sheetKehad.getRange(matchedRowNum, 2).setValue(rphId);
      invalidateUserKehadiranCache_(cleanEmail, targetSesi);
    }
  }
  return matchedId;
}

function linkKehadiranRecordToRphId_(email, sesi, kehadiranId, rphId) {
  var cleanKid = String(kehadiranId || '').trim();
  var cleanRphId = String(rphId || '').trim();
  if (!cleanKid || !cleanRphId) return false;
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var sheetKehad = getTeacherSheetKehadiran(cleanEmail, targetSesi);
  if (!sheetKehad || sheetKehad.getLastRow() <= 1) return false;

  var data = sheetKehad.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim() === cleanKid) {
      if (String(data[i][1] || '').trim() !== cleanRphId) {
        sheetKehad.getRange(i + 1, 2).setValue(cleanRphId);
        invalidateUserKehadiranCache_(cleanEmail, targetSesi);
      }
      return true;
    }
  }
  return false;
}

// ==========================================
// 4. API KLIEN (USER_ACCESSING)
// ==========================================

function getTeacherJadualSlotsMeta_(email, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var slots = [];
  try {
    var sheetJ = getTeacherSheetJadual(email, targetSesi);
    if (sheetJ && sheetJ.getLastRow() > 1) {
      var rows = sheetJ.getDataRange().getValues();
      for (var i = 1; i < rows.length; i++) {
        var r = rows[i];
        var subj = String(r[6] || '').trim();
        var cls = String(r[7] || '').trim();
        var masa = String(r[8] || '').trim();
        var hari = String(r[5] || '').trim();
        var tarikhMula = normalizeRphDateToYMD_(r[3]);
        var tarikhAkhir = normalizeRphDateToYMD_(r[4]);
        var idSetWaktu = typeof normalizeIdSetWaktu_ === 'function' ? normalizeIdSetWaktu_(r[10]) : String(r[10] || '').trim();
        if (subj && cls) {
          slots.push({
            hari: hari,
            mata_pelajaran: subj,
            kelas: cls,
            masa: masa,
            tarikh_mula: tarikhMula,
            tarikh_akhir: tarikhAkhir,
            id_set_waktu: idSetWaktu,
          });
        }
      }
    }
  } catch (e) { }
  return slots;
}

function apiGetKehadiranBootstrap(sesi) {
  try {
    var auth = requireActiveKehadiranUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var records = userKehadiranCacheWarmFromSheet_(auth.email, targetSesi);
    var pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    var classStudentsGenderMap = getKelasMuridWithGenderMap_(targetSesi, false);
    var jadualMeta =
      typeof getTeacherJadualSubjectsAndClasses_ === 'function'
        ? getTeacherJadualSubjectsAndClasses_(auth.email, targetSesi)
        : { subjects: [], classes: [] };
    var teacherScheduleSlots = getTeacherJadualSlotsMeta_(auth.email, targetSesi);
    var weeks = processCalendarWeeks(false, true, targetSesi) || [];
    var subjectConfig = typeof getCachedMataPelajaranMap === 'function' ? getCachedMataPelajaranMap(true) : {};
    var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
    var arasKelas = String((sysInfo && sysInfo.aras_kelas) || 'Tingkatan').trim() || 'Tingkatan';
    var waktuSets = [];
    try {
      var sInfo = typeof getSessionInfo === 'function' ? getSessionInfo(targetSesi, false) : null;
      var sExtra = sInfo && sInfo.tetapan_tambahan && typeof sInfo.tetapan_tambahan === 'object' ? sInfo.tetapan_tambahan : {};
      if (Array.isArray(sExtra.waktu_pdp)) waktuSets = sExtra.waktu_pdp;
    } catch (wErr) { }

    var classSet = {};
    (jadualMeta.classes || []).forEach(function (c) {
      if (c) classSet[c] = true;
    });
    Object.keys(classStudentsGenderMap).forEach(function (k) {
      var name = classStudentsGenderMap[k] && classStudentsGenderMap[k].nama_kelas;
      if (name) classSet[name] = true;
    });
    var mergedClasses = Object.keys(classSet).sort(function (a, b) {
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });

    return {
      success: true,
      sesi: targetSesi,
      sesiSemasa: (sysInfo && sysInfo.sesi_semasa) || (typeof getDefaultSesi_ === 'function' ? getDefaultSesi_() : ''),
      senaraiSesi:
        sysInfo && Array.isArray(sysInfo.senarai_sesi) && sysInfo.senarai_sesi.length > 0
          ? sysInfo.senarai_sesi
          : typeof getAvailableSesiList_ === 'function'
            ? getAvailableSesiList_()
            : [],
      sesiMetaMap: typeof buildSesiMetaMapForClient_ === 'function' ? buildSesiMetaMapForClient_() : {},
      isArchived: isSessionArchived_(targetSesi),
      arasKelas: arasKelas,
      canViewPantau: typeof canUserViewPantau_ === 'function' ? canUserViewPantau_(auth.userInfo) : false,
      records: records,
      pendingSyncIds: Object.keys(pendingMap),
      classStudentsGenderMap: classStudentsGenderMap,
      teacherSubjects: jadualMeta.subjects || [],
      teacherClasses: mergedClasses,
      teacherScheduleSlots: teacherScheduleSlots,
      waktuSets: waktuSets,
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

function apiGetKehadiranById(kehadiranId, sesi) {
  try {
    var auth = requireActiveKehadiranUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var cleanId = String(kehadiranId || '').trim();
    if (!cleanId) {
      return { success: false, message: 'ID rekod kehadiran tidak dibekalkan.' };
    }

    var records = getTeacherKehadiranRecordsCached_(auth.email, targetSesi);
    var found = null;
    for (var i = 0; i < records.length; i++) {
      if (records[i].id === cleanId) {
        found = records[i];
        break;
      }
    }

    if (!found) {
      var fresh = userKehadiranCacheWarmFromSheet_(auth.email, targetSesi);
      for (var j = 0; j < fresh.length; j++) {
        if (fresh[j].id === cleanId) {
          found = fresh[j];
          break;
        }
      }
    }

    if (!found) {
      return { success: false, message: 'Rekod kehadiran tidak dijumpai bagi akaun anda.' };
    }

    var classMap = getKelasMuridWithGenderMap_(targetSesi, false);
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

function apiGetClassStudentsForKehadiran(className, sesi) {
  try {
    requireActiveKehadiranUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var cleanClass = String(className || '').replace(/\s+/g, ' ').trim();
    if (!cleanClass) {
      return { success: true, sesi: targetSesi, className: '', students: [] };
    }

    var classMap = getKelasMuridWithGenderMap_(targetSesi, false);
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

function apiSaveKehadiranRecord(payloadJson, sesi) {
  var lock = LockService.getUserLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    var auth = requireActiveKehadiranUser_();
    var targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    var tarikhPdp = normalizeRphDateToYMD_(payload.tarikh_pdp || payload.tarikh);
    var masa = String(payload.masa || '').trim();
    var mp = String(payload.mata_pelajaran || '').trim();
    var kelas = String(payload.kelas || '').replace(/\s+/g, ' ').trim();

    if (!tarikhPdp || !mp || !kelas) {
      return { success: false, message: 'Tarikh PdP, Mata Pelajaran, dan Kelas wajib diisi.' };
    }

    var sheet = getTeacherSheetKehadiran(auth.email, targetSesi);
    if (!sheet) {
      return {
        success: false,
        message: 'Sheet KehadiranMurid peribadi guru tidak dapat diakses bagi sesi ' + targetSesi + '.',
      };
    }

    if (typeof ensureKehadiranSheetHeaders_ === 'function') {
      ensureKehadiranSheetHeaders_(sheet);
    }

    var data = sheet.getDataRange().getValues();
    var reqId = String(payload.id || '').trim();
    var reqRphId = String(payload.id_rph || payload.rphId || '').trim();
    var matchedRowNum = -1;
    var existingRphId = '';

    if (reqId) {
      for (var i = 1; i < data.length; i++) {
        var rId = String(data[i][0] || '').trim();
        var rEmail = String(data[i][2] || '').trim().toLowerCase();
        if (rId === reqId) {
          if (rEmail && rEmail !== auth.email) {
            return { success: false, message: 'Akses ditolak. Rekod kehadiran ini milik pengguna lain.' };
          }
          matchedRowNum = i + 1;
          existingRphId = String(data[i][1] || '').trim();
          break;
        }
      }
    }

    // Elak pendua apabila tiada reqId tetapi slot (tarikh_pdp, mata_pelajaran, kelas, masa) atau id_rph sudah wujud
    if (matchedRowNum === -1) {
      var targetMpNorm = normalizeRphString_(mp);
      var targetKelasNorm = normalizeRphString_(kelas);
      var targetMasaNorm = normalizeRphMasa_(masa);
      for (var d = 1; d < data.length; d++) {
        var dr = data[d];
        var drId = String(dr[0] || '').trim();
        if (!drId) continue;
        var drEmail = String(dr[2] || '').trim().toLowerCase();
        if (drEmail && drEmail !== auth.email) continue;
        var drRphId = String(dr[1] || '').trim();
        if (reqRphId && drRphId === reqRphId) {
          matchedRowNum = d + 1;
          reqId = drId;
          existingRphId = drRphId;
          break;
        }
        var drDate = normalizeRphDateToYMD_(dr[3]);
        var drMasa = normalizeRphMasa_(dr[4]);
        var drMp = normalizeRphString_(dr[6]);
        var drKelas = normalizeRphString_(dr[7]);
        if (drDate === tarikhPdp && drMp === targetMpNorm && drKelas === targetKelasNorm) {
          if (!targetMasaNorm || !drMasa || drMasa === targetMasaNorm) {
            matchedRowNum = d + 1;
            reqId = drId;
            existingRphId = drRphId;
            break;
          }
        }
      }
    }

    var finalId = reqId || Utilities.getUuid();
    var finalRphId = reqRphId || existingRphId || '';

    var hadirArr = parseKehadiranPipeList_(payload.hadir);
    var hadirLower = {};
    hadirArr.forEach(function (stu) {
      hadirLower[stu.toLowerCase()] = true;
    });
    var rawTidakHadir = parseKehadiranPipeList_(payload.tidak_hadir);
    var tidakHadirArr = rawTidakHadir.filter(function (stu) {
      return !hadirLower[stu.toLowerCase()];
    });

    var tarikhLaporan = getNowDateTimeMY_();

    // Pautkan kolum P pada RPH jika RPH wujud dalam Sheet Peribadi
    var linkRes = { linkedRphId: '', linkedMasa: '' };
    try {
      linkRes = syncKehadiranLinkToTeacherRphSheet_(auth.email, targetSesi, {
        rphId: finalRphId,
        tarikh_pdp: tarikhPdp,
        mata_pelajaran: mp,
        kelas: kelas,
        masa: masa,
        kehadiranId: finalId,
        clear: false,
      });
      if (linkRes && linkRes.linkedRphId && !finalRphId) {
        finalRphId = linkRes.linkedRphId;
      }
      if (linkRes && linkRes.linkedMasa && !masa) {
        masa = linkRes.linkedMasa;
      }
    } catch (linkErr) {
      Logger.log('WARNING syncKehadiranLinkToTeacherRphSheet_: ' + linkErr.toString());
    }

    var rowData = [
      finalId,
      finalRphId,
      auth.email,
      tarikhPdp,
      escapeSheetValue(masa),
      tarikhLaporan,
      escapeSheetValue(mp),
      escapeSheetValue(kelas),
      escapeSheetValue(joinKehadiranPipeList_(hadirArr)),
      escapeSheetValue(joinKehadiranPipeList_(tidakHadirArr)),
      hadirArr.length,
      tidakHadirArr.length,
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

    var savedRecord = mapKehadiranRowToObject_(rowData, matchedRowNum);

    var pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    pendingMap[finalId] = true;
    var pendingSyncIds = saveKehadiranPendingSyncSet_(targetSesi, pendingMap);
    userKehadiranCacheWarmFromSheet_(auth.email, targetSesi);

    return {
      success: true,
      sesi: targetSesi,
      record: savedRecord,
      kehadiranId: finalId,
      linkedRphId: finalRphId || '',
      pendingSyncIds: pendingSyncIds,
      message: 'Rekod kehadiran murid berjaya disimpan.',
    };
  } catch (e) {
    return {
      success: false,
      message: 'Gagal menyimpan rekod kehadiran: ' + (e.message || e.toString()),
    };
  } finally {
    lock.releaseLock();
  }
}

function executeImmediateKehadiranSync_(email, targetSesi, recordsToSync) {
  if (!Array.isArray(recordsToSync) || recordsToSync.length === 0) {
    return { synced: false, count: 0, mode: 'none' };
  }

  var ids = recordsToSync.map(function (r) {
    return r.id;
  });

  if (typeof apiRelayOwnerOperation === 'function') {
    try {
      var relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'KEHADIRAN_SYNC_RECORDS_TO_SESSION',
          payload: {
            sesi: targetSesi,
            records: recordsToSync,
          },
        }),
      );
      if (relayRes && relayRes.success) {
        return {
          synced: true,
          mode: 'immediate',
          count: (relayRes.data && relayRes.data.syncedCount) || recordsToSync.length,
          ids: ids,
        };
      }
    } catch (relayErr) {
      Logger.log('executeImmediateKehadiranSync_ relay fallback to queue: ' + relayErr.toString());
    }
  }

  var qRes = queueKehadiranSync(email, { scope: 'ids', ids: ids }, targetSesi);
  return {
    synced: false,
    queued: !!(qRes && qRes.success),
    mode: 'queued',
    count: ids.length,
    queueKey: qRes && qRes.queueKey ? qRes.queueKey : '',
    ids: ids,
  };
}

function apiSyncKehadiranImmediate(payloadJson, sesi) {
  try {
    var auth = requireActiveKehadiranUser_();
    var targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    var reqIds = [];
    if (payload.id) reqIds.push(String(payload.id).trim());
    if (Array.isArray(payload.ids)) {
      payload.ids.forEach(function (x) {
        var c = String(x || '').trim();
        if (c && reqIds.indexOf(c) === -1) reqIds.push(c);
      });
    }

    var allRecords = readAllTeacherKehadiranRecordsFromSheet_(auth.email, targetSesi);
    var targetRecords = reqIds.length > 0
      ? allRecords.filter(function (rec) {
        return reqIds.indexOf(rec.id) !== -1;
      })
      : allRecords;

    if (targetRecords.length === 0) {
      return {
        success: true,
        sesi: targetSesi,
        mode: 'none',
        count: 0,
        pendingSyncIds: Object.keys(getKehadiranPendingSyncSet_(targetSesi)),
        message: 'Tiada rekod kehadiran untuk disegerakkan.',
      };
    }

    var syncOutcome = executeImmediateKehadiranSync_(auth.email, targetSesi, targetRecords);
    var pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    if (syncOutcome.synced) {
      targetRecords.forEach(function (rec) {
        delete pendingMap[rec.id];
      });
    } else if (syncOutcome.queued) {
      targetRecords.forEach(function (rec) {
        delete pendingMap[rec.id];
      });
    }
    var remainingPending = saveKehadiranPendingSyncSet_(targetSesi, pendingMap);

    return {
      success: !!(syncOutcome.synced || syncOutcome.queued),
      sesi: targetSesi,
      mode: syncOutcome.mode,
      count: syncOutcome.count,
      pendingSyncIds: remainingPending,
      message: syncOutcome.synced
        ? syncOutcome.count + ' rekod kehadiran berjaya disegerakkan ke Sheet Sesi ' + targetSesi + '.'
        : syncOutcome.count + ' rekod kehadiran dijadualkan untuk penyegerakan automatik ke Sheet Sesi ' + targetSesi + '.',
    };
  } catch (e) {
    return {
      success: false,
      message: 'Ralat penyegerakan kehadiran: ' + (e.message || e.toString()),
    };
  }
}

function apiSyncKehadiranBulk(payloadJson, sesi) {
  try {
    var auth = requireActiveKehadiranUser_();
    var targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    var scope = String(payload.scope || 'pending').trim().toLowerCase();
    var records = readAllTeacherKehadiranRecordsFromSheet_(auth.email, targetSesi);
    if (records.length === 0) {
      return {
        success: true,
        sesi: targetSesi,
        count: 0,
        pendingSyncIds: [],
        message: 'Tiada rekod kehadiran untuk dihantar.',
      };
    }

    var pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    var matchedRecords = [];

    if (scope === 'ids' && Array.isArray(payload.ids)) {
      var reqSet = {};
      payload.ids.forEach(function (id) {
        var c = String(id || '').trim();
        if (c) reqSet[c] = true;
      });
      matchedRecords = records.filter(function (rec) {
        return !!reqSet[rec.id];
      });
    } else if (scope === 'pending') {
      var pendingKeys = Object.keys(pendingMap).filter(function (k) {
        return !!pendingMap[k];
      });
      matchedRecords = pendingKeys.length > 0
        ? records.filter(function (rec) {
          return !!pendingMap[rec.id];
        })
        : records.slice();
    } else if (scope === 'week') {
      var startDate = normalizeRphDateToYMD_(payload.startDate);
      var endDate = normalizeRphDateToYMD_(payload.endDate);
      matchedRecords = records.filter(function (rec) {
        return rec.tarikh_pdp && (!startDate || rec.tarikh_pdp >= startDate) && (!endDate || rec.tarikh_pdp <= endDate);
      });
    } else if (scope === 'subject') {
      var targetMp = normalizeRphString_(payload.mata_pelajaran);
      matchedRecords = records.filter(function (rec) {
        return normalizeRphString_(rec.mata_pelajaran) === targetMp;
      });
    } else if (scope === 'class') {
      var targetKelas = normalizeRphString_(payload.kelas);
      matchedRecords = records.filter(function (rec) {
        return normalizeRphString_(rec.kelas) === targetKelas;
      });
    } else {
      matchedRecords = records.slice();
    }

    if (matchedRecords.length === 0) {
      return {
        success: true,
        sesi: targetSesi,
        count: 0,
        pendingSyncIds: Object.keys(pendingMap),
        message: 'Tiada rekod kehadiran yang sepadan dengan pilihan anda.',
      };
    }

    var syncOutcome = executeImmediateKehadiranSync_(auth.email, targetSesi, matchedRecords);
    matchedRecords.forEach(function (rec) {
      delete pendingMap[rec.id];
    });
    var remainingPending = saveKehadiranPendingSyncSet_(targetSesi, pendingMap);

    return {
      success: !!(syncOutcome.synced || syncOutcome.queued),
      sesi: targetSesi,
      mode: syncOutcome.mode,
      count: matchedRecords.length,
      pendingSyncIds: remainingPending,
      message: syncOutcome.synced
        ? matchedRecords.length + ' rekod kehadiran berjaya dihantar dan disegerakkan ke Sheet Sesi ' + targetSesi + '.'
        : matchedRecords.length + ' rekod kehadiran dijadualkan untuk penghantaran ke Sheet Sesi ' + targetSesi + ' (diproses oleh trigger sistem).',
    };
  } catch (e) {
    return {
      success: false,
      message: 'Ralat segerak kehadiran: ' + (e.message || e.toString()),
    };
  }
}

function apiDeleteKehadiranRecord(kehadiranId, sesi) {
  var lock = LockService.getUserLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    var auth = requireActiveKehadiranUser_();
    var targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    var cleanId = String(kehadiranId || '').trim();
    if (!cleanId) {
      return { success: false, message: 'ID rekod kehadiran diperlukan.' };
    }

    var sheet = getTeacherSheetKehadiran(auth.email, targetSesi);
    if (!sheet) {
      return { success: false, message: 'Sheet KehadiranMurid peribadi guru tidak dijumpai.' };
    }

    var data = sheet.getDataRange().getValues();
    var deletedRow = false;
    for (var i = data.length - 1; i >= 1; i--) {
      var rId = String(data[i][0] || '').trim();
      var rEmail = String(data[i][2] || '').trim().toLowerCase();
      if (rId === cleanId) {
        if (rEmail && rEmail !== auth.email) {
          return { success: false, message: 'Akses ditolak. Rekod kehadiran ini milik pengguna lain.' };
        }
        sheet.deleteRow(i + 1);
        deletedRow = true;
      }
    }

    SpreadsheetApp.flush();

    try {
      syncKehadiranLinkToTeacherRphSheet_(auth.email, targetSesi, {
        kehadiranId: cleanId,
        clear: true,
      });
    } catch (linkErr) {
      Logger.log('WARNING apiDeleteKehadiranRecord RPH clear: ' + linkErr.toString());
    }

    var pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    delete pendingMap[cleanId];
    var pendingSyncIds = saveKehadiranPendingSyncSet_(targetSesi, pendingMap);
    userKehadiranCacheWarmFromSheet_(auth.email, targetSesi);

    var syncedDelete = false;
    if (typeof apiRelayOwnerOperation === 'function') {
      try {
        var relayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'KEHADIRAN_DELETE_RECORD_IN_SESSION',
            payload: {
              sesi: targetSesi,
              kehadiranId: cleanId,
            },
          }),
        );
        syncedDelete = !!(relayRes && relayRes.success);
      } catch (relayDelErr) {
        syncedDelete = false;
      }
    }
    if (!syncedDelete) {
      queueKehadiranDelete(auth.email, cleanId, targetSesi);
    }

    return {
      success: true,
      sesi: targetSesi,
      deleted: deletedRow,
      syncedDelete: syncedDelete,
      pendingSyncIds: pendingSyncIds,
      message: syncedDelete
        ? 'Rekod kehadiran berjaya dipadam daripada Sheet Peribadi & Sheet Sesi.'
        : 'Rekod kehadiran berjaya dipadam dan dijadualkan untuk pemadaman di Sheet Sesi.',
    };
  } catch (e) {
    return {
      success: false,
      message: 'Gagal memadam rekod kehadiran: ' + (e.message || e.toString()),
    };
  } finally {
    lock.releaseLock();
  }
}

function apiGetKehadiranDashboardData(payloadJson, sesi) {
  try {
    var auth = requireActiveKehadiranUser_();
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    var targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    payload.sesi = targetSesi;

    if (typeof apiRelayOwnerOperation === 'function') {
      try {
        var relayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'KEHADIRAN_GET_DASHBOARD_DATA',
            payload: payload,
          }),
        );
        if (relayRes && relayRes.success && relayRes.data) {
          return { success: true, data: relayRes.data };
        }
      } catch (relayErr) {
        Logger.log('apiGetKehadiranDashboardData relay warning: ' + relayErr.toString());
      }
    }

    var directData = getKehadiranDashboardDataAsOwner_(payload, auth.userInfo);
    return { success: true, data: directData };
  } catch (e) {
    return {
      success: false,
      message: 'Gagal memuatkan papan pemuka kehadiran: ' + (e.message || e.toString()),
    };
  }
}

// ==========================================
// 5. OPERASI OWNER RELAY (USER_DEPLOYING)
// ==========================================

function syncKehadiranRecordsToSessionAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif) {
    throw new Error('Akses ditolak. Hanya pengguna aktif dibenarkan menyegerakkan kehadiran.');
  }
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
  var actorEmail = String(actorUser.emel_guru || actorUser.email || '').trim().toLowerCase();
  if (!actorEmail) {
    throw new Error('Emel pelapor tidak sah.');
  }

  var incoming = Array.isArray(p.records) ? p.records : [];
  if (incoming.length === 0) {
    return { sesi: targetSesi, syncedCount: 0 };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheetContainer = getContainerSheetKehadiran(targetSesi);
    var dataContainer = sheetContainer.getDataRange().getValues();
    var colCount = KEHADIRAN_SHEET_HEADERS.length;
    var rowIdxById = {};
    for (var j = 1; j < dataContainer.length; j++) {
      var cId = String(dataContainer[j][0] || '').trim();
      if (cId) rowIdxById[cId] = j + 1;
    }

    var toUpdate = [];
    var toInsert = [];
    var rphLinkPairs = [];

    for (var i = 0; i < incoming.length; i++) {
      var rec = incoming[i] || {};
      var recId = String(rec.id || '').trim();
      if (!recId) continue;

      var recEmail = String(rec.emel_guru || actorEmail).trim().toLowerCase();
      if (recEmail !== actorEmail) {
        throw new Error('Akses ditolak. Tidak dibenarkan menulis rekod milik guru lain.');
      }

      var hadirArr = parseKehadiranPipeList_(rec.hadir);
      var tidakHadirArr = parseKehadiranPipeList_(rec.tidak_hadir);
      var tarikhPdp = normalizeRphDateToYMD_(rec.tarikh_pdp);
      var masa = String(rec.masa || '').trim();
      var tarikhLaporan = formatKehadiranTimestamp_(rec.tarikh_laporan) || getNowDateTimeMY_();
      var mp = String(rec.mata_pelajaran || '').trim();
      var kelas = String(rec.kelas || '').replace(/\s+/g, ' ').trim();
      var idRph = String(rec.id_rph || '').trim();

      var rowArr = [
        recId,
        idRph,
        actorEmail,
        tarikhPdp,
        escapeSheetValue(masa),
        tarikhLaporan,
        escapeSheetValue(mp),
        escapeSheetValue(kelas),
        escapeSheetValue(joinKehadiranPipeList_(hadirArr)),
        escapeSheetValue(joinKehadiranPipeList_(tidakHadirArr)),
        hadirArr.length,
        tidakHadirArr.length,
      ];

      var existingRowIdx = rowIdxById[recId];
      if (existingRowIdx) {
        var existingOwnerEmail = String((dataContainer[existingRowIdx - 1] && dataContainer[existingRowIdx - 1][2]) || '')
          .trim()
          .toLowerCase();
        if (existingOwnerEmail && existingOwnerEmail !== actorEmail) {
          throw new Error('Konflik ID rekod kehadiran dengan pengguna lain.');
        }
        toUpdate.push({ rowIndex: existingRowIdx, data: rowArr });
        dataContainer[existingRowIdx - 1] = rowArr;
      } else {
        toInsert.push(rowArr);
      }

      rphLinkPairs.push({
        kehadiranId: recId,
        id_rph: idRph,
        tarikh_pdp: tarikhPdp,
        mata_pelajaran: mp,
        kelas: kelas,
        masa: masa,
      });
    }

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
    }

    // Selaraskan pautan kolum P pada RPH Sheet Sesi jika baris RPH berkenaan sudah wujud
    try {
      var sheetRphSesi = getContainerSheetRPH(targetSesi);
      if (sheetRphSesi && sheetRphSesi.getLastRow() > 1 && rphLinkPairs.length > 0) {
        var rphData = sheetRphSesi.getDataRange().getValues();
        var rphIdRowMap = {};
        var rphSlotRowMap = {};
        for (var r = 1; r < rphData.length; r++) {
          var rr = rphData[r];
          if (String(rr[2] || '').trim().toLowerCase() !== actorEmail) continue;
          var rId = String(rr[0] || '').trim();
          if (rId) rphIdRowMap[rId] = r + 1;
          var slotKey =
            normalizeRphDateToYMD_(rr[3]) +
            '::' +
            normalizeRphString_(rr[4]) +
            '::' +
            normalizeRphString_(rr[5]) +
            '::' +
            normalizeRphMasa_(rr[6]);
          rphSlotRowMap[slotKey] = r + 1;
        }
        rphLinkPairs.forEach(function (pair) {
          var targetRow = pair.id_rph ? rphIdRowMap[pair.id_rph] : 0;
          if (!targetRow) {
            var sk =
              pair.tarikh_pdp +
              '::' +
              normalizeRphString_(pair.mata_pelajaran) +
              '::' +
              normalizeRphString_(pair.kelas) +
              '::' +
              normalizeRphMasa_(pair.masa);
            targetRow = rphSlotRowMap[sk] || 0;
          }
          if (targetRow > 1) {
            var curVal = String(rphData[targetRow - 1][15] || '').trim();
            if (curVal !== pair.kehadiranId) {
              sheetRphSesi.getRange(targetRow, 16).setValue(pair.kehadiranId);
            }
          }
        });
      }
    } catch (rphLinkErr) {
      Logger.log('syncKehadiranRecordsToSessionAsOwner_ RPH link warning: ' + rphLinkErr.toString());
    }

    SpreadsheetApp.flush();
    invalidateKehadiranCardSummaryCache_(targetSesi);
    invalidateJadualKehadiranCache_(targetSesi);
    return {
      sesi: targetSesi,
      syncedCount: toUpdate.length + toInsert.length,
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteKehadiranRecordInSessionAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif) {
    throw new Error('Akses ditolak.');
  }
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
  var actorEmail = String(actorUser.emel_guru || actorUser.email || '').trim().toLowerCase();
  var cleanId = String(p.kehadiranId || p.id || '').trim();
  if (!cleanId) {
    throw new Error('ID rekod kehadiran diperlukan.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var deleted = deleteKehadiranFromContainerAsOwner_(cleanId, actorEmail, targetSesi);
    try {
      var sheetRphSesi = getContainerSheetRPH(targetSesi);
      if (sheetRphSesi && sheetRphSesi.getLastRow() > 1) {
        var rphData = sheetRphSesi.getDataRange().getValues();
        for (var r = 1; r < rphData.length; r++) {
          if (
            String(rphData[r][2] || '').trim().toLowerCase() === actorEmail &&
            String(rphData[r][15] || '').trim() === cleanId
          ) {
            sheetRphSesi.getRange(r + 1, 16).setValue('');
          }
        }
      }
    } catch (rErr) { }
    SpreadsheetApp.flush();
    invalidateKehadiranCardSummaryCache_(targetSesi);
    invalidateJadualKehadiranCache_(targetSesi);
    return { sesi: targetSesi, deleted: deleted };
  } finally {
    lock.releaseLock();
  }
}

function parseClockMinutesFromMasa_(masaStr) {
  var raw = String(masaStr || '').trim();
  if (!raw) return null;

  var matches = [];
  var re = /(\d{1,2})\s*[:.]\s*(\d{2})(?:\s*(am|pm|pg|ptg|mlm|tgh))?/gi;
  var m;
  while ((m = re.exec(raw)) !== null) {
    var hh = parseInt(m[1], 10);
    var mm = parseInt(m[2], 10);
    var suf = String(m[3] || '').toLowerCase();
    if (isNaN(hh) || isNaN(mm) || mm > 59 || hh > 23) continue;
    if ((suf === 'pm' || suf === 'ptg' || suf === 'mlm') && hh < 12) hh += 12;
    if (suf === 'tgh' && hh >= 1 && hh < 12) hh += 12;
    if ((suf === 'am' || suf === 'pg') && hh === 12) hh = 0;
    matches.push(hh * 60 + mm);
  }
  if (matches.length >= 2) {
    var startMin = matches[0];
    var endMin = matches[1];
    if (endMin < startMin && startMin <= 12 * 60 && endMin + 12 * 60 <= 23 * 60) {
      endMin += 12 * 60;
    }
    return { startMin: startMin, endMin: endMin };
  }
  if (matches.length === 1) {
    return { startMin: matches[0], endMin: matches[0] + 60 };
  }
  return null;
}

function evaluateKehadiranPresence_(tarikhPdp, masa, tarikhLaporan) {
  var pdpYmd = normalizeRphDateToYMD_(tarikhPdp);
  var lapFull = formatKehadiranTimestamp_(tarikhLaporan);
  if (!pdpYmd || !lapFull) {
    return { status: 'tiada_data', label: 'Tiada Data', dayDiff: 0 };
  }

  var lapYmd = lapFull.substring(0, 10);
  var pdpDate = new Date(pdpYmd + 'T12:00:00');
  var lapDate = new Date(lapYmd + 'T12:00:00');
  var dayDiff = Math.round((lapDate.getTime() - pdpDate.getTime()) / 86400000);

  if (lapYmd === pdpYmd) {
    var slotWindow = parseClockMinutesFromMasa_(masa);
    var timeMatch = lapFull.match(/\b(\d{2}):(\d{2})/);
    if (slotWindow && timeMatch) {
      var lapMin = parseInt(timeMatch[1], 10) * 60 + parseInt(timeMatch[2], 10);
      if (lapMin >= slotWindow.startMin - 15 && lapMin <= slotWindow.endMin + 45) {
        return { status: 'semasa_pdp', label: 'Semasa Waktu PdP', dayDiff: 0 };
      }
      if (lapMin < slotWindow.startMin - 15) {
        return { status: 'hari_sama', label: 'Hari Sama (Sebelum PdP)', dayDiff: 0 };
      }
      return { status: 'hari_sama', label: 'Hari PdP Sama (Selepas Slot)', dayDiff: 0 };
    }
    return { status: 'hari_sama', label: 'Hari PdP Sama', dayDiff: 0 };
  }

  if (dayDiff > 0) {
    return {
      status: 'tarikh_lain_lewat',
      label: 'Tarikh Lain (+' + dayDiff + ' hari)',
      dayDiff: dayDiff,
    };
  }
  return {
    status: 'tarikh_lain_awal',
    label: 'Sebelum Tarikh PdP (' + dayDiff + ' hari)',
    dayDiff: dayDiff,
  };
}

function extractArasLabelFromClass_(className, arasKelas) {
  var cls = String(className || '').replace(/\s+/g, ' ').trim();
  if (!cls) return 'Lain-lain';
  var prefix = String(arasKelas || 'Tingkatan').trim() === 'Tahun' ? 'Tahun' : 'Tingkatan';
  var mNum = cls.match(/^(?:TINGKATAN\s+|TAHUN\s+|T|Y)?([1-6])\b/i);
  if (mNum && mNum[1]) {
    return prefix + ' ' + mNum[1];
  }
  var mSpecial = cls.match(/^(PERALIHAN|PRASEKOLAH|PPKI|TINGKATAN\s*6|T6)/i);
  if (mSpecial && mSpecial[1]) {
    return mSpecial[1].toUpperCase();
  }
  return 'Lain-lain';
}

function canUserEditKehadiranMuktamad_(userInfo, targetSesi) {
  if (!userInfo || !userInfo.authorized || !userInfo.aktif) return false;
  if (userInfo.ia_pelawat && !(userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom)) return false;
  if (typeof isSessionArchived_ === 'function' && isSessionArchived_(targetSesi)) return false;
  return true;
}

function isBetterSchoolDayCandidate_(cand, prev) {
  if (!prev) return true;
  var candCustom = Boolean(String(cand.muktamad || '').trim());
  var prevCustom = Boolean(String(prev.muktamad || '').trim());
  if (candCustom !== prevCustom) return candCustom;
  if (candCustom && prevCustom) {
    var cTm = String(cand.tarikh_muktamad || '');
    var pTm = String(prev.tarikh_muktamad || '');
    if (cTm !== pTm) return cTm > pTm;
  }
  var cTl = String(cand.tarikh_laporan || cand.latestLaporanTs || '');
  var pTl = String(prev.tarikh_laporan || prev.latestLaporanTs || '');
  if (cTl !== pTl) return cTl > pTl;
  return (Number(cand.rowIdx) || 0) > (Number(prev.rowIdx) || 0);
}

function pickSchoolDayWinnerFromList_(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  var winner = list[0];
  for (var i = 1; i < list.length; i++) {
    if (isBetterSchoolDayCandidate_(list[i], winner)) {
      winner = list[i];
    }
  }
  return winner;
}

function getKehadiranDashboardDataAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif) {
    throw new Error('Akses ditolak.');
  }
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var actorEmail = String(actorUser.emel_guru || actorUser.email || '').trim().toLowerCase();
  var canViewPresence = typeof canUserViewPantau_ === 'function' ? canUserViewPantau_(actorUser) : false;

  var sysInfo = typeof loadSystemInfoFromSheet_ === 'function' ? loadSystemInfoFromSheet_() : {};
  var arasKelas = String((sysInfo && sysInfo.aras_kelas) || 'Tingkatan').trim() === 'Tahun' ? 'Tahun' : 'Tingkatan';
  var schoolName = String((sysInfo && sysInfo.nama_sekolah) || '').trim();
  var idLogoSekolah = String((sysInfo && sysInfo.id_logo_sekolah) || '').trim();

  var teacherNameByEmail = {};
  try {
    var shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      var gRows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
      for (var g = 0; g < gRows.length; g++) {
        var em = String(gRows[g][0] || '').trim().toLowerCase();
        var nm = String(gRows[g][1] || '').trim();
        if (em) teacherNameByEmail[em] = nm || em;
      }
    }
  } catch (gErr) { }

  var sheetContainer = getContainerSheetKehadiran(targetSesi);
  var rawRows = sheetContainer && sheetContainer.getLastRow() > 1 ? sheetContainer.getDataRange().getValues() : [];
  var records = [];
  var classSet = {};
  var subjectSet = {};
  var arasSet = {};

  for (var i = 1; i < rawRows.length; i++) {
    var row = rawRows[i];
    var id = String(row[0] || '').trim();
    if (!id) continue;
    var rowEmail = String(row[2] || '').trim().toLowerCase();
    var tarikhPdp = normalizeRphDateToYMD_(row[3]);
    var masa = String(row[4] || '').trim();
    var tarikhLaporan = formatKehadiranTimestamp_(row[5]);
    var mp = String(row[6] || '').trim();
    var kelas = String(row[7] || '').replace(/\s+/g, ' ').trim();
    var tidakHadirList = parseKehadiranPipeList_(row[9]);
    var hadirCount = parseInt(row[10], 10);
    if (isNaN(hadirCount)) hadirCount = parseKehadiranPipeList_(row[8]).length;
    var thCount = parseInt(row[11], 10);
    if (isNaN(thCount)) thCount = tidakHadirList.length;
    var muktamadEmail = String(row[12] || '').trim().toLowerCase();
    var tarikhMuktamad = formatKehadiranTimestamp_(row[13]);

    var aras = extractArasLabelFromClass_(kelas, arasKelas);
    if (kelas) classSet[kelas] = true;
    if (mp) subjectSet[mp] = true;
    if (aras) arasSet[aras] = true;

    var presence = evaluateKehadiranPresence_(tarikhPdp, masa, tarikhLaporan);
    var exposeTeacher = canViewPresence || rowEmail === actorEmail;

    records.push({
      id: id,
      id_rph: String(row[1] || '').trim(),
      emel_guru: exposeTeacher ? rowEmail : '',
      nama_guru: exposeTeacher ? (teacherNameByEmail[rowEmail] || rowEmail) : '',
      nama_guru_laporan: teacherNameByEmail[rowEmail] || rowEmail || '',
      tarikh_pdp: tarikhPdp,
      masa: masa,
      tarikh_laporan: tarikhLaporan,
      mata_pelajaran: mp,
      kelas: kelas,
      aras: aras,
      jumlah_hadir: hadirCount,
      jumlah_tidak_hadir: thCount,
      jumlah_murid: hadirCount + thCount,
      tidak_hadir: tidakHadirList,
      muktamad: muktamadEmail,
      muktamad_nama: muktamadEmail ? (teacherNameByEmail[muktamadEmail] || muktamadEmail) : '',
      tarikh_muktamad: tarikhMuktamad,
      presenceStatus: exposeTeacher ? presence.status : '',
      presenceLabel: exposeTeacher ? presence.label : '',
      presenceDayDiff: exposeTeacher ? presence.dayDiff : 0,
    });
  }

  records.sort(function (a, b) {
    var dCmp = String(b.tarikh_pdp || '').localeCompare(String(a.tarikh_pdp || ''));
    if (dCmp !== 0) return dCmp;
    return String(a.kelas || '').localeCompare(String(b.kelas || ''), undefined, { numeric: true, sensitivity: 'base' });
  });

  var weeks = [];
  try {
    weeks = processCalendarWeeks(false, true, targetSesi) || [];
  } catch (wErr) {
    weeks = [];
  }

  return {
    sesi: targetSesi,
    isArchived: isSessionArchived_(targetSesi),
    canEditMuktamad: canUserEditKehadiranMuktamad_(actorUser, targetSesi),
    arasKelas: arasKelas,
    schoolName: schoolName,
    idLogoSekolah: idLogoSekolah,
    canViewPresence: canViewPresence,
    classes: Object.keys(classSet).sort(function (a, b) {
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    }),
    subjects: Object.keys(subjectSet).sort(function (a, b) {
      return a.localeCompare(b, 'ms', { sensitivity: 'base' });
    }),
    arasList: Object.keys(arasSet).sort(function (a, b) {
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    }),
    weeks: weeks,
    records: records,
    fetchedAt: getNowDateTimeMY_(),
  };
}

// ==========================================
// RINGKASAN KAD KEHADIRAN INDEX.HTML (SCRIPT CACHE 2 MINIT)
// ==========================================

function getTodayYmdMY_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
}

function getKehadiranCardSummaryCacheKey_(sesi, todayYmd) {
  var safeSesi = String(sesi || '').trim() || 'DEFAULT';
  var safeDate = String(todayYmd || getTodayYmdMY_()).trim();
  return 'KEHAD_IDX_CARD_V1_' + safeSesi + '_' + safeDate;
}

function invalidateKehadiranCardSummaryCache_(sesi) {
  try {
    var targetSesi = String(sesi || '').trim();
    if (!targetSesi) return;
    CacheService.getScriptCache().remove(getKehadiranCardSummaryCacheKey_(targetSesi, getTodayYmdMY_()));
  } catch (e) { }
}

function apiGetKehadiranCardSummary(sesi) {
  try {
    requireActiveKehadiranUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var todayYmd = getTodayYmdMY_();
    var cacheKey = getKehadiranCardSummaryCacheKey_(targetSesi, todayYmd);
    var cache = CacheService.getScriptCache();

    try {
      var cachedRaw = cache.get(cacheKey);
      if (cachedRaw) {
        var cachedObj = JSON.parse(cachedRaw);
        if (cachedObj && typeof cachedObj === 'object') {
          return { success: true, data: cachedObj, fromCache: true };
        }
      }
    } catch (cErr) { }

    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'KEHADIRAN_GET_CARD_SUMMARY',
        payload: { sesi: targetSesi, todayYmd: todayYmd },
      }),
    );

    if (relayRes && relayRes.success && relayRes.data) {
      try {
        var serialized = JSON.stringify(relayRes.data);
        if (serialized.length < 95000) {
          cache.put(cacheKey, serialized, 120);
        }
      } catch (putErr) { }
      return { success: true, data: relayRes.data, fromCache: false };
    }

    return {
      success: false,
      message: (relayRes && relayRes.error) || 'Gagal memuatkan ringkasan kehadiran.',
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
    };
  }
}

function getKehadiranCardSummaryAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif) {
    throw new Error('Akses ditolak.');
  }
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var todayYmd = /^\d{4}-\d{2}-\d{2}$/.test(String(p.todayYmd || '').trim())
    ? String(p.todayYmd).trim()
    : getTodayYmdMY_();

  var toDayMonth = function (ymd) {
    var parts = String(ymd || '').split('-');
    return parts.length === 3 ? parts[2] + '/' + parts[1] : String(ymd || '');
  };

  var naturalSort = function (a, b) {
    return String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });
  };

  // 1. Ambil semua kelas rasmi daripada KelasMurid sesi berkenaan
  var classSet = {};
  try {
    var shKM = getSheetKelasMurid(targetSesi);
    if (shKM && shKM.getLastRow() > 1) {
      var kmRows = shKM.getRange(2, 2, shKM.getLastRow() - 1, 1).getValues();
      for (var k = 0; k < kmRows.length; k++) {
        var cName = String(kmRows[k][0] || '').replace(/\s+/g, ' ').trim();
        if (cName) classSet[cName.toUpperCase()] = cName;
      }
    }
  } catch (kmErr) {
    Logger.log('getKehadiranCardSummaryAsOwner_ KelasMurid warning: ' + kmErr.toString());
  }

  // 2. Baca KehadiranMurid dan pilih laporan terkini setiap (tarikh_pdp, kelas)
  var latestByDateAndClass = {};
  var datesWithData = {};
  var classesInRecords = {};
  var maxRecordedDateYmd = '';

  var shKehad = getContainerSheetKehadiran(targetSesi);
  var rawRows = shKehad && shKehad.getLastRow() > 1 ? shKehad.getDataRange().getValues() : [];
  for (var i = 1; i < rawRows.length; i++) {
    var row = rawRows[i];
    var id = String(row[0] || '').trim();
    if (!id) continue;
    var tarikhPdp = normalizeRphDateToYMD_(row[3]);
    var kelas = String(row[7] || '').replace(/\s+/g, ' ').trim();
    if (!tarikhPdp || !kelas) continue;

    var kelasKey = kelas.toUpperCase();
    if (!classesInRecords[kelasKey]) classesInRecords[kelasKey] = kelas;

    var tarikhLaporan = formatKehadiranTimestamp_(row[5]);
    var hadirCount = parseInt(row[10], 10);
    if (isNaN(hadirCount)) hadirCount = parseKehadiranPipeList_(row[8]).length;
    var thCount = parseInt(row[11], 10);
    if (isNaN(thCount)) thCount = parseKehadiranPipeList_(row[9]).length;
    var muktamadEmail = String(row[12] || '').trim().toLowerCase();
    var tarikhMuktamad = formatKehadiranTimestamp_(row[13]);

    var dateKey = tarikhPdp;
    if (!latestByDateAndClass[dateKey]) latestByDateAndClass[dateKey] = {};
    var prev = latestByDateAndClass[dateKey][kelasKey];
    var cand = {
      kelas: kelas,
      hadir: hadirCount,
      th: thCount,
      latestLaporanTs: tarikhLaporan,
      tarikh_laporan: tarikhLaporan,
      muktamad: muktamadEmail,
      tarikh_muktamad: tarikhMuktamad,
      rowIdx: i,
    };
    if (isBetterSchoolDayCandidate_(cand, prev)) {
      latestByDateAndClass[dateKey][kelasKey] = cand;
    }

    datesWithData[dateKey] = true;
    if (!maxRecordedDateYmd || dateKey > maxRecordedDateYmd) {
      maxRecordedDateYmd = dateKey;
    }
  }

  // Fallback hanya jika KelasMurid kosong sepenuhnya
  var classKeys = Object.keys(classSet);
  if (classKeys.length === 0) {
    classSet = classesInRecords;
    classKeys = Object.keys(classSet);
  }
  var sortedClasses = classKeys
    .map(function (ck) {
      return classSet[ck];
    })
    .sort(naturalSort);

  // 3. Tentukan sama ada hari ini ialah hari persekolahan berdasarkan KalendarCuti sesi
  var weeks = [];
  try {
    weeks = processCalendarWeeks(false, true, targetSesi) || [];
  } catch (wErr) {
    weeks = [];
  }

  var isSchoolDayToday = false;
  for (var wi = 0; wi < weeks.length; wi++) {
    var wDays = weeks[wi].days || weeks[wi].daysInWeek || [];
    for (var di = 0; di < wDays.length; di++) {
      if (String(wDays[di].date || '').trim() === todayYmd) {
        isSchoolDayToday = true;
        break;
      }
    }
    if (isSchoolDayToday) break;
  }

  var roundPct = function (h, tot) {
    return tot > 0 ? Math.round((h / tot) * 1000) / 10 : null;
  };

  // 4A. Mod HARI PERSEKOLAHAN: papar H & TH laporan terakhir hari semasa bagi semua kelas
  if (isSchoolDayToday) {
    var todayMap = latestByDateAndClass[todayYmd] || {};
    var totH = 0;
    var totTH = 0;
    var recordedClasses = 0;

    var rowsToday = sortedClasses.map(function (kelasName) {
      var rec = todayMap[kelasName.toUpperCase()];
      if (rec) {
        var total = rec.hadir + rec.th;
        totH += rec.hadir;
        totTH += rec.th;
        recordedClasses++;
        return {
          kelas: kelasName,
          hasData: true,
          hadir: rec.hadir,
          th: rec.th,
          total: total,
          pct: roundPct(rec.hadir, total),
          latestLaporanTs: rec.latestLaporanTs,
        };
      }
      return {
        kelas: kelasName,
        hasData: false,
        hadir: null,
        th: null,
        total: 0,
        pct: null,
        latestLaporanTs: '',
      };
    });

    var grandTot = totH + totTH;
    return {
      sesi: targetSesi,
      isArchived: isSessionArchived_(targetSesi),
      mode: 'TODAY',
      isSchoolDay: true,
      todayYmd: todayYmd,
      dateLabel: toDayMonth(todayYmd),
      weekValue: '',
      weekLabel: '',
      weekRange: '',
      isFallbackWeek: false,
      totalClasses: sortedClasses.length,
      recordedClasses: recordedClasses,
      totH: totH,
      totTH: totTH,
      avgPct: roundPct(totH, grandTot),
      rows: rowsToday,
    };
  }

  // 4B. Mod BUKAN HARI PERSEKOLAHAN: minggu kalendar terkini yang telah berlangsung (fallback minggu terakhir berekod)
  var weekHasData = function (wObj) {
    var days = (wObj && (wObj.days || wObj.daysInWeek)) || [];
    for (var j = 0; j < days.length; j++) {
      var dy = String(days[j].date || '').trim();
      if (dy && datesWithData[dy]) return true;
    }
    return false;
  };

  var latestStartedIdx = -1;
  for (var idx = 0; idx < weeks.length; idx++) {
    var startYmd = String(weeks[idx].startDate || '').trim();
    if (startYmd && startYmd <= todayYmd) {
      latestStartedIdx = idx;
    }
  }

  var chosenWeekIdx = -1;
  var isFallbackWeek = false;
  if (latestStartedIdx >= 0 && weekHasData(weeks[latestStartedIdx])) {
    chosenWeekIdx = latestStartedIdx;
  } else {
    for (var b = latestStartedIdx >= 0 ? latestStartedIdx - 1 : weeks.length - 1; b >= 0; b--) {
      if (weekHasData(weeks[b])) {
        chosenWeekIdx = b;
        isFallbackWeek = latestStartedIdx >= 0 && b !== latestStartedIdx;
        break;
      }
    }
    if (chosenWeekIdx === -1 && latestStartedIdx >= 0) {
      chosenWeekIdx = latestStartedIdx;
    } else if (chosenWeekIdx === -1 && weeks.length > 0) {
      for (var f = weeks.length - 1; f >= 0; f--) {
        if (weekHasData(weeks[f])) {
          chosenWeekIdx = f;
          isFallbackWeek = true;
          break;
        }
      }
      if (chosenWeekIdx === -1) chosenWeekIdx = 0;
    }
  }

  var targetDates = [];
  var weekValue = '';
  var weekLabel = '';
  var weekRange = '';

  if (chosenWeekIdx >= 0 && weeks[chosenWeekIdx]) {
    var cw = weeks[chosenWeekIdx];
    weekValue = String(cw.value || '');
    var rawNum = weekValue.replace(/^week-/i, '');
    weekLabel = rawNum ? 'M' + rawNum : String(cw.label || '').split(':')[0] || 'Minggu';
    weekRange =
      cw.startDate && cw.endDate
        ? cw.startDate === cw.endDate
          ? toDayMonth(cw.startDate)
          : toDayMonth(cw.startDate) + '–' + toDayMonth(cw.endDate)
        : '';
    var cwDays = cw.days || cw.daysInWeek || [];
    for (var dIdx = 0; dIdx < cwDays.length; dIdx++) {
      var dStr = String(cwDays[dIdx].date || '').trim();
      if (dStr) targetDates.push(dStr);
    }
  } else if (maxRecordedDateYmd) {
    // Fallback sekiranya KalendarCuti belum lengkap
    targetDates = Object.keys(datesWithData)
      .sort()
      .slice(-5);
    weekLabel = 'Terkini';
    weekRange =
      targetDates.length > 1
        ? toDayMonth(targetDates[0]) + '–' + toDayMonth(targetDates[targetDates.length - 1])
        : toDayMonth(maxRecordedDateYmd);
    isFallbackWeek = true;
  }

  var wTotH = 0;
  var wTotTH = 0;
  var wRecordedClasses = 0;

  var rowsWeekly = sortedClasses.map(function (kelasName) {
    var ck = kelasName.toUpperCase();
    var cH = 0;
    var cTH = 0;
    var daysRecorded = 0;
    for (var ti = 0; ti < targetDates.length; ti++) {
      var dayMap = latestByDateAndClass[targetDates[ti]];
      if (dayMap && dayMap[ck]) {
        cH += dayMap[ck].hadir;
        cTH += dayMap[ck].th;
        daysRecorded++;
      }
    }
    if (daysRecorded > 0) {
      var cTot = cH + cTH;
      wTotH += cH;
      wTotTH += cTH;
      wRecordedClasses++;
      return {
        kelas: kelasName,
        hasData: true,
        hadir: cH,
        th: cTH,
        total: cTot,
        pct: roundPct(cH, cTot),
        daysRecorded: daysRecorded,
      };
    }
    return {
      kelas: kelasName,
      hasData: false,
      hadir: null,
      th: null,
      total: 0,
      pct: null,
      daysRecorded: 0,
    };
  });

  var wGrandTot = wTotH + wTotTH;
  return {
    sesi: targetSesi,
    isArchived: isSessionArchived_(targetSesi),
    mode: 'WEEKLY',
    isSchoolDay: false,
    todayYmd: todayYmd,
    dateLabel: toDayMonth(todayYmd),
    weekValue: weekValue,
    weekLabel: weekLabel,
    weekRange: weekRange,
    isFallbackWeek: isFallbackWeek,
    totalClasses: sortedClasses.length,
    recordedClasses: wRecordedClasses,
    totH: wTotH,
    totTH: wTotTH,
    avgPct: roundPct(wTotH, wGrandTot),
    rows: rowsWeekly,
  };
}

// ==========================================
// JADUAL KEHADIRAN KELAS (MINGGU / HARI-TARIKH) — CACHE 2 MINIT
// ==========================================

function getJadualKehadiranCacheVer_(sesi) {
  try {
    return String(CacheService.getScriptCache().get('JAD_KEHAD_VER_' + String(sesi || '').trim()) || '1');
  } catch (e) {
    return '1';
  }
}

function invalidateJadualKehadiranCache_(sesi) {
  try {
    var targetSesi = String(sesi || '').trim();
    if (!targetSesi) return;
    CacheService.getScriptCache().put('JAD_KEHAD_VER_' + targetSesi, String(Date.now()), 21600);
  } catch (e) {}
}

function getJadualKehadiranCacheKey_(sesi, kelas, viewMode, targetKey) {
  var safeSesi = String(sesi || '').trim() || 'DEFAULT';
  var ver = getJadualKehadiranCacheVer_(safeSesi);
  var rawSig = String(kelas || '').trim().toUpperCase() + '|' + String(viewMode || 'MINGGU').toUpperCase() + '|' + String(targetKey || '');
  var digestBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, rawSig, Utilities.Charset.UTF_8);
  var hex = digestBytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('')
    .slice(0, 16);
  return 'JAD_KEHAD_V1_' + safeSesi + '_' + ver + '_' + hex;
}

function apiGetJadualKehadiranKelas(payloadJson, sesi) {
  try {
    requireActiveKehadiranUser_();
    var p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    var targetSesi = getActiveSesiForUser_(sesi || p.sesi);
    var kelas = String(p.kelas || '').replace(/\s+/g, ' ').trim();
    var viewMode = String(p.viewMode || 'MINGGU').trim().toUpperCase() === 'HARIAN' ? 'HARIAN' : 'MINGGU';
    var weekValue = String(p.weekValue || '').trim();
    var dateYmd = String(p.dateYmd || '').trim();
    if (!kelas) {
      return { success: false, message: 'Sila pilih kelas terlebih dahulu.' };
    }

    var targetKey = viewMode === 'HARIAN' ? dateYmd : weekValue;
    var cacheKey = getJadualKehadiranCacheKey_(targetSesi, kelas, viewMode, targetKey);
    var cache = CacheService.getScriptCache();

    try {
      var cachedRaw = cache.get(cacheKey);
      if (cachedRaw) {
        var cachedObj = JSON.parse(cachedRaw);
        if (cachedObj && typeof cachedObj === 'object') {
          return { success: true, data: cachedObj, fromCache: true };
        }
      }
    } catch (cErr) {}

    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'KEHADIRAN_GET_JADUAL_KELAS',
        payload: {
          sesi: targetSesi,
          kelas: kelas,
          viewMode: viewMode,
          weekValue: weekValue,
          dateYmd: dateYmd,
        },
      }),
    );

    if (relayRes && relayRes.success && relayRes.data) {
      try {
        var serialized = JSON.stringify(relayRes.data);
        if (serialized.length < 95000) {
          cache.put(cacheKey, serialized, 120);
        }
      } catch (putErr) {}
      return { success: true, data: relayRes.data, fromCache: false };
    }

    return {
      success: false,
      message: (relayRes && relayRes.error) || 'Gagal memuatkan jadual kehadiran kelas.',
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
    };
  }
}

function getJadualKehadiranKelasAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif) {
    throw new Error('Akses ditolak.');
  }
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var kelasReq = String(p.kelas || '').replace(/\s+/g, ' ').trim();
  if (!kelasReq) {
    throw new Error('Nama kelas diperlukan.');
  }
  var kelasUpper = kelasReq.toUpperCase();
  var viewMode = String(p.viewMode || 'MINGGU').trim().toUpperCase() === 'HARIAN' ? 'HARIAN' : 'MINGGU';
  var weekValueReq = String(p.weekValue || '').trim();
  var dateYmdReq = String(p.dateYmd || '').trim();

  var normEntry = function (raw) {
    return String(raw || '').replace(/\s+/g, ' ').trim();
  };
  var normCompKey = function (raw) {
    return normEntry(raw).toUpperCase();
  };
  var extractMykadKey = function (rawVal) {
    var parts = splitStudentEntryNameAndMykad_(normEntry(rawVal));
    return String(parts.mykad || '').replace(/\s+/g, '').trim().toUpperCase();
  };
  var toDayMonth = function (ymd) {
    var pts = String(ymd || '').split('-');
    return pts.length === 3 ? pts[2] + '/' + pts[1] : String(ymd || '');
  };
  var toFullDisplayDate = function (ymd) {
    var pts = String(ymd || '').split('-');
    return pts.length === 3 ? pts[2] + '/' + pts[1] + '/' + pts[0] : String(ymd || '');
  };
  var roundPct = function (h, tot) {
    return tot > 0 ? Math.round((h / tot) * 1000) / 10 : null;
  };
  var dayNamesMY = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
  var getDayNameFromYmd = function (ymd) {
    var pts = String(ymd || '').split('-');
    if (pts.length !== 3) return '';
    var dt = new Date(parseInt(pts[0], 10), parseInt(pts[1], 10) - 1, parseInt(pts[2], 10), 12, 0, 0);
    return isNaN(dt.getTime()) ? '' : (dayNamesMY[dt.getDay()] || '');
  };

  // 1. Peta nama guru daripada SenaraiGuru
  var teacherNameByEmail = {};
  try {
    var shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      var gRows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
      for (var g = 0; g < gRows.length; g++) {
        var em = String(gRows[g][0] || '').trim().toLowerCase();
        var nm = String(gRows[g][1] || '').trim();
        if (em) teacherNameByEmail[em] = nm || em;
      }
    }
  } catch (gErr) {}

  // 2. Ambil senarai murid aktif semasa daripada KelasMurid untuk kelas ini
  var activeEntries = [];
  var activeCompSet = {};
  var activeMykadSet = {};
  var guruKelas = '';
  try {
    var shKM = getSheetKelasMurid(targetSesi);
    if (shKM && shKM.getLastRow() > 1) {
      var kmRows = shKM.getDataRange().getValues();
      for (var k = 1; k < kmRows.length; k++) {
        var kName = String(kmRows[k][1] || '').replace(/\s+/g, ' ').trim();
        if (kName.toUpperCase() === kelasUpper) {
          kelasReq = kName;
          guruKelas = String(kmRows[k][2] || '').trim();
          var list = parseKehadiranPipeList_(kmRows[k][3]);
          for (var li = 0; li < list.length; li++) {
            var val = normEntry(list[li]);
            if (!val) continue;
            var ck = normCompKey(val);
            if (!activeCompSet[ck]) {
              activeCompSet[ck] = true;
              var mk = extractMykadKey(val);
              if (mk) activeMykadSet[mk] = true;
              activeEntries.push(val);
            }
          }
          break;
        }
      }
    }
  } catch (kmErr) {
    Logger.log('getJadualKehadiranKelasAsOwner_ KelasMurid warning: ' + kmErr.toString());
  }

  // 3. Baca semua catatan KehadiranMurid bagi kelas ini sahaja
  var shKehad = getContainerSheetKehadiran(targetSesi);
  var rawRows = shKehad && shKehad.getLastRow() > 1 ? shKehad.getDataRange().getValues() : [];
  var classRecords = [];
  var dateCountMap = {};

  for (var i = 1; i < rawRows.length; i++) {
    var row = rawRows[i];
    var id = String(row[0] || '').trim();
    if (!id) continue;
    var rowKelas = String(row[7] || '').replace(/\s+/g, ' ').trim();
    if (rowKelas.toUpperCase() !== kelasUpper) continue;

    var tarikhPdp = normalizeRphDateToYMD_(row[3]);
    if (!tarikhPdp) continue;
    var masa = String(row[4] || '').trim();
    var tarikhLaporan = formatKehadiranTimestamp_(row[5]);
    var mp = String(row[6] || '').trim();
    var rowEmail = String(row[2] || '').trim().toLowerCase();
    var hadirArr = parseKehadiranPipeList_(row[8]).map(normEntry).filter(Boolean);
    var thArr = parseKehadiranPipeList_(row[9]).map(normEntry).filter(Boolean);
    var isGanti = mp.replace(/\s+/g, ' ').trim().toLowerCase() === 'jadual ganti';
    var muktamadEmail = String(row[12] || '').trim().toLowerCase();
    var tarikhMuktamad = formatKehadiranTimestamp_(row[13]);

    dateCountMap[tarikhPdp] = (dateCountMap[tarikhPdp] || 0) + 1;
    classRecords.push({
      id: id,
      rowIdx: i,
      tarikh_pdp: tarikhPdp,
      masa: masa,
      tarikh_laporan: tarikhLaporan,
      mata_pelajaran: mp || '-',
      isGanti: isGanti,
      nama_guru: teacherNameByEmail[rowEmail] || rowEmail || '-',
      hadirList: hadirArr,
      thList: thArr,
      muktamad: muktamadEmail,
      muktamad_nama: muktamadEmail ? (teacherNameByEmail[muktamadEmail] || muktamadEmail) : '',
      tarikh_muktamad: tarikhMuktamad,
    });
  }

  // 4. Senarai minggu kalendar
  var weeks = [];
  try {
    weeks = processCalendarWeeks(false, true, targetSesi) || [];
  } catch (wErr) {
    weeks = [];
  }

  var columns = [];
  var columnLookups = []; // [{ hadirComp, hadirMk, thComp, thMk, hasRecord }]
  var studentUnionOrder = activeEntries.slice();
  var unionCompSet = {};
  var unionMykadSet = {};
  for (var ae = 0; ae < activeEntries.length; ae++) {
    unionCompSet[normCompKey(activeEntries[ae])] = true;
    var aMk = extractMykadKey(activeEntries[ae]);
    if (aMk) unionMykadSet[aMk] = true;
  }

  var registerRecordStudents = function (rec) {
    var combined = (rec.hadirList || []).concat(rec.thList || []);
    for (var sIdx = 0; sIdx < combined.length; sIdx++) {
      var val = combined[sIdx];
      var ck = normCompKey(val);
      var mk = extractMykadKey(val);
      if (unionCompSet[ck] || (mk && unionMykadSet[mk])) continue;
      unionCompSet[ck] = true;
      if (mk) unionMykadSet[mk] = true;
      studentUnionOrder.push(val);
    }
  };

  var buildLookupFromRec = function (rec) {
    var hadirComp = {};
    var hadirMk = {};
    var thComp = {};
    var thMk = {};
    (rec.hadirList || []).forEach(function (v) {
      hadirComp[normCompKey(v)] = true;
      var mk = extractMykadKey(v);
      if (mk) hadirMk[mk] = true;
    });
    (rec.thList || []).forEach(function (v) {
      thComp[normCompKey(v)] = true;
      var mk = extractMykadKey(v);
      if (mk) thMk[mk] = true;
    });
    return {
      hasRecord: true,
      hadirComp: hadirComp,
      hadirMk: hadirMk,
      thComp: thComp,
      thMk: thMk,
    };
  };

  var weekLabel = '';
  var weekRange = '';
  var resolvedWeekValue = weekValueReq;
  var resolvedDateYmd = dateYmdReq;

  if (viewMode === 'MINGGU') {
    var targetWeek = null;
    if (resolvedWeekValue) {
      for (var wi = 0; wi < weeks.length; wi++) {
        if (String(weeks[wi].value || '') === resolvedWeekValue) {
          targetWeek = weeks[wi];
          break;
        }
      }
    }
    if (!targetWeek && weeks.length > 0) {
      // Pilih minggu terakhir yang mempunyai rekod bagi kelas ini; jika tiada, minggu terakhir yang telah bermula
      var latestRecDate = Object.keys(dateCountMap).sort().pop() || '';
      if (latestRecDate) {
        for (var wf = weeks.length - 1; wf >= 0; wf--) {
          var wd = weeks[wf].days || weeks[wf].daysInWeek || [];
          var found = wd.some(function (d) { return String(d.date || '') === latestRecDate; });
          if (found) {
            targetWeek = weeks[wf];
            break;
          }
        }
      }
      if (!targetWeek) {
        targetWeek = weeks[weeks.length - 1];
      }
    }

    if (targetWeek) {
      resolvedWeekValue = String(targetWeek.value || '');
      var rawNum = resolvedWeekValue.replace(/^week-/i, '');
      weekLabel = rawNum ? 'M' + rawNum : String(targetWeek.label || '').split(':')[0] || 'Minggu';
      weekRange =
        targetWeek.startDate && targetWeek.endDate
          ? (targetWeek.startDate === targetWeek.endDate
              ? toFullDisplayDate(targetWeek.startDate)
              : toDayMonth(targetWeek.startDate) + '–' + toFullDisplayDate(targetWeek.endDate))
          : '';

      // Pilih 1 catatan Kehadiran Sekolah bagi setiap tarikh: keutamaan muktamad tersuai, kemudian tarikh_laporan terkini
      var selectedByDate = {};
      for (var cr = 0; cr < classRecords.length; cr++) {
        var rItem = classRecords[cr];
        var prev = selectedByDate[rItem.tarikh_pdp];
        if (isBetterSchoolDayCandidate_(rItem, prev)) {
          selectedByDate[rItem.tarikh_pdp] = rItem;
        }
      }

      var daysList = targetWeek.days || targetWeek.daysInWeek || [];
      for (var di = 0; di < daysList.length; di++) {
        var dayObj = daysList[di];
        var dYmd = String(dayObj.date || '').trim();
        if (!dYmd) continue;
        var dayName = String(dayObj.name || getDayNameFromYmd(dYmd) || dYmd).trim();
        var rec = selectedByDate[dYmd] || null;
        if (rec) {
          registerRecordStudents(rec);
          columnLookups.push(buildLookupFromRec(rec));
          columns.push({
            key: dYmd,
            recordId: rec.id,
            label: dayName,
            subLabel: toDayMonth(dYmd),
            dateYmd: dYmd,
            hasRecord: true,
            mataPelajaran: rec.mata_pelajaran,
            isGanti: rec.isGanti,
            masa: rec.masa,
            tarikhLaporan: rec.tarikh_laporan,
            namaGuru: rec.nama_guru,
            isSelectedForSchool: true,
            isMuktamadCustom: Boolean(rec.muktamad),
            muktamadEmail: rec.muktamad || '',
            muktamadNama: rec.muktamad_nama || '',
            tarikhMuktamad: rec.tarikh_muktamad || '',
            reportCount: dateCountMap[dYmd] || 1,
            totH: 0,
            totTH: 0,
            pct: null,
          });
        } else {
          columnLookups.push({ hasRecord: false, hadirComp: {}, hadirMk: {}, thComp: {}, thMk: {} });
          columns.push({
            key: dYmd,
            recordId: '',
            label: dayName,
            subLabel: toDayMonth(dYmd),
            dateYmd: dYmd,
            hasRecord: false,
            mataPelajaran: '',
            isGanti: false,
            masa: '',
            tarikhLaporan: '',
            namaGuru: '',
            isSelectedForSchool: false,
            isMuktamadCustom: false,
            muktamadEmail: '',
            muktamadNama: '',
            tarikhMuktamad: '',
            reportCount: 0,
            totH: 0,
            totTH: 0,
            pct: null,
          });
        }
      }
    }
  } else {
    // Mod HARIAN: susun semua laporan bagi kelas + tarikh mengikut tarikh_laporan menaik (terawal -> terkini)
    if (!resolvedDateYmd) {
      var sortedDates = Object.keys(dateCountMap).sort();
      resolvedDateYmd = sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : getTodayYmdMY_();
    }
    var dayRecords = classRecords
      .filter(function (r) {
        return r.tarikh_pdp === resolvedDateYmd;
      })
      .sort(function (a, b) {
        var cmp = String(a.tarikh_laporan || '').localeCompare(String(b.tarikh_laporan || ''));
        if (cmp !== 0) return cmp;
        return a.rowIdx - b.rowIdx;
      });
    var winnerRec = pickSchoolDayWinnerFromList_(dayRecords);
    var winnerId = winnerRec ? winnerRec.id : '';

    for (var dr = 0; dr < dayRecords.length; dr++) {
      var dRec = dayRecords[dr];
      registerRecordStudents(dRec);
      columnLookups.push(buildLookupFromRec(dRec));
      columns.push({
        key: dRec.id,
        recordId: dRec.id,
        label: dRec.mata_pelajaran,
        subLabel: dRec.tarikh_laporan,
        dateYmd: dRec.tarikh_pdp,
        hasRecord: true,
        mataPelajaran: dRec.mata_pelajaran,
        isGanti: dRec.isGanti,
        masa: dRec.masa,
        tarikhLaporan: dRec.tarikh_laporan,
        namaGuru: dRec.nama_guru,
        isSelectedForSchool: dRec.id === winnerId,
        isMuktamadCustom: Boolean(dRec.muktamad),
        muktamadEmail: dRec.muktamad || '',
        muktamadNama: dRec.muktamad_nama || '',
        tarikhMuktamad: dRec.tarikh_muktamad || '',
        reportCount: dayRecords.length,
        totH: 0,
        totTH: 0,
        pct: null,
      });
    }
  }

  // 5. Bina baris murid & kira statistik setiap baris dan setiap kolum secara 100% tepat
  var grandH = 0;
  var grandTH = 0;
  var activeStudentsCount = 0;
  var historicalStudentsCount = 0;

  var rows = studentUnionOrder
    .map(function (entryStr) {
      var ck = normCompKey(entryStr);
      var mk = extractMykadKey(entryStr);
      var parts = splitStudentEntryNameAndMykad_(entryStr);
      var isActive = Boolean(activeCompSet[ck] || (mk && activeMykadSet[mk]));
      if (isActive) activeStudentsCount++;
      else historicalStudentsCount++;

      var statuses = {};
      var rowH = 0;
      var rowTH = 0;

      for (var ci = 0; ci < columns.length; ci++) {
        var col = columns[ci];
        var lk = columnLookups[ci];
        if (!lk.hasRecord) {
          statuses[col.key] = '';
          continue;
        }
        var isTh = Boolean(lk.thComp[ck] || (mk && lk.thMk[mk]));
        var isH = !isTh && Boolean(lk.hadirComp[ck] || (mk && lk.hadirMk[mk]));
        if (isTh) {
          statuses[col.key] = 'TH';
          rowTH++;
          col.totTH++;
          grandTH++;
        } else if (isH) {
          statuses[col.key] = 'H';
          rowH++;
          col.totH++;
          grandH++;
        } else {
          statuses[col.key] = '';
        }
      }

      var rowTot = rowH + rowTH;
      return {
        key: ck,
        displayName: entryStr, // <NAMA MYKAD>
        nama: parts.nama || entryStr,
        mykad: parts.mykad || '',
        isActive: isActive,
        statuses: statuses,
        totalH: rowH,
        totalTH: rowTH,
        pct: roundPct(rowH, rowTot),
      };
    })
    .sort(function (a, b) {
      return String(a.nama || a.displayName).localeCompare(String(b.nama || b.displayName), 'ms', { sensitivity: 'base' });
    });

  for (var cf = 0; cf < columns.length; cf++) {
    var cObj = columns[cf];
    cObj.pct = roundPct(cObj.totH, cObj.totH + cObj.totTH);
  }

  var availableDates = Object.keys(dateCountMap)
    .sort()
    .reverse()
    .map(function (d) {
      return { date: d, count: dateCountMap[d], display: toFullDisplayDate(d), dayName: getDayNameFromYmd(d) };
    });

  var hasCustomMuktamad = columns.some(function (c) { return Boolean(c.isMuktamadCustom); });
  return {
    sesi: targetSesi,
    isArchived: isSessionArchived_(targetSesi),
    canEditMuktamad: canUserEditKehadiranMuktamad_(actorUser, targetSesi),
    hasCustomMuktamad: hasCustomMuktamad,
    kelas: kelasReq,
    guruKelas: guruKelas,
    viewMode: viewMode,
    weekValue: resolvedWeekValue,
    weekLabel: weekLabel,
    weekRange: weekRange,
    dateYmd: resolvedDateYmd,
    dateLabel: resolvedDateYmd ? toFullDisplayDate(resolvedDateYmd) : '',
    dayName: resolvedDateYmd ? getDayNameFromYmd(resolvedDateYmd) : '',
    columns: columns,
    rows: rows,
    availableDates: availableDates,
    summary: {
      totalStudents: rows.length,
      activeStudents: activeStudentsCount,
      historicalStudents: historicalStudentsCount,
      totH: grandH,
      totTH: grandTH,
      avgPct: roundPct(grandH, grandH + grandTH),
    },
    fetchedAt: getNowDateTimeMY_(),
  };
}

// ==========================================
// PENETAPAN MUKTAMAD KEHADIRAN SEKOLAH (KOLUM M & N SHEET SESI)
// ==========================================

function apiSetKehadiranMuktamad(payloadJson, sesi) {
  try {
    var auth = requireActiveKehadiranUser_();
    var p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    var targetSesi = assertSessionWritable_(sesi || p.sesi || getActiveSesiForUser_());
    if (!canUserEditKehadiranMuktamad_(auth.userInfo, targetSesi)) {
      return {
        success: false,
        message: 'Akses ditolak. Akaun pelawat atau sesi arkib tidak dibenarkan menetapkan rekod muktamad.',
      };
    }

    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'KEHADIRAN_SET_MUKTAMAD',
        payload: {
          sesi: targetSesi,
          kelas: String(p.kelas || '').replace(/\s+/g, ' ').trim(),
          tarikh_pdp: normalizeRphDateToYMD_(p.tarikh_pdp),
          recordId: String(p.recordId || '').trim(),
          clear: Boolean(p.clear),
        },
      }),
    );

    if (relayRes && relayRes.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: (relayRes && relayRes.error) || 'Gagal mengemas kini penetapan muktamad kehadiran.',
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
    };
  }
}

function setKehadiranMuktamadAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif) {
    throw new Error('Akses ditolak.');
  }
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
  if (!canUserEditKehadiranMuktamad_(actorUser, targetSesi)) {
    throw new Error('Akses ditolak. Akaun pelawat atau sesi arkib tidak dibenarkan mengubah rekod muktamad.');
  }

  var actorEmail = String(actorUser.emel_guru || actorUser.email || '').trim().toLowerCase();
  if (!actorEmail) {
    throw new Error('Emel pengguna tidak sah.');
  }

  var kelasReq = String(p.kelas || '').replace(/\s+/g, ' ').trim();
  var tarikhPdpReq = normalizeRphDateToYMD_(p.tarikh_pdp);
  var targetRecordId = String(p.recordId || '').trim();
  var isClear = Boolean(p.clear) || !targetRecordId;

  if (!kelasReq || !tarikhPdpReq) {
    throw new Error('Kelas dan tarikh PdP diperlukan.');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheetContainer = getContainerSheetKehadiran(targetSesi);
    if (!sheetContainer || sheetContainer.getLastRow() <= 1) {
      throw new Error('Tiada rekod kehadiran ditemui dalam Sheet Sesi.');
    }

    var lastRow = sheetContainer.getLastRow();
    var allRows = sheetContainer.getRange(2, 1, lastRow - 1, 14).getValues();
    var kelasUpper = kelasReq.toUpperCase();
    var matchingEntries = [];
    var targetFound = null;

    for (var i = 0; i < allRows.length; i++) {
      var r = allRows[i];
      var rId = String(r[0] || '').trim();
      if (!rId) continue;
      var rDate = normalizeRphDateToYMD_(r[3]);
      var rKelas = String(r[7] || '').replace(/\s+/g, ' ').trim().toUpperCase();
      if (rDate !== tarikhPdpReq || rKelas !== kelasUpper) continue;

      var entry = {
        rowIdx: i + 2,
        id: rId,
        tarikh_laporan: formatKehadiranTimestamp_(r[5]),
        mata_pelajaran: String(r[6] || '').trim(),
        curMuktamad: String(r[12] || '').trim().toLowerCase(),
        curTarikhMuktamad: formatKehadiranTimestamp_(r[13]),
      };
      matchingEntries.push(entry);
      if (targetRecordId && rId === targetRecordId) {
        targetFound = entry;
      }
    }

    if (matchingEntries.length === 0) {
      throw new Error('Tiada rekod kehadiran bagi kelas ' + kelasReq + ' pada tarikh ' + tarikhPdpReq + '.');
    }
    if (!isClear && !targetFound) {
      throw new Error('Rekod kehadiran yang dipilih tidak ditemui pada tarikh berkenaan.');
    }

    var nowTs = getNowDateTimeMY_();
    var updates = [];
    for (var m = 0; m < matchingEntries.length; m++) {
      var item = matchingEntries[m];
      var nextEmail = (!isClear && item.id === targetRecordId) ? actorEmail : '';
      var nextTs = (!isClear && item.id === targetRecordId) ? nowTs : '';
      if (item.curMuktamad !== nextEmail || item.curTarikhMuktamad !== nextTs) {
        updates.push({ rowIndex: item.rowIdx, data: [nextEmail, nextTs] });
      }
    }

    if (updates.length > 0) {
      writeContiguousSheetRows_(sheetContainer, updates, 2, 13);
    }

    // Dapatkan nama guru menetapkan muktamad
    var actorName = actorEmail;
    try {
      var shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
      if (shGuru && shGuru.getLastRow() > 1) {
        var gRows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
        for (var g = 0; g < gRows.length; g++) {
          if (String(gRows[g][0] || '').trim().toLowerCase() === actorEmail) {
            actorName = String(gRows[g][1] || '').trim() || actorEmail;
            break;
          }
        }
      }
    } catch (gErr) {}

    // Kira pemenang akhir selepas perubahan
    var winnerAfter = null;
    if (!isClear && targetFound) {
      winnerAfter = targetFound;
    } else {
      var defaultCandidates = matchingEntries.map(function (it) {
        return {
          id: it.id,
          rowIdx: it.rowIdx,
          tarikh_laporan: it.tarikh_laporan,
          mata_pelajaran: it.mata_pelajaran,
          muktamad: '',
          tarikh_muktamad: '',
        };
      });
      winnerAfter = pickSchoolDayWinnerFromList_(defaultCandidates);
    }

    invalidateKehadiranCardSummaryCache_(targetSesi);
    invalidateJadualKehadiranCache_(targetSesi);

    return {
      sesi: targetSesi,
      kelas: kelasReq,
      tarikh_pdp: tarikhPdpReq,
      selectedId: winnerAfter ? winnerAfter.id : '',
      selectedMataPelajaran: winnerAfter ? winnerAfter.mata_pelajaran : '',
      isCustom: !isClear,
      muktamad: isClear ? '' : actorEmail,
      muktamadNama: isClear ? '' : actorName,
      tarikhMuktamad: isClear ? '' : nowTs,
      updatedRows: updates.length,
    };
  } finally {
    lock.releaseLock();
  }
}
