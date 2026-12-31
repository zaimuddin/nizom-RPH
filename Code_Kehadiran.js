// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk Modul Rekod & Analisis Kehadiran Murid (nRPH_Kehadiran.html & SharedKehadiranModal.html)
 * Menguruskan rekod KehadiranMurid peribadi guru, pautan kolum P pada Lembaran RPH,
 * bacaan senarai murid berserta jantina (Murid + KelasMurid), penyegerakan segera ke Sheet Sesi
 * melalui Owner Relay (dengan sandaran QUEUE_KEHADIRAN_), serta papan pemuka statistik Sheet Sesi.
 */

const KEHADIRAN_CACHE_PREFIX = 'KEHADIRAN_LIST_';
const KEHADIRAN_PENDING_CACHE_PREFIX = 'KEHADIRAN_PENDING_SYNC_';
const KEHADIRAN_KELAS_GENDER_CACHE_PREFIX = 'KELAS_MURID_GENDER_MAP_';
const KEHADIRAN_SEBAB_TH_PROP_KEY = 'KEHADIRAN_SEBAB_TH_LIST_V1';
const KEHADIRAN_SEBAB_TH_MAX_ITEMS = 60;
const KEHADIRAN_TAJUK_KT_PROP_KEY = 'KEHADIRAN_TAJUK_KT_LIST_V1';
const KEHADIRAN_TAJUK_KT_MAX_ITEMS = 60;
const KEHADIRAN_CACHE_TTL_SECONDS = 21600; // 6 jam
const KEHADIRAN_KELAS_CACHE_TTL_SECONDS = 900; // 15 minit

