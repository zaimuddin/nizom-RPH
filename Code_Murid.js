/**
 * Kod Pelayan untuk Tab Pengurusan Kelas & Murid (RPH_Urusnizom.html)
 * Menguruskan konfigurasi aras_kelas (TetapanAsas), rekod murid (Murid),
 * dan penyelarasan kelas serta guru kelas (KelasMurid) mengikut sesi.
 */

function getTodayIsoDateMY_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuching', 'yyyy-MM-dd');
}

function formatSheetDateToIso_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, 'Asia/Kuching', 'yyyy-MM-dd');
  }
  const s = String(val).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.substring(0, 10);
  }
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    return `${dmy[3]}-${mm}-${dd}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, 'Asia/Kuching', 'yyyy-MM-dd');
  }
  return s;
}

function parseAktifFlag_(val) {
  if (val === 1 || val === true) return 1;
  const s = String(val ?? '').trim().toLowerCase();
  if (['1', 'true', 'ya', 'aktif'].includes(s)) return 1;
  return 0;
}

function normalizeNamaMuridServer_(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!s) {
    throw new Error('Nama murid wajib diisi.');
  }
  if (s.includes('|')) {
    throw new Error('Nama murid tidak boleh mengandungi simbol paip (|).');
  }
  return s;
}

function normalizeKelasServer_(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!s) {
    throw new Error('Nama kelas wajib diisi.');
  }
  if (s.includes('|')) {
    throw new Error('Nama kelas tidak boleh mengandungi simbol paip (|).');
  }
  if (!/^(?:[1-6]\s+)?[^\s|]+(?:\s+[^\s|]+){0,3}$/.test(s)) {
    throw new Error(
      `Format kelas "${s}" tidak sah. Gunakan "<nombor 1-6> <1-4 perkataan>" atau "<1-4 perkataan>" sahaja.`,
    );
  }
  if (typeof isValidClassName_ === 'function' && !isValidClassName_(s)) {
    throw new Error(`Nama kelas "${s}" tidak sah.`);
  }
  return s;
}

function isValidMyKadDatePrefix_(digits12) {
  if (!/^\d{12}$/.test(String(digits12 || ''))) return false;
  const yy = parseInt(digits12.substring(0, 2), 10);
  const mm = parseInt(digits12.substring(2, 4), 10);
  const dd = parseInt(digits12.substring(4, 6), 10);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
  const checkYear = (fullYear) => {
    const d = new Date(Date.UTC(fullYear, mm - 1, dd));
    return d.getUTCFullYear() === fullYear && d.getUTCMonth() === mm - 1 && d.getUTCDate() === dd;
  };
  return checkYear(2000 + yy) || checkYear(1900 + yy);
}

function normalizeMyKadKey_(val) {
  const compact = String(val || '').replace(/\s+/g, '').trim().toUpperCase();
  const noHyphen = compact.replace(/-/g, '');
  if (/^\d{12}$/.test(noHyphen)) {
    return `${noHyphen.substring(0, 6)}-${noHyphen.substring(6, 8)}-${noHyphen.substring(8, 12)}`;
  }
  return compact.toLowerCase();
}

function normalizeKelasKey_(val) {
  return String(val || '').replace(/\s+/g, ' ').trim().toUpperCase();
}

function normalizeMyKadServer_(raw) {
  const s = String(raw || '').replace(/\s+/g, '').trim().toUpperCase();
  if (!s) {
    throw new Error('No. MyKad / ID Pengenalan wajib diisi.');
  }
  if (s.includes('|')) {
    throw new Error('No. MyKad / ID Pengenalan tidak boleh mengandungi simbol paip (|).');
  }
  if (/^\d+(?:\.\d+)?E[+-]?\d+$/i.test(s)) {
    throw new Error(`MyKad "${s}" dalam notasi saintifik Excel (kehilangan kejituan). Sila formatkan lajur sebagai Teks (@) dalam fail asal.`);
  }
  // Pemulihan sifar awal hanya untuk rentetan 11 digit tulen tanpa sengkang (kesan Excel membuang '0' di hadapan)
  if (/^\d{11}$/.test(s)) {
    const padded = `0${s}`;
    if (isValidMyKadDatePrefix_(padded)) {
      return `${padded.substring(0, 6)}-${padded.substring(6, 8)}-${padded.substring(8, 12)}`;
    }
  }
  const noHyphen = s.replace(/-/g, '');
  if (/^\d{6}/.test(noHyphen)) {
    const digitsOnly = noHyphen.replace(/\D/g, '');
    if (!/^\d{12}$/.test(digitsOnly) || noHyphen !== digitsOnly) {
      throw new Error(`Format MyKad Malaysia "${s}" tidak sah. Mestilah tepat 12 digit (YYMMDD-PB-####).`);
    }
    return `${digitsOnly.substring(0, 6)}-${digitsOnly.substring(6, 8)}-${digitsOnly.substring(8, 12)}`;
  }
  if (s.length < 4 || s.length > 30 || !/^[A-Z0-9\/\-._]+$/.test(s)) {
    throw new Error(`ID pengenalan bukan-MyKad "${s}" tidak sah (4-30 aksara alfanumerik tanpa ruang).`);
  }
  return s;
}

function inferJantinaFromMyKadServer_(mykad) {
  const s = String(mykad || '').trim();
  if (!/^\d{6}-\d{2}-\d{4}$/.test(s)) return '';
  const lastDigit = parseInt(s.charAt(s.length - 1), 10);
  if (Number.isNaN(lastDigit)) return '';
  return lastDigit % 2 === 0 ? 'Perempuan' : 'Lelaki';
}

