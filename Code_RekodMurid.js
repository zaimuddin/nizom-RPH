// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk Modul nizom Rekod Murid (nRPH_RekodMurid.html)
 * Sumber utama data ialah Sheet Sesi (KehadiranMurid, PBD, QueueEmelLaporan)
 * dan Sheet Murid Berkongsi (KelasMurid, Murid) melalui Owner Relay.
 *
 * Akses dibenarkan kepada semua guru aktif KECUALI akaun pelawat (ia_pelawat).
 */

const REKOD_MURID_BOOTSTRAP_CACHE_PREFIX = 'RM_BOOT_V2_';
const REKOD_MURID_BOOTSTRAP_CACHE_TTL = 180; // 3 minit
const REKOD_MURID_TZ = 'Asia/Kuching';

const REKOD_MURID_NAMA_HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const REKOD_MURID_NAMA_BULAN = [
  'Januari',
  'Februari',
  'Mac',
  'April',
  'Mei',
  'Jun',
  'Julai',
  'Ogos',
  'September',
  'Oktober',
  'November',
  'Disember',
];

function requireRekodMuridUser_(actorOverride) {
  const userInfo = actorOverride || getUserInfoLightweight();
  if (!userInfo || !userInfo.authorized || !userInfo.aktif) {
    throw new Error('Akses ditolak. Hanya guru aktif dibenarkan mengakses modul nizom Rekod Murid.');
  }
  if (userInfo.ia_pelawat) {
    throw new Error('Akses ditolak. Akaun pelawat tidak dibenarkan mengakses modul nizom Rekod Murid.');
  }
  const email = String(userInfo.emel_guru || userInfo.email || Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  return { userInfo, email };
}

function rmNormalizeSpaces_(val) {
  return String(val ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function rmNormalizeMykad_(val) {
  return String(val ?? '')
    .replace(/[\s-]+/g, '')
    .trim()
    .toUpperCase();
}

function rmHashMykad_(mykad) {
  const clean = rmNormalizeMykad_(mykad);
  if (!clean) return '';
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, `nRPH_MK_${clean}`, Utilities.Charset.UTF_8);
  return bytes
    .map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}

function rmMaskMykad_(mykad) {
  const clean = rmNormalizeMykad_(mykad);
  if (!clean) return '';
  if (clean.length <= 4) return clean;
  return `••••••••${clean.slice(-4)}`;
}

function rmSplitStudentEntry_(rawEntry) {
  const clean = rmNormalizeSpaces_(rawEntry);
  if (!clean) {
    return { value: '', nama: '', mykad: '' };
  }
  if (typeof splitStudentEntryNameAndMykad_ === 'function') {
    const res = splitStudentEntryNameAndMykad_(clean);
    const maybeMk = rmNormalizeMykad_(res.mykad);
    // Pastikan token terakhir benar-benar ID/MyKad (mengandungi sekurang-kurangnya 4 digit)
    if (maybeMk && /\d{4,}/.test(maybeMk)) {
      return {
        value: clean,
        nama: rmNormalizeSpaces_(res.nama) || clean,
        mykad: maybeMk,
      };
    }
    return { value: clean, nama: clean, mykad: '' };
  }
  const idx = clean.lastIndexOf(' ');
  if (idx <= 0) {
    return { value: clean, nama: clean, mykad: '' };
  }
  const maybeId = rmNormalizeMykad_(clean.substring(idx + 1));
  if (maybeId && /\d{4,}/.test(maybeId)) {
    const maybeName = rmNormalizeSpaces_(clean.substring(0, idx));
    return { value: clean, nama: maybeName || clean, mykad: maybeId };
  }
  return { value: clean, nama: clean, mykad: '' };
}

function rmMatchesStudentEntry_(rawEntry, targetMykadHash, targetNamaUpper) {
  const parts = rmSplitStudentEntry_(rawEntry);
  if (!parts.value) return false;
  const entryMkHash = parts.mykad ? rmHashMykad_(parts.mykad) : '';
  const entryNamaUpper = rmNormalizeSpaces_(parts.nama).toUpperCase();
  const entryFullUpper = parts.value.toUpperCase();

  if (targetMykadHash && entryMkHash) {
    return entryMkHash === targetMykadHash;
  }
  if (targetNamaUpper) {
    if (entryNamaUpper === targetNamaUpper || entryFullUpper === targetNamaUpper) {
      // Elak padanan silang jika kedua-duanya ada MyKad berbeza (telah ditapis di atas)
      return true;
    }
  }
  return false;
}

function rmFormatDayNameFromYmd_(ymd) {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const dt = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10), 12, 0, 0));
  return Number.isNaN(dt.getTime()) ? '' : REKOD_MURID_NAMA_HARI[dt.getUTCDay()] || '';
}

