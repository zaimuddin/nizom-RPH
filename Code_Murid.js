/**
 * Kod Pelayan untuk Tab Pengurusan Kelas & Murid (RPH_Urusnizom.html)
 * Menguruskan konfigurasi aras_kelas (TetapanAsas), rekod murid (Murid),
 * dan penyelarasan kelas serta guru kelas (KelasMurid) mengikut sesi.
 */

function getTodayIsoDateMY_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
}

function formatSheetDateToIso_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.substring(0, 10);
  }
  var dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    var dd = ('0' + dmy[1]).slice(-2);
    var mm = ('0' + dmy[2]).slice(-2);
    return dmy[3] + '-' + mm + '-' + dd;
  }
  var parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  }
  return s;
}

function parseAktifFlag_(val) {
  if (val === 1 || val === true) return 1;
  var s = String(val === undefined || val === null ? '' : val).trim().toLowerCase();
  if (s === '1' || s === 'true' || s === 'ya' || s === 'aktif') return 1;
  return 0;
}

function normalizeNamaMuridServer_(raw) {
  var s = String(raw || '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!s) {
    throw new Error('Nama murid wajib diisi.');
  }
  if (s.indexOf('|') !== -1) {
    throw new Error('Nama murid tidak boleh mengandungi simbol paip (|).');
  }
  return s;
}

function normalizeKelasServer_(raw) {
  var s = String(raw || '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!s) {
    throw new Error('Nama kelas wajib diisi.');
  }
  if (s.indexOf('|') !== -1) {
    throw new Error('Nama kelas tidak boleh mengandungi simbol paip (|).');
  }
  if (!/^(?:[1-6]\s+)?[^\s|]+(?:\s+[^\s|]+){0,3}$/.test(s)) {
    throw new Error(
      'Format kelas "' +
        s +
        '" tidak sah. Gunakan "<nombor 1-6> <1-4 perkataan>" atau "<1-4 perkataan>" sahaja.',
    );
  }
  if (typeof isValidClassName_ === 'function' && !isValidClassName_(s)) {
    throw new Error('Nama kelas "' + s + '" tidak sah.');
  }
  return s;
}

function isValidMyKadDatePrefix_(digits12) {
  if (!/^\d{12}$/.test(String(digits12 || ''))) return false;
  var yy = parseInt(digits12.substring(0, 2), 10);
  var mm = parseInt(digits12.substring(2, 4), 10);
  var dd = parseInt(digits12.substring(4, 6), 10);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
  var checkYear = function (fullYear) {
    var d = new Date(Date.UTC(fullYear, mm - 1, dd));
    return d.getUTCFullYear() === fullYear && d.getUTCMonth() === mm - 1 && d.getUTCDate() === dd;
  };
  return checkYear(2000 + yy) || checkYear(1900 + yy);
}

function normalizeMyKadKey_(val) {
  var compact = String(val || '').replace(/\s+/g, '').trim().toUpperCase();
  var noHyphen = compact.replace(/-/g, '');
  if (/^\d{12}$/.test(noHyphen)) {
    return noHyphen.substring(0, 6) + '-' + noHyphen.substring(6, 8) + '-' + noHyphen.substring(8, 12);
  }
  return compact.toLowerCase();
}

function normalizeKelasKey_(val) {
  return String(val || '').replace(/\s+/g, ' ').trim().toUpperCase();
}

function normalizeMyKadServer_(raw) {
  var s = String(raw || '').replace(/\s+/g, '').trim().toUpperCase();
  if (!s) {
    throw new Error('No. MyKad / ID Pengenalan wajib diisi.');
  }
  if (s.indexOf('|') !== -1) {
    throw new Error('No. MyKad / ID Pengenalan tidak boleh mengandungi simbol paip (|).');
  }
  if (/^\d+(?:\.\d+)?E[+-]?\d+$/i.test(s)) {
    throw new Error('MyKad "' + s + '" dalam notasi saintifik Excel (kehilangan kejituan). Sila formatkan lajur sebagai Teks (@) dalam fail asal.');
  }
  // Pemulihan sifar awal hanya untuk rentetan 11 digit tulen tanpa sengkang (kesan Excel membuang '0' di hadapan)
  if (/^\d{11}$/.test(s)) {
    var padded = '0' + s;
    if (isValidMyKadDatePrefix_(padded)) {
      return padded.substring(0, 6) + '-' + padded.substring(6, 8) + '-' + padded.substring(8, 12);
    }
  }
  var noHyphen = s.replace(/-/g, '');
  if (/^\d{6}/.test(noHyphen)) {
    var digitsOnly = noHyphen.replace(/\D/g, '');
    if (!/^\d{12}$/.test(digitsOnly) || noHyphen !== digitsOnly) {
      throw new Error('Format MyKad Malaysia "' + s + '" tidak sah. Mestilah tepat 12 digit (YYMMDD-PB-####).');
    }
    return digitsOnly.substring(0, 6) + '-' + digitsOnly.substring(6, 8) + '-' + digitsOnly.substring(8, 12);
  }
  if (s.length < 4 || s.length > 30 || !/^[A-Z0-9\/\-._]+$/.test(s)) {
    throw new Error('ID pengenalan bukan-MyKad "' + s + '" tidak sah (4-30 aksara alfanumerik tanpa ruang).');
  }
  return s;
}

function inferJantinaFromMyKadServer_(mykad) {
  var s = String(mykad || '').trim();
  if (!/^\d{6}-\d{2}-\d{4}$/.test(s)) return '';
  var lastDigit = parseInt(s.charAt(s.length - 1), 10);
  if (isNaN(lastDigit)) return '';
  return lastDigit % 2 === 0 ? 'Perempuan' : 'Lelaki';
}