function normalizeSebabThText_(val) {
  return String(val || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

function getTeacherSebabThList_() {
  try {
    const raw = PropertiesService.getUserProperties().getProperty(KEHADIRAN_SEBAB_TH_PROP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = {};
    const out = [];
    for (let i = 0; i < parsed.length; i++) {
      const item = normalizeSebabThText_(parsed[i]);
      if (!item) continue;
      const k = item.toLowerCase();
      if (!seen[k]) {
        seen[k] = true;
        out.push(item);
      }
      if (out.length >= KEHADIRAN_SEBAB_TH_MAX_ITEMS) break;
    }
    return out;
  } catch (e) {
    Logger.log(`getTeacherSebabThList_ amaran: ${e.toString()}`);
    return [];
  }
}

function saveTeacherSebabThTexts_(textsArr) {
  const existing = getTeacherSebabThList_();
  const incoming = Array.isArray(textsArr) ? textsArr : [];
  if (incoming.length === 0) return existing;

  const seen = {};
  const merged = [];
  const pushUnique = raw => {
    const clean = normalizeSebabThText_(raw);
    if (!clean) return;
    const k = clean.toLowerCase();
    if (!seen[k]) {
      seen[k] = true;
      merged.push(clean);
    }
  };

  // Teks baharu diletakkan di bahagian atas senarai supaya terkini mudah dipilih
  for (let i = 0; i < incoming.length; i++) {
    pushUnique(incoming[i]);
  }
  for (let j = 0; j < existing.length; j++) {
    pushUnique(existing[j]);
  }

  let trimmed = merged.slice(0, KEHADIRAN_SEBAB_TH_MAX_ITEMS);
  let json = JSON.stringify(trimmed);
  while (json.length > 8200 && trimmed.length > 1) {
    trimmed = trimmed.slice(0, trimmed.length - 1);
    json = JSON.stringify(trimmed);
  }

  try {
    const props = PropertiesService.getUserProperties();
    if (trimmed.length === 0) {
      props.deleteProperty(KEHADIRAN_SEBAB_TH_PROP_KEY);
    } else {
      props.setProperty(KEHADIRAN_SEBAB_TH_PROP_KEY, json);
    }
  } catch (e) {
    Logger.log(`saveTeacherSebabThTexts_ amaran: ${e.toString()}`);
  }
  return trimmed;
}

function deleteTeacherSebabThItem_(textToRemove) {
  const target = normalizeSebabThText_(textToRemove).toLowerCase();
  const existing = getTeacherSebabThList_();
  if (!target) return existing;
  const next = existing.filter(item => item.toLowerCase() !== target);
  try {
    const props = PropertiesService.getUserProperties();
    if (next.length === 0) {
      props.deleteProperty(KEHADIRAN_SEBAB_TH_PROP_KEY);
    } else {
      props.setProperty(KEHADIRAN_SEBAB_TH_PROP_KEY, JSON.stringify(next));
    }
  } catch (e) {
    Logger.log(`deleteTeacherSebabThItem_ amaran: ${e.toString()}`);
  }
  return next;
}

function apiGetTeacherSebabThList() {
  try {
    requireActiveKehadiranUser_();
    return {
      success: true,
      list: getTeacherSebabThList_(),
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
      list: [],
    };
  }
}

function apiDeleteTeacherSebabThItem(textToRemove) {
  try {
    requireActiveKehadiranUser_();
    const list = deleteTeacherSebabThItem_(textToRemove);
    return {
      success: true,
      list,
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
      list: getTeacherSebabThList_(),
    };
  }
}

function normalizeTajukKtText_(val) {
  return String(val || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function getTeacherTajukKtList_() {
  try {
    const raw = PropertiesService.getUserProperties().getProperty(KEHADIRAN_TAJUK_KT_PROP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = {};
    const out = [];
    for (let i = 0; i < parsed.length; i++) {
      const item = normalizeTajukKtText_(parsed[i]);
      if (!item) continue;
      const k = item.toLowerCase();
      if (!seen[k]) {
        seen[k] = true;
        out.push(item);
      }
      if (out.length >= KEHADIRAN_TAJUK_KT_MAX_ITEMS) break;
    }
    return out;
  } catch (e) {
    Logger.log(`getTeacherTajukKtList_ amaran: ${e.toString()}`);
    return [];
  }
}

function saveTeacherTajukKtTexts_(textsArr) {
  const existing = getTeacherTajukKtList_();
  const incoming = Array.isArray(textsArr) ? textsArr : [];
  if (incoming.length === 0) return existing;

  const seen = {};
  const merged = [];
  const pushUnique = raw => {
    const clean = normalizeTajukKtText_(raw);
    if (!clean) return;
    const k = clean.toLowerCase();
    if (!seen[k]) {
      seen[k] = true;
      merged.push(clean);
    }
  };

  for (let i = 0; i < incoming.length; i++) {
    pushUnique(incoming[i]);
  }
  for (let j = 0; j < existing.length; j++) {
    pushUnique(existing[j]);
  }

  let trimmed = merged.slice(0, KEHADIRAN_TAJUK_KT_MAX_ITEMS);
  let json = JSON.stringify(trimmed);
  while (json.length > 8200 && trimmed.length > 1) {
    trimmed = trimmed.slice(0, trimmed.length - 1);
    json = JSON.stringify(trimmed);
  }

  try {
    const props = PropertiesService.getUserProperties();
    if (trimmed.length === 0) {
      props.deleteProperty(KEHADIRAN_TAJUK_KT_PROP_KEY);
    } else {
      props.setProperty(KEHADIRAN_TAJUK_KT_PROP_KEY, json);
    }
  } catch (e) {
    Logger.log(`saveTeacherTajukKtTexts_ amaran: ${e.toString()}`);
  }
  return trimmed;
}

function deleteTeacherTajukKtItem_(textToRemove) {
  const target = normalizeTajukKtText_(textToRemove).toLowerCase();
  const existing = getTeacherTajukKtList_();
  if (!target) return existing;
  const next = existing.filter(item => item.toLowerCase() !== target);
  try {
    const props = PropertiesService.getUserProperties();
    if (next.length === 0) {
      props.deleteProperty(KEHADIRAN_TAJUK_KT_PROP_KEY);
    } else {
      props.setProperty(KEHADIRAN_TAJUK_KT_PROP_KEY, JSON.stringify(next));
    }
  } catch (e) {
    Logger.log(`deleteTeacherTajukKtItem_ amaran: ${e.toString()}`);
  }
  return next;
}

function apiGetTeacherTajukKtList() {
  try {
    requireActiveKehadiranUser_();
    return {
      success: true,
      list: getTeacherTajukKtList_(),
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
      list: [],
    };
  }
}

function apiDeleteTeacherTajukKtItem(textToRemove) {
  try {
    requireActiveKehadiranUser_();
    const list = deleteTeacherTajukKtItem_(textToRemove);
    return {
      success: true,
      list,
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
      list: getTeacherTajukKtList_(),
    };
  }
}

function getKehadiranListCacheKey_(sesi) {
  return `${KEHADIRAN_CACHE_PREFIX}${getActiveSesiForUser_(sesi)}`;
}

function getKehadiranPendingSyncCacheKey_(sesi) {
  return `${KEHADIRAN_PENDING_CACHE_PREFIX}${getActiveSesiForUser_(sesi)}`;
}

function getKehadiranKelasGenderCacheKey_(sesi) {
  return `${KEHADIRAN_KELAS_GENDER_CACHE_PREFIX}${resolveValidSesi_(sesi || getActiveSesiForUser_())}`;
}

function requireActiveKehadiranUser_() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
    throw new Error('Akses ditolak. Hanya guru aktif (bukan pelawat) dibenarkan mengakses modul Kehadiran Murid.');
  }
  const email = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error('Emel pengguna tidak dapat dikenal pasti.');
  }
  return { userInfo, email };
}

function getNowDateTimeMY_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuching', 'yyyy-MM-dd HH:mm:ss');
}

function formatKehadiranTimestamp_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, 'Asia/Kuching', 'yyyy-MM-dd HH:mm:ss');
  }
  const s = String(val).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(s)) {
    return s.length >= 19 ? s.substring(0, 19) : `${s.substring(0, 16)}:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const dIso = new Date(s);
    if (!Number.isNaN(dIso.getTime())) {
      return Utilities.formatDate(dIso, 'Asia/Kuching', 'yyyy-MM-dd HH:mm:ss');
    }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return `${s} 00:00:00`;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return Utilities.formatDate(d, 'Asia/Kuching', 'yyyy-MM-dd HH:mm:ss');
  }
  return s;
}

function parseKehadiranPipeList_(val) {
  if (Array.isArray(val)) {
    const seenArr = {};
    const outArr = [];
    for (let i = 0; i < val.length; i++) {
      const item = String(val[i] || '')
        .replace(/\|/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!item) continue;
      const k = item.toLowerCase();
      if (!seenArr[k]) {
        seenArr[k] = true;
        outArr.push(item);
      }
    }
    return outArr;
  }
  const raw = String(val || '').trim();
  if (!raw) return [];
  return parseKehadiranPipeList_(raw.split('|'));
}

function joinKehadiranPipeList_(arr) {
  return parseKehadiranPipeList_(arr).join('|');
}

function splitStudentEntryNameAndMykad_(rawEntry) {
  const clean = String(rawEntry || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) {
    return { value: '', nama: '', mykad: '' };
  }
  const idx = clean.lastIndexOf(' ');
  if (idx <= 0) {
    return { value: clean, nama: clean, mykad: '' };
  }
  const maybeId = clean.substring(idx + 1).trim();
  const maybeName = clean.substring(0, idx).trim();
  const idClean = maybeId.replace(/\s+/g, '');
  if (!(/\d/.test(idClean) && /^[0-9A-Za-z-]{5,24}$/.test(idClean))) {
    return { value: clean, nama: clean, mykad: '' };
  }
  return {
    value: clean,
    nama: maybeName || clean,
    mykad: maybeId,
  };
}

function normalizeGenderLabel_(rawGender, mykad) {
  const g = String(rawGender || '')
    .trim()
    .toLowerCase();
  if (['lelaki', 'l', 'male', 'm'].includes(g)) return 'Lelaki';
  if (['perempuan', 'p', 'female', 'f'].includes(g)) return 'Perempuan';
  if (mykad && typeof inferJantinaFromMyKadServer_ === 'function') {
    const inferred = inferJantinaFromMyKadServer_(mykad);
    if (inferred) return inferred;
  }
  return '';
}

function mapKehadiranRowToObject_(row, rowNumber) {
  const id = String(row[0] || '').trim();
  const idRph = String(row[1] || '').trim();
  const email = String(row[2] || '')
    .trim()
    .toLowerCase();
  const tarikhPdp = normalizeRphDateToYMD_(row[3]);
  const masa = String(row[4] || '').trim();
  const tarikhLaporan = formatKehadiranTimestamp_(row[5]);
  const mp = String(row[6] || '').trim();
  const kelas = String(row[7] || '')
    .replace(/\s+/g, ' ')
    .trim();
  const hadir = parseKehadiranPipeList_(row[8]);
  const tidakHadir = parseKehadiranPipeList_(row[9]);
  const jmlHadirRaw = parseInt(row[10], 10);
  const jmlThRaw = parseInt(row[11], 10);
  const jumlahHadir = !Number.isNaN(jmlHadirRaw) ? jmlHadirRaw : hadir.length;
  const jumlahTidakHadir = !Number.isNaN(jmlThRaw) ? jmlThRaw : tidakHadir.length;
  const tidakTerlibat = parseKehadiranPipeList_(row[12]);
  const bersebabJson = parseKehadiranBersebabJson_(row[13]);
  const muktamadObj = parseKehadiranMuktamadJson_(row[14]);
  const ktObj =
    typeof parseKehadiranKelasTambahanJson_ === 'function' ?
      parseKehadiranKelasTambahanJson_(row[15])
    : { isKelasTambahan: false, jenis: '', tajuk: '' };

  return {
    id,
    rowNumber: rowNumber || 0,
    id_rph: idRph,
    emel_guru: email,
    tarikh_pdp: tarikhPdp,
    masa,
    tarikh_laporan: tarikhLaporan,
    mata_pelajaran: mp,
    kelas,
    hadir,
    tidak_hadir: tidakHadir,
    jumlah_hadir: jumlahHadir,
    jumlah_tidak_hadir: jumlahTidakHadir,
    tidak_terlibat: tidakTerlibat,
    bersebab_json: bersebabJson,
    muktamad_json: !ktObj.isKelasTambahan && muktamadObj.emel ? muktamadObj : null,
    muktamad: ktObj.isKelasTambahan ? '' : muktamadObj.emel,
    tarikh_muktamad: ktObj.isKelasTambahan ? '' : muktamadObj.tarikh,
    kelas_tambahan_json: ktObj.isKelasTambahan ? { jenis: ktObj.jenis, tajuk: ktObj.tajuk } : null,
    is_kelas_tambahan: ktObj.isKelasTambahan,
    tajuk_sesi: ktObj.tajuk,
  };
}

// ==========================================
// 1. PETA MURID + JANTINA (KelasMurid + Murid)
// ==========================================

function buildKelasMuridWithGenderMapFromSheet_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const ssMurid = getMuridSpreadsheet_(targetSesi);
  if (!ssMurid) return {};
  const genderByMykad = {};
  const genderByComposite = {};
  const emailByMykad = {};
  const emailByComposite = {};

  try {
    const shMurid = ssMurid.getSheetByName('Murid');
    if (shMurid && shMurid.getLastRow() > 1) {
      const muridData = typeof readAllMuridRows_ === 'function' ? readAllMuridRows_(shMurid, false).rows : [];
      for (let m = 0; m < muridData.length; m++) {
        const st = muridData[m];
        if (!st || Number(st.aktif) !== 1) continue;
        const mk = String(st.mykad || '')
          .replace(/\s+/g, '')
          .trim()
          .toUpperCase();
        const nm = String(st.nama_murid || '')
          .replace(/\s+/g, ' ')
          .trim()
          .toUpperCase();
        const em = String(st.emel_murid || '')
          .trim()
          .toLowerCase();
        const jnt = normalizeGenderLabel_(st.jantina, mk);
        if (mk && jnt) {
          genderByMykad[mk] = jnt;
        }
        if (nm && mk && jnt) {
          genderByComposite[`${nm} ${mk}`.toUpperCase()] = jnt;
        }
        if (mk && em) {
          emailByMykad[mk] = em;
        }
        if (nm && mk && em) {
          emailByComposite[`${nm} ${mk}`.toUpperCase()] = em;
        }
      }
    }
  } catch (mErr) {
    Logger.log(`buildKelasMuridWithGenderMapFromSheet_ amaran bacaan Murid: ${mErr.toString()}`);
  }

  const map = {};
  const shKM = ssMurid.getSheetByName('KelasMurid');
  if (!shKM || shKM.getLastRow() <= 1) return map;

  const values = shKM.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    const namaKelas = String(values[i][1] || '')
      .replace(/\s+/g, ' ')
      .trim();
    const guruKelas = String(values[i][2] || '').trim();
    const muridStr = String(values[i][3] || '').trim();
    if (!namaKelas) continue;

    const rawList = parseKehadiranPipeList_(muridStr);
    const enrichedStudents = rawList.map(entryStr => {
      const parts = splitStudentEntryNameAndMykad_(entryStr);
      const mkKey = String(parts.mykad || '')
        .replace(/\s+/g, '')
        .trim()
        .toUpperCase();
      const compKey = String(parts.value || '').toUpperCase();
      const gender = genderByComposite[compKey] || genderByMykad[mkKey] || normalizeGenderLabel_('', mkKey);
      const emelMurid = emailByComposite[compKey] || emailByMykad[mkKey] || '';
      return {
        value: parts.value,
        nama: parts.nama,
        mykad: parts.mykad,
        jantina: gender || '',
        emel_murid: emelMurid,
      };
    });

    const key = namaKelas.toUpperCase();
    map[key] = {
      nama_kelas: namaKelas,
      nama_guru_kelas: guruKelas,
      students: enrichedStudents,
    };
  }
  return map;
}

function getKelasMuridWithGenderMapAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const map = buildKelasMuridWithGenderMapFromSheet_(targetSesi);
  try {
    const cache = CacheService.getScriptCache();
    const cacheKey = getKehadiranKelasGenderCacheKey_(targetSesi);
    const json = JSON.stringify(map);
    if (json.length < 95000) {
      cache.put(cacheKey, json, KEHADIRAN_KELAS_CACHE_TTL_SECONDS);
    } else {
      cache.remove(cacheKey);
    }
  } catch (e) {}
  return { sesi: targetSesi, classStudentsGenderMap: map };
}

function getKelasMuridWithGenderMap_(sesi, forceRefresh) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cacheKey = getKehadiranKelasGenderCacheKey_(targetSesi);
  const cache = CacheService.getScriptCache();

  if (!forceRefresh) {
    try {
      const cached = cache.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch (e) {}
  }

  try {
    const directMap = buildKelasMuridWithGenderMapFromSheet_(targetSesi);
    if (Object.keys(directMap).length > 0) {
      try {
        const directJson = JSON.stringify(directMap);
        if (directJson.length < 95000) {
          cache.put(cacheKey, directJson, KEHADIRAN_KELAS_CACHE_TTL_SECONDS);
        } else {
          cache.remove(cacheKey);
        }
      } catch (cErr) {}
      return directMap;
    }
  } catch (directErr) {
    Logger.log(`getKelasMuridWithGenderMap_ laluan alternatif terus ke Owner Relay: ${directErr.toString()}`);
  }

  if (typeof apiRelayOwnerOperation === 'function') {
    try {
      const relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'GET_KELAS_MURID_WITH_GENDER_MAP',
          payload: { sesi: targetSesi },
        }),
      );
      if (relayRes?.success && relayRes.data?.classStudentsGenderMap) {
        return relayRes.data.classStudentsGenderMap;
      }
    } catch (relayErr) {
      Logger.log(`getKelasMuridWithGenderMap_ amaran relay: ${relayErr.toString()}`);
    }
  }

  return {};
}

// ==========================================
// 2. USERCACHE & PEMBACAAN SHEET PERIBADI
// ==========================================

function getKehadiranPendingSyncSet_(sesi) {
  try {
    const json = CacheService.getUserCache().get(getKehadiranPendingSyncCacheKey_(sesi));
    if (json) {
      const arr = JSON.parse(json);
      if (Array.isArray(arr)) {
        const map = {};
        arr.forEach(id => {
          const c = String(id || '').trim();
          if (c) map[c] = true;
        });
        return map;
      }
    }
  } catch (e) {}
  return {};
}

function saveKehadiranPendingSyncSet_(sesi, idMap) {
  try {
    const ids = Object.keys(idMap || {}).filter(k => Boolean(idMap[k]));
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
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  const sheet = getTeacherSheetKehadiran(cleanEmail, targetSesi);
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (!values || values.length <= 1) return [];

  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0] || '').trim();
    const rowEmail = String(row[2] || '')
      .trim()
      .toLowerCase();
    if (!id) continue;
    if (rowEmail && rowEmail !== cleanEmail) continue;
    list.push(mapKehadiranRowToObject_(row, i + 1));
  }

  list.sort((a, b) => {
    const dCmp = String(b.tarikh_pdp || '').localeCompare(String(a.tarikh_pdp || ''));
    if (dCmp !== 0) return dCmp;
    const tCmp = String(b.tarikh_laporan || '').localeCompare(String(a.tarikh_laporan || ''));
    if (tCmp !== 0) return tCmp;
    return String(a.kelas || '').localeCompare(String(b.kelas || ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  });

  return list;
}

function userKehadiranCacheWarmFromSheet_(email, sesi) {
  try {
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    const cleanEmail = String(email || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) return [];

    const records = readAllTeacherKehadiranRecordsFromSheet_(cleanEmail, targetSesi);
    try {
      const cache = CacheService.getUserCache();
      const cacheKey = getKehadiranListCacheKey_(targetSesi);
      const json = JSON.stringify(records);
      const byteLen = Utilities.newBlob(json).getBytes().length;
      if (byteLen < 95000) {
        cache.put(cacheKey, json, KEHADIRAN_CACHE_TTL_SECONDS);
      } else {
        cache.remove(cacheKey);
      }
    } catch (cacheErr) {
      Logger.log(`AMARAN penulisan cache userKehadiranCacheWarmFromSheet_: ${cacheErr.toString()}`);
      try {
        CacheService.getUserCache().remove(getKehadiranListCacheKey_(targetSesi));
      } catch (rmErr) {}
    }
    return records;
  } catch (e) {
    Logger.log(`AMARAN userKehadiranCacheWarmFromSheet_: ${e.toString()}`);
    return [];
  }
}

function invalidateUserKehadiranCache_(email, sesi) {
  try {
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    CacheService.getUserCache().remove(getKehadiranListCacheKey_(targetSesi));
  } catch (e) {}
}

function getTeacherKehadiranRecordsCached_(email, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  try {
    const cached = CacheService.getUserCache().get(getKehadiranListCacheKey_(targetSesi));
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return userKehadiranCacheWarmFromSheet_(email, targetSesi);
}

// ==========================================
// 3. PAUTAN DUA HALA KEHADIRAN <-> RPH (KOLUM P)
// ==========================================

function syncKehadiranLinkToTeacherRphSheet_(email, sesi, opts) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  const sheetRph = getTeacherSheetRPH(cleanEmail, targetSesi);
  if (!sheetRph || sheetRph.getLastRow() <= 1) return { linkedRphId: '', linkedMasa: '' };

  if (typeof ensureRphSheetHeaders_ === 'function') {
    ensureRphSheetHeaders_(sheetRph);
  }
  if (sheetRph.getMaxColumns() < 16) {
    sheetRph.insertColumnsAfter(sheetRph.getMaxColumns(), 16 - sheetRph.getMaxColumns());
  }

  const data = sheetRph.getDataRange().getValues();
  const targetRphId = String(opts?.rphId || '').trim();
  const targetDate = normalizeRphDateToYMD_(opts?.tarikh_pdp);
  const targetMp = normalizeRphString_(opts?.mata_pelajaran);
  const targetKelas = normalizeRphString_(opts?.kelas);
  const targetMasa = normalizeRphMasa_(opts?.masa);
  const kehadiranId = String(opts?.kehadiranId || '').trim();
  const clearMode = Boolean(opts?.clear);

  const matchedRows = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const rowId = String(row[0] || '').trim();
    const rowEmail = String(row[2] || '')
      .trim()
      .toLowerCase();
    if (rowEmail && rowEmail !== cleanEmail) continue;

    if (clearMode && kehadiranId) {
      const curKehadCol = String(row[15] || '').trim();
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
    let fallbackRow = -1;
    for (let j = 1; j < data.length; j++) {
      const r = data[j];
      const rEmail = String(r[2] || '')
        .trim()
        .toLowerCase();
      if (rEmail && rEmail !== cleanEmail) continue;
      const rDate = normalizeRphDateToYMD_(r[3]);
      const rMp = normalizeRphString_(r[4]);
      const rKelas = normalizeRphString_(r[5]);
      const rMasa = normalizeRphMasa_(r[6]);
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

  const allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
  let linkedId = '';
  let linkedMasa = '';

  matchedRows.forEach(rowNum => {
    const rowArr = data[rowNum - 1].slice();
    if (!linkedId) linkedId = String(rowArr[0] || '').trim();
    if (!linkedMasa) linkedMasa = String(rowArr[6] || '').trim();

    const newColVal = clearMode ? '' : kehadiranId;
    sheetRph.getRange(rowNum, 16).setValue(newColVal);

    const rDateStr = normalizeRphDateToYMD_(rowArr[3]);
    if (rDateStr) {
      for (let w = 0; w < allWeeks.length; w++) {
        const wk = allWeeks[w];
        if (wk.startDate && wk.endDate && rDateStr >= wk.startDate && rDateStr <= wk.endDate) {
          invalidateCachedWeeklyRPH(cleanEmail, wk.value, targetSesi);
          break;
        }
      }
    }
  });

  SpreadsheetApp.flush();
  return { linkedRphId: linkedId, linkedMasa };
}

function findAndLinkKehadiranForRph_(email, sesi, opts) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  const rphId = String(opts?.rphId || '').trim();
  const targetDate = normalizeRphDateToYMD_(opts?.tarikh);
  const targetMp = normalizeRphString_(opts?.mata_pelajaran);
  const targetKelas = normalizeRphString_(opts?.kelas);
  const targetMasa = normalizeRphMasa_(opts?.masa);
  if (!targetDate || !targetMp || !targetKelas) return '';

  const sheetKehad = getTeacherSheetKehadiran(cleanEmail, targetSesi);
  if (!sheetKehad || sheetKehad.getLastRow() <= 1) return '';

  const data = sheetKehad.getDataRange().getValues();
  let matchedRowNum = -1;
  let matchedId = '';
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    const kId = String(r[0] || '').trim();
    if (!kId) continue;
    const kEmail = String(r[2] || '')
      .trim()
      .toLowerCase();
    if (kEmail && kEmail !== cleanEmail) continue;
    if (typeof isKehadiranKelasTambahan_ === 'function' && isKehadiranKelasTambahan_(r[15])) continue;
    const kIdRph = String(r[1] || '').trim();
    if (rphId && kIdRph === rphId) {
      matchedRowNum = i + 1;
      matchedId = kId;
      break;
    }
    const kDate = normalizeRphDateToYMD_(r[3]);
    const kMasa = normalizeRphMasa_(r[4]);
    const kMp = normalizeRphString_(r[6]);
    const kKelas = normalizeRphString_(r[7]);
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
  const cleanKid = String(kehadiranId || '').trim();
  const cleanRphId = String(rphId || '').trim();
  if (!cleanKid || !cleanRphId) return false;
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  const sheetKehad = getTeacherSheetKehadiran(cleanEmail, targetSesi);
  if (!sheetKehad || sheetKehad.getLastRow() <= 1) return false;

  const data = sheetKehad.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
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
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const slots = [];
  try {
    const sheetJ = getTeacherSheetJadual(email, targetSesi);
    if (sheetJ && sheetJ.getLastRow() > 1) {
      const rows = sheetJ.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const subj = String(r[6] || '').trim();
        const cls = String(r[7] || '').trim();
        const masa = String(r[8] || '').trim();
        const hari = String(r[5] || '').trim();
        const tarikhMula = normalizeRphDateToYMD_(r[3]);
        const tarikhAkhir = normalizeRphDateToYMD_(r[4]);
        const idSetWaktu =
          typeof normalizeIdSetWaktu_ === 'function' ? normalizeIdSetWaktu_(r[10]) : String(r[10] || '').trim();
        if (subj && cls) {
          slots.push({
            hari,
            mata_pelajaran: subj,
            kelas: cls,
            masa,
            tarikh_mula: tarikhMula,
            tarikh_akhir: tarikhAkhir,
            id_set_waktu: idSetWaktu,
          });
        }
      }
    }
  } catch (e) {}
  return slots;
}

function apiGetKehadiranBootstrap(sesi) {
  try {
    const auth = requireActiveKehadiranUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const records = userKehadiranCacheWarmFromSheet_(auth.email, targetSesi);
    const pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    const classStudentsGenderMap = getKelasMuridWithGenderMap_(targetSesi, false);
    const jadualMeta =
      typeof getTeacherJadualSubjectsAndClasses_ === 'function' ?
        getTeacherJadualSubjectsAndClasses_(auth.email, targetSesi)
      : { subjects: [], classes: [] };
    const teacherScheduleSlots = getTeacherJadualSlotsMeta_(auth.email, targetSesi);
    const weeks = processCalendarWeeks(false, true, targetSesi) || [];
    const subjectConfig = typeof getCachedMataPelajaranMap === 'function' ? getCachedMataPelajaranMap(true) : {};
    const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : {};
    const arasKelas = String(sysInfo?.aras_kelas || 'Tingkatan').trim() || 'Tingkatan';
    let waktuSets = [];
    try {
      const sInfo = typeof getSessionInfo === 'function' ? getSessionInfo(targetSesi, false) : null;
      const sExtra =
        sInfo?.tetapan_tambahan && typeof sInfo.tetapan_tambahan === 'object' ? sInfo.tetapan_tambahan : {};
      if (Array.isArray(sExtra.waktu_pdp)) waktuSets = sExtra.waktu_pdp;
    } catch (wErr) {}

    const classSet = {};
    (jadualMeta.classes || []).forEach(c => {
      if (c) classSet[c] = true;
    });
    Object.keys(classStudentsGenderMap).forEach(k => {
      const name = classStudentsGenderMap[k]?.nama_kelas;
      if (name) classSet[name] = true;
    });
    const mergedClasses = Object.keys(classSet).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
    );
    const tidakTerlibatPrefsMap =
      typeof getAllTeacherTidakTerlibatPrefsForSesi_ === 'function' ?
        getAllTeacherTidakTerlibatPrefsForSesi_(targetSesi, false)
      : {};
    const tidakTerlibatKtPrefsMap =
      typeof getAllTeacherTidakTerlibatPrefsForSesi_ === 'function' ?
        getAllTeacherTidakTerlibatPrefsForSesi_(targetSesi, true)
      : {};
    const sebabThList = getTeacherSebabThList_();
    const tajukKtList = getTeacherTajukKtList_();

    return {
      success: true,
      sesi: targetSesi,
      sesiSemasa: sysInfo?.sesi_semasa || (typeof getDefaultSesi_ === 'function' ? getDefaultSesi_() : ''),
      senaraiSesi:
        sysInfo && Array.isArray(sysInfo.senarai_sesi) && sysInfo.senarai_sesi.length > 0 ? sysInfo.senarai_sesi
        : typeof getAvailableSesiList_ === 'function' ? getAvailableSesiList_()
        : [],
      sesiMetaMap: typeof buildSesiMetaMapForClient_ === 'function' ? buildSesiMetaMapForClient_() : {},
      isArchived: isSessionArchived_(targetSesi),
      arasKelas,
      canViewPantau: typeof canUserViewPantau_ === 'function' ? canUserViewPantau_(auth.userInfo) : false,
      records,
      pendingSyncIds: Object.keys(pendingMap),
      classStudentsGenderMap,
      teacherSubjects: jadualMeta.subjects || [],
      teacherClasses: mergedClasses,
      teacherScheduleSlots,
      waktuSets,
      weeks,
      subjectConfig: subjectConfig || {},
      tidakTerlibatPrefsMap,
      tidakTerlibatKtPrefsMap,
      sebabThList,
      tajukKtList,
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
    const auth = requireActiveKehadiranUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const cleanId = String(kehadiranId || '').trim();
    if (!cleanId) {
      return { success: false, message: 'ID rekod kehadiran tidak dibekalkan.' };
    }

    const records = getTeacherKehadiranRecordsCached_(auth.email, targetSesi);
    let found = records.find(r => r.id === cleanId) || null;

    if (!found) {
      const fresh = userKehadiranCacheWarmFromSheet_(auth.email, targetSesi);
      found = fresh.find(r => r.id === cleanId) || null;
    }

    if (!found) {
      return { success: false, message: 'Rekod kehadiran tidak dijumpai bagi akaun anda.' };
    }

    const classMap = getKelasMuridWithGenderMap_(targetSesi, false);
    const clsKey = String(found.kelas || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
    const students = classMap[clsKey] ? classMap[clsKey].students : [];

    return {
      success: true,
      sesi: targetSesi,
      isArchived: isSessionArchived_(targetSesi),
      record: found,
      students,
    };
  } catch (e) {
    return { success: false, message: e.message || e.toString() };
  }
}

function apiGetClassStudentsForKehadiran(className, sesi) {
  try {
    requireActiveKehadiranUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const cleanClass = String(className || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanClass) {
      return { success: true, sesi: targetSesi, className: '', students: [] };
    }

    const classMap = getKelasMuridWithGenderMap_(targetSesi, false);
    const clsKey = cleanClass.toUpperCase();
    const entry = classMap[clsKey] || null;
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
  const lock = LockService.getUserLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    const auth = requireActiveKehadiranUser_();
    const targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    const tarikhPdp = normalizeRphDateToYMD_(payload.tarikh_pdp || payload.tarikh);
    let masa = String(payload.masa || '').trim();
    const mp = String(payload.mata_pelajaran || '').trim();
    const kelas = String(payload.kelas || '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!tarikhPdp || !mp || !kelas) {
      return { success: false, message: 'Tarikh PdP, Mata Pelajaran, dan Kelas wajib diisi.' };
    }

    const isGantiSubject =
      typeof isJadualGantiSubjectServer_ === 'function' ?
        isJadualGantiSubjectServer_(mp)
      : String(mp || '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase() === 'jadual ganti';

    const ktInputObj =
      payload.is_kelas_tambahan === true || payload.isKelasTambahan === true ?
        { jenis: 'KELAS_TAMBAHAN', tajuk: payload.tajuk_sesi !== undefined ? payload.tajuk_sesi : payload.kelas_tambahan_json?.tajuk }
      : payload.kelas_tambahan_json;
    const ktParsed =
      !isGantiSubject && typeof parseKehadiranKelasTambahanJson_ === 'function' ?
        parseKehadiranKelasTambahanJson_(ktInputObj)
      : { isKelasTambahan: false, jenis: '', tajuk: '' };
    const isKelasTambahan = ktParsed.isKelasTambahan;
    const ktJsonStr =
      isKelasTambahan && typeof serializeKehadiranKelasTambahanJson_ === 'function' ?
        serializeKehadiranKelasTambahanJson_(true, ktParsed.tajuk)
      : '';

    if (isKelasTambahan && !masa) {
      return { success: false, message: 'Julat waktu (masa mula & tamat) wajib diisi bagi Kelas Tambahan.' };
    }

    const sheet = getTeacherSheetKehadiran(auth.email, targetSesi);
    if (!sheet) {
      return {
        success: false,
        message: `Sheet KehadiranMurid peribadi guru tidak dapat diakses bagi sesi ${targetSesi}.`,
      };
    }

    if (typeof ensureKehadiranSheetHeaders_ === 'function') {
      ensureKehadiranSheetHeaders_(sheet);
    }

    const data = sheet.getDataRange().getValues();
    let reqId = String(payload.id || '').trim();
    const reqRphId = isKelasTambahan ? '' : String(payload.id_rph || payload.rphId || '').trim();
    let matchedRowNum = -1;
    let existingRphId = '';

    if (reqId) {
      for (let i = 1; i < data.length; i++) {
        const rId = String(data[i][0] || '').trim();
        const rEmail = String(data[i][2] || '')
          .trim()
          .toLowerCase();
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

    // Elak pendua apabila tiada reqId tetapi slot (tarikh_pdp, mata_pelajaran, kelas, masa, jenis KT) atau id_rph sudah wujud
    if (matchedRowNum === -1) {
      const targetMpNorm = normalizeRphString_(mp);
      const targetKelasNorm = normalizeRphString_(kelas);
      const targetMasaNorm = normalizeRphMasa_(masa);
      for (let d = 1; d < data.length; d++) {
        const dr = data[d];
        const drId = String(dr[0] || '').trim();
        if (!drId) continue;
        const drEmail = String(dr[2] || '')
          .trim()
          .toLowerCase();
        if (drEmail && drEmail !== auth.email) continue;
        const drIsKt = typeof isKehadiranKelasTambahan_ === 'function' ? isKehadiranKelasTambahan_(dr[15]) : false;
        if (drIsKt !== isKelasTambahan) continue;
        const drRphId = String(dr[1] || '').trim();
        if (reqRphId && drRphId === reqRphId) {
          matchedRowNum = d + 1;
          reqId = drId;
          existingRphId = drRphId;
          break;
        }
        const drDate = normalizeRphDateToYMD_(dr[3]);
        const drMasa = normalizeRphMasa_(dr[4]);
        const drMp = normalizeRphString_(dr[6]);
        const drKelas = normalizeRphString_(dr[7]);
        if (drDate === tarikhPdp && drMp === targetMpNorm && drKelas === targetKelasNorm) {
          if (isKelasTambahan) {
            if (drMasa && targetMasaNorm && drMasa === targetMasaNorm) {
              matchedRowNum = d + 1;
              reqId = drId;
              existingRphId = '';
              break;
            }
          } else if (!targetMasaNorm || !drMasa || drMasa === targetMasaNorm) {
            matchedRowNum = d + 1;
            reqId = drId;
            existingRphId = drRphId;
            break;
          }
        }
      }
    }

    const finalId = reqId || Utilities.getUuid();
    let finalRphId = isKelasTambahan ? '' : reqRphId || existingRphId || '';

    const tidakTerlibatArr = isGantiSubject ? [] : parseKehadiranPipeList_(payload.tidak_terlibat);
    const tidakTerlibatLower = new Set(tidakTerlibatArr.map(stu => stu.toLowerCase()));
    const hadirArr = parseKehadiranPipeList_(payload.hadir).filter(stu => !tidakTerlibatLower.has(stu.toLowerCase()));
    const hadirLower = new Set(hadirArr.map(stu => stu.toLowerCase()));
    const tidakHadirArr = parseKehadiranPipeList_(payload.tidak_hadir).filter(
      stu => !tidakTerlibatLower.has(stu.toLowerCase()) && !hadirLower.has(stu.toLowerCase()),
    );

    if (hadirArr.length + tidakHadirArr.length === 0) {
      return {
        success: false,
        message: 'Sekurang-kurangnya seorang murid mesti terlibat untuk menyimpan rekod kehadiran.',
      };
    }

    const tarikhLaporan = getNowDateTimeMY_();

    // Pautkan kolum P pada RPH jika bukan Kelas Tambahan dan RPH wujud dalam Sheet Peribadi
    let linkRes = { linkedRphId: '', linkedMasa: '' };
    if (!isKelasTambahan) {
      try {
        linkRes = syncKehadiranLinkToTeacherRphSheet_(auth.email, targetSesi, {
          rphId: finalRphId,
          tarikh_pdp: tarikhPdp,
          mata_pelajaran: mp,
          kelas,
          masa,
          kehadiranId: finalId,
          clear: false,
        });
        if (linkRes?.linkedRphId && !finalRphId) {
          finalRphId = linkRes.linkedRphId;
        }
        if (linkRes?.linkedMasa && !masa) {
          masa = linkRes.linkedMasa;
        }
      } catch (linkErr) {
        Logger.log(`AMARAN syncKehadiranLinkToTeacherRphSheet_: ${linkErr.toString()}`);
      }
    }

    const bersebabJsonStr = serializeKehadiranBersebabJson_(payload.bersebab_json, tidakHadirArr);
    const bersebabObjClean = parseKehadiranBersebabJson_(bersebabJsonStr);
    const existingMuktamadJsonStr =
      matchedRowNum > 0 && tidakTerlibatArr.length === 0 && !isKelasTambahan ?
        String((data[matchedRowNum - 1] && data[matchedRowNum - 1][14]) || '').trim()
      : '';

    const rowData = [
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
      escapeSheetValue(joinKehadiranPipeList_(tidakTerlibatArr)),
      bersebabJsonStr,
      existingMuktamadJsonStr,
      ktJsonStr,
    ];

    if (rowData.length > sheet.getMaxColumns()) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), rowData.length - sheet.getMaxColumns());
    }

    const isExistingRecord = matchedRowNum > 0;
    if (isExistingRecord) {
      sheet.getRange(matchedRowNum, 4, 1, 2).setNumberFormat('@');
      sheet.getRange(matchedRowNum, 1, 1, rowData.length).setValues([rowData]);
    } else {
      const targetRowNum = Math.max(sheet.getLastRow() + 1, data.length + 1, 2);
      if (targetRowNum > sheet.getMaxRows()) {
        sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(10, targetRowNum - sheet.getMaxRows()));
      }
      sheet.getRange(targetRowNum, 4, 1, 2).setNumberFormat('@');
      sheet.getRange(targetRowNum, 1, 1, rowData.length).setValues([rowData]);
      matchedRowNum = targetRowNum;
    }

    SpreadsheetApp.flush();

    const savedRecord = mapKehadiranRowToObject_(rowData, matchedRowNum);

    // Simpan memori tidak_terlibat mengikut (sesi + mata_pelajaran + kelas); diasingkan antara PdP Rasmi (TT_PREF_) dan Kelas Tambahan (TT_PREF_KT_)
    // Elak memadam memori TT sedia ada jika guru menyunting rekod lama tanpa menyentuh senarai TT
    const shouldUpdateTtPref =
      payload.updateTtPref === true ||
      (payload.updateTtPref !== false && (!isExistingRecord || tidakTerlibatArr.length > 0));
    if (shouldUpdateTtPref && typeof saveTeacherTidakTerlibatPref_ === 'function') {
      saveTeacherTidakTerlibatPref_(targetSesi, mp, kelas, tidakTerlibatArr, isKelasTambahan);
    }

    // Simpan teks sebab tidak hadir unik yang ditulis guru dalam UserProperties
    const newReasonTexts = Object.values(bersebabObjClean);
    const updatedSebabThList =
      newReasonTexts.length > 0 ? saveTeacherSebabThTexts_(newReasonTexts) : getTeacherSebabThList_();

    // Simpan teks tajuk/catatan Kelas Tambahan unik yang ditulis guru dalam UserProperties
    const updatedTajukKtList =
      isKelasTambahan && ktParsed.tajuk ? saveTeacherTajukKtTexts_([ktParsed.tajuk]) : getTeacherTajukKtList_();

    const pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    pendingMap[finalId] = true;
    const pendingSyncIds = saveKehadiranPendingSyncSet_(targetSesi, pendingMap);
    userKehadiranCacheWarmFromSheet_(auth.email, targetSesi);

    return {
      success: true,
      sesi: targetSesi,
      record: savedRecord,
      kehadiranId: finalId,
      linkedRphId: finalRphId || '',
      pendingSyncIds,
      sebabThList: updatedSebabThList,
      tajukKtList: updatedTajukKtList,
      message: 'Rekod kehadiran murid berjaya disimpan.',
    };
  } catch (e) {
    return {
      success: false,
      message: `Gagal menyimpan rekod kehadiran: ${e.message || e.toString()}`,
    };
  } finally {
    lock.releaseLock();
  }
}

function executeImmediateKehadiranSync_(email, targetSesi, recordsToSync) {
  if (!Array.isArray(recordsToSync) || recordsToSync.length === 0) {
    return { synced: false, queued: false, count: 0, mode: 'none' };
  }

  const ids = recordsToSync.map(r => r.id);

  if (typeof apiRelayOwnerOperation === 'function') {
    try {
      const relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'KEHADIRAN_SYNC_RECORDS_TO_SESSION',
          payload: {
            sesi: targetSesi,
            records: recordsToSync,
          },
        }),
      );
      if (relayRes?.success) {
        return {
          synced: true,
          queued: false,
          mode: 'immediate',
          count: relayRes.data?.syncedCount || recordsToSync.length,
          ids,
        };
      }
    } catch (relayErr) {
      Logger.log(`executeImmediateKehadiranSync_ relay beralih ke giliran: ${relayErr.toString()}`);
    }
  }

  let allQueued = true;
  let lastQueueKey = '';
  const CHUNK_SIZE = 150;
  if (ids.length > CHUNK_SIZE) {
    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
      const chunkRes = queueKehadiranSync(email, { scope: 'ids', ids: ids.slice(i, i + CHUNK_SIZE) }, targetSesi);
      if (!chunkRes?.success) {
        allQueued = false;
      } else if (chunkRes.queueKey) {
        lastQueueKey = chunkRes.queueKey;
      }
    }
  } else {
    const qRes = queueKehadiranSync(email, { scope: 'ids', ids }, targetSesi);
    allQueued = Boolean(qRes?.success);
    lastQueueKey = qRes?.queueKey || '';
  }
  return {
    synced: false,
    queued: allQueued,
    mode: allQueued ? 'queued' : 'failed',
    count: ids.length,
    queueKey: lastQueueKey,
    ids,
  };
}

function apiSyncKehadiranImmediate(payloadJson, sesi) {
  try {
    const auth = requireActiveKehadiranUser_();
    const targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    const reqIds = [];
    if (payload.id) reqIds.push(String(payload.id).trim());
    if (Array.isArray(payload.ids)) {
      payload.ids.forEach(x => {
        const c = String(x || '').trim();
        if (c && !reqIds.includes(c)) reqIds.push(c);
      });
    }

    const allRecords = readAllTeacherKehadiranRecordsFromSheet_(auth.email, targetSesi);
    const targetRecords = reqIds.length > 0 ? allRecords.filter(rec => reqIds.includes(rec.id)) : allRecords;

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

    const syncOutcome = executeImmediateKehadiranSync_(auth.email, targetSesi, targetRecords);
    const pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    const ok = Boolean(syncOutcome.synced || syncOutcome.queued);
    if (syncOutcome.synced) {
      targetRecords.forEach(rec => {
        delete pendingMap[rec.id];
      });
    }
    const remainingPending = saveKehadiranPendingSyncSet_(targetSesi, pendingMap);

    return {
      success: ok,
      sesi: targetSesi,
      mode: syncOutcome.mode,
      count: syncOutcome.count,
      pendingSyncIds: remainingPending,
      message:
        syncOutcome.synced ? `${syncOutcome.count} rekod kehadiran berjaya disegerakkan ke Sheet Sesi ${targetSesi}.`
        : syncOutcome.queued ?
          `${syncOutcome.count} rekod kehadiran dijadualkan untuk penyegerakan automatik ke Sheet Sesi ${targetSesi}.`
        : `Gagal menyegerakkan atau menjadualkan ${syncOutcome.count} rekod kehadiran ke Sheet Sesi ${targetSesi}. Sila cuba semula.`,
    };
  } catch (e) {
    return {
      success: false,
      message: `Ralat penyegerakan kehadiran: ${e.message || e.toString()}`,
    };
  }
}

function apiSyncKehadiranBulk(payloadJson, sesi) {
  try {
    const auth = requireActiveKehadiranUser_();
    const targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};

    const scope = String(payload.scope || 'pending')
      .trim()
      .toLowerCase();
    const records = readAllTeacherKehadiranRecordsFromSheet_(auth.email, targetSesi);
    if (records.length === 0) {
      return {
        success: true,
        sesi: targetSesi,
        count: 0,
        pendingSyncIds: [],
        message: 'Tiada rekod kehadiran untuk dihantar.',
      };
    }

    const pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    let matchedRecords = [];

    if (scope === 'ids' && Array.isArray(payload.ids)) {
      const reqSet = new Set(payload.ids.map(id => String(id || '').trim()).filter(Boolean));
      matchedRecords = records.filter(rec => reqSet.has(rec.id));
    } else if (scope === 'pending') {
      const pendingKeys = Object.keys(pendingMap).filter(k => Boolean(pendingMap[k]));
      matchedRecords = pendingKeys.length > 0 ? records.filter(rec => Boolean(pendingMap[rec.id])) : records.slice();
    } else if (scope === 'week') {
      const startDate = normalizeRphDateToYMD_(payload.startDate);
      const endDate = normalizeRphDateToYMD_(payload.endDate);
      matchedRecords = records.filter(
        rec => rec.tarikh_pdp && (!startDate || rec.tarikh_pdp >= startDate) && (!endDate || rec.tarikh_pdp <= endDate),
      );
    } else if (scope === 'subject') {
      const targetMp = normalizeRphString_(payload.mata_pelajaran);
      matchedRecords = records.filter(rec => normalizeRphString_(rec.mata_pelajaran) === targetMp);
    } else if (scope === 'class') {
      const targetKelas = normalizeRphString_(payload.kelas);
      matchedRecords = records.filter(rec => normalizeRphString_(rec.kelas) === targetKelas);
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

    const syncOutcome = executeImmediateKehadiranSync_(auth.email, targetSesi, matchedRecords);
    const ok = Boolean(syncOutcome.synced || syncOutcome.queued);
    if (syncOutcome.synced) {
      matchedRecords.forEach(rec => {
        delete pendingMap[rec.id];
      });
    }
    const remainingPending = saveKehadiranPendingSyncSet_(targetSesi, pendingMap);

    return {
      success: ok,
      sesi: targetSesi,
      mode: syncOutcome.mode,
      count: matchedRecords.length,
      pendingSyncIds: remainingPending,
      message:
        syncOutcome.synced ?
          `${matchedRecords.length} rekod kehadiran berjaya dihantar dan disegerakkan ke Sheet Sesi ${targetSesi}.`
        : syncOutcome.queued ?
          `${matchedRecords.length} rekod kehadiran dijadualkan untuk penghantaran ke Sheet Sesi ${targetSesi} (diproses oleh trigger sistem).`
        : `Gagal menghantar atau menjadualkan ${matchedRecords.length} rekod kehadiran ke Sheet Sesi ${targetSesi}. Rekod dikekalkan sebagai menunggu segerak.`,
    };
  } catch (e) {
    return {
      success: false,
      message: `Ralat segerak kehadiran: ${e.message || e.toString()}`,
    };
  }
}

function apiDeleteKehadiranRecord(kehadiranId, sesi) {
  const lock = LockService.getUserLock();
  try {
    lock.waitLock(20000);
  } catch (lockErr) {
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    const auth = requireActiveKehadiranUser_();
    const targetSesi = assertSessionWritable_(getActiveSesiForUser_(sesi));
    const cleanId = String(kehadiranId || '').trim();
    if (!cleanId) {
      return { success: false, message: 'ID rekod kehadiran diperlukan.' };
    }

    const sheet = getTeacherSheetKehadiran(auth.email, targetSesi);
    if (!sheet) {
      return { success: false, message: 'Sheet KehadiranMurid peribadi guru tidak dijumpai.' };
    }

    const data = sheet.getDataRange().getValues();
    let deletedRow = false;
    for (let i = data.length - 1; i >= 1; i--) {
      const rId = String(data[i][0] || '').trim();
      const rEmail = String(data[i][2] || '')
        .trim()
        .toLowerCase();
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
      Logger.log(`AMARAN pengosongan RPH apiDeleteKehadiranRecord: ${linkErr.toString()}`);
    }

    const pendingMap = getKehadiranPendingSyncSet_(targetSesi);
    delete pendingMap[cleanId];
    const pendingSyncIds = saveKehadiranPendingSyncSet_(targetSesi, pendingMap);
    userKehadiranCacheWarmFromSheet_(auth.email, targetSesi);

    let syncedDelete = false;
    if (typeof apiRelayOwnerOperation === 'function') {
      try {
        const relayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'KEHADIRAN_DELETE_RECORD_IN_SESSION',
            payload: {
              sesi: targetSesi,
              kehadiranId: cleanId,
            },
          }),
        );
        syncedDelete = Boolean(relayRes?.success);
      } catch (relayDelErr) {
        syncedDelete = false;
      }
    }
    let queuedDelete = false;
    if (!syncedDelete) {
      const qDelRes = queueKehadiranDelete(auth.email, cleanId, targetSesi);
      queuedDelete = Boolean(qDelRes?.success);
    }

    return {
      success: true,
      sesi: targetSesi,
      deleted: deletedRow,
      syncedDelete,
      queuedDelete,
      pendingSyncIds,
      message:
        syncedDelete ? 'Rekod kehadiran berjaya dipadam daripada Sheet Peribadi & Sheet Sesi.'
        : queuedDelete ? 'Rekod kehadiran berjaya dipadam dan dijadualkan untuk pemadaman di Sheet Sesi.'
        : 'Rekod kehadiran berjaya dipadam di Sheet Peribadi, namun gagal dijadualkan untuk pemadaman di Sheet Sesi.',
    };
  } catch (e) {
    return {
      success: false,
      message: `Gagal memadam rekod kehadiran: ${e.message || e.toString()}`,
    };
  } finally {
    lock.releaseLock();
  }
}

function apiGetKehadiranDashboardData(payloadJson, sesi) {
  try {
    const auth = requireActiveKehadiranUser_();
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    payload.sesi = targetSesi;

    if (typeof apiRelayOwnerOperation === 'function') {
      try {
        const relayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'KEHADIRAN_GET_DASHBOARD_DATA',
            payload,
          }),
        );
        if (relayRes?.success && relayRes.data) {
          return { success: true, data: relayRes.data };
        }
      } catch (relayErr) {
        Logger.log(`apiGetKehadiranDashboardData amaran relay: ${relayErr.toString()}`);
      }
    }

    const directData = getKehadiranDashboardDataAsOwner_(payload, auth.userInfo);
    return { success: true, data: directData };
  } catch (e) {
    return {
      success: false,
      message: `Gagal memuatkan papan pemuka kehadiran: ${e.message || e.toString()}`,
    };
  }
}

// ==========================================
// 5. OPERASI OWNER RELAY (USER_DEPLOYING)
// ==========================================

function syncKehadiranRecordsToSessionAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif || actorUser.ia_pelawat) {
    throw new Error('Akses ditolak. Hanya pengguna aktif (bukan pelawat) dibenarkan menyegerakkan kehadiran.');
  }
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
  const actorEmail = String(actorUser.emel_guru || actorUser.email || '')
    .trim()
    .toLowerCase();
  if (!actorEmail) {
    throw new Error('Emel pelapor tidak sah.');
  }

  const incomingRaw = Array.isArray(p.records) ? p.records : [];
  if (incomingRaw.length === 0) {
    return { sesi: targetSesi, syncedCount: 0 };
  }

  // Nyahtindih rekod dalam batch mengikut ID (baris terakhir menang) untuk mengelakkan baris pendua
  const dedupedById = new Map();
  incomingRaw.forEach(rec => {
    const recId = String(rec?.id || '').trim();
    if (!recId) return;
    if (dedupedById.has(recId)) dedupedById.delete(recId);
    dedupedById.set(recId, rec);
  });
  const incoming = Array.from(dedupedById.values());
  if (incoming.length === 0) {
    return { sesi: targetSesi, syncedCount: 0 };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sheetContainer = getContainerSheetKehadiran(targetSesi);
    if (typeof ensureKehadiranSheetHeaders_ === 'function') {
      ensureKehadiranSheetHeaders_(sheetContainer, KEHADIRAN_SESSION_SHEET_HEADERS);
    }
    const sessionColCount = KEHADIRAN_SESSION_SHEET_HEADERS.length;
    if (sessionColCount > sheetContainer.getMaxColumns()) {
      sheetContainer.insertColumnsAfter(
        sheetContainer.getMaxColumns(),
        sessionColCount - sheetContainer.getMaxColumns(),
      );
    }
    const dataContainer = sheetContainer.getDataRange().getValues();
    const syncColCount = KEHADIRAN_TEACHER_SYNC_COL_COUNT;
    const rowIdxById = {};
    for (let j = 1; j < dataContainer.length; j++) {
      const cId = String(dataContainer[j][0] || '').trim();
      if (cId) rowIdxById[cId] = j + 1;
    }

    const toUpdate = [];
    const toClearMuktamad = [];
    const toUpdateKt = [];
    const toInsert = [];
    const rphLinkPairs = [];

    for (let i = 0; i < incoming.length; i++) {
      const rec = incoming[i] || {};
      const recId = String(rec.id || '').trim();
      if (!recId) continue;

      const recEmail = String(rec.emel_guru || actorEmail)
        .trim()
        .toLowerCase();
      if (recEmail !== actorEmail) {
        throw new Error('Akses ditolak. Tidak dibenarkan menulis rekod milik guru lain.');
      }

      const mp = String(rec.mata_pelajaran || '').trim();
      const isGantiSubject =
        typeof isJadualGantiSubjectServer_ === 'function' ?
          isJadualGantiSubjectServer_(mp)
        : mp.replace(/\s+/g, ' ').trim().toLowerCase() === 'jadual ganti';
      const ktInput =
        rec.is_kelas_tambahan === true || rec.isKelasTambahan === true ?
          { jenis: 'KELAS_TAMBAHAN', tajuk: rec.tajuk_sesi !== undefined ? rec.tajuk_sesi : rec.kelas_tambahan_json?.tajuk }
        : rec.kelas_tambahan_json;
      const ktJsonStr =
        !isGantiSubject && typeof serializeKehadiranKelasTambahanJson_ === 'function' ?
          serializeKehadiranKelasTambahanJson_(ktInput)
        : '';
      const isKt = Boolean(ktJsonStr);
      const tidakTerlibatArr = isGantiSubject ? [] : parseKehadiranPipeList_(rec.tidak_terlibat);
      const tidakTerlibatLower = new Set(tidakTerlibatArr.map(stu => stu.toLowerCase()));
      const hadirArr = parseKehadiranPipeList_(rec.hadir).filter(stu => !tidakTerlibatLower.has(stu.toLowerCase()));
      const hadirLower = new Set(hadirArr.map(stu => stu.toLowerCase()));
      const tidakHadirArr = parseKehadiranPipeList_(rec.tidak_hadir).filter(
        stu => !tidakTerlibatLower.has(stu.toLowerCase()) && !hadirLower.has(stu.toLowerCase()),
      );
      const tarikhPdp = normalizeRphDateToYMD_(rec.tarikh_pdp);
      const masa = String(rec.masa || '').trim();
      const tarikhLaporan = formatKehadiranTimestamp_(rec.tarikh_laporan) || getNowDateTimeMY_();
      const kelas = String(rec.kelas || '')
        .replace(/\s+/g, ' ')
        .trim();
      const idRph = isKt ? '' : String(rec.id_rph || '').trim();
      const bersebabJsonStr = serializeKehadiranBersebabJson_(rec.bersebab_json, tidakHadirArr);

      const rowArr = [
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
        escapeSheetValue(joinKehadiranPipeList_(tidakTerlibatArr)),
        bersebabJsonStr,
      ];

      const existingRowIdx = rowIdxById[recId];
      if (existingRowIdx) {
        const existingRow = dataContainer[existingRowIdx - 1] || [];
        const existingOwnerEmail = String(existingRow[2] || '')
          .trim()
          .toLowerCase();
        if (existingOwnerEmail && existingOwnerEmail !== actorEmail) {
          throw new Error('Konflik ID rekod kehadiran dengan pengguna lain.');
        }
        toUpdate.push({ rowIndex: existingRowIdx, data: rowArr });
        const hasTidakTerlibat = tidakTerlibatArr.length > 0;
        const hasExistingMuktamad = String(existingRow[14] || '').trim() !== '';
        if ((hasTidakTerlibat || isKt) && hasExistingMuktamad) {
          toClearMuktamad.push({ rowIndex: existingRowIdx, data: [''] });
        }
        const existingKtStr = String(existingRow[15] || '').trim();
        if (existingKtStr !== ktJsonStr) {
          toUpdateKt.push({ rowIndex: existingRowIdx, data: [ktJsonStr] });
        }
        const preservedMuktamad = hasTidakTerlibat || isKt ? '' : (existingRow[14] ?? '');
        dataContainer[existingRowIdx - 1] = [...rowArr, preservedMuktamad, ktJsonStr];
      } else {
        toInsert.push([...rowArr, '', ktJsonStr]);
      }

      if (!isKt) {
        rphLinkPairs.push({
          kehadiranId: recId,
          id_rph: idRph,
          tarikh_pdp: tarikhPdp,
          mata_pelajaran: mp,
          kelas,
          masa,
        });
      }
    }

    if (toUpdate.length > 0) {
      toUpdate.forEach(u => {
        sheetContainer.getRange(u.rowIndex, 4, 1, 2).setNumberFormat('@');
      });
      writeContiguousSheetRows_(sheetContainer, toUpdate, syncColCount, 1);
    }

    if (toClearMuktamad.length > 0) {
      writeContiguousSheetRows_(sheetContainer, toClearMuktamad, 1, 15);
    }

    if (toUpdateKt.length > 0) {
      writeContiguousSheetRows_(sheetContainer, toUpdateKt, 1, 16);
    }

    if (toInsert.length > 0) {
      const startRow = Math.max(sheetContainer.getLastRow() + 1, dataContainer.length + 1, 2);
      const neededLastRow = startRow + toInsert.length - 1;
      const maxRows = sheetContainer.getMaxRows();
      if (neededLastRow > maxRows) {
        sheetContainer.insertRowsAfter(maxRows, neededLastRow - maxRows);
      }
      sheetContainer.getRange(startRow, 4, toInsert.length, 2).setNumberFormat('@');
      sheetContainer.getRange(startRow, 1, toInsert.length, sessionColCount).setValues(toInsert);
    }

    // Selaraskan pautan kolum P pada RPH Sheet Sesi jika baris RPH berkenaan sudah wujud
    try {
      const sheetRphSesi = getContainerSheetRPH(targetSesi);
      if (sheetRphSesi && sheetRphSesi.getLastRow() > 1 && rphLinkPairs.length > 0) {
        if (sheetRphSesi.getMaxColumns() < 16) {
          sheetRphSesi.insertColumnsAfter(sheetRphSesi.getMaxColumns(), 16 - sheetRphSesi.getMaxColumns());
        }
        const rphData = sheetRphSesi.getDataRange().getValues();
        const rphIdRowMap = {};
        const rphSlotRowMap = {};
        for (let r = 1; r < rphData.length; r++) {
          const rr = rphData[r];
          if (
            String(rr[2] || '')
              .trim()
              .toLowerCase() !== actorEmail
          )
            continue;
          const rId = String(rr[0] || '').trim();
          if (rId) rphIdRowMap[rId] = r + 1;
          const slotKey = `${normalizeRphDateToYMD_(rr[3])}::${normalizeRphString_(rr[4])}::${normalizeRphString_(rr[5])}::${normalizeRphMasa_(rr[6])}`;
          rphSlotRowMap[slotKey] = r + 1;
        }
        rphLinkPairs.forEach(pair => {
          let targetRow = pair.id_rph ? rphIdRowMap[pair.id_rph] : 0;
          if (!targetRow) {
            const sk = `${pair.tarikh_pdp}::${normalizeRphString_(pair.mata_pelajaran)}::${normalizeRphString_(pair.kelas)}::${normalizeRphMasa_(pair.masa)}`;
            targetRow = rphSlotRowMap[sk] || 0;
          }
          if (targetRow > 1) {
            const curVal = String(rphData[targetRow - 1][15] || '').trim();
            if (curVal !== pair.kehadiranId) {
              sheetRphSesi.getRange(targetRow, 16).setValue(pair.kehadiranId);
            }
          }
        });
      }
    } catch (rphLinkErr) {
      Logger.log(`syncKehadiranRecordsToSessionAsOwner_ amaran pautan RPH: ${rphLinkErr.toString()}`);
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
  if (!actorUser || !actorUser.authorized || !actorUser.aktif || actorUser.ia_pelawat) {
    throw new Error('Akses ditolak. Akaun pelawat atau tidak aktif tidak dibenarkan memadam rekod kehadiran.');
  }
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
  const actorEmail = String(actorUser.emel_guru || actorUser.email || '')
    .trim()
    .toLowerCase();
  const cleanId = String(p.kehadiranId || p.id || '').trim();
  if (!cleanId) {
    throw new Error('ID rekod kehadiran diperlukan.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const deleted = deleteKehadiranFromContainerAsOwner_(cleanId, actorEmail, targetSesi);
    try {
      const sheetRphSesi = getContainerSheetRPH(targetSesi);
      if (sheetRphSesi && sheetRphSesi.getLastRow() > 1 && sheetRphSesi.getMaxColumns() >= 16) {
        const rphData = sheetRphSesi.getDataRange().getValues();
        for (let r = 1; r < rphData.length; r++) {
          if (
            String(rphData[r][2] || '')
              .trim()
              .toLowerCase() === actorEmail &&
            String(rphData[r][15] || '').trim() === cleanId
          ) {
            sheetRphSesi.getRange(r + 1, 16).setValue('');
          }
        }
      }
    } catch (rErr) {}
    SpreadsheetApp.flush();
    invalidateKehadiranCardSummaryCache_(targetSesi);
    invalidateJadualKehadiranCache_(targetSesi);
    return { sesi: targetSesi, deleted };
  } finally {
    lock.releaseLock();
  }
}

function parseClockMinutesFromMasa_(masaStr) {
  const raw = String(masaStr || '').trim();
  if (!raw) return null;

  const matches = [];
  const re = /(\d{1,2})\s*[:.]\s*(\d{2})(?:\s*(am|pm|pg|ptg|mlm|tgh))?/gi;
  let m;
  while ((m = re.exec(raw)) !== null) {
    let hh = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    const suf = String(m[3] || '').toLowerCase();
    if (Number.isNaN(hh) || Number.isNaN(mm) || mm > 59 || hh > 23) continue;
    if (['pm', 'ptg', 'mlm'].includes(suf) && hh < 12) hh += 12;
    if (suf === 'tgh' && hh >= 1 && hh < 12) hh += 12;
    if (['am', 'pg'].includes(suf) && hh === 12) hh = 0;
    matches.push(hh * 60 + mm);
  }
  if (matches.length >= 2) {
    const startMin = matches[0];
    let endMin = matches[1];
    if (endMin < startMin && startMin <= 12 * 60 && endMin + 12 * 60 <= 23 * 60) {
      endMin += 12 * 60;
    }
    return { startMin, endMin };
  }
  if (matches.length === 1) {
    return { startMin: matches[0], endMin: matches[0] + 60 };
  }
  return null;
}

function evaluateKehadiranPresence_(tarikhPdp, masa, tarikhLaporan) {
  const pdpYmd = normalizeRphDateToYMD_(tarikhPdp);
  const lapFull = formatKehadiranTimestamp_(tarikhLaporan);
  if (!pdpYmd || !lapFull) {
    return { status: 'tiada_data', label: 'Tiada Data', dayDiff: 0 };
  }

  const lapYmd = lapFull.substring(0, 10);
  const pdpParts = pdpYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const lapParts = lapYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!pdpParts || !lapParts) {
    return { status: 'tiada_data', label: 'Tiada Data', dayDiff: 0 };
  }
  const pdpMs = Date.UTC(parseInt(pdpParts[1], 10), parseInt(pdpParts[2], 10) - 1, parseInt(pdpParts[3], 10));
  const lapMs = Date.UTC(parseInt(lapParts[1], 10), parseInt(lapParts[2], 10) - 1, parseInt(lapParts[3], 10));
  const dayDiff = Math.round((lapMs - pdpMs) / 86400000);

  if (lapYmd === pdpYmd) {
    const slotWindow = parseClockMinutesFromMasa_(masa);
    const timeMatch = lapFull.match(/\b(\d{2}):(\d{2})/);
    if (slotWindow && timeMatch) {
      const lapMin = parseInt(timeMatch[1], 10) * 60 + parseInt(timeMatch[2], 10);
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
      label: `Tarikh Lain (+${dayDiff} hari)`,
      dayDiff,
    };
  }
  return {
    status: 'tarikh_lain_awal',
    label: `Sebelum Tarikh PdP (${dayDiff} hari)`,
    dayDiff,
  };
}

function extractArasLabelFromClass_(className, arasKelas) {
  const cls = String(className || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cls) return 'Lain-lain';
  const prefix = String(arasKelas || 'Tingkatan').trim() === 'Tahun' ? 'Tahun' : 'Tingkatan';
  const mNum = cls.match(/^(?:TINGKATAN\s+|TAHUN\s+|T|Y)?([1-6])\b/i);
  if (mNum && mNum[1]) {
    return `${prefix} ${mNum[1]}`;
  }
  const mSpecial = cls.match(/^(PERALIHAN|PRASEKOLAH|PPKI|TINGKATAN\s*6|T6)/i);
  if (mSpecial && mSpecial[1]) {
    return mSpecial[1].toUpperCase();
  }
  return 'Lain-lain';
}

function canUserEditKehadiranMuktamad_(userInfo, targetSesi) {
  if (!userInfo || !userInfo.authorized || !userInfo.aktif) return false;
  if (userInfo.ia_pelawat) return false;
  if (typeof isSessionArchived_ === 'function' && isSessionArchived_(targetSesi)) return false;
  return true;
}

function isEligibleForSchoolAttendance_(recOrTidakTerlibat) {
  if (recOrTidakTerlibat === null || recOrTidakTerlibat === undefined) return true;
  if (typeof recOrTidakTerlibat === 'object' && !Array.isArray(recOrTidakTerlibat)) {
    if (typeof isKehadiranKelasTambahan_ === 'function' && isKehadiranKelasTambahan_(recOrTidakTerlibat)) {
      return false;
    }
    if (recOrTidakTerlibat.hasTidakTerlibat === true || recOrTidakTerlibat.has_tidak_terlibat === true) {
      return false;
    }
    if (Array.isArray(recOrTidakTerlibat.tidak_terlibat)) {
      return recOrTidakTerlibat.tidak_terlibat.length === 0;
    }
    if (Array.isArray(recOrTidakTerlibat.tidakTerlibatList)) {
      return recOrTidakTerlibat.tidakTerlibatList.length === 0;
    }
    if (recOrTidakTerlibat.tidak_terlibat !== undefined) {
      return parseKehadiranPipeList_(recOrTidakTerlibat.tidak_terlibat).length === 0;
    }
    return true;
  }
  return parseKehadiranPipeList_(recOrTidakTerlibat).length === 0;
}

function isBetterSchoolDayCandidate_(cand, prev) {
  if (!isEligibleForSchoolAttendance_(cand)) return false;
  if (!prev || !isEligibleForSchoolAttendance_(prev)) return true;
  const candCustom = Boolean(String(cand.muktamad || '').trim());
  const prevCustom = Boolean(String(prev.muktamad || '').trim());
  if (candCustom !== prevCustom) return candCustom;
  if (candCustom && prevCustom) {
    const cTm = String(cand.tarikh_muktamad || '');
    const pTm = String(prev.tarikh_muktamad || '');
    if (cTm !== pTm) return cTm > pTm;
  }
  const cTl = String(cand.tarikh_laporan || cand.latestLaporanTs || '');
  const pTl = String(prev.tarikh_laporan || prev.latestLaporanTs || '');
  if (cTl !== pTl) return cTl > pTl;
  return (Number(cand.rowIdx) || 0) > (Number(prev.rowIdx) || 0);
}

function pickSchoolDayWinnerFromList_(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const eligible = list.filter(item => isEligibleForSchoolAttendance_(item));
  if (eligible.length === 0) return null;
  let winner = eligible[0];
  for (let i = 1; i < eligible.length; i++) {
    if (isBetterSchoolDayCandidate_(eligible[i], winner)) {
      winner = eligible[i];
    }
  }
  return winner;
}

function getKehadiranDashboardDataAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif || actorUser.ia_pelawat) {
    throw new Error('Akses ditolak.');
  }
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const actorEmail = String(actorUser.emel_guru || actorUser.email || '')
    .trim()
    .toLowerCase();
  const canViewPresence = typeof canUserViewPantau_ === 'function' ? canUserViewPantau_(actorUser) : false;

  const sysInfo = typeof loadSystemInfoFromSheet_ === 'function' ? loadSystemInfoFromSheet_() : {};
  const arasKelas = String(sysInfo?.aras_kelas || 'Tingkatan').trim() === 'Tahun' ? 'Tahun' : 'Tingkatan';
  const schoolName = String(sysInfo?.nama_sekolah || '').trim();
  const idLogoSekolah = String(sysInfo?.id_logo_sekolah || '').trim();

  const teacherNameByEmail = {};
  try {
    const shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      const gRows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
      for (let g = 0; g < gRows.length; g++) {
        const em = String(gRows[g][0] || '')
          .trim()
          .toLowerCase();
        const nm = String(gRows[g][1] || '').trim();
        if (em) teacherNameByEmail[em] = nm || em;
      }
    }
  } catch (gErr) {}

  const sheetContainer = getContainerSheetKehadiran(targetSesi);
  const rawRows = sheetContainer && sheetContainer.getLastRow() > 1 ? sheetContainer.getDataRange().getValues() : [];
  const records = [];
  const classSet = {};
  const subjectSet = {};
  const arasSet = {};

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    const rowEmail = String(row[2] || '')
      .trim()
      .toLowerCase();
    const tarikhPdp = normalizeRphDateToYMD_(row[3]);
    const masa = String(row[4] || '').trim();
    const tarikhLaporan = formatKehadiranTimestamp_(row[5]);
    const mp = String(row[6] || '').trim();
    const kelas = String(row[7] || '')
      .replace(/\s+/g, ' ')
      .trim();
    const tidakTerlibatList = parseKehadiranPipeList_(row[12]);
    const hasTidakTerlibat = tidakTerlibatList.length > 0;
    const tidakTerlibatLower = hasTidakTerlibat ? new Set(tidakTerlibatList.map(stu => stu.toLowerCase())) : null;
    const rawTidakHadirList = parseKehadiranPipeList_(row[9]);
    const tidakHadirList =
      tidakTerlibatLower ?
        rawTidakHadirList.filter(stu => !tidakTerlibatLower.has(stu.toLowerCase()))
      : rawTidakHadirList;
    let hadirCount = parseInt(row[10], 10);
    let thCount = parseInt(row[11], 10);
    if (hasTidakTerlibat) {
      const rawHadirList = parseKehadiranPipeList_(row[8]);
      const filteredHadirList = rawHadirList.filter(stu => !tidakTerlibatLower.has(stu.toLowerCase()));
      hadirCount = filteredHadirList.length;
      thCount = tidakHadirList.length;
    } else {
      if (Number.isNaN(hadirCount)) hadirCount = parseKehadiranPipeList_(row[8]).length;
      if (Number.isNaN(thCount)) thCount = tidakHadirList.length;
    }
    const bersebabJson = parseKehadiranBersebabJson_(row[13]);
    const muktamadObj = parseKehadiranMuktamadJson_(row[14]);
    const ktObj =
      typeof parseKehadiranKelasTambahanJson_ === 'function' ?
        parseKehadiranKelasTambahanJson_(row[15])
      : { isKelasTambahan: false, jenis: '', tajuk: '' };
    const isKelasTambahan = ktObj.isKelasTambahan;
    const muktamadEmail = isKelasTambahan ? '' : muktamadObj.emel;
    const tarikhMuktamad = isKelasTambahan ? '' : muktamadObj.tarikh;

    const aras = extractArasLabelFromClass_(kelas, arasKelas);
    if (kelas) classSet[kelas] = true;
    if (mp) subjectSet[mp] = true;
    if (aras) arasSet[aras] = true;

    const presence = evaluateKehadiranPresence_(tarikhPdp, masa, tarikhLaporan);
    const exposeTeacher = canViewPresence || rowEmail === actorEmail;
    const ktWindow = isKelasTambahan ? parseClockMinutesFromMasa_(masa) : null;
    const durationMinutes =
      ktWindow && ktWindow.endMin > ktWindow.startMin ? Math.max(0, ktWindow.endMin - ktWindow.startMin) : 0;

    records.push({
      id,
      id_rph: isKelasTambahan ? '' : String(row[1] || '').trim(),
      emel_guru: exposeTeacher ? rowEmail : '',
      nama_guru: exposeTeacher ? teacherNameByEmail[rowEmail] || rowEmail : '',
      nama_guru_laporan: teacherNameByEmail[rowEmail] || rowEmail || '',
      tarikh_pdp: tarikhPdp,
      masa,
      tarikh_laporan: tarikhLaporan,
      mata_pelajaran: mp,
      kelas,
      aras,
      jumlah_hadir: hadirCount,
      jumlah_tidak_hadir: thCount,
      jumlah_murid: hadirCount + thCount,
      tidak_hadir: tidakHadirList,
      tidak_terlibat: tidakTerlibatList,
      bersebab_json: bersebabJson,
      has_tidak_terlibat: hasTidakTerlibat,
      muktamad_json: !hasTidakTerlibat && !isKelasTambahan && muktamadEmail ? muktamadObj : null,
      muktamad: hasTidakTerlibat || isKelasTambahan ? '' : muktamadEmail,
      muktamad_nama:
        !hasTidakTerlibat && !isKelasTambahan && muktamadEmail ? teacherNameByEmail[muktamadEmail] || muktamadEmail : '',
      tarikh_muktamad: hasTidakTerlibat || isKelasTambahan ? '' : tarikhMuktamad,
      is_kelas_tambahan: isKelasTambahan,
      tajuk_sesi: ktObj.tajuk,
      kelas_tambahan_json: isKelasTambahan ? { jenis: ktObj.jenis, tajuk: ktObj.tajuk } : null,
      duration_minutes: durationMinutes,
      presenceStatus: exposeTeacher ? presence.status : '',
      presenceLabel: exposeTeacher ? presence.label : '',
      presenceDayDiff: exposeTeacher ? presence.dayDiff : 0,
    });
  }

  // Muatkan senarai kelas rasmi & guru kelas daripada KelasMurid untuk analisis keciciran
  const officialClasses = [];
  const seenOfficialKeys = {};
  try {
    const shKM = getSheetKelasMurid(targetSesi, { readOnly: true });
    if (shKM && shKM.getLastRow() > 1) {
      const kmRows = shKM.getRange(2, 1, shKM.getLastRow() - 1, 3).getValues();
      for (let k = 0; k < kmRows.length; k++) {
        const namaKelas = String(kmRows[k][1] || '')
          .replace(/\s+/g, ' ')
          .trim();
        if (!namaKelas) continue;
        const cKey = namaKelas.toUpperCase();
        if (seenOfficialKeys[cKey]) continue;
        seenOfficialKeys[cKey] = true;
        const guruKelas = String(kmRows[k][2] || '').trim();
        const cAras = extractArasLabelFromClass_(namaKelas, arasKelas);
        if (cAras) arasSet[cAras] = true;
        officialClasses.push({
          nama_kelas: namaKelas,
          nama_guru_kelas: guruKelas,
          aras: cAras,
        });
      }
      officialClasses.sort((a, b) =>
        a.nama_kelas.localeCompare(b.nama_kelas, undefined, { numeric: true, sensitivity: 'base' }),
      );
    }
  } catch (kmErr) {
    Logger.log(`getKehadiranDashboardDataAsOwner_ amaran KelasMurid: ${kmErr.toString()}`);
  }

  records.sort((a, b) => {
    const dCmp = String(b.tarikh_pdp || '').localeCompare(String(a.tarikh_pdp || ''));
    if (dCmp !== 0) return dCmp;
    return String(a.kelas || '').localeCompare(String(b.kelas || ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  });

  let weeks = [];
  try {
    weeks = processCalendarWeeks(false, true, targetSesi) || [];
  } catch (wErr) {
    weeks = [];
  }

  return {
    sesi: targetSesi,
    isArchived: isSessionArchived_(targetSesi),
    canEditMuktamad: canUserEditKehadiranMuktamad_(actorUser, targetSesi),
    arasKelas,
    schoolName,
    idLogoSekolah,
    canViewPresence,
    officialClasses,
    classes: Object.keys(classSet).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
    ),
    subjects: Object.keys(subjectSet).sort((a, b) => a.localeCompare(b, 'ms', { sensitivity: 'base' })),
    arasList: Object.keys(arasSet).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
    ),
    weeks,
    records,
    fetchedAt: getNowDateTimeMY_(),
  };
}

// ==========================================
// RINGKASAN KAD KEHADIRAN INDEX.HTML (SCRIPT CACHE 2 MINIT)
// ==========================================

function getTodayYmdMY_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuching', 'yyyy-MM-dd');
}

function getKehadiranCardSummaryCacheKey_(sesi, todayYmd) {
  const safeSesi = String(sesi || '').trim() || 'DEFAULT';
  const safeDate = String(todayYmd || getTodayYmdMY_()).trim();
  return `KEHAD_IDX_CARD_V1_${safeSesi}_${safeDate}`;
}

function invalidateKehadiranCardSummaryCache_(sesi) {
  try {
    const targetSesi = String(sesi || '').trim();
    if (!targetSesi) return;
    CacheService.getScriptCache().remove(getKehadiranCardSummaryCacheKey_(targetSesi, getTodayYmdMY_()));
  } catch (e) {}
}

function apiGetKehadiranCardSummary(sesi) {
  try {
    requireActiveKehadiranUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const todayYmd = getTodayYmdMY_();
    const cacheKey = getKehadiranCardSummaryCacheKey_(targetSesi, todayYmd);
    const cache = CacheService.getScriptCache();

    try {
      const cachedRaw = cache.get(cacheKey);
      if (cachedRaw) {
        const cachedObj = JSON.parse(cachedRaw);
        if (cachedObj && typeof cachedObj === 'object') {
          return { success: true, data: cachedObj, fromCache: true };
        }
      }
    } catch (cErr) {}

    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'KEHADIRAN_GET_CARD_SUMMARY',
        payload: { sesi: targetSesi, todayYmd },
      }),
    );

    if (relayRes?.success && relayRes.data) {
      try {
        const serialized = JSON.stringify(relayRes.data);
        if (serialized.length < 95000) {
          cache.put(cacheKey, serialized, 120);
        } else {
          cache.remove(cacheKey);
        }
      } catch (putErr) {}
      return { success: true, data: relayRes.data, fromCache: false };
    }

    return {
      success: false,
      message: relayRes?.error || 'Gagal memuatkan ringkasan kehadiran.',
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
    };
  }
}

function getKehadiranCardSummaryAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif || actorUser.ia_pelawat) {
    throw new Error('Akses ditolak.');
  }
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const todayYmd =
    /^\d{4}-\d{2}-\d{2}$/.test(String(p.todayYmd || '').trim()) ? String(p.todayYmd).trim() : getTodayYmdMY_();

  const toDayMonth = ymd => {
    const parts = String(ymd || '').split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : String(ymd || '');
  };

  const naturalSort = (a, b) =>
    String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });

  // 1. Ambil semua kelas rasmi daripada KelasMurid sesi berkenaan
  let classSet = {};
  try {
    const shKM = getSheetKelasMurid(targetSesi, { readOnly: true });
    if (shKM && shKM.getLastRow() > 1) {
      const kmRows = shKM.getRange(2, 2, shKM.getLastRow() - 1, 1).getValues();
      for (let k = 0; k < kmRows.length; k++) {
        const cName = String(kmRows[k][0] || '')
          .replace(/\s+/g, ' ')
          .trim();
        if (cName) classSet[cName.toUpperCase()] = cName;
      }
    }
  } catch (kmErr) {
    Logger.log(`getKehadiranCardSummaryAsOwner_ amaran KelasMurid: ${kmErr.toString()}`);
  }

  // 2. Baca KehadiranMurid dan pilih laporan terkini setiap (tarikh_pdp, kelas)
  const latestByDateAndClass = {};
  const datesWithData = {};
  const classesInRecords = {};
  let maxRecordedDateYmd = '';

  const shKehad = getContainerSheetKehadiran(targetSesi);
  const rawRows = shKehad && shKehad.getLastRow() > 1 ? shKehad.getDataRange().getValues() : [];
  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    const tarikhPdp = normalizeRphDateToYMD_(row[3]);
    const kelas = String(row[7] || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!tarikhPdp || !kelas) continue;

    const kelasKey = kelas.toUpperCase();
    if (!classesInRecords[kelasKey]) classesInRecords[kelasKey] = kelas;

    const tarikhLaporan = formatKehadiranTimestamp_(row[5]);
    let hadirCount = parseInt(row[10], 10);
    if (Number.isNaN(hadirCount)) hadirCount = parseKehadiranPipeList_(row[8]).length;
    let thCount = parseInt(row[11], 10);
    if (Number.isNaN(thCount)) thCount = parseKehadiranPipeList_(row[9]).length;
    const tidakTerlibatList = parseKehadiranPipeList_(row[12]);
    // Rekod separa (ada murid tidak_terlibat) atau Kelas Tambahan tidak layak dijadikan Kehadiran Sekolah
    if (tidakTerlibatList.length > 0) continue;
    if (typeof isKehadiranKelasTambahan_ === 'function' && isKehadiranKelasTambahan_(row[15])) continue;
    const muktamadObj = parseKehadiranMuktamadJson_(row[14]);
    const muktamadEmail = muktamadObj.emel;
    const tarikhMuktamad = muktamadObj.tarikh;

    const dateKey = tarikhPdp;
    if (!latestByDateAndClass[dateKey]) latestByDateAndClass[dateKey] = {};
    const prev = latestByDateAndClass[dateKey][kelasKey];
    const cand = {
      kelas,
      hadir: hadirCount,
      th: thCount,
      latestLaporanTs: tarikhLaporan,
      tarikh_laporan: tarikhLaporan,
      hasTidakTerlibat: false,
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
  let classKeys = Object.keys(classSet);
  if (classKeys.length === 0) {
    classSet = classesInRecords;
    classKeys = Object.keys(classSet);
  }
  const sortedClasses = classKeys.map(ck => classSet[ck]).sort(naturalSort);

  // 3. Tentukan sama ada hari ini ialah hari persekolahan berdasarkan KalendarCuti sesi
  let weeks = [];
  try {
    weeks = processCalendarWeeks(false, true, targetSesi) || [];
  } catch (wErr) {
    weeks = [];
  }

  let isSchoolDayToday = false;
  for (let wi = 0; wi < weeks.length; wi++) {
    const wDays = weeks[wi].days || weeks[wi].daysInWeek || [];
    for (let di = 0; di < wDays.length; di++) {
      if (String(wDays[di].date || '').trim() === todayYmd) {
        isSchoolDayToday = true;
        break;
      }
    }
    if (isSchoolDayToday) break;
  }

  const roundPct = (h, tot) => (tot > 0 ? Math.round((h / tot) * 1000) / 10 : null);

  // 4A. Mod HARI PERSEKOLAHAN: papar H & TH laporan terakhir hari semasa bagi semua kelas
  if (isSchoolDayToday) {
    const todayMap = latestByDateAndClass[todayYmd] || {};
    let totH = 0;
    let totTH = 0;
    let recordedClasses = 0;

    const rowsToday = sortedClasses.map(kelasName => {
      const rec = todayMap[kelasName.toUpperCase()];
      if (rec) {
        const total = rec.hadir + rec.th;
        totH += rec.hadir;
        totTH += rec.th;
        recordedClasses++;
        return {
          kelas: kelasName,
          hasData: true,
          hadir: rec.hadir,
          th: rec.th,
          total,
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

    const grandTot = totH + totTH;
    return {
      sesi: targetSesi,
      isArchived: isSessionArchived_(targetSesi),
      mode: 'TODAY',
      isSchoolDay: true,
      todayYmd,
      dateLabel: toDayMonth(todayYmd),
      weekValue: '',
      weekLabel: '',
      weekRange: '',
      isFallbackWeek: false,
      totalClasses: sortedClasses.length,
      recordedClasses,
      totH,
      totTH,
      avgPct: roundPct(totH, grandTot),
      rows: rowsToday,
    };
  }

  // 4B. Mod BUKAN HARI PERSEKOLAHAN: minggu kalendar terkini yang telah berlangsung (fallback minggu terakhir berekod)
  const weekHasData = wObj => {
    const days = wObj?.days || wObj?.daysInWeek || [];
    for (let j = 0; j < days.length; j++) {
      const dy = String(days[j].date || '').trim();
      if (dy && datesWithData[dy]) return true;
    }
    return false;
  };

  let latestStartedIdx = -1;
  for (let idx = 0; idx < weeks.length; idx++) {
    const startYmd = String(weeks[idx].startDate || '').trim();
    if (startYmd && startYmd <= todayYmd) {
      latestStartedIdx = idx;
    }
  }

  let chosenWeekIdx = -1;
  let isFallbackWeek = false;
  if (latestStartedIdx >= 0 && weekHasData(weeks[latestStartedIdx])) {
    chosenWeekIdx = latestStartedIdx;
  } else {
    for (let b = latestStartedIdx >= 0 ? latestStartedIdx - 1 : weeks.length - 1; b >= 0; b--) {
      if (weekHasData(weeks[b])) {
        chosenWeekIdx = b;
        isFallbackWeek = latestStartedIdx >= 0 && b !== latestStartedIdx;
        break;
      }
    }
    if (chosenWeekIdx === -1 && latestStartedIdx >= 0) {
      chosenWeekIdx = latestStartedIdx;
    } else if (chosenWeekIdx === -1 && weeks.length > 0) {
      for (let f = weeks.length - 1; f >= 0; f--) {
        if (weekHasData(weeks[f])) {
          chosenWeekIdx = f;
          isFallbackWeek = true;
          break;
        }
      }
      if (chosenWeekIdx === -1) chosenWeekIdx = 0;
    }
  }

  let targetDates = [];
  let weekValue = '';
  let weekLabel = '';
  let weekRange = '';

  if (chosenWeekIdx >= 0 && weeks[chosenWeekIdx]) {
    const cw = weeks[chosenWeekIdx];
    weekValue = String(cw.value || '');
    const rawNum = weekValue.replace(/^week-/i, '');
    weekLabel = rawNum ? `M${rawNum}` : String(cw.label || '').split(':')[0] || 'Minggu';
    weekRange =
      cw.startDate && cw.endDate ?
        cw.startDate === cw.endDate ?
          toDayMonth(cw.startDate)
        : `${toDayMonth(cw.startDate)}–${toDayMonth(cw.endDate)}`
      : '';
    const cwDays = cw.days || cw.daysInWeek || [];
    for (let dIdx = 0; dIdx < cwDays.length; dIdx++) {
      const dStr = String(cwDays[dIdx].date || '').trim();
      if (dStr) targetDates.push(dStr);
    }
  } else if (maxRecordedDateYmd) {
    // Fallback sekiranya KalendarCuti belum lengkap
    targetDates = Object.keys(datesWithData).sort().slice(-5);
    weekLabel = 'Terkini';
    weekRange =
      targetDates.length > 1 ?
        `${toDayMonth(targetDates[0])}–${toDayMonth(targetDates[targetDates.length - 1])}`
      : toDayMonth(maxRecordedDateYmd);
    isFallbackWeek = true;
  }

  let wTotH = 0;
  let wTotTH = 0;
  let wRecordedClasses = 0;

  const rowsWeekly = sortedClasses.map(kelasName => {
    const ck = kelasName.toUpperCase();
    let cH = 0;
    let cTH = 0;
    let daysRecorded = 0;
    for (let ti = 0; ti < targetDates.length; ti++) {
      const dayMap = latestByDateAndClass[targetDates[ti]];
      if (dayMap && dayMap[ck]) {
        cH += dayMap[ck].hadir;
        cTH += dayMap[ck].th;
        daysRecorded++;
      }
    }
    if (daysRecorded > 0) {
      const cTot = cH + cTH;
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
        daysRecorded,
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

  const wGrandTot = wTotH + wTotTH;
  return {
    sesi: targetSesi,
    isArchived: isSessionArchived_(targetSesi),
    mode: 'WEEKLY',
    isSchoolDay: false,
    todayYmd,
    dateLabel: toDayMonth(todayYmd),
    weekValue,
    weekLabel,
    weekRange,
    isFallbackWeek,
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
    return String(CacheService.getScriptCache().get(`JAD_KEHAD_VER_${String(sesi || '').trim()}`) || '1');
  } catch (e) {
    return '1';
  }
}

function invalidateJadualKehadiranCache_(sesi) {
  try {
    const targetSesi = String(sesi || '').trim();
    if (!targetSesi) return;
    CacheService.getScriptCache().put(`JAD_KEHAD_VER_${targetSesi}`, String(Date.now()), 21600);
  } catch (e) {}
}

function getJadualKehadiranCacheKey_(sesi, kelas, viewMode, targetKey) {
  const safeSesi = String(sesi || '').trim() || 'DEFAULT';
  const ver = getJadualKehadiranCacheVer_(safeSesi);
  const rawSig = `${String(kelas || '')
    .trim()
    .toUpperCase()}|${String(viewMode || 'MINGGU').toUpperCase()}|${String(targetKey || '')}`;
  const digestBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, rawSig, Utilities.Charset.UTF_8);
  const hex = digestBytes
    .map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
  return `JAD_KEHAD_V1_${safeSesi}_${ver}_${hex}`;
}

function apiGetJadualKehadiranKelas(payloadJson, sesi) {
  try {
    requireActiveKehadiranUser_();
    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const targetSesi = getActiveSesiForUser_(sesi || p.sesi);
    const kelas = String(p.kelas || '')
      .replace(/\s+/g, ' ')
      .trim();
    const viewMode =
      (
        String(p.viewMode || 'MINGGU')
          .trim()
          .toUpperCase() === 'HARIAN'
      ) ?
        'HARIAN'
      : 'MINGGU';
    const weekValue = String(p.weekValue || '').trim();
    const dateYmd = String(p.dateYmd || '').trim();
    if (!kelas) {
      return { success: false, message: 'Sila pilih kelas terlebih dahulu.' };
    }

    const targetKey = viewMode === 'HARIAN' ? dateYmd : weekValue;
    const cacheKey = getJadualKehadiranCacheKey_(targetSesi, kelas, viewMode, targetKey);
    const cache = CacheService.getScriptCache();

    try {
      const cachedRaw = cache.get(cacheKey);
      if (cachedRaw) {
        const cachedObj = JSON.parse(cachedRaw);
        if (cachedObj && typeof cachedObj === 'object') {
          return { success: true, data: cachedObj, fromCache: true };
        }
      }
    } catch (cErr) {}

    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'KEHADIRAN_GET_JADUAL_KELAS',
        payload: {
          sesi: targetSesi,
          kelas,
          viewMode,
          weekValue,
          dateYmd,
        },
      }),
    );

    if (relayRes?.success && relayRes.data) {
      try {
        const serialized = JSON.stringify(relayRes.data);
        if (serialized.length < 95000) {
          cache.put(cacheKey, serialized, 120);
        } else {
          cache.remove(cacheKey);
        }
      } catch (putErr) {}
      return { success: true, data: relayRes.data, fromCache: false };
    }

    return {
      success: false,
      message: relayRes?.error || 'Gagal memuatkan jadual kehadiran kelas.',
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
    };
  }
}

function getJadualKehadiranKelasAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif || actorUser.ia_pelawat) {
    throw new Error('Akses ditolak.');
  }
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  let kelasReq = String(p.kelas || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!kelasReq) {
    throw new Error('Nama kelas diperlukan.');
  }
  const kelasUpper = kelasReq.toUpperCase();
  const viewMode =
    (
      String(p.viewMode || 'MINGGU')
        .trim()
        .toUpperCase() === 'HARIAN'
    ) ?
      'HARIAN'
    : 'MINGGU';
  const weekValueReq = String(p.weekValue || '').trim();
  const dateYmdReq = String(p.dateYmd || '').trim();

  const normEntry = raw =>
    String(raw || '')
      .replace(/\s+/g, ' ')
      .trim();
  const normCompKey = raw => normEntry(raw).toUpperCase();
  const extractMykadKey = rawVal => {
    const parts = splitStudentEntryNameAndMykad_(normEntry(rawVal));
    return String(parts.mykad || '')
      .replace(/\s+/g, '')
      .trim()
      .toUpperCase();
  };
  const toDayMonth = ymd => {
    const pts = String(ymd || '').split('-');
    return pts.length === 3 ? `${pts[2]}/${pts[1]}` : String(ymd || '');
  };
  const toFullDisplayDate = ymd => {
    const pts = String(ymd || '').split('-');
    return pts.length === 3 ? `${pts[2]}/${pts[1]}/${pts[0]}` : String(ymd || '');
  };
  const roundPct = (h, tot) => (tot > 0 ? Math.round((h / tot) * 1000) / 10 : null);
  const dayNamesMY = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
  const getDayNameFromYmd = ymd => {
    const pts = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!pts) return '';
    const dt = new Date(Date.UTC(parseInt(pts[1], 10), parseInt(pts[2], 10) - 1, parseInt(pts[3], 10), 12, 0, 0));
    return Number.isNaN(dt.getTime()) ? '' : dayNamesMY[dt.getUTCDay()] || '';
  };

  // 1. Peta nama guru daripada SenaraiGuru
  const teacherNameByEmail = {};
  try {
    const shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      const gRows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
      for (let g = 0; g < gRows.length; g++) {
        const em = String(gRows[g][0] || '')
          .trim()
          .toLowerCase();
        const nm = String(gRows[g][1] || '').trim();
        if (em) teacherNameByEmail[em] = nm || em;
      }
    }
  } catch (gErr) {}

  // 2. Ambil senarai murid aktif semasa daripada KelasMurid untuk kelas ini
  const activeEntries = [];
  const activeCompSet = {};
  const activeMykadSet = {};
  let guruKelas = '';
  try {
    const shKM = getSheetKelasMurid(targetSesi, { readOnly: true });
    if (shKM && shKM.getLastRow() > 1) {
      const kmRows = shKM.getDataRange().getValues();
      for (let k = 1; k < kmRows.length; k++) {
        const kName = String(kmRows[k][1] || '')
          .replace(/\s+/g, ' ')
          .trim();
        if (kName.toUpperCase() === kelasUpper) {
          kelasReq = kName;
          guruKelas = String(kmRows[k][2] || '').trim();
          const list = parseKehadiranPipeList_(kmRows[k][3]);
          for (let li = 0; li < list.length; li++) {
            const val = normEntry(list[li]);
            if (!val) continue;
            const ck = normCompKey(val);
            if (!activeCompSet[ck]) {
              activeCompSet[ck] = true;
              const mk = extractMykadKey(val);
              if (mk) activeMykadSet[mk] = true;
              activeEntries.push(val);
            }
          }
          break;
        }
      }
    }
  } catch (kmErr) {
    Logger.log(`getJadualKehadiranKelasAsOwner_ amaran KelasMurid: ${kmErr.toString()}`);
  }

  // 3. Baca semua rekod KehadiranMurid bagi kelas ini sahaja
  const shKehad = getContainerSheetKehadiran(targetSesi);
  const rawRows = shKehad && shKehad.getLastRow() > 1 ? shKehad.getDataRange().getValues() : [];
  const classRecords = [];
  const dateCountMap = {};

  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    const rowKelas = String(row[7] || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (rowKelas.toUpperCase() !== kelasUpper) continue;

    const tarikhPdp = normalizeRphDateToYMD_(row[3]);
    if (!tarikhPdp) continue;
    const masa = String(row[4] || '').trim();
    const tarikhLaporan = formatKehadiranTimestamp_(row[5]);
    const mp = String(row[6] || '').trim();
    const rowEmail = String(row[2] || '')
      .trim()
      .toLowerCase();
    const hadirArr = parseKehadiranPipeList_(row[8]).map(normEntry).filter(Boolean);
    const thArr = parseKehadiranPipeList_(row[9]).map(normEntry).filter(Boolean);
    const tidakTerlibatArr = parseKehadiranPipeList_(row[12]).map(normEntry).filter(Boolean);
    const hasTidakTerlibat = tidakTerlibatArr.length > 0;
    const ktObj =
      typeof parseKehadiranKelasTambahanJson_ === 'function' ?
        parseKehadiranKelasTambahanJson_(row[15])
      : { isKelasTambahan: false, jenis: '', tajuk: '' };
    const isKelasTambahan = ktObj.isKelasTambahan;
    const isGanti = !isKelasTambahan && mp.replace(/\s+/g, ' ').trim().toLowerCase() === 'jadual ganti';
    const muktamadObj = parseKehadiranMuktamadJson_(row[14]);
    const muktamadEmail = isKelasTambahan ? '' : muktamadObj.emel;
    const tarikhMuktamad = isKelasTambahan ? '' : muktamadObj.tarikh;

    dateCountMap[tarikhPdp] = (dateCountMap[tarikhPdp] || 0) + 1;
    classRecords.push({
      id,
      rowIdx: i,
      tarikh_pdp: tarikhPdp,
      masa,
      tarikh_laporan: tarikhLaporan,
      mata_pelajaran: mp || '-',
      isGanti,
      isKelasTambahan,
      is_kelas_tambahan: isKelasTambahan,
      tajukSesi: ktObj.tajuk,
      nama_guru: teacherNameByEmail[rowEmail] || rowEmail || '-',
      hadirList: hadirArr,
      thList: thArr,
      tidakTerlibatList: tidakTerlibatArr,
      hasTidakTerlibat,
      muktamad: hasTidakTerlibat || isKelasTambahan ? '' : muktamadEmail,
      muktamad_nama:
        !hasTidakTerlibat && !isKelasTambahan && muktamadEmail ? teacherNameByEmail[muktamadEmail] || muktamadEmail : '',
      tarikh_muktamad: hasTidakTerlibat || isKelasTambahan ? '' : tarikhMuktamad,
    });
  }

  // 4. Senarai minggu kalendar
  let weeks = [];
  try {
    weeks = processCalendarWeeks(false, true, targetSesi) || [];
  } catch (wErr) {
    weeks = [];
  }

  const columns = [];
  const columnLookups = []; // [{ hadirComp, hadirMk, thComp, thMk, ttComp, ttMk, hasRecord }]
  const studentUnionOrder = activeEntries.slice();
  const unionCompSet = {};
  const unionMykadSet = {};
  for (let ae = 0; ae < activeEntries.length; ae++) {
    unionCompSet[normCompKey(activeEntries[ae])] = true;
    const aMk = extractMykadKey(activeEntries[ae]);
    if (aMk) unionMykadSet[aMk] = true;
  }

  const registerRecordStudents = rec => {
    const combined = [...(rec.hadirList || []), ...(rec.thList || []), ...(rec.tidakTerlibatList || [])];
    for (let sIdx = 0; sIdx < combined.length; sIdx++) {
      const val = combined[sIdx];
      const ck = normCompKey(val);
      const mk = extractMykadKey(val);
      if (unionCompSet[ck] || (mk && unionMykadSet[mk])) continue;
      unionCompSet[ck] = true;
      if (mk) unionMykadSet[mk] = true;
      studentUnionOrder.push(val);
    }
  };

  const buildLookupFromRec = rec => {
    const hadirComp = {};
    const hadirMk = {};
    const thComp = {};
    const thMk = {};
    const ttComp = {};
    const ttMk = {};
    (rec.hadirList || []).forEach(v => {
      hadirComp[normCompKey(v)] = true;
      const mk = extractMykadKey(v);
      if (mk) hadirMk[mk] = true;
    });
    (rec.thList || []).forEach(v => {
      thComp[normCompKey(v)] = true;
      const mk = extractMykadKey(v);
      if (mk) thMk[mk] = true;
    });
    (rec.tidakTerlibatList || []).forEach(v => {
      ttComp[normCompKey(v)] = true;
      const mk = extractMykadKey(v);
      if (mk) ttMk[mk] = true;
    });
    return {
      hasRecord: true,
      hadirComp,
      hadirMk,
      thComp,
      thMk,
      ttComp,
      ttMk,
    };
  };

  let weekLabel = '';
  let weekRange = '';
  let resolvedWeekValue = weekValueReq;
  let resolvedDateYmd = dateYmdReq;

  if (viewMode === 'MINGGU') {
    let targetWeek = null;
    if (resolvedWeekValue) {
      targetWeek = weeks.find(w => String(w.value || '') === resolvedWeekValue) || null;
    }
    if (!targetWeek && weeks.length > 0) {
      // Pilih minggu terakhir yang mempunyai rekod bagi kelas ini; jika tiada, minggu terakhir yang telah bermula
      const latestRecDate = Object.keys(dateCountMap).sort().pop() || '';
      if (latestRecDate) {
        for (let wf = weeks.length - 1; wf >= 0; wf--) {
          const wd = weeks[wf].days || weeks[wf].daysInWeek || [];
          const found = wd.some(d => String(d.date || '') === latestRecDate);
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
      const rawNum = resolvedWeekValue.replace(/^week-/i, '');
      weekLabel = rawNum ? `M${rawNum}` : String(targetWeek.label || '').split(':')[0] || 'Minggu';
      weekRange =
        targetWeek.startDate && targetWeek.endDate ?
          targetWeek.startDate === targetWeek.endDate ?
            toFullDisplayDate(targetWeek.startDate)
          : `${toDayMonth(targetWeek.startDate)}–${toFullDisplayDate(targetWeek.endDate)}`
        : '';

      // Pilih 1 rekod Kehadiran Sekolah bagi setiap tarikh: hanya rekod TANPA tidak_terlibat & BUKAN Kelas Tambahan layak
      const selectedByDate = {};
      for (let cr = 0; cr < classRecords.length; cr++) {
        const rItem = classRecords[cr];
        if (rItem.hasTidakTerlibat || rItem.isKelasTambahan) continue;
        const prev = selectedByDate[rItem.tarikh_pdp];
        if (isBetterSchoolDayCandidate_(rItem, prev)) {
          selectedByDate[rItem.tarikh_pdp] = rItem;
        }
      }

      const daysList = targetWeek.days || targetWeek.daysInWeek || [];
      for (let di = 0; di < daysList.length; di++) {
        const dayObj = daysList[di];
        const dYmd = String(dayObj.date || '').trim();
        if (!dYmd) continue;
        const dayName = String(dayObj.name || getDayNameFromYmd(dYmd) || dYmd).trim();
        const rec = selectedByDate[dYmd] || null;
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
      const sortedDates = Object.keys(dateCountMap).sort();
      resolvedDateYmd = sortedDates.length > 0 ? sortedDates[sortedDates.length - 1] : getTodayYmdMY_();
    }
    const dayRecords = classRecords
      .filter(r => r.tarikh_pdp === resolvedDateYmd)
      .sort((a, b) => {
        const cmp = String(a.tarikh_laporan || '').localeCompare(String(b.tarikh_laporan || ''));
        if (cmp !== 0) return cmp;
        return a.rowIdx - b.rowIdx;
      });
    const winnerRec = pickSchoolDayWinnerFromList_(dayRecords);
    const winnerId = winnerRec ? winnerRec.id : '';

    for (let dr = 0; dr < dayRecords.length; dr++) {
      const dRec = dayRecords[dr];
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
        isKelasTambahan: Boolean(dRec.isKelasTambahan),
        tajukSesi: dRec.tajukSesi || '',
        masa: dRec.masa,
        tarikhLaporan: dRec.tarikh_laporan,
        namaGuru: dRec.nama_guru,
        isSelectedForSchool: dRec.id === winnerId,
        hasTidakTerlibat: Boolean(dRec.hasTidakTerlibat),
        ttCount: Array.isArray(dRec.tidakTerlibatList) ? dRec.tidakTerlibatList.length : 0,
        isMuktamadCustom: !dRec.hasTidakTerlibat && !dRec.isKelasTambahan && Boolean(dRec.muktamad),
        muktamadEmail: dRec.hasTidakTerlibat || dRec.isKelasTambahan ? '' : dRec.muktamad || '',
        muktamadNama: dRec.hasTidakTerlibat || dRec.isKelasTambahan ? '' : dRec.muktamad_nama || '',
        tarikhMuktamad: dRec.hasTidakTerlibat || dRec.isKelasTambahan ? '' : dRec.tarikh_muktamad || '',
        reportCount: dayRecords.length,
        totH: 0,
        totTH: 0,
        pct: null,
      });
    }
  }

  // 5. Bina baris murid & kira statistik setiap baris dan setiap kolum secara 100% tepat
  let grandH = 0;
  let grandTH = 0;
  let activeStudentsCount = 0;
  let historicalStudentsCount = 0;

  const rows = studentUnionOrder
    .map(entryStr => {
      const ck = normCompKey(entryStr);
      const mk = extractMykadKey(entryStr);
      const parts = splitStudentEntryNameAndMykad_(entryStr);
      const isActive = Boolean(activeCompSet[ck] || (mk && activeMykadSet[mk]));
      if (isActive) activeStudentsCount++;
      else historicalStudentsCount++;

      const statuses = {};
      let rowH = 0;
      let rowTH = 0;

      for (let ci = 0; ci < columns.length; ci++) {
        const col = columns[ci];
        const lk = columnLookups[ci];
        if (!lk.hasRecord) {
          statuses[col.key] = '';
          continue;
        }
        const isTt = Boolean((lk.ttComp && lk.ttComp[ck]) || (mk && lk.ttMk && lk.ttMk[mk]));
        const isTh = !isTt && Boolean(lk.thComp[ck] || (mk && lk.thMk[mk]));
        const isH = !isTt && !isTh && Boolean(lk.hadirComp[ck] || (mk && lk.hadirMk[mk]));
        if (isTt) {
          statuses[col.key] = 'TT';
        } else if (isTh) {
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

      const rowTot = rowH + rowTH;
      return {
        key: ck,
        displayName: entryStr, // <NAMA MYKAD>
        nama: parts.nama || entryStr,
        mykad: parts.mykad || '',
        isActive,
        statuses,
        totalH: rowH,
        totalTH: rowTH,
        pct: roundPct(rowH, rowTot),
      };
    })
    .sort((a, b) =>
      String(a.nama || a.displayName).localeCompare(String(b.nama || b.displayName), 'ms', { sensitivity: 'base' }),
    );

  for (let cf = 0; cf < columns.length; cf++) {
    const cObj = columns[cf];
    cObj.pct = roundPct(cObj.totH, cObj.totH + cObj.totTH);
  }

  const availableDates = Object.keys(dateCountMap)
    .sort()
    .reverse()
    .map(d => ({ date: d, count: dateCountMap[d], display: toFullDisplayDate(d), dayName: getDayNameFromYmd(d) }));

  const hasCustomMuktamad = columns.some(c => Boolean(c.isMuktamadCustom));
  return {
    sesi: targetSesi,
    isArchived: isSessionArchived_(targetSesi),
    canEditMuktamad: canUserEditKehadiranMuktamad_(actorUser, targetSesi),
    hasCustomMuktamad,
    kelas: kelasReq,
    guruKelas,
    viewMode,
    weekValue: resolvedWeekValue,
    weekLabel,
    weekRange,
    dateYmd: resolvedDateYmd,
    dateLabel: resolvedDateYmd ? toFullDisplayDate(resolvedDateYmd) : '',
    dayName: resolvedDateYmd ? getDayNameFromYmd(resolvedDateYmd) : '',
    columns,
    rows,
    availableDates,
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
    const auth = requireActiveKehadiranUser_();
    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const targetSesi = assertSessionWritable_(sesi || p.sesi || getActiveSesiForUser_());
    if (!canUserEditKehadiranMuktamad_(auth.userInfo, targetSesi)) {
      return {
        success: false,
        message: 'Akses ditolak. Akaun pelawat atau sesi arkib tidak dibenarkan menetapkan rekod muktamad.',
      };
    }

    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'KEHADIRAN_SET_MUKTAMAD',
        payload: {
          sesi: targetSesi,
          kelas: String(p.kelas || '')
            .replace(/\s+/g, ' ')
            .trim(),
          tarikh_pdp: normalizeRphDateToYMD_(p.tarikh_pdp),
          recordId: String(p.recordId || '').trim(),
          clear: Boolean(p.clear),
        },
      }),
    );

    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal mengemas kini penetapan muktamad kehadiran.',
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
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
  if (!canUserEditKehadiranMuktamad_(actorUser, targetSesi)) {
    throw new Error('Akses ditolak. Akaun pelawat atau sesi arkib tidak dibenarkan mengubah rekod muktamad.');
  }

  const actorEmail = String(actorUser.emel_guru || actorUser.email || '')
    .trim()
    .toLowerCase();
  if (!actorEmail) {
    throw new Error('Emel pengguna tidak sah.');
  }

  const kelasReq = String(p.kelas || '')
    .replace(/\s+/g, ' ')
    .trim();
  const tarikhPdpReq = normalizeRphDateToYMD_(p.tarikh_pdp);
  const targetRecordId = String(p.recordId || '').trim();
  const isClear = Boolean(p.clear) || !targetRecordId;

  if (!kelasReq || !tarikhPdpReq) {
    throw new Error('Kelas dan tarikh PdP diperlukan.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheetContainer = getContainerSheetKehadiran(targetSesi);
    if (!sheetContainer || sheetContainer.getLastRow() <= 1) {
      throw new Error('Tiada rekod kehadiran ditemui dalam Sheet Sesi.');
    }

    if (typeof ensureKehadiranSheetHeaders_ === 'function') {
      ensureKehadiranSheetHeaders_(
        sheetContainer,
        typeof KEHADIRAN_SESSION_SHEET_HEADERS !== 'undefined' ? KEHADIRAN_SESSION_SHEET_HEADERS : undefined,
      );
    }
    if (sheetContainer.getMaxColumns() < 16) {
      sheetContainer.insertColumnsAfter(sheetContainer.getMaxColumns(), 16 - sheetContainer.getMaxColumns());
    }

    const lastRow = sheetContainer.getLastRow();
    const allRows = sheetContainer.getRange(2, 1, lastRow - 1, 16).getValues();
    const kelasUpper = kelasReq.toUpperCase();
    const matchingEntries = [];
    let targetFound = null;

    for (let i = 0; i < allRows.length; i++) {
      const r = allRows[i];
      const rId = String(r[0] || '').trim();
      if (!rId) continue;
      const rDate = normalizeRphDateToYMD_(r[3]);
      const rKelas = String(r[7] || '')
        .replace(/\s+/g, ' ')
        .trim()
        .toUpperCase();
      if (rDate !== tarikhPdpReq || rKelas !== kelasUpper) continue;

      const hasTidakTerlibat = parseKehadiranPipeList_(r[12]).length > 0;
      const isKelasTambahan = typeof isKehadiranKelasTambahan_ === 'function' ? isKehadiranKelasTambahan_(r[15]) : false;
      const curMuktamadRaw = String(r[14] || '').trim();
      const curMuktamadObj = parseKehadiranMuktamadJson_(curMuktamadRaw);
      const entry = {
        rowIdx: i + 2,
        id: rId,
        emel_guru: String(r[2] || '')
          .trim()
          .toLowerCase(),
        tarikh_laporan: formatKehadiranTimestamp_(r[5]),
        mata_pelajaran: String(r[6] || '').trim(),
        hasTidakTerlibat,
        isKelasTambahan,
        curMuktamadJsonStr: curMuktamadRaw,
        curMuktamad: curMuktamadObj.emel,
        curTarikhMuktamad: curMuktamadObj.tarikh,
      };
      matchingEntries.push(entry);
      if (targetRecordId && rId === targetRecordId) {
        targetFound = entry;
      }
    }

    if (matchingEntries.length === 0) {
      throw new Error(`Tiada rekod kehadiran bagi kelas ${kelasReq} pada tarikh ${tarikhPdpReq}.`);
    }
    if (!isClear && !targetFound) {
      throw new Error('Rekod kehadiran yang dipilih tidak ditemui pada tarikh berkenaan.');
    }
    if (!isClear && targetFound && targetFound.hasTidakTerlibat) {
      throw new Error(
        'Rekod kehadiran yang mempunyai murid Tidak Terlibat tidak boleh ditetapkan sebagai rekod muktamad Kehadiran Sekolah.',
      );
    }
    if (!isClear && targetFound && targetFound.isKelasTambahan) {
      throw new Error(
        'Rekod kehadiran Kelas Tambahan tidak boleh ditetapkan sebagai rekod muktamad Kehadiran Sekolah.',
      );
    }

    const nowTs = getNowDateTimeMY_();
    const updates = [];
    const personalUpdatesByEmail = {};
    for (let m = 0; m < matchingEntries.length; m++) {
      const item = matchingEntries[m];
      const nextJsonStr =
        !isClear && item.id === targetRecordId ? serializeKehadiranMuktamadJson_(actorEmail, nowTs) : '';
      if (item.curMuktamadJsonStr !== nextJsonStr) {
        updates.push({ rowIndex: item.rowIdx, data: [nextJsonStr] });
        if (item.emel_guru) {
          if (!personalUpdatesByEmail[item.emel_guru]) personalUpdatesByEmail[item.emel_guru] = {};
          personalUpdatesByEmail[item.emel_guru][item.id] = nextJsonStr;
        }
      }
    }

    if (updates.length > 0) {
      writeContiguousSheetRows_(sheetContainer, updates, 1, 15);
      SpreadsheetApp.flush();
    }

    // Segerak dwi-arah automatik muktamad_json ke Sheet Peribadi guru pemilik rekod terlibat (tanpa menyekat jika gagal)
    let personalSyncedCount = 0;
    const affectedOwnerEmails = Object.keys(personalUpdatesByEmail);
    for (let oIdx = 0; oIdx < affectedOwnerEmails.length; oIdx++) {
      const ownerEmail = affectedOwnerEmails[oIdx];
      const idToJsonMap = personalUpdatesByEmail[ownerEmail];
      if (!ownerEmail || !idToJsonMap || Object.keys(idToJsonMap).length === 0) continue;
      try {
        const shPriv = getTeacherSheetKehadiran(ownerEmail, targetSesi);
        if (!shPriv || shPriv.getLastRow() <= 1) continue;
        if (typeof ensureKehadiranSheetHeaders_ === 'function') {
          ensureKehadiranSheetHeaders_(shPriv, KEHADIRAN_SHEET_HEADERS);
        }
        if (shPriv.getMaxColumns() < 15) {
          shPriv.insertColumnsAfter(shPriv.getMaxColumns(), 15 - shPriv.getMaxColumns());
        }
        const privLastRow = shPriv.getLastRow();
        const privIdCol = shPriv.getRange(2, 1, privLastRow - 1, 1).getValues();
        const privUpdates = [];
        for (let pRow = 0; pRow < privIdCol.length; pRow++) {
          const pId = String(privIdCol[pRow][0] || '').trim();
          if (pId && Object.prototype.hasOwnProperty.call(idToJsonMap, pId)) {
            privUpdates.push({ rowIndex: pRow + 2, data: [idToJsonMap[pId]] });
          }
        }
        if (privUpdates.length > 0) {
          writeContiguousSheetRows_(shPriv, privUpdates, 1, 15);
          SpreadsheetApp.flush();
          personalSyncedCount += privUpdates.length;
        }
      } catch (privErr) {
        Logger.log(`setKehadiranMuktamadAsOwner_ amaran penyegerakan peribadi (${ownerEmail}): ${privErr.toString()}`);
      }
    }

    // Dapatkan nama guru menetapkan muktamad
    let actorName = actorEmail;
    try {
      const shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
      if (shGuru && shGuru.getLastRow() > 1) {
        const gRows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
        for (let g = 0; g < gRows.length; g++) {
          if (
            String(gRows[g][0] || '')
              .trim()
              .toLowerCase() === actorEmail
          ) {
            actorName = String(gRows[g][1] || '').trim() || actorEmail;
            break;
          }
        }
      }
    } catch (gErr) {}

    // Kira pemenang akhir selepas perubahan (hanya calon tanpa tidak_terlibat)
    let winnerAfter = null;
    if (!isClear && targetFound) {
      winnerAfter = targetFound;
    } else {
      const defaultCandidates = matchingEntries.map(it => ({
        id: it.id,
        rowIdx: it.rowIdx,
        tarikh_laporan: it.tarikh_laporan,
        mata_pelajaran: it.mata_pelajaran,
        hasTidakTerlibat: it.hasTidakTerlibat,
        is_kelas_tambahan: it.isKelasTambahan,
        muktamad: '',
        tarikh_muktamad: '',
      }));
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
      personalSyncedCount,
    };
  } finally {
    lock.releaseLock();
  }
}