function rmFormatTimestampMY_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return '';
    return Utilities.formatDate(val, REKOD_MURID_TZ, 'yyyy-MM-dd HH:mm:ss');
  }
  const s = String(val).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(s)) {
    return s.length >= 19 ? s.substring(0, 19) : `${s.substring(0, 16)}:00`;
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const dt = new Date(s);
    if (!Number.isNaN(dt.getTime())) {
      return Utilities.formatDate(dt, REKOD_MURID_TZ, 'yyyy-MM-dd HH:mm:ss');
    }
  }
  return s;
}

function rmBuildTeacherNameMap_() {
  const map = {};
  try {
    const shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      const rows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
      for (let i = 0; i < rows.length; i++) {
        const em = String(rows[i][0] || '')
          .trim()
          .toLowerCase();
        const nm = rmNormalizeSpaces_(rows[i][1]);
        if (em) map[em] = nm || em;
      }
    }
  } catch (err) {
    Logger.log(`rmBuildTeacherNameMap_ amaran: ${err}`);
  }
  return map;
}

function rmBuildSessionMonths_(startYmd, endYmd, targetSesi) {
  const months = [];
  const parseYm = ymd => {
    const m = String(ymd || '').match(/^(\d{4})-(\d{2})/);
    if (!m) return null;
    return { y: parseInt(m[1], 10), m: parseInt(m[2], 10) };
  };
  let start = parseYm(startYmd);
  let end = parseYm(endYmd);
  if (!start || !end) {
    const yearMatch = String(targetSesi || '').match(/(\d{4})/);
    const yr = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
    start = { y: yr, m: 1 };
    end = { y: yr, m: 12 };
  }
  let cy = start.y;
  let cm = start.m;
  let guard = 0;
  while ((cy < end.y || (cy === end.y && cm <= end.m)) && guard < 24) {
    const ym = `${cy}-${String(cm).padStart(2, '0')}`;
    months.push({
      value: ym,
      label: `${REKOD_MURID_NAMA_BULAN[cm - 1] || cm} ${cy}`,
      tahun: cy,
      bulan: cm,
    });
    cm++;
    if (cm > 12) {
      cm = 1;
      cy++;
    }
    guard++;
  }
  return months;
}