function normalizeJantinaServer_(raw, mykad) {
  const s = String(raw || '').trim().toLowerCase();
  if (['lelaki', 'l', 'male', 'm'].includes(s)) return 'Lelaki';
  if (['perempuan', 'p', 'female', 'f'].includes(s)) return 'Perempuan';
  if (!s) {
    const inferred = inferJantinaFromMyKadServer_(mykad);
    if (inferred) return inferred;
    throw new Error('Jantina wajib dipilih (Lelaki atau Perempuan).');
  }
  throw new Error(`Nilai jantina "${raw}" tidak sah. Pilih Lelaki atau Perempuan.`);
}

function normalizeEmelMuridServer_(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return '';
  if (s.length > 254 || s.includes('|') || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) {
    throw new Error(`Format emel murid tidak sah: "${s}".`);
  }
  return s;
}

function getSheetMurid_(sesi) {
  const ss = getSessionSpreadsheet_(sesi);
  let sheet = ss.getSheetByName('Murid');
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
  const shouldMigrate = allowAutoMigrate !== false;
  const maxCols = Math.max(sheet.getMaxColumns(), 1);
  const lastCol = shouldMigrate
    ? Math.max(sheet.getLastColumn(), 7)
    : Math.min(Math.max(sheet.getLastColumn(), 1), maxCols);
  const headers = sheet.getLastRow() >= 1 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
  const map = {
    tarikh_data: 0,
    aktif: 1,
    nama_murid: 2,
    kelas: 3,
    mykad: 4,
    jantina: 5,
    emel_murid: shouldMigrate ? 6 : -1,
  };
  let hasEmelHeader = false;
  for (let c = 0; c < headers.length; c++) {
    const h = String(headers[c] || '').trim().toLowerCase();
    if (h === 'tarikh_data') map.tarikh_data = c;
    else if (h === 'aktif') map.aktif = c;
    else if (h === 'nama_murid') map.nama_murid = c;
    else if (h === 'kelas') map.kelas = c;
    else if (h === 'mykad') map.mykad = c;
    else if (h === 'jantina') map.jantina = c;
    else if (['emel_murid', 'emel', 'email'].includes(h)) {
      map.emel_murid = c;
      hasEmelHeader = true;
    }
  }
  if (shouldMigrate && !hasEmelHeader && sheet.getLastRow() >= 1) {
    try {
      if (sheet.getMaxColumns() < map.emel_murid + 1) {
        sheet.insertColumnsAfter(sheet.getMaxColumns(), map.emel_murid + 1 - sheet.getMaxColumns());
      }
      const colGHeader = String(sheet.getRange(1, map.emel_murid + 1).getValue() || '').trim();
      if (!colGHeader) {
        sheet.getRange(1, map.emel_murid + 1).setValue('emel_murid');
      }
    } catch (hErr) {
      Logger.log(`getMuridColMap_ migration warning: ${hErr.message}`);
    }
  }
  return map;
}

function appendRowsExplicit_(sheet, rows, colMap) {
  if (!rows || rows.length === 0) return;
  const numCols = rows[0].length;
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  const maxRows = sheet.getMaxRows();
  const endRow = startRow + rows.length - 1;
  if (endRow > maxRows) {
    sheet.insertRowsAfter(maxRows, endRow - maxRows);
  }
  if (numCols > sheet.getMaxColumns()) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), numCols - sheet.getMaxColumns());
  }
  if (colMap) {
    sheet.getRange(startRow, colMap.tarikh_data + 1, rows.length, 1).setNumberFormat('@');
    sheet.getRange(startRow, colMap.kelas + 1, rows.length, 1).setNumberFormat('@');
    sheet.getRange(startRow, colMap.mykad + 1, rows.length, 1).setNumberFormat('@');
  }
  sheet.getRange(startRow, 1, rows.length, numCols).setValues(rows);
}

function readAllMuridRows_(sheet, allowAutoMigrate) {
  const shouldMigrate = allowAutoMigrate !== false;
  const lastRow = sheet.getLastRow();
  const colMap = getMuridColMap_(sheet, allowAutoMigrate);
  if (lastRow <= 1) {
    return { rows: [], colMap };
  }
  const maxCols = Math.max(sheet.getMaxColumns(), 1);
  const numCols = shouldMigrate
    ? Math.max(sheet.getLastColumn(), 7)
    : Math.min(Math.max(sheet.getLastColumn(), 1), maxCols);
  if (numCols < 1) {
    return { rows: [], colMap };
  }
  const values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  const rows = [];

  for (let i = 0; i < values.length; i++) {
    const r = values[i];
    const nama = String(r[colMap.nama_murid] ?? '').trim();
    const mykad = String(r[colMap.mykad] ?? '').trim();
    const kelas = String(r[colMap.kelas] ?? '').trim();
    if (!nama && !mykad && !kelas) continue;

    rows.push({
      rowNumber: i + 2,
      tarikh_data: formatSheetDateToIso_(r[colMap.tarikh_data]),
      aktif: parseAktifFlag_(r[colMap.aktif]),
      nama_murid: nama,
      kelas,
      mykad,
      jantina: String(r[colMap.jantina] ?? '').trim(),
      emel_murid:
        colMap.emel_murid !== undefined && colMap.emel_murid >= 0 && colMap.emel_murid < r.length
          ? String(r[colMap.emel_murid] || '').trim().toLowerCase()
          : '',
    });
  }

  return { rows, colMap };
}