function normalizeJantinaServer_(raw, mykad) {
  var s = String(raw || '').trim().toLowerCase();
  if (s === 'lelaki' || s === 'l' || s === 'male' || s === 'm') return 'Lelaki';
  if (s === 'perempuan' || s === 'p' || s === 'female' || s === 'f') return 'Perempuan';
  if (!s) {
    var inferred = inferJantinaFromMyKadServer_(mykad);
    if (inferred) return inferred;
    throw new Error('Jantina wajib dipilih (Lelaki atau Perempuan).');
  }
  throw new Error('Nilai jantina "' + raw + '" tidak sah. Pilih Lelaki atau Perempuan.');
}

function normalizeEmelMuridServer_(raw) {
  var s = String(raw === undefined || raw === null ? '' : raw).trim().toLowerCase();
  if (!s) return '';
  if (s.length > 254 || s.indexOf('|') !== -1 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) {
    throw new Error('Format emel murid tidak sah: "' + s + '".');
  }
  return s;
}

function getSheetMurid_(sesi) {
  var ss = getSessionSpreadsheet_(sesi);
  var sheet = ss.getSheetByName('Murid');
  if (!sheet) {
    sheet = ss.insertSheet('Murid');
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, 7).setValues([['tarikh_data', 'aktif', 'nama_murid', 'kelas', 'mykad', 'jantina', 'emel_murid']]);
    sheet.getRange('A:A').setNumberFormat('@');
    sheet.getRange('D:D').setNumberFormat('@');
    sheet.getRange('E:E').setNumberFormat('@');
  }
  return sheet;
}

function getMuridColMap_(sheet, allowAutoMigrate) {
  var lastCol = Math.max(sheet.getLastColumn(), 7);
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {
    tarikh_data: 0,
    aktif: 1,
    nama_murid: 2,
    kelas: 3,
    mykad: 4,
    jantina: 5,
    emel_murid: 6,
  };
  var hasEmelHeader = false;
  for (var c = 0; c < headers.length; c++) {
    var h = String(headers[c] || '').trim().toLowerCase();
    if (h === 'tarikh_data') map.tarikh_data = c;
    else if (h === 'aktif') map.aktif = c;
    else if (h === 'nama_murid') map.nama_murid = c;
    else if (h === 'kelas') map.kelas = c;
    else if (h === 'mykad') map.mykad = c;
    else if (h === 'jantina') map.jantina = c;
    else if (h === 'emel_murid' || h === 'emel' || h === 'email') {
      map.emel_murid = c;
      hasEmelHeader = true;
    }
  }
  if (allowAutoMigrate !== false && !hasEmelHeader && sheet.getLastRow() >= 1) {
    try {
      var colGHeader = String(sheet.getRange(1, map.emel_murid + 1).getValue() || '').trim();
      if (!colGHeader) {
        if (sheet.getMaxColumns() < map.emel_murid + 1) {
          sheet.insertColumnsAfter(sheet.getMaxColumns(), map.emel_murid + 1 - sheet.getMaxColumns());
        }
        sheet.getRange(1, map.emel_murid + 1).setValue('emel_murid');
      }
    } catch (hErr) {
      Logger.log('getMuridColMap_ migration warning: ' + hErr.message);
    }
  }
  return map;
}

function appendRowsExplicit_(sheet, rows, colMap) {
  if (!rows || rows.length === 0) return;
  var numCols = rows[0].length;
  var startRow = Math.max(sheet.getLastRow(), 1) + 1;
  var maxRows = sheet.getMaxRows();
  var endRow = startRow + rows.length - 1;
  if (endRow > maxRows) {
    sheet.insertRowsAfter(maxRows, endRow - maxRows);
  }
  if (colMap) {
    sheet.getRange(startRow, colMap.tarikh_data + 1, rows.length, 1).setNumberFormat('@');
    sheet.getRange(startRow, colMap.kelas + 1, rows.length, 1).setNumberFormat('@');
    sheet.getRange(startRow, colMap.mykad + 1, rows.length, 1).setNumberFormat('@');
  }
  sheet.getRange(startRow, 1, rows.length, numCols).setValues(rows);
}

function readAllMuridRows_(sheet, allowAutoMigrate) {
  var lastRow = sheet.getLastRow();
  var colMap = getMuridColMap_(sheet, allowAutoMigrate);
  if (lastRow <= 1) {
    return { rows: [], colMap: colMap };
  }
  var numCols = Math.max(sheet.getLastColumn(), 7);
  var values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var rows = [];

  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var nama = String(r[colMap.nama_murid] || '').trim();
    var mykad = String(r[colMap.mykad] || '').trim();
    var kelas = String(r[colMap.kelas] || '').trim();
    if (!nama && !mykad && !kelas) continue;

    rows.push({
      rowNumber: i + 2,
      tarikh_data: formatSheetDateToIso_(r[colMap.tarikh_data]),
      aktif: parseAktifFlag_(r[colMap.aktif]),
      nama_murid: nama,
      kelas: kelas,
      mykad: mykad,
      jantina: String(r[colMap.jantina] || '').trim(),
      emel_murid: colMap.emel_murid !== undefined ? String(r[colMap.emel_murid] || '').trim().toLowerCase() : '',
    });
  }

  return { rows: rows, colMap: colMap };
}

function readAllKelasMuridRows_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var id = String(r[0] || '').trim();
    var namaKelas = String(r[1] || '').trim();
    var guruKelas = String(r[2] || '').trim();
    var muridMurid = String(r[3] || '').trim();
    if (!id && !namaKelas && !guruKelas && !muridMurid) continue;
    rows.push({
      rowNumber: i + 2,
      id: id,
      nama_kelas: namaKelas,
      nama_guru_kelas: guruKelas,
      murid_murid: muridMurid,
    });
  }
  return rows;
}