function rmParsePipeList_(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return [];
  const parts = str.split('|');
  const seen = new Set();
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const item = rmNormalizeSpaces_(parts[i]);
    if (!item) continue;
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

// ==========================================
// 1. BOOTSTRAP: KELAS, MURID, MINGGU & BULAN
// ==========================================

function getRekodMuridBootstrapAsOwner_(payload, actorUser) {
  requireRekodMuridUser_(actorUser);
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const forceRefresh = Boolean(p.forceRefresh);
  const cacheKey = `${REKOD_MURID_BOOTSTRAP_CACHE_PREFIX}${targetSesi}`;
  const scriptCache = CacheService.getScriptCache();

  if (!forceRefresh) {
    try {
      const cached = scriptCache.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch (cErr) {}
  }

  const sesiInfo = getSessionInfo(targetSesi, false) || {};
  const isArchived = isSessionArchived_(targetSesi);

  // 1. Baca senarai minggu persekolahan daripada cache sesi / KalendarCuti
  let senaraiMinggu = [];
  try {
    const rawWeeks =
      typeof getCalendarWeeksForSession_ === 'function' ?
        getCalendarWeeksForSession_(targetSesi)
      : sessionCacheGet_(
          CACHE_KEY_CALENDAR_WEEKS,
          targetSesi,
          true,
          () => generateCalendarWeeks(true, targetSesi),
          CACHE_TTL_SECONDS,
        );
    if (Array.isArray(rawWeeks)) {
      senaraiMinggu = rawWeeks.map(w => ({
        value: String(w.value || w.weekValue || ''),
        label: String(w.label || w.text || w.value || ''),
        weekNum: w.weekNum || null,
        weekStart: String(w.weekStart || w.startDate || ''),
        weekEnd: String(w.weekEnd || w.endDate || ''),
      }));
    }
  } catch (wErr) {
    Logger.log(`getRekodMuridBootstrapAsOwner_ amaran minggu: ${wErr}`);
  }

  const senaraiBulan = rmBuildSessionMonths_(
    sesiInfo.tarikh_mula_persekolahan,
    sesiInfo.tarikh_akhir_persekolahan,
    targetSesi,
  );

  // 2. Baca Sheet Murid Berkongsi (MURID-<sesi>)
  const ssMurid = getMuridSpreadsheet_(targetSesi);
  const hasMuridSheet = Boolean(ssMurid);
  const muridMetaByMkHash = {};
  const muridMetaByNama = {};
  const kelasMap = {}; // kelasUpper -> { nama_kelas, nama_guru_kelas, aktifList, tidakAktifList }
  const semuaTidakAktif = [];

  const ensureKelasBucket = (namaKelas, guruKelas) => {
    const clean = rmNormalizeSpaces_(namaKelas);
    if (!clean) return null;
    const key = clean.toUpperCase();
    if (!kelasMap[key]) {
      kelasMap[key] = {
        nama_kelas: clean,
        nama_guru_kelas: rmNormalizeSpaces_(guruKelas),
        aktifList: [],
        tidakAktifList: [],
        seenKeys: {},
      };
    } else if (guruKelas && !kelasMap[key].nama_guru_kelas) {
      kelasMap[key].nama_guru_kelas = rmNormalizeSpaces_(guruKelas);
    }
    return kelasMap[key];
  };

  if (ssMurid) {
    // 2a. Baca Lembaran Murid (aktif & tidak aktif)
    try {
      const shMurid = ssMurid.getSheetByName('Murid');
      if (shMurid && shMurid.getLastRow() > 1) {
        const muridRows = typeof readAllMuridRows_ === 'function' ? readAllMuridRows_(shMurid, false).rows : [];
        for (let i = 0; i < muridRows.length; i++) {
          const st = muridRows[i];
          if (!st) continue;
          const nama = rmNormalizeSpaces_(st.nama_murid);
          if (!nama) continue;
          const mykadRaw = rmNormalizeMykad_(st.mykad);
          const mkHash = rmHashMykad_(mykadRaw);
          const kelas = rmNormalizeSpaces_(st.kelas);
          const aktif = Number(st.aktif) === 1;
          const emel = String(st.emel_murid || '')
            .trim()
            .toLowerCase();
          const jantina =
            typeof normalizeGenderLabel_ === 'function' ?
              normalizeGenderLabel_(st.jantina, mykadRaw)
            : rmNormalizeSpaces_(st.jantina);
          const studentKey = mkHash ? `mk:${mkHash}` : `nm:${nama.toUpperCase()}`;

          const rec = {
            kunci: studentKey,
            mykad_hash: mkHash,
            mykad: mykadRaw,
            nama,
            kelas,
            jantina,
            emel_murid: emel,
            aktif,
          };

          if (mkHash) {
            if (!muridMetaByMkHash[mkHash] || aktif) {
              muridMetaByMkHash[mkHash] = rec;
            }
          }
          const namaKey = nama.toUpperCase();
          if (!muridMetaByNama[namaKey] || aktif) {
            muridMetaByNama[namaKey] = rec;
          }

          if (!aktif) {
            semuaTidakAktif.push(rec);
            if (kelas) {
              const b = ensureKelasBucket(kelas, '');
              if (b && !b.seenKeys[`inactive:${studentKey}`]) {
                b.seenKeys[`inactive:${studentKey}`] = true;
                b.tidakAktifList.push(rec);
              }
            }
          }
        }
      }
    } catch (mErr) {
      Logger.log(`getRekodMuridBootstrapAsOwner_ amaran Murid: ${mErr}`);
    }

    // 2b. Baca Lembaran KelasMurid (sumber utama senarai kelas & murid aktif semasa)
    try {
      const shKM = ssMurid.getSheetByName('KelasMurid');
      if (shKM && shKM.getLastRow() > 1) {
        const kmValues = shKM.getDataRange().getValues();
        for (let r = 1; r < kmValues.length; r++) {
          const namaKelas = rmNormalizeSpaces_(kmValues[r][1]);
          if (!namaKelas) continue;
          const guruKelas = rmNormalizeSpaces_(kmValues[r][2]);
          const bucket = ensureKelasBucket(namaKelas, guruKelas);
          const rawList = rmParsePipeList_(kmValues[r][3]);

          for (let j = 0; j < rawList.length; j++) {
            const parts = rmSplitStudentEntry_(rawList[j]);
            if (!parts.nama) continue;
            const mkHash = rmHashMykad_(parts.mykad);
            const meta = (mkHash && muridMetaByMkHash[mkHash]) || muridMetaByNama[parts.nama.toUpperCase()] || null;
            const studentKey = mkHash ? `mk:${mkHash}` : `nm:${parts.nama.toUpperCase()}`;
            if (bucket.seenKeys[`active:${studentKey}`]) continue;
            bucket.seenKeys[`active:${studentKey}`] = true;

            const jantina =
              (meta && meta.jantina) ||
              (typeof normalizeGenderLabel_ === 'function' ? normalizeGenderLabel_('', parts.mykad) : '');

            bucket.aktifList.push({
              kunci: studentKey,
              mykad_hash: mkHash || (meta ? meta.mykad_hash : ''),
              mykad: parts.mykad || (meta ? meta.mykad : ''),
              nama: parts.nama,
              kelas: namaKelas,
              jantina,
              emel_murid: meta ? meta.emel_murid : '',
              aktif: true,
            });
          }
        }
      }
    } catch (kmErr) {
      Logger.log(`getRekodMuridBootstrapAsOwner_ amaran KelasMurid: ${kmErr}`);
    }
  }

  // Susun murid aktif & tidak aktif mengikut abjad nama
  const sortByNama = (a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'ms', { sensitivity: 'base' });

  const senaraiKelas = Object.keys(kelasMap)
    .map(k => {
      const b = kelasMap[k];
      b.aktifList.sort(sortByNama);
      // Tapis murid tidak aktif supaya tidak bertindih dengan murid aktif dalam kelas sama
      const activeKeySet = new Set(b.aktifList.map(x => x.kunci));
      const cleanInactive = b.tidakAktifList.filter(x => !activeKeySet.has(x.kunci)).sort(sortByNama);
      return {
        nama_kelas: b.nama_kelas,
        nama_guru_kelas: b.nama_guru_kelas,
        bil_aktif: b.aktifList.length,
        bil_tidak_aktif: cleanInactive.length,
        murid_aktif: b.aktifList,
        murid_tidak_aktif: cleanInactive,
      };
    })
    .sort((a, b) =>
      String(a.nama_kelas || '').localeCompare(String(b.nama_kelas || ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      }),
    );

  // Deduplikasi senarai global murid tidak aktif (kecualikan yang kini aktif di mana-mana kelas)
  const globalActiveKeys = new Set();
  senaraiKelas.forEach(k => k.murid_aktif.forEach(m => globalActiveKeys.add(m.kunci)));
  const seenInactiveGlobal = new Set();
  const muridTidakAktifGlobal = [];
  for (let i = 0; i < semuaTidakAktif.length; i++) {
    const st = semuaTidakAktif[i];
    if (globalActiveKeys.has(st.kunci) || seenInactiveGlobal.has(st.kunci)) continue;
    seenInactiveGlobal.add(st.kunci);
    muridTidakAktifGlobal.push(st);
  }
  muridTidakAktifGlobal.sort(sortByNama);

  const result = {
    sesi: targetSesi,
    isArchived,
    hasMuridSheet,
    tarikh_mula_persekolahan: String(sesiInfo.tarikh_mula_persekolahan || ''),
    tarikh_akhir_persekolahan: String(sesiInfo.tarikh_akhir_persekolahan || ''),
    hari_cuti_minggu: String(sesiInfo.hari_cuti_minggu || ''),
    senaraiKelas,
    muridTidakAktifGlobal,
    senaraiMinggu,
    senaraiBulan,
    fetchedAt: rmFormatTimestampMY_(new Date()),
  };

  try {
    const serialized = JSON.stringify(result);
    if (serialized.length < 90000) {
      scriptCache.put(cacheKey, serialized, REKOD_MURID_BOOTSTRAP_CACHE_TTL);
    }
  } catch (putErr) {}

  return result;
}

function apiGetRekodMuridBootstrap(sesi, forceRefresh) {
  try {
    requireRekodMuridUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'REKOD_MURID_GET_BOOTSTRAP',
        payload: { sesi: targetSesi, forceRefresh: Boolean(forceRefresh) },
      }),
    );
    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal memuatkan data asas Rekod Murid.',
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}