function readAllKelasMuridRows_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
  const rows = [];
  for (let i = 0; i < values.length; i++) {
    const r = values[i];
    const id = String(r[0] || '').trim();
    const namaKelas = String(r[1] || '').trim();
    const guruKelas = String(r[2] || '').trim();
    const muridMurid = String(r[3] || '').trim();
    if (!id && !namaKelas && !guruKelas && !muridMurid) continue;
    rows.push({
      rowNumber: i + 2,
      id,
      nama_kelas: namaKelas,
      nama_guru_kelas: guruKelas,
      murid_murid: muridMurid,
    });
  }
  return rows;
}

function syncKelasMuridFromActiveStudents_(sesi, muridRowsOptional) {
  const targetSesi = resolveValidSesi_(sesi);
  let muridRows = muridRowsOptional;
  if (!Array.isArray(muridRows)) {
    const shMurid = getSheetMurid_(targetSesi);
    muridRows = readAllMuridRows_(shMurid).rows;
  }

  // Nyahtindih murid aktif berdasarkan mykad (baris terakhir/terkini menang jika wujud pendua manual di Sheet)
  const latestActiveByMyKad = {};
  for (let i = 0; i < muridRows.length; i++) {
    const m = muridRows[i];
    if (parseAktifFlag_(m.aktif) !== 1) continue;
    const kelasUpper = String(m.kelas || '').replace(/\s+/g, ' ').trim().toUpperCase();
    const namaUpper = String(m.nama_murid || '').replace(/\s+/g, ' ').trim().toUpperCase();
    const mykadUpper = String(m.mykad || '').replace(/\s+/g, '').trim().toUpperCase();
    if (!kelasUpper || !namaUpper || !mykadUpper) continue;
    latestActiveByMyKad[normalizeMyKadKey_(mykadUpper)] = {
      kelas: kelasUpper,
      nama_murid: namaUpper,
      mykad: mykadUpper,
    };
  }

  const grouped = {};
  Object.keys(latestActiveByMyKad).forEach((mkKey) => {
    const st = latestActiveByMyKad[mkKey];
    if (!grouped[st.kelas]) grouped[st.kelas] = [];
    grouped[st.kelas].push({
      nama_murid: st.nama_murid,
      mykad: st.mykad,
    });
  });

  Object.keys(grouped).forEach((k) => {
    grouped[k].sort((a, b) => a.nama_murid.localeCompare(b.nama_murid, 'ms', { sensitivity: 'base' }));
  });

  const shKelas = getSheetKelasMurid(targetSesi);
  if (shKelas.getLastRow() === 0) {
    shKelas.getRange(1, 1, 1, 4).setValues([['id', 'nama_kelas', 'nama_guru_kelas', 'murid_murid']]);
  }
  const existingKelasRows = readAllKelasMuridRows_(shKelas);
  const seenKelas = {};
  const outputRows = [];

  for (let j = 0; j < existingKelasRows.length; j++) {
    const kr = existingKelasRows[j];
    const cleanKelas = String(kr.nama_kelas || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!cleanKelas || seenKelas[cleanKelas]) continue;
    seenKelas[cleanKelas] = true;

    const activeList = grouped[cleanKelas] || [];
    const muridStr = activeList.map((s) => `${s.nama_murid} ${s.mykad}`).join('|');

    outputRows.push([
      kr.id || Utilities.getUuid(),
      escapeSheetValue(cleanKelas),
      escapeSheetValue(String(kr.nama_guru_kelas || '').trim()),
      escapeSheetValue(muridStr),
    ]);
  }

  const newClasses = Object.keys(grouped)
    .filter((k) => !seenKelas[k])
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  for (let n = 0; n < newClasses.length; n++) {
    const nk = newClasses[n];
    const listForNew = grouped[nk] || [];
    const newMuridStr = listForNew.map((s) => `${s.nama_murid} ${s.mykad}`).join('|');
    outputRows.push([
      Utilities.getUuid(),
      escapeSheetValue(nk),
      '',
      escapeSheetValue(newMuridStr),
    ]);
  }

  const existingLastRow = shKelas.getLastRow();
  if (outputRows.length > 0) {
    const neededMaxRow = outputRows.length + 1;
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
    const cleanSesi = resolveValidSesi_(targetSesi);
    const cache = CacheService.getScriptCache();
    if (typeof PBD_KELAS_MURID_CACHE_PREFIX !== 'undefined') {
      cache.remove(`${PBD_KELAS_MURID_CACHE_PREFIX}${cleanSesi}`);
    } else {
      cache.remove(`KELAS_MURID_MAP_${cleanSesi}`);
    }
    if (typeof KEHADIRAN_KELAS_GENDER_CACHE_PREFIX !== 'undefined') {
      cache.remove(`${KEHADIRAN_KELAS_GENDER_CACHE_PREFIX}${cleanSesi}`);
    } else {
      cache.remove(`KELAS_MURID_GENDER_MAP_${cleanSesi}`);
    }
    cache.remove(`STUDENT_EMAIL_MAP_V1_${cleanSesi}`);
    if (typeof invalidateKehadiranCardSummaryCache_ === 'function') {
      invalidateKehadiranCardSummaryCache_(cleanSesi);
    }
    if (typeof invalidateJadualKehadiranCache_ === 'function') {
      invalidateJadualKehadiranCache_(cleanSesi);
    }
  } catch (e) {
    Logger.log(`invalidatePbdKelasMuridCache_ warning: ${e.message}`);
  }
}

// ==========================================
// OPERASI OWNER RELAY — PENGURUSAN KELAS & MURID
// ==========================================

function getKelasMuridDataAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi);
  const sysInfo = loadSystemInfoFromSheet_();
  const sesiInfo = loadSessionInfoFromSheet_(targetSesi);
  const statusSesi = String(sesiInfo?.status_sesi || 'aktif').trim().toLowerCase() || 'aktif';

  const teachers = [];
  try {
    const shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      const guruVals = shGuru.getDataRange().getValues();
      const guruHeaders = (guruVals[0] || []).map((h) => String(h || '').trim().toLowerCase());
      let emelCol = guruHeaders.indexOf('emel_guru');
      let namaCol = guruHeaders.indexOf('nama_guru');
      let aktifCol = guruHeaders.indexOf('aktif');
      if (emelCol === -1) emelCol = 0;
      if (namaCol === -1) namaCol = 1;
      if (aktifCol === -1) aktifCol = 11;
      const seenTeacher = {};
      for (let g = 1; g < guruVals.length; g++) {
        const isAktif = String(guruVals[g][aktifCol] || '').trim().toLowerCase() === 'ya';
        if (!isAktif) continue;
        const namaGuru = String(guruVals[g][namaCol] || '').trim();
        const emelGuru = String(guruVals[g][emelCol] || '').trim().toLowerCase();
        if (!namaGuru) continue;
        const key = namaGuru.toLowerCase();
        if (seenTeacher[key]) continue;
        seenTeacher[key] = true;
        teachers.push({ nama_guru: namaGuru, emel_guru: emelGuru });
      }
      teachers.sort((a, b) => a.nama_guru.localeCompare(b.nama_guru, 'ms', { sensitivity: 'base' }));
    }
  } catch (e) {
    Logger.log(`getKelasMuridDataAsOwner_ SenaraiGuru warning: ${e.message}`);
  }

  const isArchived = statusSesi === 'arkib';
  let students = [];
  const shMurid = isArchived ? getSessionSpreadsheet_(targetSesi).getSheetByName('Murid') : getSheetMurid_(targetSesi);
  if (shMurid) {
    students = readAllMuridRows_(shMurid, !isArchived).rows;
  }
  let kelasMuridSynced = false;

  if (p.syncKelasMurid === true && !isArchived) {
    const syncLock = LockService.getScriptLock();
    syncLock.waitLock(25000);
    try {
      // Baca semula Murid di dalam kunci bagi mengelak suntingan serentak terpadam daripada KelasMurid
      students = readAllMuridRows_(shMurid).rows;
      syncKelasMuridFromActiveStudents_(targetSesi, students);
      SpreadsheetApp.flush();
      kelasMuridSynced = true;
    } finally {
      syncLock.releaseLock();
    }
  }

  const shKelas = isArchived ? getSessionSpreadsheet_(targetSesi).getSheetByName('KelasMurid') : getSheetKelasMurid(targetSesi);
  const kelasList = shKelas ? readAllKelasMuridRows_(shKelas) : [];
  kelasList.sort((a, b) => a.nama_kelas.localeCompare(b.nama_kelas, undefined, { numeric: true, sensitivity: 'base' }));

  const dateSet = {};
  const classSet = {};
  for (let i = 0; i < students.length; i++) {
    if (students[i].tarikh_data) dateSet[students[i].tarikh_data] = true;
    if (students[i].kelas) classSet[students[i].kelas.toUpperCase()] = true;
  }
  for (let k = 0; k < kelasList.length; k++) {
    if (kelasList[k].nama_kelas) classSet[kelasList[k].nama_kelas.toUpperCase()] = true;
  }

  const availableDates = Object.keys(dateSet).sort((a, b) => b.localeCompare(a));
  const availableClasses = Object.keys(classSet).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
  );

  const rawAras = String(sysInfo?.aras_kelas || '').trim();
  const arasKelas = rawAras === 'Tahun' ? 'Tahun' : 'Tingkatan';

  return {
    sesi: targetSesi,
    status_sesi: statusSesi,
    isArchived: statusSesi === 'arkib',
    aras_kelas: arasKelas,
    teachers,
    students,
    kelasList,
    availableDates,
    availableClasses,
    kelasMuridSynced,
  };
}

function saveArasKelasAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const aras = String(p.aras_kelas || '').trim();
  if (aras !== 'Tingkatan' && aras !== 'Tahun') {
    throw new Error('Nilai aras_kelas tidak sah. Sila pilih "Tingkatan" atau "Tahun".');
  }

  const sheet = getTetapanAsasSheet_();
  writeKeyValueSheet_(sheet, { aras_kelas: aras });

  const freshSys = loadSystemInfoFromSheet_();
  robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);

  return {
    aras_kelas: aras,
    message: `Aras kelas berjaya ditetapkan kepada "${aras}".`,
  };
}

function addStudentsBatchAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi);
  const incoming = Array.isArray(p.students) ? p.students : [];
  if (incoming.length === 0) {
    throw new Error('Tiada maklumat murid untuk dimasukkan.');
  }

  const validated = [];
  for (let i = 0; i < incoming.length; i++) {
    const item = incoming[i] || {};
    const nama = normalizeNamaMuridServer_(item.nama_murid);
    const kelas = normalizeKelasServer_(item.kelas);
    const mykad = normalizeMyKadServer_(item.mykad);
    const jantina = normalizeJantinaServer_(item.jantina, mykad);
    const emelMurid = normalizeEmelMuridServer_(item.emel_murid);
    validated.push({
      nama_murid: nama,
      kelas,
      mykad,
      jantina,
      emel_murid: emelMurid,
    });
  }

  let deactivatedCount = 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const shMurid = getSheetMurid_(targetSesi);
    const colMap = getMuridColMap_(shMurid);
    const existing = readAllMuridRows_(shMurid).rows;

    // Kumpul emel sedia ada: keutamaan rekod aktif=1, diikuti fallback sejarah terkini (aktif=0)
    // supaya import pukal tanpa lajur emel atau kemasukan semula murid tidak memadam alamat emel terdahulu
    const prevEmailByMyKad = {};
    const prevHistEmailByMyKad = {};
    for (let pe = 0; pe < existing.length; pe++) {
      const pex = existing[pe];
      if (pex.mykad && pex.emel_murid) {
        const pexKey = normalizeMyKadKey_(pex.mykad);
        if (pex.aktif === 1) {
          prevEmailByMyKad[pexKey] = pex.emel_murid;
        } else {
          prevHistEmailByMyKad[pexKey] = pex.emel_murid;
        }
      }
    }

    // Tandakan indeks kemunculan terakhir setiap MyKad dalam batch supaya rekod terkini aktif=1
    const lastIdxByMyKad = {};
    const batchEmailByMyKad = {};
    for (let v = 0; v < validated.length; v++) {
      const mkKey = normalizeMyKadKey_(validated[v].mykad);
      lastIdxByMyKad[mkKey] = v;
      if (validated[v].emel_murid) {
        batchEmailByMyKad[mkKey] = validated[v].emel_murid;
      }
    }

    const incomingMyKadSet = lastIdxByMyKad;
    const rowsToDeactivate = {};

    for (let e = 0; e < existing.length; e++) {
      const ex = existing[e];
      if (ex.aktif === 1 && incomingMyKadSet[normalizeMyKadKey_(ex.mykad)] !== undefined) {
        rowsToDeactivate[ex.rowNumber] = true;
        deactivatedCount++;
      }
    }

    // Kemas kini lajur aktif (tanpa menyentuh tarikh_data asal) bagi rekod lama yang sama MyKad
    const lastRow = shMurid.getLastRow();
    if (deactivatedCount > 0 && lastRow > 1) {
      const aktifRange = shMurid.getRange(2, colMap.aktif + 1, lastRow - 1, 1);
      const aktifVals = aktifRange.getValues();
      for (let rIdx = 0; rIdx < aktifVals.length; rIdx++) {
        if (rowsToDeactivate[rIdx + 2]) {
          aktifVals[rIdx][0] = 0;
        }
      }
      aktifRange.setValues(aktifVals);
    }

    const todayIso = getTodayIsoDateMY_();
    const numCols = Math.max(shMurid.getLastColumn(), 7);
    const newSheetRows = [];
    for (let j = 0; j < validated.length; j++) {
      const st = validated[j];
      const stKey = normalizeMyKadKey_(st.mykad);
      const isLastInBatch = lastIdxByMyKad[stKey] === j;
      const resolvedEmail =
        st.emel_murid ||
        (isLastInBatch
          ? batchEmailByMyKad[stKey] || prevEmailByMyKad[stKey] || prevHistEmailByMyKad[stKey] || ''
          : '');
      const rowArr = Array.from({ length: numCols }, () => '');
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
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    addedCount: validated.length,
    deactivatedCount,
    sesi: targetSesi,
    message:
      validated.length === 1
        ? `Murid "${validated[0].nama_murid}" berjaya dimasukkan.`
        : `${validated.length} rekod murid berjaya dimasukkan.`,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function updateStudentInfoAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi);
  const originalMykad = normalizeMyKadServer_(p.originalMykad);
  const origMkKey = normalizeMyKadKey_(originalMykad);
  const newNama = normalizeNamaMuridServer_(p.nama_murid);
  const newKelas = normalizeKelasServer_(p.kelas);
  const newMykad = normalizeMyKadServer_(p.mykad);
  const newMkKey = normalizeMyKadKey_(newMykad);
  const newJantina = normalizeJantinaServer_(p.jantina, newMykad);
  const hasEmelParam = p.emel_murid !== undefined;
  const newEmel = hasEmelParam ? normalizeEmelMuridServer_(p.emel_murid) : '';

  let msg = '';
  let isClassChanged = false;
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const shMurid = getSheetMurid_(targetSesi);
    const colMap = getMuridColMap_(shMurid);
    const existing = readAllMuridRows_(shMurid).rows;

    let targetRow = null;
    for (let i = existing.length - 1; i >= 0; i--) {
      if (existing[i].aktif === 1 && normalizeMyKadKey_(existing[i].mykad) === origMkKey) {
        targetRow = existing[i];
        break;
      }
    }
    if (!targetRow) {
      throw new Error(`Rekod murid aktif bagi No. Pengenalan "${originalMykad}" tidak ditemui.`);
    }

    if (newMkKey !== origMkKey) {
      for (let j = 0; j < existing.length; j++) {
        const exMkKey = normalizeMyKadKey_(existing[j].mykad);
        if (
          existing[j].rowNumber !== targetRow.rowNumber &&
          existing[j].aktif === 1 &&
          exMkKey !== origMkKey &&
          exMkKey === newMkKey
        ) {
          throw new Error(
            `No. Pengenalan "${newMykad}" telah digunakan oleh murid aktif lain (${existing[j].nama_murid}).`,
          );
        }
      }
    }

    const prevKelasUpper = normalizeKelasKey_(targetRow.kelas);
    isClassChanged = prevKelasUpper !== newKelas;
    const resolvedEmel = hasEmelParam ? newEmel : String(targetRow.emel_murid || '').trim().toLowerCase();

    if (isClassChanged) {
      // Perubahan kelas melalui modal Kemaskini turut memelihara sejarah (selaras dengan Pindah Kelas)
      const deactivateMap = {};
      for (let d = 0; d < existing.length; d++) {
        if (existing[d].aktif === 1 && normalizeMyKadKey_(existing[d].mykad) === origMkKey) {
          deactivateMap[existing[d].rowNumber] = true;
        }
      }
      const lastMuridRow = shMurid.getLastRow();
      if (lastMuridRow > 1) {
        const aktifRange = shMurid.getRange(2, colMap.aktif + 1, lastMuridRow - 1, 1);
        const aktifVals = aktifRange.getValues();
        for (let rIdx = 0; rIdx < aktifVals.length; rIdx++) {
          if (deactivateMap[rIdx + 2]) {
            aktifVals[rIdx][0] = 0;
          }
        }
        aktifRange.setValues(aktifVals);
      }

      const todayIso = getTodayIsoDateMY_();
      const numCols = Math.max(shMurid.getLastColumn(), 7);
      const newRowArr = Array.from({ length: numCols }, () => '');
      newRowArr[colMap.tarikh_data] = todayIso;
      newRowArr[colMap.aktif] = 1;
      newRowArr[colMap.nama_murid] = escapeSheetValue(newNama);
      newRowArr[colMap.kelas] = escapeSheetValue(newKelas);
      newRowArr[colMap.mykad] = escapeSheetValue(newMykad);
      newRowArr[colMap.jantina] = newJantina;
      newRowArr[colMap.emel_murid] = resolvedEmel ? escapeSheetValue(resolvedEmel) : '';
      appendRowsExplicit_(shMurid, [newRowArr], colMap);
      msg = `Maklumat murid "${newNama}" dikemaskini dan dipindahkan dari "${prevKelasUpper}" ke "${newKelas}" (sejarah kelas lama disimpan).`;
    } else {
      // Nyahaktifkan sebarang baris pendua aktif lain bagi MyKad sama supaya tiada rekod lapuk tertinggal
      const dupDeactivateMap = {};
      let dupCount = 0;
      for (let dp = 0; dp < existing.length; dp++) {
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
        const lastRowInPlace = shMurid.getLastRow();
        const aktifRangeInPlace = shMurid.getRange(2, colMap.aktif + 1, lastRowInPlace - 1, 1);
        const aktifValsInPlace = aktifRangeInPlace.getValues();
        for (let dr = 0; dr < aktifValsInPlace.length; dr++) {
          if (dupDeactivateMap[dr + 2]) {
            aktifValsInPlace[dr][0] = 0;
          }
        }
        aktifRangeInPlace.setValues(aktifValsInPlace);
      }

      shMurid.getRange(targetRow.rowNumber, colMap.nama_murid + 1).setValue(escapeSheetValue(newNama));
      if (String(targetRow.kelas || '') !== newKelas) {
        const kelasCell = shMurid.getRange(targetRow.rowNumber, colMap.kelas + 1);
        kelasCell.setNumberFormat('@');
        kelasCell.setValue(escapeSheetValue(newKelas));
      }
      const mykadCell = shMurid.getRange(targetRow.rowNumber, colMap.mykad + 1);
      mykadCell.setNumberFormat('@');
      mykadCell.setValue(escapeSheetValue(newMykad));
      shMurid.getRange(targetRow.rowNumber, colMap.jantina + 1).setValue(newJantina);
      if (hasEmelParam) {
        shMurid.getRange(targetRow.rowNumber, colMap.emel_murid + 1).setValue(newEmel ? escapeSheetValue(newEmel) : '');
      }
      msg = `Maklumat murid "${newNama}" berjaya dikemaskini.`;
    }

    syncKelasMuridFromActiveStudents_(targetSesi);
    SpreadsheetApp.flush();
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
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi);
  const targetMykad = normalizeMyKadServer_(p.mykad);
  const targetMkKey = normalizeMyKadKey_(targetMykad);

  let targetStudent = null;
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const shMurid = getSheetMurid_(targetSesi);
    const colMap = getMuridColMap_(shMurid);
    const existing = readAllMuridRows_(shMurid).rows;

    const activeMatches = [];
    for (let i = 0; i < existing.length; i++) {
      if (existing[i].aktif === 1 && normalizeMyKadKey_(existing[i].mykad) === targetMkKey) {
        activeMatches.push(existing[i]);
      }
    }
    if (activeMatches.length === 0) {
      throw new Error(`Murid aktif dengan No. Pengenalan "${targetMykad}" tidak ditemui.`);
    }

    targetStudent = activeMatches[activeMatches.length - 1];
    const deactivateMap = {};
    for (let a = 0; a < activeMatches.length; a++) {
      deactivateMap[activeMatches[a].rowNumber] = true;
    }

    const lastRow = shMurid.getLastRow();
    if (lastRow > 1) {
      const aktifRange = shMurid.getRange(2, colMap.aktif + 1, lastRow - 1, 1);
      const aktifVals = aktifRange.getValues();
      for (let rIdx = 0; rIdx < aktifVals.length; rIdx++) {
        if (deactivateMap[rIdx + 2]) {
          aktifVals[rIdx][0] = 0;
        }
      }
      aktifRange.setValues(aktifVals);
    }

    const todayIso = getTodayIsoDateMY_();
    const numCols = Math.max(shMurid.getLastColumn(), 7);
    const rowArr = Array.from({ length: numCols }, () => '');
    rowArr[colMap.tarikh_data] = todayIso;
    rowArr[colMap.aktif] = 0;
    rowArr[colMap.nama_murid] = escapeSheetValue(targetStudent.nama_murid);
    rowArr[colMap.kelas] = escapeSheetValue(targetStudent.kelas);
    rowArr[colMap.mykad] = escapeSheetValue(targetStudent.mykad);
    rowArr[colMap.jantina] = targetStudent.jantina;
    rowArr[colMap.emel_murid] = targetStudent.emel_murid ? escapeSheetValue(targetStudent.emel_murid) : '';

    appendRowsExplicit_(shMurid, [rowArr], colMap);
    syncKelasMuridFromActiveStudents_(targetSesi);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    message: `Murid "${targetStudent.nama_murid}" telah ditandakan tidak aktif (aktif = 0).`,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function moveStudentsClassAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi);
  const targetKelas = normalizeKelasServer_(p.targetKelas);
  const rawMykads = Array.isArray(p.mykads) ? p.mykads : [];
  if (rawMykads.length === 0) {
    throw new Error('Sila pilih sekurang-kurangnya seorang murid untuk dipindahkan.');
  }

  const mykadMap = {};
  for (let m = 0; m < rawMykads.length; m++) {
    const cleanMk = normalizeMyKadServer_(rawMykads[m]);
    mykadMap[normalizeMyKadKey_(cleanMk)] = true;
  }

  let movedCount = 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const shMurid = getSheetMurid_(targetSesi);
    const colMap = getMuridColMap_(shMurid);
    const existing = readAllMuridRows_(shMurid).rows;

    // Tentukan baris aktif terkini bagi setiap MyKad dahulu supaya baris lama pendua tidak mengatasi kelas semasa
    const latestActiveByMyKad = {};
    const activeRowsByMyKad = {};
    for (let i = 0; i < existing.length; i++) {
      const ex = existing[i];
      const mkKey = normalizeMyKadKey_(ex.mykad);
      if (ex.aktif === 1 && mykadMap[mkKey]) {
        latestActiveByMyKad[mkKey] = ex;
        if (!activeRowsByMyKad[mkKey]) activeRowsByMyKad[mkKey] = [];
        activeRowsByMyKad[mkKey].push(ex.rowNumber);
      }
    }

    const studentsToMove = [];
    const deactivateMap = {};
    Object.keys(latestActiveByMyKad).forEach((k) => {
      const latest = latestActiveByMyKad[k];
      if (normalizeKelasKey_(latest.kelas) === targetKelas) return;
      studentsToMove.push(latest);
      const rowsForStudent = activeRowsByMyKad[k] || [];
      for (let ri = 0; ri < rowsForStudent.length; ri++) {
        deactivateMap[rowsForStudent[ri]] = true;
      }
    });
    if (studentsToMove.length === 0) {
      throw new Error(`Tiada murid aktif yang sah untuk dipindahkan ke kelas "${targetKelas}".`);
    }
    movedCount = studentsToMove.length;

    const lastRow = shMurid.getLastRow();
    if (lastRow > 1) {
      const aktifRange = shMurid.getRange(2, colMap.aktif + 1, lastRow - 1, 1);
      const aktifVals = aktifRange.getValues();
      for (let rIdx = 0; rIdx < aktifVals.length; rIdx++) {
        if (deactivateMap[rIdx + 2]) {
          aktifVals[rIdx][0] = 0;
        }
      }
      aktifRange.setValues(aktifVals);
    }

    const todayIso = getTodayIsoDateMY_();
    const numCols = Math.max(shMurid.getLastColumn(), 7);
    const newRows = [];
    for (let s = 0; s < studentsToMove.length; s++) {
      const st = studentsToMove[s];
      const rowArr = Array.from({ length: numCols }, () => '');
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
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  return {
    movedCount,
    targetKelas,
    message: `${movedCount} murid berjaya dipindahkan ke kelas "${targetKelas}".`,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function saveClassTeacherAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi);
  const targetId = String(p.id || '').trim();
  const targetKelas = normalizeKelasKey_(p.nama_kelas);
  const guruKelas = String(p.nama_guru_kelas || '').replace(/\s+/g, ' ').trim();

  let savedKelasName = '';
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const shKelas = getSheetKelasMurid(targetSesi);
    const rows = readAllKelasMuridRows_(shKelas);
    let found = null;
    for (let i = 0; i < rows.length; i++) {
      if ((targetId && rows[i].id === targetId) || (targetKelas && normalizeKelasKey_(rows[i].nama_kelas) === targetKelas)) {
        found = rows[i];
        break;
      }
    }
    if (!found) {
      throw new Error(`Kelas "${targetKelas || targetId}" tidak ditemui dalam KelasMurid.`);
    }

    savedKelasName = found.nama_kelas;
    shKelas.getRange(found.rowNumber, 3).setValue(escapeSheetValue(guruKelas));
    SpreadsheetApp.flush();
    invalidatePbdKelasMuridCache_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    message: `Nama guru kelas bagi "${savedKelasName}" berjaya disimpan.`,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function deleteEmptyClassAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi);
  const targetId = String(p.id || '').trim();
  const targetKelas = normalizeKelasKey_(p.nama_kelas);

  let deletedKelasName = '';
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const shKelas = getSheetKelasMurid(targetSesi);
    const rows = readAllKelasMuridRows_(shKelas);
    let found = null;
    for (let i = 0; i < rows.length; i++) {
      if ((targetId && rows[i].id === targetId) || (targetKelas && normalizeKelasKey_(rows[i].nama_kelas) === targetKelas)) {
        found = rows[i];
        break;
      }
    }
    if (!found) {
      throw new Error('Kelas tidak ditemui dalam KelasMurid.');
    }

    const foundKelasUpper = normalizeKelasKey_(found.nama_kelas);
    const shMurid = getSheetMurid_(targetSesi);
    const students = readAllMuridRows_(shMurid).rows;
    let activeCount = 0;
    for (let s = 0; s < students.length; s++) {
      if (students[s].aktif === 1 && normalizeKelasKey_(students[s].kelas) === foundKelasUpper) {
        activeCount++;
      }
    }
    if (activeCount > 0 || String(found.murid_murid || '').trim() !== '') {
      throw new Error(
        `Kelas "${found.nama_kelas}" masih mempunyai murid aktif dan tidak boleh dipadam secara manual.`,
      );
    }

    deletedKelasName = found.nama_kelas;
    shKelas.deleteRow(found.rowNumber);
    SpreadsheetApp.flush();
    sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
    invalidatePbdKelasMuridCache_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    message: `Kelas kosong "${deletedKelasName}" berjaya dipadam.`,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function adminAddClassAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi);
  const cleanKelas = normalizeKelasServer_(p.nama_kelas);
  const guruKelas = String(p.nama_guru_kelas || '').replace(/\s+/g, ' ').trim();

  let newId = '';
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const shKelas = getSheetKelasMurid(targetSesi);
    if (shKelas.getLastRow() === 0) {
      shKelas.getRange(1, 1, 1, 4).setValues([['id', 'nama_kelas', 'nama_guru_kelas', 'murid_murid']]);
    }
    const rows = readAllKelasMuridRows_(shKelas);
    for (let i = 0; i < rows.length; i++) {
      if (normalizeKelasKey_(rows[i].nama_kelas) === cleanKelas) {
        throw new Error(`Kelas "${cleanKelas}" sudah wujud dalam KelasMurid bagi sesi ${targetSesi}.`);
      }
    }

    newId = Utilities.getUuid();
    const targetRow = Math.max(2, shKelas.getLastRow() + 1);
    if (targetRow > shKelas.getMaxRows()) {
      shKelas.insertRowsAfter(shKelas.getMaxRows(), targetRow - shKelas.getMaxRows());
    }
    shKelas.getRange(targetRow, 2, 1, 1).setNumberFormat('@');
    shKelas.getRange(targetRow, 4, 1, 1).setNumberFormat('@');
    shKelas.getRange(targetRow, 1, 1, 4).setValues([
      [newId, escapeSheetValue(cleanKelas), escapeSheetValue(guruKelas), ''],
    ]);
    SpreadsheetApp.flush();

    sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
    invalidatePbdKelasMuridCache_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  return {
    message: `Kelas "${cleanKelas}" berjaya ditambah.`,
    id: newId,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}

function adminUpdateClassAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi);
  const targetId = String(p.id || '').trim();
  const oldKelasInput = normalizeKelasKey_(p.old_nama_kelas);
  const newKelas = normalizeKelasServer_(p.nama_kelas);
  const guruKelas = String(p.nama_guru_kelas || '').replace(/\s+/g, ' ').trim();

  let prevKelasUpper = '';
  let isRename = false;
  let updatedMuridCount = 0;
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const shKelas = getSheetKelasMurid(targetSesi);
    const rows = readAllKelasMuridRows_(shKelas);
    let found = null;
    for (let i = 0; i < rows.length; i++) {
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
      for (let d = 0; d < rows.length; d++) {
        if (rows[d].rowNumber !== found.rowNumber && normalizeKelasKey_(rows[d].nama_kelas) === newKelas) {
          throw new Error(`Nama kelas baharu "${newKelas}" sudah digunakan oleh kelas lain.`);
        }
      }
    }

    shKelas.getRange(found.rowNumber, 2, 1, 1).setNumberFormat('@');
    shKelas.getRange(found.rowNumber, 2, 1, 2).setValues([[escapeSheetValue(newKelas), escapeSheetValue(guruKelas)]]);

    if (isRename) {
      const shMurid = getSheetMurid_(targetSesi);
      const lastMuridRow = shMurid.getLastRow();
      if (lastMuridRow > 1) {
        const colMap = getMuridColMap_(shMurid);
        const aktifColVals = shMurid.getRange(2, colMap.aktif + 1, lastMuridRow - 1, 1).getValues();
        const kelasColRange = shMurid.getRange(2, colMap.kelas + 1, lastMuridRow - 1, 1);
        const kelasColVals = kelasColRange.getValues();
        let anyMuridChanged = false;
        for (let m = 0; m < kelasColVals.length; m++) {
          const isAktif = parseAktifFlag_(aktifColVals[m][0]) === 1;
          const curK = normalizeKelasKey_(kelasColVals[m][0]);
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
    SpreadsheetApp.flush();

    sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
    invalidatePbdKelasMuridCache_(targetSesi);
  } finally {
    lock.releaseLock();
  }

  const msg = isRename
    ? `Kelas "${prevKelasUpper}" dikemaskini kepada "${newKelas}"${updatedMuridCount > 0 ? ` (${updatedMuridCount} rekod murid aktif diselaraskan).` : '.'}`
    : `Maklumat kelas "${newKelas}" berjaya dikemaskini.`;

  return {
    message: msg,
    updatedMuridCount,
    data: getKelasMuridDataAsOwner_({ sesi: targetSesi }),
  };
}