function syncKelasMuridFromActiveStudents_(sesi, muridRowsOptional) {
  var targetSesi = resolveValidSesi_(sesi);
  var muridRows = muridRowsOptional;
  if (!Array.isArray(muridRows)) {
    var shMurid = getSheetMurid_(targetSesi);
    muridRows = readAllMuridRows_(shMurid).rows;
  }

  // Nyahtindih murid aktif berdasarkan mykad (baris terakhir/terkini menang jika wujud pendua manual di Sheet)
  var latestActiveByMyKad = {};
  for (var i = 0; i < muridRows.length; i++) {
    var m = muridRows[i];
    if (parseAktifFlag_(m.aktif) !== 1) continue;
    var kelasUpper = String(m.kelas || '').replace(/\s+/g, ' ').trim().toUpperCase();
    var namaUpper = String(m.nama_murid || '').replace(/\s+/g, ' ').trim().toUpperCase();
    var mykadUpper = String(m.mykad || '').replace(/\s+/g, '').trim().toUpperCase();
    if (!kelasUpper || !namaUpper || !mykadUpper) continue;
    latestActiveByMyKad[normalizeMyKadKey_(mykadUpper)] = {
      kelas: kelasUpper,
      nama_murid: namaUpper,
      mykad: mykadUpper,
    };
  }

  var grouped = {};
  Object.keys(latestActiveByMyKad).forEach(function (mkKey) {
    var st = latestActiveByMyKad[mkKey];
    if (!grouped[st.kelas]) grouped[st.kelas] = [];
    grouped[st.kelas].push({
      nama_murid: st.nama_murid,
      mykad: st.mykad,
    });
  });

  Object.keys(grouped).forEach(function (k) {
    grouped[k].sort(function (a, b) {
      return a.nama_murid.localeCompare(b.nama_murid, 'ms', { sensitivity: 'base' });
    });
  });

  var shKelas = getSheetKelasMurid(targetSesi);
  if (shKelas.getLastRow() === 0) {
    shKelas.getRange(1, 1, 1, 4).setValues([['id', 'nama_kelas', 'nama_guru_kelas', 'murid_murid']]);
  }
  var existingKelasRows = readAllKelasMuridRows_(shKelas);
  var seenKelas = {};
  var outputRows = [];

  for (var j = 0; j < existingKelasRows.length; j++) {
    var kr = existingKelasRows[j];
    var cleanKelas = String(kr.nama_kelas || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!cleanKelas || seenKelas[cleanKelas]) continue;
    seenKelas[cleanKelas] = true;

    var activeList = grouped[cleanKelas] || [];
    var muridStr = activeList
      .map(function (s) {
        return s.nama_murid + ' ' + s.mykad;
      })
      .join('|');

    outputRows.push([
      kr.id || Utilities.getUuid(),
      escapeSheetValue(cleanKelas),
      escapeSheetValue(String(kr.nama_guru_kelas || '').trim()),
      escapeSheetValue(muridStr),
    ]);
  }

  var newClasses = Object.keys(grouped).filter(function (k) {
    return !seenKelas[k];
  });
  newClasses.sort(function (a, b) {
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  });

  for (var n = 0; n < newClasses.length; n++) {
    var nk = newClasses[n];
    var listForNew = grouped[nk] || [];
    var newMuridStr = listForNew
      .map(function (s) {
        return s.nama_murid + ' ' + s.mykad;
      })
      .join('|');
    outputRows.push([
      Utilities.getUuid(),
      escapeSheetValue(nk),
      '',
      escapeSheetValue(newMuridStr),
    ]);
  }

  var existingLastRow = shKelas.getLastRow();
  if (outputRows.length > 0) {
    var neededMaxRow = outputRows.length + 1;
    if (neededMaxRow > shKelas.getMaxRows()) {
      shKelas.insertRowsAfter(shKelas.getMaxRows(), neededMaxRow - shKelas.getMaxRows());
    }
    shKelas.getRange(2, 2, outputRows.length, 1).setNumberFormat('@');
    shKelas.getRange(2, 4, outputRows.length, 1).setNumberFormat('@');
    shKelas.getRange(2, 1, outputRows.length, 4).setValues(outputRows);
  }
  if (existingLastRow > outputRows.length + 1) {
    shKelas.getRange(outputRows.length + 2, 1, existingLastRow - (outputRows.length + 1), 4).clearContent();
  }

  sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
  invalidatePbdKelasMuridCache_(targetSesi);
  return readAllKelasMuridRows_(shKelas);
}

function invalidatePbdKelasMuridCache_(targetSesi) {
  try {
    var cleanSesi = resolveValidSesi_(targetSesi);
    if (typeof PBD_KELAS_MURID_CACHE_PREFIX !== 'undefined') {
      CacheService.getScriptCache().remove(PBD_KELAS_MURID_CACHE_PREFIX + cleanSesi);
    } else {
      CacheService.getScriptCache().remove('KELAS_MURID_MAP_' + cleanSesi);
    }
    if (typeof KEHADIRAN_KELAS_GENDER_CACHE_PREFIX !== 'undefined') {
      CacheService.getScriptCache().remove(KEHADIRAN_KELAS_GENDER_CACHE_PREFIX + cleanSesi);
    } else {
      CacheService.getScriptCache().remove('KELAS_MURID_GENDER_MAP_' + cleanSesi);
    }
    CacheService.getScriptCache().remove('STUDENT_EMAIL_MAP_V1_' + cleanSesi);
  } catch (e) {
    Logger.log('invalidatePbdKelasMuridCache_ warning: ' + e.message);
  }
}

// ==========================================
// OPERASI OWNER RELAY — PENGURUSAN KELAS & MURID
// ==========================================

function getKelasMuridDataAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi);
  var sysInfo = loadSystemInfoFromSheet_();
  var sesiInfo = loadSessionInfoFromSheet_(targetSesi);
  var statusSesi = String((sesiInfo && sesiInfo.status_sesi) || 'aktif').trim().toLowerCase() || 'aktif';

  var teachers = [];
  try {
    var shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      var guruVals = shGuru.getDataRange().getValues();
      var guruHeaders = (guruVals[0] || []).map(function (h) {
        return String(h || '').trim().toLowerCase();
      });
      var emelCol = guruHeaders.indexOf('emel_guru');
      var namaCol = guruHeaders.indexOf('nama_guru');
      var aktifCol = guruHeaders.indexOf('aktif');
      if (emelCol === -1) emelCol = 0;
      if (namaCol === -1) namaCol = 1;
      if (aktifCol === -1) aktifCol = 11;
      var seenTeacher = {};
      for (var g = 1; g < guruVals.length; g++) {
        var isAktif = String(guruVals[g][aktifCol] || '').trim().toLowerCase() === 'ya';
        if (!isAktif) continue;
        var namaGuru = String(guruVals[g][namaCol] || '').trim();
        var emelGuru = String(guruVals[g][emelCol] || '').trim().toLowerCase();
        if (!namaGuru) continue;
        var key = namaGuru.toLowerCase();
        if (seenTeacher[key]) continue;
        seenTeacher[key] = true;
        teachers.push({ nama_guru: namaGuru, emel_guru: emelGuru });
      }
      teachers.sort(function (a, b) {
        return a.nama_guru.localeCompare(b.nama_guru, 'ms', { sensitivity: 'base' });
      });
    }
  } catch (e) {
    Logger.log('getKelasMuridDataAsOwner_ SenaraiGuru warning: ' + e.message);
  }

  var isArchived = statusSesi === 'arkib';
  var students = [];
  var shMurid = isArchived ? getSessionSpreadsheet_(targetSesi).getSheetByName('Murid') : getSheetMurid_(targetSesi);
  if (shMurid) {
    students = readAllMuridRows_(shMurid, !isArchived).rows;
  }
  var kelasMuridSynced = false;

  if (p.syncKelasMurid === true && !isArchived) {
    var syncLock = LockService.getScriptLock();
    syncLock.waitLock(25000);
    try {
      // Baca semula Murid di dalam kunci bagi mengelak suntingan serentak terpadam daripada KelasMurid
      students = readAllMuridRows_(shMurid).rows;
      syncKelasMuridFromActiveStudents_(targetSesi, students);
      kelasMuridSynced = true;
    } finally {
      syncLock.releaseLock();
    }
  }

  var shKelas = isArchived ? getSessionSpreadsheet_(targetSesi).getSheetByName('KelasMurid') : getSheetKelasMurid(targetSesi);
  var kelasList = shKelas ? readAllKelasMuridRows_(shKelas) : [];
  kelasList.sort(function (a, b) {
    return a.nama_kelas.localeCompare(b.nama_kelas, undefined, { numeric: true, sensitivity: 'base' });
  });

  var dateSet = {};
  var classSet = {};
  for (var i = 0; i < students.length; i++) {
    if (students[i].tarikh_data) dateSet[students[i].tarikh_data] = true;
    if (students[i].kelas) classSet[students[i].kelas.toUpperCase()] = true;
  }
  for (var k = 0; k < kelasList.length; k++) {
    if (kelasList[k].nama_kelas) classSet[kelasList[k].nama_kelas.toUpperCase()] = true;
  }

  var availableDates = Object.keys(dateSet).sort(function (a, b) {
    return b.localeCompare(a);
  });
  var availableClasses = Object.keys(classSet).sort(function (a, b) {
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  });

  var rawAras = String((sysInfo && sysInfo.aras_kelas) || '').trim();
  var arasKelas = rawAras === 'Tahun' ? 'Tahun' : 'Tingkatan';

  return {
    sesi: targetSesi,
    status_sesi: statusSesi,
    isArchived: statusSesi === 'arkib',
    aras_kelas: arasKelas,
    teachers: teachers,
    students: students,
    kelasList: kelasList,
    availableDates: availableDates,
    availableClasses: availableClasses,
    kelasMuridSynced: kelasMuridSynced,
  };
}

function saveArasKelasAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var aras = String(p.aras_kelas || '').trim();
  if (aras !== 'Tingkatan' && aras !== 'Tahun') {
    throw new Error('Nilai aras_kelas tidak sah. Sila pilih "Tingkatan" atau "Tahun".');
  }

  var sheet = getTetapanAsasSheet_();
  writeKeyValueSheet_(sheet, { aras_kelas: aras });

  var freshSys = loadSystemInfoFromSheet_();
  robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);

  return {
    aras_kelas: aras,
    message: 'Aras kelas berjaya ditetapkan kepada "' + aras + '".',
  };
}

function addStudentsBatchAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi);
  var incoming = Array.isArray(p.students) ? p.students : [];
  if (incoming.length === 0) {
    throw new Error('Tiada maklumat murid untuk dimasukkan.');
  }

  var validated = [];
  for (var i = 0; i < incoming.length; i++) {
    var item = incoming[i] || {};
    var nama = normalizeNamaMuridServer_(item.nama_murid);
    var kelas = normalizeKelasServer_(item.kelas);
    var mykad = normalizeMyKadServer_(item.mykad);
    var jantina = normalizeJantinaServer_(item.jantina, mykad);
    var emelMurid = normalizeEmelMuridServer_(item.emel_murid);
    validated.push({
      nama_murid: nama,
      kelas: kelas,
      mykad: mykad,
      jantina: jantina,
      emel_murid: emelMurid,
    });
  }

  var deactivatedCount = 0;
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var shMurid = getSheetMurid_(targetSesi);
    var colMap = getMuridColMap_(shMurid);
    var existing = readAllMuridRows_(shMurid).rows;

    // Kumpul emel sedia ada: keutamaan rekod aktif=1, diikuti fallback sejarah terkini (aktif=0)
    // supaya import pukal tanpa lajur emel atau kemasukan semula murid tidak memadam alamat emel terdahulu
    var prevEmailByMyKad = {};
    var prevHistEmailByMyKad = {};
    for (var pe = 0; pe < existing.length; pe++) {
      var pex = existing[pe];
      if (pex.mykad && pex.emel_murid) {
        var pexKey = normalizeMyKadKey_(pex.mykad);
        if (pex.aktif === 1) {
          prevEmailByMyKad[pexKey] = pex.emel_murid;
        } else {
          prevHistEmailByMyKad[pexKey] = pex.emel_murid;
        }
      }
    }

    // Tandakan indeks kemunculan terakhir setiap MyKad dalam batch supaya rekod terkini aktif=1
    var lastIdxByMyKad = {};
    var batchEmailByMyKad = {};
    for (var v = 0; v < validated.length; v++) {
      var mkKey = normalizeMyKadKey_(validated[v].mykad);
      lastIdxByMyKad[mkKey] = v;
      if (validated[v].emel_murid) {
        batchEmailByMyKad[mkKey] = validated[v].emel_murid;
      }
    }

    var incomingMyKadSet = lastIdxByMyKad;
    var rowsToDeactivate = {};

    for (var e = 0; e < existing.length; e++) {
      var ex = existing[e];
      if (ex.aktif === 1 && incomingMyKadSet[normalizeMyKadKey_(ex.mykad)] !== undefined) {
        rowsToDeactivate[ex.rowNumber] = true;
        deactivatedCount++;
      }
    }

    // Kemas kini lajur aktif (tanpa menyentuh tarikh_data asal) bagi rekod lama yang sama MyKad
    var lastRow = shMurid.getLastRow();
    if (deactivatedCount > 0 && lastRow > 1) {
      var aktifRange = shMurid.getRange(2, colMap.aktif + 1, lastRow - 1, 1);
      var aktifVals = aktifRange.getValues();
      for (var rIdx = 0; rIdx < aktifVals.length; rIdx++) {
        if (rowsToDeactivate[rIdx + 2]) {
          aktifVals[rIdx][0] = 0;
        }
      }
      aktifRange.setValues(aktifVals);
    }

    var todayIso = getTodayIsoDateMY_();
    var numCols = Math.max(shMurid.getLastColumn(), 7);
    var newSheetRows = [];
    for (var j = 0; j < validated.length; j++) {
      var st = validated[j];
      var stKey = normalizeMyKadKey_(st.mykad);
      var isLastInBatch = lastIdxByMyKad[stKey] === j;
      var resolvedEmail =
        st.emel_murid ||
        (isLastInBatch
          ? batchEmailByMyKad[stKey] || prevEmailByMyKad[stKey] || prevHistEmailByMyKad[stKey] || ''
          : '');
      var rowArr = new Array(numCols);
      for (var c = 0; c < numCols; c++) rowArr[c] = '';
      rowArr[colMap.tarikh_data] = todayIso;
      rowArr[colMap.aktif] = isLastInBatch ? 1 : 0;
      rowArr[colMap.nama_murid] = escapeSheetValue(st.nama_murid);
      rowArr[colMap.kelas] = escapeSheetValue(st.kelas);
      rowArr[colMap.mykad] = escapeSheetValue(st.mykad);
      rowArr[colMap.jantina] = st.jantina;
      rowArr[colMap.emel_murid] = resolvedEmail ? escapeSheetValue(resolvedEmail) : '';
      newSheetRows.push(rowArr);
    }

    appendRowsExplicit_(shMurid, newSheetRows, colMap);
    syncKelasMuridFromActiveStudents_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    addedCount: validated.length,
    deactivatedCount: deactivatedCount,
    sesi: targetSesi,
    message:
      validated.length === 1
        ? 'Murid "' + validated[0].nama_murid + '" berjaya dimasukkan.'
        : validated.length + ' rekod murid berjaya dimasukkan.',
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function updateStudentInfoAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi);
  var originalMykad = normalizeMyKadServer_(p.originalMykad);
  var origMkKey = normalizeMyKadKey_(originalMykad);
  var newNama = normalizeNamaMuridServer_(p.nama_murid);
  var newKelas = normalizeKelasServer_(p.kelas);
  var newMykad = normalizeMyKadServer_(p.mykad);
  var newMkKey = normalizeMyKadKey_(newMykad);
  var newJantina = normalizeJantinaServer_(p.jantina, newMykad);
  var hasEmelParam = p.emel_murid !== undefined;
  var newEmel = hasEmelParam ? normalizeEmelMuridServer_(p.emel_murid) : '';

  var msg = '';
  var isClassChanged = false;
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var shMurid = getSheetMurid_(targetSesi);
    var colMap = getMuridColMap_(shMurid);
    var existing = readAllMuridRows_(shMurid).rows;

    var targetRow = null;
    for (var i = existing.length - 1; i >= 0; i--) {
      if (existing[i].aktif === 1 && normalizeMyKadKey_(existing[i].mykad) === origMkKey) {
        targetRow = existing[i];
        break;
      }
    }
    if (!targetRow) {
      throw new Error('Rekod murid aktif bagi No. Pengenalan "' + originalMykad + '" tidak ditemui.');
    }

    if (newMkKey !== origMkKey) {
      for (var j = 0; j < existing.length; j++) {
        var exMkKey = normalizeMyKadKey_(existing[j].mykad);
        if (
          existing[j].rowNumber !== targetRow.rowNumber &&
          existing[j].aktif === 1 &&
          exMkKey !== origMkKey &&
          exMkKey === newMkKey
        ) {
          throw new Error(
            'No. Pengenalan "' +
              newMykad +
              '" telah digunakan oleh murid aktif lain (' +
              existing[j].nama_murid +
              ').',
          );
        }
      }
    }

    var prevKelasUpper = normalizeKelasKey_(targetRow.kelas);
    isClassChanged = prevKelasUpper !== newKelas;
    var resolvedEmel = hasEmelParam ? newEmel : String(targetRow.emel_murid || '').trim().toLowerCase();

    if (isClassChanged) {
      // Perubahan kelas melalui modal Kemaskini turut memelihara sejarah (selaras dengan Pindah Kelas)
      var deactivateMap = {};
      for (var d = 0; d < existing.length; d++) {
        if (existing[d].aktif === 1 && normalizeMyKadKey_(existing[d].mykad) === origMkKey) {
          deactivateMap[existing[d].rowNumber] = true;
        }
      }
      var lastMuridRow = shMurid.getLastRow();
      if (lastMuridRow > 1) {
        var aktifRange = shMurid.getRange(2, colMap.aktif + 1, lastMuridRow - 1, 1);
        var aktifVals = aktifRange.getValues();
        for (var rIdx = 0; rIdx < aktifVals.length; rIdx++) {
          if (deactivateMap[rIdx + 2]) {
            aktifVals[rIdx][0] = 0;
          }
        }
        aktifRange.setValues(aktifVals);
      }

      var todayIso = getTodayIsoDateMY_();
      var numCols = Math.max(shMurid.getLastColumn(), 7);
      var newRowArr = new Array(numCols);
      for (var c = 0; c < numCols; c++) newRowArr[c] = '';
      newRowArr[colMap.tarikh_data] = todayIso;
      newRowArr[colMap.aktif] = 1;
      newRowArr[colMap.nama_murid] = escapeSheetValue(newNama);
      newRowArr[colMap.kelas] = escapeSheetValue(newKelas);
      newRowArr[colMap.mykad] = escapeSheetValue(newMykad);
      newRowArr[colMap.jantina] = newJantina;
      newRowArr[colMap.emel_murid] = resolvedEmel ? escapeSheetValue(resolvedEmel) : '';
      appendRowsExplicit_(shMurid, [newRowArr], colMap);
      msg =
        'Maklumat murid "' +
        newNama +
        '" dikemaskini dan dipindahkan dari "' +
        prevKelasUpper +
        '" ke "' +
        newKelas +
        '" (sejarah kelas lama disimpan).';
    } else {
      // Nyahaktifkan sebarang baris pendua aktif lain bagi MyKad sama supaya tiada rekod lapuk tertinggal
      var dupDeactivateMap = {};
      var dupCount = 0;
      for (var dp = 0; dp < existing.length; dp++) {
        if (
          existing[dp].rowNumber !== targetRow.rowNumber &&
          existing[dp].aktif === 1 &&
          normalizeMyKadKey_(existing[dp].mykad) === origMkKey
        ) {
          dupDeactivateMap[existing[dp].rowNumber] = true;
          dupCount++;
        }
      }
      if (dupCount > 0) {
        var lastRowInPlace = shMurid.getLastRow();
        var aktifRangeInPlace = shMurid.getRange(2, colMap.aktif + 1, lastRowInPlace - 1, 1);
        var aktifValsInPlace = aktifRangeInPlace.getValues();
        for (var dr = 0; dr < aktifValsInPlace.length; dr++) {
          if (dupDeactivateMap[dr + 2]) {
            aktifValsInPlace[dr][0] = 0;
          }
        }
        aktifRangeInPlace.setValues(aktifValsInPlace);
      }

      shMurid.getRange(targetRow.rowNumber, colMap.nama_murid + 1).setValue(escapeSheetValue(newNama));
      if (String(targetRow.kelas || '') !== newKelas) {
        var kelasCell = shMurid.getRange(targetRow.rowNumber, colMap.kelas + 1);
        kelasCell.setNumberFormat('@');
        kelasCell.setValue(escapeSheetValue(newKelas));
      }
      var mykadCell = shMurid.getRange(targetRow.rowNumber, colMap.mykad + 1);
      mykadCell.setNumberFormat('@');
      mykadCell.setValue(escapeSheetValue(newMykad));
      shMurid.getRange(targetRow.rowNumber, colMap.jantina + 1).setValue(newJantina);
      if (hasEmelParam) {
        shMurid.getRange(targetRow.rowNumber, colMap.emel_murid + 1).setValue(newEmel ? escapeSheetValue(newEmel) : '');
      }
      msg = 'Maklumat murid "' + newNama + '" berjaya dikemaskini.';
    }

    syncKelasMuridFromActiveStudents_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    message: msg,
    classChanged: isClassChanged,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function deleteStudentAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi);
  var targetMykad = normalizeMyKadServer_(p.mykad);
  var targetMkKey = normalizeMyKadKey_(targetMykad);

  var targetStudent = null;
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var shMurid = getSheetMurid_(targetSesi);
    var colMap = getMuridColMap_(shMurid);
    var existing = readAllMuridRows_(shMurid).rows;

    var activeMatches = [];
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].aktif === 1 && normalizeMyKadKey_(existing[i].mykad) === targetMkKey) {
        activeMatches.push(existing[i]);
      }
    }
    if (activeMatches.length === 0) {
      throw new Error('Murid aktif dengan No. Pengenalan "' + targetMykad + '" tidak ditemui.');
    }

    targetStudent = activeMatches[activeMatches.length - 1];
    var deactivateMap = {};
    for (var a = 0; a < activeMatches.length; a++) {
      deactivateMap[activeMatches[a].rowNumber] = true;
    }

    var lastRow = shMurid.getLastRow();
    if (lastRow > 1) {
      var aktifRange = shMurid.getRange(2, colMap.aktif + 1, lastRow - 1, 1);
      var aktifVals = aktifRange.getValues();
      for (var rIdx = 0; rIdx < aktifVals.length; rIdx++) {
        if (deactivateMap[rIdx + 2]) {
          aktifVals[rIdx][0] = 0;
        }
      }
      aktifRange.setValues(aktifVals);
    }

    var todayIso = getTodayIsoDateMY_();
    var numCols = Math.max(shMurid.getLastColumn(), 7);
    var rowArr = new Array(numCols);
    for (var c = 0; c < numCols; c++) rowArr[c] = '';
    rowArr[colMap.tarikh_data] = todayIso;
    rowArr[colMap.aktif] = 0;
    rowArr[colMap.nama_murid] = escapeSheetValue(targetStudent.nama_murid);
    rowArr[colMap.kelas] = escapeSheetValue(targetStudent.kelas);
    rowArr[colMap.mykad] = escapeSheetValue(targetStudent.mykad);
    rowArr[colMap.jantina] = targetStudent.jantina;
    rowArr[colMap.emel_murid] = targetStudent.emel_murid ? escapeSheetValue(targetStudent.emel_murid) : '';

    appendRowsExplicit_(shMurid, [rowArr], colMap);
    syncKelasMuridFromActiveStudents_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    message: 'Murid "' + targetStudent.nama_murid + '" telah ditandakan tidak aktif (aktif = 0).',
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function moveStudentsClassAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi);
  var targetKelas = normalizeKelasServer_(p.targetKelas);
  var rawMykads = Array.isArray(p.mykads) ? p.mykads : [];
  if (rawMykads.length === 0) {
    throw new Error('Sila pilih sekurang-kurangnya seorang murid untuk dipindahkan.');
  }

  var mykadMap = {};
  for (var m = 0; m < rawMykads.length; m++) {
    var cleanMk = normalizeMyKadServer_(rawMykads[m]);
    mykadMap[normalizeMyKadKey_(cleanMk)] = true;
  }

  var movedCount = 0;
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var shMurid = getSheetMurid_(targetSesi);
    var colMap = getMuridColMap_(shMurid);
    var existing = readAllMuridRows_(shMurid).rows;

    // Tentukan baris aktif terkini bagi setiap MyKad dahulu supaya baris lama pendua tidak mengatasi kelas semasa
    var latestActiveByMyKad = {};
    var activeRowsByMyKad = {};
    for (var i = 0; i < existing.length; i++) {
      var ex = existing[i];
      var mkKey = normalizeMyKadKey_(ex.mykad);
      if (ex.aktif === 1 && mykadMap[mkKey]) {
        latestActiveByMyKad[mkKey] = ex;
        if (!activeRowsByMyKad[mkKey]) activeRowsByMyKad[mkKey] = [];
        activeRowsByMyKad[mkKey].push(ex.rowNumber);
      }
    }

    var studentsToMove = [];
    var deactivateMap = {};
    Object.keys(latestActiveByMyKad).forEach(function (k) {
      var latest = latestActiveByMyKad[k];
      if (normalizeKelasKey_(latest.kelas) === targetKelas) return;
      studentsToMove.push(latest);
      var rowsForStudent = activeRowsByMyKad[k] || [];
      for (var ri = 0; ri < rowsForStudent.length; ri++) {
        deactivateMap[rowsForStudent[ri]] = true;
      }
    });
    if (studentsToMove.length === 0) {
      throw new Error('Tiada murid aktif yang sah untuk dipindahkan ke kelas "' + targetKelas + '".');
    }
    movedCount = studentsToMove.length;

    var lastRow = shMurid.getLastRow();
    if (lastRow > 1) {
      var aktifRange = shMurid.getRange(2, colMap.aktif + 1, lastRow - 1, 1);
      var aktifVals = aktifRange.getValues();
      for (var rIdx = 0; rIdx < aktifVals.length; rIdx++) {
        if (deactivateMap[rIdx + 2]) {
          aktifVals[rIdx][0] = 0;
        }
      }
      aktifRange.setValues(aktifVals);
    }

    var todayIso = getTodayIsoDateMY_();
    var numCols = Math.max(shMurid.getLastColumn(), 7);
    var newRows = [];
    for (var s = 0; s < studentsToMove.length; s++) {
      var st = studentsToMove[s];
      var rowArr = new Array(numCols);
      for (var c = 0; c < numCols; c++) rowArr[c] = '';
      rowArr[colMap.tarikh_data] = todayIso;
      rowArr[colMap.aktif] = 1;
      rowArr[colMap.nama_murid] = escapeSheetValue(st.nama_murid);
      rowArr[colMap.kelas] = escapeSheetValue(targetKelas);
      rowArr[colMap.mykad] = escapeSheetValue(st.mykad);
      rowArr[colMap.jantina] = st.jantina;
      rowArr[colMap.emel_murid] = st.emel_murid ? escapeSheetValue(st.emel_murid) : '';
      newRows.push(rowArr);
    }

    appendRowsExplicit_(shMurid, newRows, colMap);
    syncKelasMuridFromActiveStudents_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    movedCount: movedCount,
    targetKelas: targetKelas,
    message: movedCount + ' murid berjaya dipindahkan ke kelas "' + targetKelas + '".',
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function saveClassTeacherAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi);
  var targetId = String(p.id || '').trim();
  var targetKelas = normalizeKelasKey_(p.nama_kelas);
  var guruKelas = String(p.nama_guru_kelas || '').replace(/\s+/g, ' ').trim();

  var savedKelasName = '';
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var shKelas = getSheetKelasMurid(targetSesi);
    var rows = readAllKelasMuridRows_(shKelas);
    var found = null;
    for (var i = 0; i < rows.length; i++) {
      if ((targetId && rows[i].id === targetId) || (targetKelas && normalizeKelasKey_(rows[i].nama_kelas) === targetKelas)) {
        found = rows[i];
        break;
      }
    }
    if (!found) {
      throw new Error('Kelas "' + (targetKelas || targetId) + '" tidak ditemui dalam KelasMurid.');
    }

    savedKelasName = found.nama_kelas;
    shKelas.getRange(found.rowNumber, 3).setValue(escapeSheetValue(guruKelas));
    invalidatePbdKelasMuridCache_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    message: 'Nama guru kelas bagi "' + savedKelasName + '" berjaya disimpan.',
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function deleteEmptyClassAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi);
  var targetId = String(p.id || '').trim();
  var targetKelas = normalizeKelasKey_(p.nama_kelas);

  var deletedKelasName = '';
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var shKelas = getSheetKelasMurid(targetSesi);
    var rows = readAllKelasMuridRows_(shKelas);
    var found = null;
    for (var i = 0; i < rows.length; i++) {
      if ((targetId && rows[i].id === targetId) || (targetKelas && normalizeKelasKey_(rows[i].nama_kelas) === targetKelas)) {
        found = rows[i];
        break;
      }
    }
    if (!found) {
      throw new Error('Kelas tidak ditemui dalam KelasMurid.');
    }

    var foundKelasUpper = normalizeKelasKey_(found.nama_kelas);
    var shMurid = getSheetMurid_(targetSesi);
    var students = readAllMuridRows_(shMurid).rows;
    var activeCount = 0;
    for (var s = 0; s < students.length; s++) {
      if (students[s].aktif === 1 && normalizeKelasKey_(students[s].kelas) === foundKelasUpper) {
        activeCount++;
      }
    }
    if (activeCount > 0 || String(found.murid_murid || '').trim() !== '') {
      throw new Error(
        'Kelas "' + found.nama_kelas + '" masih mempunyai murid aktif dan tidak boleh dipadam secara manual.',
      );
    }

    deletedKelasName = found.nama_kelas;
    shKelas.deleteRow(found.rowNumber);
    sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
    invalidatePbdKelasMuridCache_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    message: 'Kelas kosong "' + deletedKelasName + '" berjaya dipadam.',
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function adminAddClassAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi);
  var cleanKelas = normalizeKelasServer_(p.nama_kelas);
  var guruKelas = String(p.nama_guru_kelas || '').replace(/\s+/g, ' ').trim();

  var newId = '';
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var shKelas = getSheetKelasMurid(targetSesi);
    if (shKelas.getLastRow() === 0) {
      shKelas.getRange(1, 1, 1, 4).setValues([['id', 'nama_kelas', 'nama_guru_kelas', 'murid_murid']]);
    }
    var rows = readAllKelasMuridRows_(shKelas);
    for (var i = 0; i < rows.length; i++) {
      if (normalizeKelasKey_(rows[i].nama_kelas) === cleanKelas) {
        throw new Error('Kelas "' + cleanKelas + '" sudah wujud dalam KelasMurid bagi sesi ' + targetSesi + '.');
      }
    }

    newId = Utilities.getUuid();
    var targetRow = Math.max(2, shKelas.getLastRow() + 1);
    if (targetRow > shKelas.getMaxRows()) {
      shKelas.insertRowsAfter(shKelas.getMaxRows(), targetRow - shKelas.getMaxRows());
    }
    shKelas.getRange(targetRow, 2, 1, 1).setNumberFormat('@');
    shKelas.getRange(targetRow, 4, 1, 1).setNumberFormat('@');
    shKelas.getRange(targetRow, 1, 1, 4).setValues([
      [newId, escapeSheetValue(cleanKelas), escapeSheetValue(guruKelas), ''],
    ]);

    sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
    invalidatePbdKelasMuridCache_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    message: 'Kelas "' + cleanKelas + '" berjaya ditambah.',
    id: newId,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function adminUpdateClassAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi);
  var targetId = String(p.id || '').trim();
  var oldKelasInput = normalizeKelasKey_(p.old_nama_kelas);
  var newKelas = normalizeKelasServer_(p.nama_kelas);
  var guruKelas = String(p.nama_guru_kelas || '').replace(/\s+/g, ' ').trim();

  var prevKelasUpper = '';
  var isRename = false;
  var updatedMuridCount = 0;
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var shKelas = getSheetKelasMurid(targetSesi);
    var rows = readAllKelasMuridRows_(shKelas);
    var found = null;
    for (var i = 0; i < rows.length; i++) {
      if (
        (targetId && rows[i].id === targetId) ||
        (oldKelasInput && normalizeKelasKey_(rows[i].nama_kelas) === oldKelasInput)
      ) {
        found = rows[i];
        break;
      }
    }
    if (!found) {
      throw new Error('Rekod kelas tidak ditemui dalam KelasMurid.');
    }

    prevKelasUpper = normalizeKelasKey_(found.nama_kelas);
    isRename = prevKelasUpper !== newKelas;

    if (isRename) {
      for (var d = 0; d < rows.length; d++) {
        if (rows[d].rowNumber !== found.rowNumber && normalizeKelasKey_(rows[d].nama_kelas) === newKelas) {
          throw new Error('Nama kelas baharu "' + newKelas + '" sudah digunakan oleh kelas lain.');
        }
      }
    }

    shKelas.getRange(found.rowNumber, 2, 1, 1).setNumberFormat('@');
    shKelas.getRange(found.rowNumber, 2, 1, 2).setValues([[escapeSheetValue(newKelas), escapeSheetValue(guruKelas)]]);

    if (isRename) {
      var shMurid = getSheetMurid_(targetSesi);
      var lastMuridRow = shMurid.getLastRow();
      if (lastMuridRow > 1) {
        var colMap = getMuridColMap_(shMurid);
        var aktifColVals = shMurid.getRange(2, colMap.aktif + 1, lastMuridRow - 1, 1).getValues();
        var kelasColRange = shMurid.getRange(2, colMap.kelas + 1, lastMuridRow - 1, 1);
        var kelasColVals = kelasColRange.getValues();
        var anyMuridChanged = false;
        for (var m = 0; m < kelasColVals.length; m++) {
          var isAktif = parseAktifFlag_(aktifColVals[m][0]) === 1;
          var curK = normalizeKelasKey_(kelasColVals[m][0]);
          if (isAktif && curK === prevKelasUpper) {
            kelasColVals[m][0] = escapeSheetValue(newKelas);
            updatedMuridCount++;
            anyMuridChanged = true;
          }
        }
        if (anyMuridChanged) {
          kelasColRange.setNumberFormat('@');
          kelasColRange.setValues(kelasColVals);
        }
      }
    }

    sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
    invalidatePbdKelasMuridCache_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  var msg = isRename
    ? 'Kelas "' +
      prevKelasUpper +
      '" dikemaskini kepada "' +
      newKelas +
      '"' +
      (updatedMuridCount > 0 ? ' (' + updatedMuridCount + ' rekod murid aktif diselaraskan).' : '.')
    : 'Maklumat kelas "' + newKelas + '" berjaya dikemaskini.';

  return {
    message: msg,
    updatedMuridCount: updatedMuridCount,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}