// ==========================================
// 2. TAB 1 & TAB 2: KEHADIRAN SEKOLAH & PDP
// ==========================================

function getRekodMuridKehadiranAsOwner_(payload, actorUser) {
  requireRekodMuridUser_(actorUser);
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const targetMykadHash = String(p.mykad_hash || '')
    .trim()
    .toLowerCase();
  const targetNamaUpper = rmNormalizeSpaces_(p.nama_murid).toUpperCase();
  if (!targetMykadHash && !targetNamaUpper) {
    return { sesi: targetSesi, kehadiranSekolah: [], kehadiranPdp: [] };
  }

  const ssSesi = getSessionSpreadsheet_(targetSesi);
  const shKehad = ssSesi.getSheetByName('KehadiranMurid');
  if (!shKehad || shKehad.getLastRow() <= 1) {
    return { sesi: targetSesi, kehadiranSekolah: [], kehadiranPdp: [], fetchedAt: rmFormatTimestampMY_(new Date()) };
  }

  const teacherNameMap = rmBuildTeacherNameMap_();
  const lastRow = shKehad.getLastRow();
  const numCols = Math.min(Math.max(shKehad.getLastColumn(), 13), 16);
  const values = shKehad.getRange(2, 1, lastRow - 1, numCols).getValues();

  // Langkah 1: Imbas semua baris untuk dapatkan slot PdP murid + kumpul calon muktamad bagi tarikh-kelas terlibat
  const studentMatchedRows = [];
  const relevantDateClassKeys = new Set();

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    const tarikhPdp = normalizeRphDateToYMD_(row[3]);
    if (!tarikhPdp) continue;
    const kelas = rmNormalizeSpaces_(row[7]);
    const hadirList = rmParsePipeList_(row[8]);
    const thList = rmParsePipeList_(row[9]);

    let status = '';
    for (let t = 0; t < thList.length; t++) {
      if (rmMatchesStudentEntry_(thList[t], targetMykadHash, targetNamaUpper)) {
        status = 'TH';
        break;
      }
    }
    if (!status) {
      for (let h = 0; h < hadirList.length; h++) {
        if (rmMatchesStudentEntry_(hadirList[h], targetMykadHash, targetNamaUpper)) {
          status = 'H';
          break;
        }
      }
    }
    if (!status) continue;

    const emelGuru = String(row[2] || '')
      .trim()
      .toLowerCase();
    const masa = rmNormalizeSpaces_(row[4]);
    const tarikhLaporan = rmFormatTimestampMY_(row[5]);
    const mp = rmNormalizeSpaces_(row[6]);
    const hasTidakTerlibat = numCols >= 13 && String(row[12] || '').trim() !== '';
    const ktObj =
      numCols >= 16 && typeof parseKehadiranKelasTambahanJson_ === 'function' ?
        parseKehadiranKelasTambahanJson_(row[15])
      : { isKelasTambahan: false, jenis: '', tajuk: '' };
    const isKelasTambahan = ktObj.isKelasTambahan;
    const muktamadObj =
      numCols >= 15 && !isKelasTambahan && typeof parseKehadiranMuktamadJson_ === 'function' ?
        parseKehadiranMuktamadJson_(row[14])
      : { emel: '', tarikh: '' };
    const muktamadEmail = muktamadObj.emel;
    const tarikhMuktamad = muktamadObj.tarikh ? rmFormatTimestampMY_(muktamadObj.tarikh) : '';

    const dcKey = `${tarikhPdp}|${kelas.toUpperCase()}`;
    if (!hasTidakTerlibat && !isKelasTambahan) {
      relevantDateClassKeys.add(dcKey);
    }

    studentMatchedRows.push({
      rowIdx: i + 2,
      id,
      tarikh_pdp: tarikhPdp,
      hari: rmFormatDayNameFromYmd_(tarikhPdp),
      masa,
      tarikh_laporan: tarikhLaporan,
      mata_pelajaran: mp,
      emel_guru: emelGuru,
      guru_nama: teacherNameMap[emelGuru] || emelGuru || '-',
      kelas,
      status,
      has_tidak_terlibat: hasTidakTerlibat,
      is_kelas_tambahan: isKelasTambahan,
      tajuk_sesi: ktObj.tajuk || '',
      muktamad: muktamadEmail,
      muktamad_nama: muktamadEmail ? teacherNameMap[muktamadEmail] || muktamadEmail : '',
      tarikh_muktamad: tarikhMuktamad,
      dcKey,
    });
  }

  // Langkah 2: Kumpul SEMUA rekod kelas yang LAYAK (tiada tidak_terlibat & bukan Kelas Tambahan) bagi setiap (tarikh_pdp, kelas) terlibat
  // supaya penentuan muktamad 100% selaras dengan pickSchoolDayWinnerFromList_ (Code_Kehadiran.js)
  const candidatesByDateClass = {};
  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;
    const tarikhPdp = normalizeRphDateToYMD_(row[3]);
    if (!tarikhPdp) continue;
    const hasTidakTerlibat = numCols >= 13 && String(row[12] || '').trim() !== '';
    if (hasTidakTerlibat) continue;
    const isKtRow =
      numCols >= 16 && typeof isKehadiranKelasTambahan_ === 'function' ? isKehadiranKelasTambahan_(row[15]) : false;
    if (isKtRow) continue;
    const kelas = rmNormalizeSpaces_(row[7]);
    const dcKey = `${tarikhPdp}|${kelas.toUpperCase()}`;
    if (!relevantDateClassKeys.has(dcKey)) continue;

    if (!candidatesByDateClass[dcKey]) candidatesByDateClass[dcKey] = [];
    const candMuktamadObj =
      numCols >= 15 && typeof parseKehadiranMuktamadJson_ === 'function' ?
        parseKehadiranMuktamadJson_(row[14])
      : { emel: '', tarikh: '' };
    candidatesByDateClass[dcKey].push({
      rowIdx: i + 2,
      id,
      tarikh_pdp: tarikhPdp,
      kelas,
      mata_pelajaran: rmNormalizeSpaces_(row[6]),
      tarikh_laporan: rmFormatTimestampMY_(row[5]),
      hasTidakTerlibat: false,
      muktamad: candMuktamadObj.emel,
      tarikh_muktamad: candMuktamadObj.tarikh ? rmFormatTimestampMY_(candMuktamadObj.tarikh) : '',
    });
  }

  // Petakan rekod murid mengikut ID untuk akses pantas
  const studentRowById = {};
  for (let i = 0; i < studentMatchedRows.length; i++) {
    studentRowById[studentMatchedRows[i].id] = studentMatchedRows[i];
  }

  // Langkah 3: Bina senarai Kehadiran Sekolah (1 rekod muktamad sehari; jika murid ada rekod di 2 kelas berbeza
  // pada hari sama, utamakan yang dipilih muktamad atau laporan terkini)
  const schoolDayByDate = {};
  const pickWinner =
    typeof pickSchoolDayWinnerFromList_ === 'function' ? pickSchoolDayWinnerFromList_ : list => list[list.length - 1];

  Object.keys(candidatesByDateClass).forEach(dcKey => {
    const candList = candidatesByDateClass[dcKey];
    const winner = pickWinner(candList);
    if (!winner) return;
    // Semak sama ada murid wujud dalam rekod pemenang muktamad; jika tidak (kes tepi), cari pemenang dalam kalangan rekod murid
    let matchedRec = studentRowById[winner.id] || null;
    let isWinnerRecord = Boolean(matchedRec);
    if (!matchedRec) {
      const studentCands = studentMatchedRows.filter(
        r => r.dcKey === dcKey && !r.has_tidak_terlibat && !r.is_kelas_tambahan,
      );
      if (studentCands.length > 0) {
        matchedRec = pickWinner(studentCands);
      }
    }
    if (!matchedRec) return;

    const entry = {
      id: matchedRec.id,
      rowIdx: matchedRec.rowIdx,
      tarikh_pdp: matchedRec.tarikh_pdp,
      hari: matchedRec.hari,
      kelas: matchedRec.kelas,
      status: matchedRec.status,
      kaedah_muktamad: isWinnerRecord && Boolean(matchedRec.muktamad) ? 'Manual' : 'Auto',
      muktamad: matchedRec.muktamad,
      muktamad_nama: matchedRec.muktamad_nama,
      tarikh_muktamad: matchedRec.tarikh_muktamad,
      tarikh_laporan: matchedRec.tarikh_laporan,
      mata_pelajaran_sumber: matchedRec.mata_pelajaran,
    };

    const existing = schoolDayByDate[entry.tarikh_pdp];
    if (!existing) {
      schoolDayByDate[entry.tarikh_pdp] = entry;
    } else if (typeof isBetterSchoolDayCandidate_ === 'function' && isBetterSchoolDayCandidate_(entry, existing)) {
      schoolDayByDate[entry.tarikh_pdp] = entry;
    }
  });

  const kehadiranSekolah = Object.keys(schoolDayByDate)
    .map(d => {
      const { rowIdx, ...clean } = schoolDayByDate[d];
      return clean;
    })
    .sort((a, b) => String(b.tarikh_pdp || '').localeCompare(String(a.tarikh_pdp || '')));

  // Peta status kehadiran sekolah mengikut tarikh untuk pengesanan anomali ponteng slot PdP
  const schoolStatusByDate = {};
  for (let i = 0; i < kehadiranSekolah.length; i++) {
    schoolStatusByDate[kehadiranSekolah[i].tarikh_pdp] = kehadiranSekolah[i].status;
  }

  const kehadiranPdp = studentMatchedRows
    .map(r => {
      const statusSekolahHari = schoolStatusByDate[r.tarikh_pdp] || '';
      const isAnomali = !r.is_kelas_tambahan && r.status === 'TH' && statusSekolahHari === 'H';
      return {
        id: r.id,
        tarikh_pdp: r.tarikh_pdp,
        hari: r.hari,
        mata_pelajaran: r.mata_pelajaran,
        masa: r.masa,
        guru_nama: r.guru_nama,
        emel_guru: r.emel_guru,
        kelas: r.kelas,
        status: r.status,
        status_sekolah: statusSekolahHari,
        is_anomali: isAnomali,
        is_kelas_tambahan: Boolean(r.is_kelas_tambahan),
        tajuk_sesi: r.tajuk_sesi || '',
        tarikh_laporan: r.tarikh_laporan,
      };
    })
    .sort((a, b) => {
      const dCmp = String(b.tarikh_pdp || '').localeCompare(String(a.tarikh_pdp || ''));
      if (dCmp !== 0) return dCmp;
      return String(a.masa || '').localeCompare(String(b.masa || ''), undefined, { numeric: true });
    });

  return {
    sesi: targetSesi,
    kehadiranSekolah,
    kehadiranPdp,
    fetchedAt: rmFormatTimestampMY_(new Date()),
  };
}

function apiGetRekodMuridKehadiran(payloadJson, sesi) {
  try {
    requireRekodMuridUser_();
    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const targetSesi = getActiveSesiForUser_(sesi || p.sesi);
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'REKOD_MURID_GET_KEHADIRAN',
        payload: {
          sesi: targetSesi,
          mykad_hash: String(p.mykad_hash || '').trim(),
          nama_murid: rmNormalizeSpaces_(p.nama_murid),
        },
      }),
    );
    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal memuatkan rekod kehadiran murid.',
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}

// ==========================================
// 3. TAB 3: PENTAKSIRAN BILIK DARJAH (PBD)
// ==========================================

function getRekodMuridPbdAsOwner_(payload, actorUser) {
  requireRekodMuridUser_(actorUser);
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const targetMykadHash = String(p.mykad_hash || '')
    .trim()
    .toLowerCase();
  const targetNamaUpper = rmNormalizeSpaces_(p.nama_murid).toUpperCase();
  if (!targetMykadHash && !targetNamaUpper) {
    return { sesi: targetSesi, rekodPbd: [] };
  }

  const ssSesi = getSessionSpreadsheet_(targetSesi);
  const shPbd = ssSesi.getSheetByName('PBD');
  if (!shPbd || shPbd.getLastRow() <= 1) {
    return { sesi: targetSesi, rekodPbd: [], fetchedAt: rmFormatTimestampMY_(new Date()) };
  }

  const teacherNameMap = rmBuildTeacherNameMap_();
  const lastRow = shPbd.getLastRow();
  const numCols = Math.min(Math.max(shPbd.getLastColumn(), 13), 14);
  const values = shPbd.getRange(2, 1, lastRow - 1, numCols).getValues();

  const rekodPbd = [];
  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const id = String(row[0] || '').trim();
    if (!id) continue;

    // Semak TP1..TP6 (indeks 6..11) dan TD (indeks 12)
    let matchedTp = '';
    let matchedTpNum = 0;
    for (let tpIdx = 0; tpIdx < 6; tpIdx++) {
      const list = rmParsePipeList_(row[6 + tpIdx]);
      for (let m = 0; m < list.length; m++) {
        if (rmMatchesStudentEntry_(list[m], targetMykadHash, targetNamaUpper)) {
          matchedTp = `TP${tpIdx + 1}`;
          matchedTpNum = tpIdx + 1;
          break;
        }
      }
      if (matchedTp) break;
    }

    if (!matchedTp && numCols >= 13) {
      const tdList = rmParsePipeList_(row[12]);
      for (let m = 0; m < tdList.length; m++) {
        if (rmMatchesStudentEntry_(tdList[m], targetMykadHash, targetNamaUpper)) {
          matchedTp = 'TD';
          matchedTpNum = 0;
          break;
        }
      }
    }

    if (!matchedTp) continue;

    const tarikh = normalizeRphDateToYMD_(row[2]);
    const emelGuru = String(row[1] || '')
      .trim()
      .toLowerCase();
    const mp = rmNormalizeSpaces_(row[3]);
    const kelas = rmNormalizeSpaces_(row[4]);

    let sprText = 'Tidak Ditaksir';
    if (matchedTp !== 'TD') {
      const sprItems = typeof parseStandardPrestasiField_ === 'function' ? parseStandardPrestasiField_(row[5]) : [];
      const matchingItems = sprItems.filter(it => Number(it.tp) === matchedTpNum);
      if (matchingItems.length > 0) {
        sprText = matchingItems
          .map(it => String(it.text || '').trim())
          .filter(Boolean)
          .join(' • ');
      } else {
        const rawSpr = rmNormalizeSpaces_(row[5]);
        sprText = rawSpr && !rawSpr.startsWith('[') ? rawSpr : '-';
      }
    }

    rekodPbd.push({
      id,
      tarikh,
      hari: rmFormatDayNameFromYmd_(tarikh),
      mata_pelajaran: mp,
      tp: matchedTp,
      tp_num: matchedTpNum,
      standard_prestasi: sprText,
      guru_nama: teacherNameMap[emelGuru] || emelGuru || '-',
      emel_guru: emelGuru,
      kelas,
      id_rph: numCols >= 14 ? String(row[13] || '').trim() : '',
    });
  }

  rekodPbd.sort((a, b) => {
    const dCmp = String(b.tarikh || '').localeCompare(String(a.tarikh || ''));
    if (dCmp !== 0) return dCmp;
    return String(a.mata_pelajaran || '').localeCompare(String(b.mata_pelajaran || ''), 'ms');
  });

  return {
    sesi: targetSesi,
    rekodPbd,
    fetchedAt: rmFormatTimestampMY_(new Date()),
  };
}

function apiGetRekodMuridPbd(payloadJson, sesi) {
  try {
    requireRekodMuridUser_();
    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const targetSesi = getActiveSesiForUser_(sesi || p.sesi);
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'REKOD_MURID_GET_PBD',
        payload: {
          sesi: targetSesi,
          mykad_hash: String(p.mykad_hash || '').trim(),
          nama_murid: rmNormalizeSpaces_(p.nama_murid),
        },
      }),
    );
    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal memuatkan rekod PBD murid.',
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}

// ==========================================
// 4. TAB 4: PELAPORAN (QueueEmelLaporan) & PRATONTON
// ==========================================

function getRekodMuridPelaporanAsOwner_(payload, actorUser) {
  requireRekodMuridUser_(actorUser);
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const targetMykadHash = String(p.mykad_hash || '')
    .trim()
    .toLowerCase();
  const targetNamaUpper = rmNormalizeSpaces_(p.nama_murid).toUpperCase();
  if (!targetMykadHash && !targetNamaUpper) {
    return { sesi: targetSesi, rekodPelaporan: [] };
  }

  const ssSesi = getSessionSpreadsheet_(targetSesi);
  const shQueue = ssSesi.getSheetByName('QueueEmelLaporan');
  if (!shQueue || shQueue.getLastRow() <= 1) {
    return { sesi: targetSesi, rekodPelaporan: [], fetchedAt: rmFormatTimestampMY_(new Date()) };
  }

  const lastRow = shQueue.getLastRow();
  // Baca lajur A-N sahaja (skip html_body pada lajur O untuk kepantasan)
  const values = shQueue.getRange(2, 1, lastRow - 1, 14).getValues();
  const rekodPelaporan = [];

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const idQueue = String(row[0] || '').trim();
    if (!idQueue) continue;
    const rawNamaMurid = String(row[5] || '').trim();
    if (!rmMatchesStudentEntry_(rawNamaMurid, targetMykadHash, targetNamaUpper)) continue;

    const tarikhCipta = rmFormatTimestampMY_(row[10]);
    const tarikhHantar = rmFormatTimestampMY_(row[11]);
    const tarikhRujukan = tarikhHantar || tarikhCipta;
    const tarikhYmd = tarikhRujukan ? tarikhRujukan.substring(0, 10) : '';

    rekodPelaporan.push({
      id_queue: idQueue,
      jenis_laporan: String(row[1] || '')
        .trim()
        .toUpperCase(),
      emel_pengirim_guru: String(row[2] || '')
        .trim()
        .toLowerCase(),
      nama_guru: rmNormalizeSpaces_(row[3]) || String(row[2] || '').trim() || '-',
      emel_penerima: String(row[4] || '')
        .trim()
        .toLowerCase(),
      kelas: rmNormalizeSpaces_(row[6]),
      mata_pelajaran: rmNormalizeSpaces_(row[7]) || '-',
      subjek_emel: rmNormalizeSpaces_(row[8]),
      status:
        String(row[9] || '')
          .trim()
          .toUpperCase() || 'MENUNGGU',
      tarikh_cipta: tarikhCipta,
      tarikh_hantar: tarikhHantar,
      tarikh_rujukan: tarikhRujukan,
      tarikh_ymd: tarikhYmd,
      bil_cuba: parseInt(row[12], 10) || 0,
      nota_ralat: rmNormalizeSpaces_(row[13]),
    });
  }

  rekodPelaporan.sort((a, b) => String(b.tarikh_rujukan || '').localeCompare(String(a.tarikh_rujukan || '')));

  return {
    sesi: targetSesi,
    rekodPelaporan,
    fetchedAt: rmFormatTimestampMY_(new Date()),
  };
}

function apiGetRekodMuridPelaporan(payloadJson, sesi) {
  try {
    requireRekodMuridUser_();
    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const targetSesi = getActiveSesiForUser_(sesi || p.sesi);
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'REKOD_MURID_GET_PELAPORAN',
        payload: {
          sesi: targetSesi,
          mykad_hash: String(p.mykad_hash || '').trim(),
          nama_murid: rmNormalizeSpaces_(p.nama_murid),
        },
      }),
    );
    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal memuatkan rekod pelaporan murid.',
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}

function getRekodMuridEmelPreviewAsOwner_(payload, actorUser) {
  requireRekodMuridUser_(actorUser);
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const targetId = String(p.id_queue || '').trim();
  if (!targetId) {
    throw new Error('ID laporan emel tidak sah.');
  }

  const ssSesi = getSessionSpreadsheet_(targetSesi);
  const shQueue = ssSesi.getSheetByName('QueueEmelLaporan');
  if (!shQueue || shQueue.getLastRow() <= 1) {
    throw new Error('Rekod pelaporan tidak ditemui.');
  }

  const lastRow = shQueue.getLastRow();
  const idCol = shQueue.getRange(2, 1, lastRow - 1, 1).getValues();
  let matchedRowNum = -1;
  for (let i = 0; i < idCol.length; i++) {
    if (String(idCol[i][0] || '').trim() === targetId) {
      matchedRowNum = i + 2;
      break;
    }
  }
  if (matchedRowNum === -1) {
    throw new Error('Rekod emel laporan yang dipilih tidak dijumpai dalam Sheet Sesi.');
  }

  const row = shQueue.getRange(matchedRowNum, 1, 1, 15).getValues()[0];
  return {
    id_queue: String(row[0] || '').trim(),
    jenis_laporan: String(row[1] || '')
      .trim()
      .toUpperCase(),
    emel_pengirim_guru: String(row[2] || '')
      .trim()
      .toLowerCase(),
    nama_guru: rmNormalizeSpaces_(row[3]) || String(row[2] || '').trim(),
    emel_penerima: String(row[4] || '')
      .trim()
      .toLowerCase(),
    kelas: rmNormalizeSpaces_(row[6]),
    mata_pelajaran: rmNormalizeSpaces_(row[7]),
    subjek_emel: rmNormalizeSpaces_(row[8]),
    status: String(row[9] || '')
      .trim()
      .toUpperCase(),
    tarikh_cipta: rmFormatTimestampMY_(row[10]),
    tarikh_hantar: rmFormatTimestampMY_(row[11]),
    bil_cuba: parseInt(row[12], 10) || 0,
    nota_ralat: rmNormalizeSpaces_(row[13]),
    html_body: String(row[14] || ''),
  };
}

function apiGetRekodMuridEmelPreview(payloadJson, sesi) {
  try {
    requireRekodMuridUser_();
    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const targetSesi = getActiveSesiForUser_(sesi || p.sesi);
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'REKOD_MURID_GET_EMEL_PREVIEW',
        payload: {
          sesi: targetSesi,
          id_queue: String(p.id_queue || '').trim(),
        },
      }),
    );
    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal memuatkan pratonton kandungan emel laporan.',
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}
