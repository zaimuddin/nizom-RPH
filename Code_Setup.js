// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Modul Pemasangan Pantas & Bootstrap Sheet Sistem — nizom RPH
 *
 * Menguruskan:
 * 1. Pengesanan keizinan OAuth penuh dan paparan panduan Tetapan Semula Akaun DELIMa.
 * 2. Pengawal pemilikan bootstrap sebelum pengurus didaftarkan.
 * 3. Pembinaan & pemformatan penuh kesemua 5 Lembaran rasmi Sheet Sistem
 *    (TetapanAsas, SenaraiGuru, MataPelajaran, AIPrompt, BahasaPerkara)
 *    secara idempoten tanpa memadam data sedia ada atau tab asal "nizom RPH".
 * 4. API & pembantu untuk Bestari_Pemasangan.html (Langkah 0 hingga 5).
 */

const TAB_RASMI_SISTEM_ = ['TetapanAsas', 'SenaraiGuru', 'MataPelajaran', 'AIPrompt', 'BahasaPerkara'];

const SENARAI_GURU_HEADERS_ = [
  'emel_guru',
  'nama_guru',
  'panggilan',
  'jawatan',
  'sapaan',
  'id_foto',
  'ia_pengesah_rph',
  'ia_pentadbir_sekolah',
  'ia_pengurus_nizom',
  'ia_pelawat',
  'tema_ui',
  'aktif',
  'tarikh_akhir_aktif',
];

const MATA_PELAJARAN_HEADERS_ = [
  'id',
  'mata_pelajaran',
  'tingkatan_tahun',
  'bahasa_rph',
  'perkara_rph',
  'perkara_rpt',
  'aktif',
  'tetapan_analisis_rph',
];

/**
 * Helper escape HTML selamat untuk kandungan paparan pelayan.
 * @param {*} str
 * @returns {string}
 */
function escapeHtml_(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Menulis tatasusunan 2D secara pukal ke julat sheet menggunakan setValues yang selamat terhadap penapis aktif.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {number} barisMula
 * @param {number} lajurMula
 * @param {Array<Array<*>>} data2D
 */
function tulisJulatSelamat_(sheet, barisMula, lajurMula, data2D) {
  if (!sheet || !Array.isArray(data2D) || data2D.length === 0) return;
  const bilBaris = data2D.length;
  const bilLajur = data2D[0].length;
  if (bilLajur === 0) return;

  const perluBaris = barisMula + bilBaris - 1;
  const perluLajur = lajurMula + bilLajur - 1;
  const maksBaris = sheet.getMaxRows();
  const maksLajur = sheet.getMaxColumns();

  if (maksBaris < perluBaris) {
    sheet.insertRowsAfter(maksBaris, perluBaris - maksBaris);
  }
  if (maksLajur < perluLajur) {
    sheet.insertColumnsAfter(maksLajur, perluLajur - maksLajur);
  }

  sheet.getRange(barisMula, lajurMula, bilBaris, bilLajur).setValues(data2D);
}

/**
 * Meletakkan perlindungan amaran (warning-only) pada julat tanpa menduplikasi perlindungan sedia ada.
 * @param {GoogleAppsScript.Spreadsheet.Range} range
 * @param {string} keterangan
 */
function tetapkanPerlindunganAmaran_(range, keterangan) {
  if (!range) return;
  try {
    const sheet = range.getSheet();
    const targetA1 = range.getA1Notation();
    const existing = sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE) || [];
    for (const protItem of existing) {
      try {
        if (protItem.getRange().getA1Notation() === targetA1) {
          protItem.setDescription(keterangan);
          protItem.setWarningOnly(true);
          return;
        }
      } catch (innerErr) {
        /* noop */
      }
    }
    const prot = range.protect().setDescription(keterangan);
    prot.setWarningOnly(true);
  } catch (err) {
    /* noop */
  }
}

/**
 * Menghasilkan halaman HTML panduan Tetapan Semula Akaun DELIMa apabila kebenaran OAuth tidak penuh.
 * Mengekalkan semua 7 langkah rasmi dengan penggayaan kad moden dan responsif.
 * @param {string} konteks - 'sheet' (modal Google Sheet) atau 'webapp' (halaman penuh Web App)
 * @returns {string}
 */
function binaHtmlPanduanTetapanSemulaOAuth_(konteks) {
  const isWebApp = String(konteks || 'sheet') === 'webapp';
  let appUrl = '';
  try {
    const sys = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : null;
    appUrl = String(sys?.webapp_url || '').trim();
  } catch (e) {
    /* noop */
  }

  const safeAppUrl = /^https?:\/\//i.test(appUrl) ? appUrl : '';
  const actionBtn =
    safeAppUrl ?
      `<a id="btnRetryNizom" class="btn-retry" href="${escapeHtml_(safeAppUrl)}" target="_top">Buka Semula nizom RPH</a>`
    : isWebApp ?
      '<button id="btnReloadNizom" class="btn-retry" type="button" onclick="muatSemulaOAuthNizom()">Muat Semula Aplikasi</button>'
    : '<button class="btn-retry" type="button" onclick="google.script.host.close()">Tutup &amp; Cuba Semula</button>';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
*{box-sizing:border-box;}
body{margin:0;padding:${isWebApp ? '24px 16px' : '14px'};font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:${isWebApp ? '#f8fafc' : '#ffffff'};color:#1e293b;line-height:1.55;}
.card{max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #fecaca;border-radius:16px;box-shadow:0 12px 30px -12px rgba(220,38,38,0.18);overflow:hidden;}
.hdr{background:linear-gradient(135deg,#fef2f2 0%,#fff1f2 100%);border-bottom:1px solid #fecaca;padding:18px 22px;display:flex;align-items:flex-start;gap:12px;}
.badge{width:40px;height:40px;border-radius:12px;background:#fee2e2;color:#dc2626;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;}
h2{margin:0;font-size:17px;font-weight:800;color:#b91c1c;line-height:1.35;}
.sub{margin:4px 0 0;font-size:12.5px;color:#7f1d1d;}
.body{padding:18px 22px;}
.intro{margin:0 0 12px;font-size:13.5px;font-weight:700;color:#0f172a;}
.steps{margin:0;padding:0;list-style:none;counter-reset:step;}
.steps li{counter-increment:step;position:relative;padding:10px 12px 10px 44px;margin-bottom:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:13px;color:#334155;}
.steps li::before{content:counter(step);position:absolute;left:12px;top:10px;width:22px;height:22px;border-radius:999px;background:#1e3a8a;color:#ffffff;font-size:11.5px;font-weight:800;display:flex;align-items:center;justify-content:center;}
.note{display:block;margin-top:5px;padding:7px 10px;background:#fffbeb;border-left:3px solid #f59e0b;border-radius:6px;color:#78350f;font-size:12px;}
.hl-red{color:#dc2626;font-weight:800;}
.btn-link{display:inline-flex;align-items:center;gap:6px;margin-top:5px;padding:6px 12px;background:#1d4ed8;color:#ffffff !important;text-decoration:none;border-radius:8px;font-size:12.5px;font-weight:700;}
.btn-link:hover{background:#1e40af;}
.done-box{margin-top:14px;padding:12px 16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}
.done-txt{color:#047857;font-weight:800;font-size:14px;}
.btn-retry{padding:8px 14px;border-radius:8px;border:1px solid #059669;background:#059669;color:#ffffff !important;text-decoration:none;font-size:12.5px;font-weight:700;cursor:pointer;}
</style></head><body>
<div class="card">
  <div class="hdr">
    <div class="badge">&#9888;&#65039;</div>
    <div>
      <h2>Anda Perlu Melakukan Tetapan Semula Akaun DELIMa Dengan Aplikasi Ini</h2>
      <p class="sub">Kebenaran akses penuh Google Apps Script belum diberikan atau hanya diberi secara separa.</p>
    </div>
  </div>
  <div class="body">
    <p class="intro">Sila ikuti langkah-langkah berikut:</p>
    <ol class="steps">
      <li>Buka halaman ini: <a class="btn-link" href="https://myaccount.google.com/linkedapps" target="_blank" rel="noopener noreferrer">https://myaccount.google.com/linkedapps &#8599;</a>
      <span class="note">Pastikan ikon profil di atas kanan ialah ikon profil <strong>akaun DELIMa</strong> anda, bukan akaun Google biasa. Lakukan <em>switch account</em> jika perlu.</span></li>
      <li>Dalam ruangan Carian, taipkan: <strong>nizom RPH</strong></li>
      <li>Klik di bawah hasil carian: <strong>nizom RPH</strong></li>
      <li>Skrol ke bawah, tekan: <strong>Delete all</strong></li>
      <li>Klik: <strong>Confirm</strong></li>
      <li>Buka semula aplikasi nizom RPH dengan menggunakan URL yang diedarkan kepada semua guru${isWebApp ? ' (atau muat semula halaman ini).' : ' atau buka semula menu Bestari Pemasangan dalam Google Sheet.'}</li>
      <li>Apabila sistem Google Apps Script memerlukan anda memberikan akses, anda <strong class="hl-red">MESTILAH</strong> memberikan akses penuh dengan menanda checkbox <strong>&ldquo;Select all&rdquo;</strong> sebelum menekan butang <strong>Continue</strong>.</li>
    </ol>
    <div class="done-box">
      <span class="done-txt">&#10003; Selesai!</span>
      ${actionBtn}
    </div>
  </div>
</div>
<script>
(function () {
  var terbenam = false;
  try {
    if (window.self !== window.top && window.parent && window.parent.parent && window.parent.parent !== window.top) {
      terbenam = true;
    } else if (window.location && window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0) {
      var asalTeratas = String(window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1] || '').toLowerCase();
      if (asalTeratas && asalTeratas !== 'https://script.google.com') terbenam = true;
    }
  } catch (e) {
    terbenam = true;
  }
  if (terbenam) {
    var btnRetry = document.getElementById('btnRetryNizom');
    if (btnRetry) {
      btnRetry.setAttribute('target', '_blank');
      btnRetry.setAttribute('rel', 'noopener noreferrer');
    }
  }
  window.muatSemulaOAuthNizom = function () {
    if (terbenam) {
      window.location.reload();
      return;
    }
    try {
      window.top.location.reload();
    } catch (e) {
      window.location.reload();
    }
  };
})();
</script>
</body></html>`;
}

/**
 * Memeriksa sama ada pengguna mempunyai kebenaran OAuth penuh (AuthMode.FULL & semua skop).
 * @param {*} authModeOptional - nilai e.authMode jika dipanggil daripada pencetus mudah
 * @returns {object} { lengkap: boolean, sebab: string, authUrl?: string, ralat?: string }
 */
function semakKebenaranOAuthPenuh_(authModeOptional) {
  try {
    if (
      authModeOptional &&
      (authModeOptional === ScriptApp.AuthMode.NONE || authModeOptional === ScriptApp.AuthMode.LIMITED)
    ) {
      return {
        lengkap: false,
        sebab: 'AUTH_MODE_TERHAD',
        authMode: String(authModeOptional),
      };
    }
  } catch (modeErr) {
    /* noop */
  }

  try {
    const authInfo = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL);
    if (authInfo && authInfo.getAuthorizationStatus() === ScriptApp.AuthorizationStatus.REQUIRED) {
      return {
        lengkap: false,
        sebab: 'SKOP_TIDAK_LENGKAP',
        authUrl: authInfo.getAuthorizationUrl ? String(authInfo.getAuthorizationUrl() || '') : '',
      };
    }
  } catch (authCheckErr) {
    const msgA = String(authCheckErr?.message || authCheckErr || '').toLowerCase();
    if (
      msgA.includes('permission') ||
      msgA.includes('authorization') ||
      msgA.includes('authmode') ||
      msgA.includes('not authorized')
    ) {
      return { lengkap: false, sebab: 'RALAT_KEIZINAN', ralat: msgA };
    }
  }

  try {
    const emailCheck = String(Session.getActiveUser().getEmail() || '').trim();
    if (!emailCheck) {
      // Pada konteks domain/pengguna tertentu, semak sama ada PropertiesService boleh diakses
      PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
    }
  } catch (sessErr) {
    const msgS = String(sessErr?.message || sessErr || '').toLowerCase();
    if (
      msgS.includes('permission') ||
      msgS.includes('authorization') ||
      msgS.includes('not authorized') ||
      msgS.includes('required')
    ) {
      return { lengkap: false, sebab: 'RALAT_KEIZINAN_SESI', ralat: msgS };
    }
  }

  return { lengkap: true, sebab: 'OK' };
}

/**
 * Memaparkan dialog modal panduan Tetapan Semula Akaun DELIMa di Google Sheet.
 * @param {string} konteks
 */
function paparPanduanTetapanSemulaOAuth_(konteks) {
  const htmlOutput = HtmlService.createHtmlOutput(binaHtmlPanduanTetapanSemulaOAuth_(konteks || 'sheet'))
    .setWidth(690)
    .setHeight(620);
  SpreadsheetApp.getUi().showModalDialog(htmlOutput, 'Tetapan Semula Akses Akaun DELIMa — nizom RPH');
}

/**
 * Mendapatkan maklumat pemilik salinan Google Sheet Sistem.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ssOptional
 * @returns {object} { email, name, panggilan, jawatan, sapaan }
 */
function dapatkanInfoPemilikSheetSistem_(ssOptional) {
  const ss = ssOptional || getSystemSpreadsheet_();
  let email = '';
  try {
    const owner = ss.getOwner();
    if (owner?.getEmail) {
      email = String(owner.getEmail() || '')
        .trim()
        .toLowerCase();
    }
  } catch (ownerErr) {
    /* noop */
  }

  if (!email) {
    try {
      email = String(Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '')
        .trim()
        .toLowerCase();
    } catch (sessErr) {
      /* noop */
    }
  }

  const localPart = email ? email.split('@')[0] : 'pengurus';
  const fallbackName = localPart
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .trim();

  return {
    email,
    name: fallbackName || 'Pengurus nizom',
    panggilan: 'Cikgu',
    jawatan: 'Pengurus nizom RPH',
    sapaan: 'Assalamualaikum / Salam Sejahtera',
  };
}

/**
 * Memeriksa sama ada Lembaran SenaraiGuru sudah mempunyai sekurang-kurangnya seorang Pengurus aktif.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @returns {boolean}
 */
function semakAdaPengurusAktifDalamSheet_(ss) {
  if (!ss) return false;
  const shGuru = ss.getSheetByName('SenaraiGuru');
  if (!shGuru || shGuru.getLastRow() <= 1) return false;
  const numCols = Math.min(Math.max(shGuru.getLastColumn(), 12), 13);
  const rows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, numCols).getValues();
  for (const row of rows) {
    const email = String(row[0] || '').trim();
    const isPengurus =
      String(row[8] || '')
        .trim()
        .toLowerCase() === 'ya';
    const isAktif =
      String(row[11] || '')
        .trim()
        .toLowerCase() === 'ya';
    if (email && isPengurus && isAktif) {
      return true;
    }
  }
  return false;
}

/**
 * Pengawal akses bootstrap:
 * - Jika kebenaran OAuth tidak penuh, lempar ralat bertanda OAUTH_TIDAK_LENGKAP.
 * - Jika sudah ada Pengurus aktif dalam SenaraiGuru, guna ensurePengurusNizomAccess_().
 * - Jika belum ada Pengurus aktif, benarkan pemilik Google Sheet menjalankan bootstrap awal.
 * @returns {object} Maklumat pelaksana yang disahkan
 */
function ensurePemilikAtauPengurusBootstrap_() {
  const semakOauth = semakKebenaranOAuthPenuh_();
  if (!semakOauth.lengkap) {
    throw new Error(
      `OAUTH_TIDAK_LENGKAP: Kebenaran penuh aplikasi belum diluluskan (${semakOauth.sebab}). Sila lakukan tetapan semula akses akaun DELIMa dan pilih "Select all".`,
    );
  }

  const ss = getSystemSpreadsheet_();
  if (semakAdaPengurusAktifDalamSheet_(ss)) {
    return ensurePengurusNizomAccess_();
  }

  const activeEmail = (() => {
    try {
      return String(Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '')
        .trim()
        .toLowerCase();
    } catch (e) {
      Logger.log(`ensurePemilikAtauPengurusBootstrap_ amaran semakan emel: ${e?.message || e}`);
      return '';
    }
  })();

  const ownerInfo = dapatkanInfoPemilikSheetSistem_(ss);
  if (!activeEmail || !ownerInfo.email || ownerInfo.email !== activeEmail) {
    throw new Error(
      `Akses Bootstrap Ditolak. Hanya pemilik Google Sheet${ownerInfo.email ? ` (${ownerInfo.email})` : ''} yang dapat disahkan dibenarkan memulakan pemasangan awal.`,
    );
  }

  return {
    authorized: true,
    emel_guru: activeEmail || ownerInfo.email,
    nama_guru: ownerInfo.name,
    ia_pengurus_nizom: true,
    bootstrapOwner: true,
  };
}

/**
 * Semakan ringkas status pemasangan secara selamat untuk kegunaan onOpen(e).
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ssOptional
 * @returns {object}
 */
function semakStatusPemasanganRingkas_(ssOptional) {
  const status = {
    adaTetapanAsas: false,
    adaSenaraiGuru: false,
    adaPengurusAktif: false,
    sudahDipasang: false,
  };
  try {
    const ss = ssOptional || SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return status;
    status.adaTetapanAsas = Boolean(ss.getSheetByName('TetapanAsas'));
    status.adaSenaraiGuru = Boolean(ss.getSheetByName('SenaraiGuru'));
    status.adaPengurusAktif = semakAdaPengurusAktifDalamSheet_(ss);
    status.sudahDipasang = status.adaTetapanAsas && status.adaPengurusAktif;
  } catch (e) {
    /* noop */
  }
  return status;
}

/**
 * Membina dan memformat Lembaran TetapanAsas (18 baris kunci-nilai + lajur keterangan C) secara teratur
 * mengikut 5 kumpulan logik: Identiti Sekolah, Sesi & Pemetaan, Aset Global Drive, Deployment & Versi,
 * serta Konfigurasi Sistem & AI.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @param {object} pilihanAwal
 * @returns {object}
 */
function siapkanTabsheetTetapanAsas_(ss, pilihanAwal) {
  const opts = pilihanAwal && typeof pilihanAwal === 'object' ? pilihanAwal : {};
  let sheet = ss.getSheetByName('TetapanAsas');
  let dicipta = false;
  if (!sheet) {
    sheet = ss.insertSheet('TetapanAsas');
    dicipta = true;
  }

  let existingKv = readKeyValueSheet_(sheet);
  const existingMap = existingKv.map || {};
  const versiSemasa = typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0';
  const repoLalai =
    typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH';
  const gasUrlLalai = typeof getCurrentGasEditorUrl_ === 'function' ? getCurrentGasEditorUrl_() : '';

  let defaultModelsJson = '{}';
  try {
    if (typeof getConfiguredGeminiModels_ === 'function') {
      defaultModelsJson = JSON.stringify(getConfiguredGeminiModels_());
    }
  } catch (mErr) {
    /* noop */
  }

  const senaraiBahasaLalai =
    typeof ALL_SUPPORTED_LANGUAGE_CODES_ !== 'undefined' ?
      ALL_SUPPORTED_LANGUAGE_CODES_.join('|')
    : 'BM|Jawi|BA|BI|BC|BT|IBN|KDZ|SEM|FR|JP|DE|KR';

  const selamatTeks_ = v => {
    if (typeof escapeSheetValue === 'function') return escapeSheetValue(v);
    const s = String(v ?? '');
    return /^[=+\-@]/.test(s) ? `'${s}` : s;
  };
  const definisiBaris = [
    // 1. Identiti Sekolah (Baris 1–4)
    {
      key: 'nama_sekolah',
      nilai: selamatTeks_(
        opts.nama_sekolah !== undefined ? String(opts.nama_sekolah).trim() : String(existingMap.nama_sekolah || ''),
      ),
      nota: 'Nama rasmi sekolah yang dipaparkan pada kepala aplikasi & Templat RPH',
    },
    {
      key: 'emel_sekolah',
      nilai: selamatTeks_(
        opts.emel_sekolah !== undefined ? String(opts.emel_sekolah).trim() : String(existingMap.emel_sekolah || ''),
      ),
      nota: 'Emel rasmi sekolah (pentadbiran & pemberitahuan sistem)',
    },
    {
      key: 'id_logo_sekolah',
      nilai:
        opts.id_logo_sekolah !== undefined ?
          String(opts.id_logo_sekolah).trim()
        : String(existingMap.id_logo_sekolah || ''),
      nota: 'ID fail imej PNG/JPG logo rasmi sekolah dalam Google Drive',
    },
    {
      key: 'aras_kelas',
      nilai:
        opts.aras_kelas === 'Tahun' || opts.aras_kelas === 'Tingkatan' ? opts.aras_kelas
        : String(existingMap.aras_kelas || '').trim() === 'Tahun' ? 'Tahun'
        : 'Tingkatan',
      nota: 'Aras kelas sekolah: "Tingkatan" (menengah) atau "Tahun" (rendah)',
    },
    // 2. Sesi & Pemetaan (Baris 5–7)
    {
      key: 'senarai_sesi',
      nilai:
        existingMap.senarai_sesi !== undefined && String(existingMap.senarai_sesi).trim() !== '' ?
          String(existingMap.senarai_sesi)
        : '',
      nota: 'Senarai sesi persekolahan dipisahkan paip | (cth: 2026|2027)',
    },
    {
      key: 'sesi_semasa',
      nilai:
        existingMap.sesi_semasa !== undefined && String(existingMap.sesi_semasa).trim() !== '' ?
          String(existingMap.sesi_semasa)
        : '',
      nota: 'Sesi aktif lalai apabila aplikasi dibuka',
    },
    {
      key: 'peta_sesi',
      nilai:
        existingMap.peta_sesi !== undefined && String(existingMap.peta_sesi).trim() !== '' ?
          String(existingMap.peta_sesi)
        : '{}',
      nota: 'JSON pemetaan ID Sheet & Folder setiap sesi: {"2026":{"s":"...","f":"..."}}',
    },
    // 3. Aset Global Drive (Baris 8–10)
    {
      key: 'id_gdoc_templat_rph',
      nilai: String(existingMap.id_gdoc_templat_rph || ''),
      nota: 'ID Google Doc "Templat Gabungan RPH" untuk semua sesi',
    },
    {
      key: 'id_folder_perkara_rph',
      nilai: String(existingMap.id_folder_perkara_rph || ''),
      nota: 'ID folder Google Drive "PerkaraRPH" (JSON & sumber DSKP)',
    },
    {
      key: 'id_folder_foto_guru',
      nilai: String(existingMap.id_folder_foto_guru || ''),
      nota: 'ID folder Google Drive "FotoGuru" (imej profil guru merentas sesi)',
    },
    // 4. Pautan Deployment & Versi (Baris 11–15)
    {
      key: 'gas_url',
      nilai:
        opts.gas_url !== undefined && String(opts.gas_url).trim() !== '' ?
          String(opts.gas_url).trim()
        : String(existingMap.gas_url || '').trim() || gasUrlLalai,
      nota: 'URL Editor Google Apps Script (untuk mengekstrak Script ID bagi pemasangan & kemas kini)',
    },
    {
      key: 'owner_relay_url',
      nilai:
        opts.owner_relay_url !== undefined ?
          String(opts.owner_relay_url).trim()
        : String(existingMap.owner_relay_url || ''),
      nota: 'URL /exec Pautan Pengurus / Owner Relay (https://script.google.com/macros/s/<ID>/exec)',
    },
    {
      key: 'webapp_url',
      nilai: opts.webapp_url !== undefined ? String(opts.webapp_url).trim() : String(existingMap.webapp_url || ''),
      nota: 'URL /exec Aplikasi Utama Web App untuk guru (https://script.google.com/a/macros/<domain>/s/<ID>/exec)',
    },
    {
      key: 'github_repo',
      nilai:
        opts.github_repo !== undefined && String(opts.github_repo).trim() ?
          String(opts.github_repo).trim()
        : String(existingMap.github_repo || '').trim() || repoLalai,
      nota: 'Repositori GitHub rasmi untuk pengesanan kemas kini versi terkini',
    },
    {
      key: 'versi_sistem',
      nilai: versiSemasa,
      nota: 'Versi kod nizom RPH yang dipasang dalam projek ini',
    },
    // 5. Konfigurasi Sistem & AI (Baris 16–18)
    {
      key: 'bahasa_rph_aktif',
      nilai:
        opts.bahasa_rph_aktif !== undefined && String(opts.bahasa_rph_aktif).trim() ?
          String(opts.bahasa_rph_aktif).trim()
        : String(existingMap.bahasa_rph_aktif || '').trim() || senaraiBahasaLalai,
      nota: 'Senarai kod bahasa penulisan RPH aktif dipisahkan paip |',
    },
    {
      key: 'tetapan_model_ai',
      nilai: String(existingMap.tetapan_model_ai || '').trim() || defaultModelsJson,
      nota: 'JSON 4 penetapan model Gemini berpusat (Teks, Panitia, Transkripsi, Live)',
    },
    {
      key: 'tetapan_tambahan_nizom',
      nilai:
        String(existingMap.tetapan_tambahan_nizom || '').trim() ||
        JSON.stringify({
          url_perakam_suara: 'https://zaimuddin.github.io/nizom-RPH/perakam/',
          semak_mikrofon_dalaman: false,
          url_webmcp_bridge: 'https://zaimuddin.github.io/nizom-RPH/webmcp/',
          aktifkan_webmcp: false,
        }),
      nota: 'JSON tetapan tambahan peringkat sistem (perakam suara luaran, semakan mikrofon dalaman, dan WebMCP Bridge)',
    },
  ];

  // Susun atau tambah kunci tanpa memadam kunci tersuai tambahan yang mungkin ditambah sekolah
  if (sheet.getLastRow() === 0) {
    const rowsBaru = definisiBaris.map(d => [d.key, d.nilai, d.nota]);
    if (sheet.getMaxRows() < rowsBaru.length) {
      sheet.insertRowsAfter(sheet.getMaxRows(), rowsBaru.length - sheet.getMaxRows());
    }
    sheet.getRange(1, 2, rowsBaru.length, 1).setNumberFormat('@');
    tulisJulatSelamat_(sheet, 1, 1, rowsBaru);
  } else {
    const kemaskiniObj = {};
    const notaByKey = {};
    for (const item of definisiBaris) {
      notaByKey[item.key] = item.nota;
      // Hanya tulis nilai jika sel belum ada, nilai kosong, atau diberi eksplisit dalam pilihanAwal, atau versi_sistem
      const sediaAda = existingMap[item.key];
      const adaEksplisit = opts[item.key] !== undefined && String(opts[item.key]).trim() !== '';
      if (
        existingKv.rowMap[item.key] === undefined ||
        String(sediaAda || '').trim() === '' ||
        adaEksplisit ||
        item.key === 'versi_sistem'
      ) {
        kemaskiniObj[item.key] = item.nilai;
      }
    }
    const praBaris = Math.max(sheet.getLastRow(), definisiBaris.length);
    if (sheet.getMaxRows() < praBaris) {
      sheet.insertRowsAfter(sheet.getMaxRows(), praBaris - sheet.getMaxRows());
    }
    if (sheet.getMaxColumns() < 2) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), 2 - sheet.getMaxColumns());
    }
    sheet.getRange(1, 2, praBaris, 1).setNumberFormat('@');
    writeKeyValueSheet_(sheet, kemaskiniObj);

    // Kemaskini Lajur C keterangan bagi semua baris kunci rasmi
    const totalBaris = Math.max(sheet.getLastRow(), definisiBaris.length);
    if (sheet.getMaxRows() < totalBaris) {
      sheet.insertRowsAfter(sheet.getMaxRows(), totalBaris - sheet.getMaxRows());
    }
    if (sheet.getMaxColumns() < 3) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), 3 - sheet.getMaxColumns());
    }
    const kunciKolum = sheet.getRange(1, 1, totalBaris, 1).getValues();
    const sediaNota = sheet.getRange(1, 3, totalBaris, 1).getValues();
    const notaKolum = kunciKolum.map((kRow, r) => {
      const kNama = String(kRow[0] || '').trim();
      return [notaByKey[kNama] || String(sediaNota[r][0] || '')];
    });
    sheet.getRange(1, 3, totalBaris, 1).setValues(notaKolum);
  }

  const jumlahBaris = Math.max(sheet.getLastRow(), definisiBaris.length);
  const kvAkhir = readKeyValueSheet_(sheet);

  // Pemformatan visual & validasi profesional
  try {
    sheet.setTabColor('#0f766e');
    sheet.setFrozenColumns(1);
    sheet.setColumnWidth(1, 240);
    sheet.setColumnWidth(2, 440);
    sheet.setColumnWidth(3, 430);

    const julatA = sheet.getRange(1, 1, jumlahBaris, 1);
    const julatB = sheet.getRange(1, 2, jumlahBaris, 1);
    const julatC = sheet.getRange(1, 3, jumlahBaris, 1);
    const julatSemua = sheet.getRange(1, 1, jumlahBaris, 3);

    julatSemua
      .setVerticalAlignment('middle')
      .setFontFamily('Arial')
      .setFontSize(10)
      .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);

    julatA.setBackground('#f0fdfa').setFontColor('#134e4a').setFontWeight('bold');
    julatB.setBackground('#ffffff').setFontColor('#0f172a').setWrap(true).setNumberFormat('@');
    julatC.setBackground('#f8fafc').setFontColor('#475569').setFontSize(9).setWrap(true);

    // Gaya khas untuk baris kritikal Pautan Deployment & versi_sistem
    if (kvAkhir.rowMap.aras_kelas) {
      const dvAras = SpreadsheetApp.newDataValidation()
        .requireValueInList(['Tingkatan', 'Tahun'], true)
        .setAllowInvalid(false)
        .build();
      sheet.getRange(kvAkhir.rowMap.aras_kelas, 2).setDataValidation(dvAras);
    }
    if (kvAkhir.rowMap.versi_sistem) {
      sheet
        .getRange(kvAkhir.rowMap.versi_sistem, 2)
        .setBackground('#ecfdf5')
        .setFontColor('#065f46')
        .setFontWeight('bold');
    }
    ['gas_url', 'webapp_url', 'owner_relay_url'].forEach(urlKey => {
      const rNum = kvAkhir.rowMap[urlKey];
      const uVal = rNum ? String(kvAkhir.map[urlKey] || '').trim() : '';
      if (rNum && /^https?:\/\//i.test(uVal)) {
        try {
          sheet
            .getRange(rNum, 2)
            .setRichTextValue(SpreadsheetApp.newRichTextValue().setText(uVal).setLinkUrl(uVal).build());
        } catch (rtErr) {
          /* noop */
        }
      }
    });

    tetapkanPerlindunganAmaran_(julatA, 'Kunci sistem TetapanAsas — jangan ubah nama kunci.');
  } catch (styleErr) {
    /* noop */
  }

  return {
    namaTab: 'TetapanAsas',
    dicipta,
    bilanganBaris: jumlahBaris,
    versi: versiSemasa,
  };
}

/**
 * Membina dan memformat Lembaran SenaraiGuru (13 lajur A-M) serta menyemai Pengurus Pertama jika kosong.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @param {object} infoPemilik
 * @returns {object}
 */
function siapkanTabsheetSenaraiGuru_(ss, infoPemilik) {
  let sheet = ss.getSheetByName('SenaraiGuru');
  let dicipta = false;
  if (!sheet) {
    sheet = ss.insertSheet('SenaraiGuru');
    dicipta = true;
  }

  // Pastikan kesemua 13 pengepala hadir tanpa memadam baris data
  if (sheet.getLastRow() === 0) {
    tulisJulatSelamat_(sheet, 1, 1, [SENARAI_GURU_HEADERS_]);
  } else {
    const curCols = Math.max(sheet.getLastColumn(), SENARAI_GURU_HEADERS_.length);
    if (sheet.getMaxColumns() < SENARAI_GURU_HEADERS_.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), SENARAI_GURU_HEADERS_.length - sheet.getMaxColumns());
    }
    const curHeaders = sheet.getRange(1, 1, 1, curCols).getValues()[0];
    let headerNeedsFix = false;
    for (let h = 0; h < SENARAI_GURU_HEADERS_.length; h++) {
      if (String(curHeaders[h] || '').trim() !== SENARAI_GURU_HEADERS_[h]) {
        curHeaders[h] = SENARAI_GURU_HEADERS_[h];
        headerNeedsFix = true;
      }
    }
    if (headerNeedsFix) {
      sheet
        .getRange(1, 1, 1, SENARAI_GURU_HEADERS_.length)
        .setValues([curHeaders.slice(0, SENARAI_GURU_HEADERS_.length)]);
    }
  }

  let disemaiPengurus = false;
  const pemilik = infoPemilik && typeof infoPemilik === 'object' ? infoPemilik : dapatkanInfoPemilikSheetSistem_(ss);
  if (sheet.getLastRow() <= 1 && pemilik.email) {
    const selamatGuru_ = v => {
      if (typeof escapeSheetValue === 'function') return escapeSheetValue(v);
      const s = String(v ?? '');
      return /^[=+\-@]/.test(s) ? `'${s}` : s;
    };
    const barisPengurus = [
      [
        pemilik.email,
        selamatGuru_(pemilik.name || 'Pengurus nizom'),
        selamatGuru_(pemilik.panggilan || 'Cikgu'),
        selamatGuru_(pemilik.jawatan || 'Pengurus nizom RPH'),
        selamatGuru_(pemilik.sapaan || 'Assalamualaikum / Salam Sejahtera'),
        '',
        pemilik.ia_pengesah_rph ? 'ya' : '',
        pemilik.ia_pentadbir_sekolah ? 'ya' : '',
        'ya',
        '',
        'cerah',
        'ya',
        '',
      ],
    ];
    tulisJulatSelamat_(sheet, 2, 1, barisPengurus);
    disemaiPengurus = true;
  }

  // Gaya, validasi & pemformatan bersyarat
  try {
    sheet.setTabColor('#1d4ed8');
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(2);
    sheet.setRowHeight(1, 36);

    const lebar = [240, 230, 110, 170, 120, 210, 120, 130, 130, 105, 95, 85, 145];
    lebar.forEach((w, c) => sheet.setColumnWidth(c + 1, w));

    const hdrRange = sheet.getRange(1, 1, 1, SENARAI_GURU_HEADERS_.length);
    hdrRange
      .setBackground('#1e3a8a')
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setFontSize(10)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setWrap(true);

    // Nota panduan berguna pada sel pengepala
    sheet.getRange('G1').setNote('Isi "ya" jika guru dibenarkan menyemak dan mengesahkan RPH di modul Pantau.');
    sheet.getRange('H1').setNote('Isi "ya" untuk Pentadbir Sekolah.');
    sheet.getRange('I1').setNote('Isi "ya" untuk Pengurus sistem nizom RPH (akses penuh Urusnizom).');
    sheet.getRange('J1').setNote('Isi "ya" untuk Pelawat (akses baca-sahaja di modul Pantau).');
    sheet.getRange('M1').setNote('Tarikh akhir aktif (yyyy-mm-dd) apabila guru dinyahaktifkan.');

    const maxDataRows = Math.max(sheet.getLastRow(), 50);
    if (sheet.getMaxRows() < maxDataRows) {
      sheet.insertRowsAfter(sheet.getMaxRows(), maxDataRows - sheet.getMaxRows());
    }

    const dvYa = SpreadsheetApp.newDataValidation().requireValueInList(['ya'], true).setAllowInvalid(true).build();
    const dvTema = SpreadsheetApp.newDataValidation()
      .requireValueInList(['cerah', 'gelap'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange(2, 7, maxDataRows - 1, 4).setDataValidation(dvYa);
    sheet.getRange(2, 11, maxDataRows - 1, 1).setDataValidation(dvTema);
    sheet.getRange(2, 12, maxDataRows - 1, 1).setDataValidation(dvYa);
    sheet.getRange(2, 13, maxDataRows - 1, 1).setNumberFormat('yyyy-mm-dd');
    sheet.getRange(2, 7, maxDataRows - 1, 6).setHorizontalAlignment('center');

    // Pemformatan bersyarat: lencana hijau peranan, biru pengurus, pudar jika tidak aktif
    const rules = [
      SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo('ya')
        .setBackground('#dbeafe')
        .setFontColor('#1e40af')
        .setBold(true)
        .setRanges([sheet.getRange(2, 9, maxDataRows - 1, 1)])
        .build(),
      SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo('ya')
        .setBackground('#dcfce7')
        .setFontColor('#166534')
        .setBold(true)
        .setRanges([
          sheet.getRange(2, 7, maxDataRows - 1, 2),
          sheet.getRange(2, 10, maxDataRows - 1, 1),
          sheet.getRange(2, 12, maxDataRows - 1, 1),
        ])
        .build(),
      SpreadsheetApp.newConditionalFormatRule()
        .whenFormulaSatisfied('=AND($A2<>"", LOWER(TRIM($L2))<>"ya")')
        .setBackground('#f1f5f9')
        .setFontColor('#94a3b8')
        .setRanges([sheet.getRange(2, 1, maxDataRows - 1, SENARAI_GURU_HEADERS_.length)])
        .build(),
    ];
    sheet.setConditionalFormatRules(rules);

    if (!sheet.getFilter()) {
      sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 1), SENARAI_GURU_HEADERS_.length).createFilter();
    }
  } catch (styleErr) {
    /* noop */
  }

  return {
    namaTab: 'SenaraiGuru',
    dicipta,
    disemaiPengurusPertama: disemaiPengurus,
    jumlahBaris: sheet.getLastRow(),
  };
}

/**
 * Membina dan memformat Lembaran MataPelajaran (8 lajur lengkap A-H termasuk tetapan_analisis_rph).
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @returns {object}
 */
function siapkanTabsheetMataPelajaran_(ss) {
  let sheet = ss.getSheetByName('MataPelajaran');
  let dicipta = false;
  if (!sheet) {
    sheet = ss.insertSheet('MataPelajaran');
    dicipta = true;
  }

  if (sheet.getLastRow() === 0) {
    tulisJulatSelamat_(sheet, 1, 1, [MATA_PELAJARAN_HEADERS_]);
  } else {
    if (sheet.getMaxColumns() < MATA_PELAJARAN_HEADERS_.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), MATA_PELAJARAN_HEADERS_.length - sheet.getMaxColumns());
    }
    const curCols = Math.max(sheet.getLastColumn(), MATA_PELAJARAN_HEADERS_.length);
    const curHeaders = sheet.getRange(1, 1, 1, curCols).getValues()[0];
    let changed = false;
    for (let i = 0; i < MATA_PELAJARAN_HEADERS_.length; i++) {
      if (String(curHeaders[i] || '').trim() !== MATA_PELAJARAN_HEADERS_[i]) {
        curHeaders[i] = MATA_PELAJARAN_HEADERS_[i];
        changed = true;
      }
    }
    if (changed) {
      sheet
        .getRange(1, 1, 1, MATA_PELAJARAN_HEADERS_.length)
        .setValues([curHeaders.slice(0, MATA_PELAJARAN_HEADERS_.length)]);
    }
  }

  try {
    sheet.setTabColor('#7c3aed');
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(3);
    sheet.setRowHeight(1, 36);

    const lebar = [165, 220, 140, 110, 380, 340, 85, 320];
    lebar.forEach((w, c) => sheet.setColumnWidth(c + 1, w));

    const hdrRange = sheet.getRange(1, 1, 1, MATA_PELAJARAN_HEADERS_.length);
    hdrRange
      .setBackground('#5b21b6')
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setFontSize(10)
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setWrap(true);

    sheet.getRange('E1').setNote('Senarai kolum Perkara RPH dipisahkan paip | (diurus menerusi modul Panitia).');
    sheet.getRange('F1').setNote('Senarai kolum Perkara RPT dipisahkan paip | (diurus menerusi modul Panitia).');
    sheet.getRange('G1').setNote('Status keaktifan: 1 atau kosong = aktif; 0 = dinyahaktifkan.');
    sheet
      .getRange('H1')
      .setNote('Objek JSON tetapan tersuai Analisis RPH (perkaraMap, excludedFromDefault, meaningful).');

    const maxDataRows = Math.max(sheet.getLastRow(), 50);
    if (sheet.getMaxRows() < maxDataRows) {
      sheet.insertRowsAfter(sheet.getMaxRows(), maxDataRows - sheet.getMaxRows());
    }

    const langList =
      typeof ALL_SUPPORTED_LANGUAGE_CODES_ !== 'undefined' ? ALL_SUPPORTED_LANGUAGE_CODES_ : (
        ['BM', 'Jawi', 'BA', 'BI', 'BC', 'BT', 'IBN', 'KDZ', 'SEM', 'FR', 'JP', 'DE', 'KR']
      );
    const dvLang = SpreadsheetApp.newDataValidation().requireValueInList(langList, true).setAllowInvalid(true).build();
    const dvAktif = SpreadsheetApp.newDataValidation()
      .requireValueInList(['1', '0'], true)
      .setAllowInvalid(true)
      .build();
    sheet
      .getRange(2, 4, maxDataRows - 1, 1)
      .setDataValidation(dvLang)
      .setHorizontalAlignment('center');
    sheet
      .getRange(2, 7, maxDataRows - 1, 1)
      .setDataValidation(dvAktif)
      .setHorizontalAlignment('center');
    sheet
      .getRange(2, 5, maxDataRows - 1, 2)
      .setWrap(true)
      .setVerticalAlignment('top');
    sheet
      .getRange(2, 8, maxDataRows - 1, 1)
      .setWrap(true)
      .setVerticalAlignment('top');

    const rules = [
      SpreadsheetApp.newConditionalFormatRule()
        .whenFormulaSatisfied('=AND($A2<>"", TRIM($G2&"")="0")')
        .setBackground('#fef2f2')
        .setFontColor('#9ca3af')
        .setRanges([sheet.getRange(2, 1, maxDataRows - 1, MATA_PELAJARAN_HEADERS_.length)])
        .build(),
    ];
    sheet.setConditionalFormatRules(rules);

    if (!sheet.getFilter()) {
      sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 1), MATA_PELAJARAN_HEADERS_.length).createFilter();
    }
  } catch (styleErr) {
    /* noop */
  }

  return {
    namaTab: 'MataPelajaran',
    dicipta,
    jumlahBaris: sheet.getLastRow(),
  };
}

/**
 * Membina dan memformat Lembaran AIPrompt (4 lajur A-D, 8 gesaan AI utama) dengan helper Code_AI.js.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @returns {object}
 */
function siapkanTabsheetAIPrompt_(ss) {
  let sheet = ss.getSheetByName('AIPrompt');
  let dicipta = false;
  if (!sheet) {
    sheet = ss.insertSheet('AIPrompt');
    dicipta = true;
  }

  if (typeof ensureAIPromptSheetSchema_ === 'function') {
    ensureAIPromptSheetSchema_(sheet);
  } else {
    throw new Error('ensureAIPromptSheetSchema_() dalam Code_AI.js tidak ditemui.');
  }

  try {
    sheet.setTabColor('#4f46e5');
    sheet.setRowHeight(1, 36);
    sheet.getRange('A1').setNote('Kod fungsi dalaman sistem — jangan ubah kod ini.');
    sheet.getRange('C1').setNote('Gesaan utama AI. Kekalkan placeholder {{...}} jika membuat suntingan.');
    sheet.getRange('D1').setNote('Arahan tambahan khusus sekolah (pilihan).');
    const lastR = Math.max(sheet.getLastRow(), 2);
    if (lastR > 1) {
      sheet.setRowHeights(2, lastR - 1, 72);
      tetapkanPerlindunganAmaran_(sheet.getRange(2, 1, lastR - 1, 1), 'Kod fungsi AIPrompt — jangan ubah.');
    }
  } catch (styleErr) {
    /* noop */
  }

  return {
    namaTab: 'AIPrompt',
    dicipta,
    jumlahBaris: sheet.getLastRow(),
  };
}

/**
 * Membina dan memformat Lembaran BahasaPerkara (17 lajur A-Q, 29 konsep x 13 bahasa) dengan helper Code_Urusnizom.js.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @returns {object}
 */
function siapkanTabsheetBahasaPerkara_(ss) {
  let sheet = ss.getSheetByName('BahasaPerkara');
  let dicipta = !sheet;

  if (typeof ensureBahasaPerkaraSheetAsOwner_ === 'function') {
    const res = ensureBahasaPerkaraSheetAsOwner_(ss, true);
    sheet = res?.sheet || ss.getSheetByName('BahasaPerkara');
    if (res?.created) dicipta = true;
  } else {
    throw new Error('ensureBahasaPerkaraSheetAsOwner_() dalam Code_Urusnizom.js tidak ditemui.');
  }

  if (sheet) {
    try {
      sheet.setTabColor('#0891b2');
      sheet.setRowHeight(1, 36);
      sheet.setColumnWidth(1, 195);
      sheet.setColumnWidth(2, 85);
      sheet.setColumnWidth(3, 75);
      for (let c = 4; c <= 16; c++) {
        sheet.setColumnWidth(c, 175);
      }
      sheet.setColumnWidth(17, 340);

      const lastR = Math.max(sheet.getLastRow(), 2);
      if (lastR > 1) {
        sheet.getRange(2, 2, lastR - 1, 1).setHorizontalAlignment('center');
        sheet
          .getRange(2, 3, lastR - 1, 1)
          .insertCheckboxes()
          .setHorizontalAlignment('center');
        // Lajur E (Jawi) & F (BA) dijajar ke kanan (RTL)
        sheet.getRange(2, 5, lastR - 1, 2).setHorizontalAlignment('right');
        sheet.getRange(2, 17, lastR - 1, 1).setWrap(true);
        sheet
          .getRange(2, 1, lastR - 1, 1)
          .setFontWeight('bold')
          .setBackground('#ecfeff');

        const rules = [
          SpreadsheetApp.newConditionalFormatRule()
            .whenFormulaSatisfied('=AND($A2<>"", $C2=FALSE)')
            .setBackground('#f1f5f9')
            .setFontColor('#94a3b8')
            .setRanges([sheet.getRange(2, 1, lastR - 1, 17)])
            .build(),
        ];
        sheet.setConditionalFormatRules(rules);
        tetapkanPerlindunganAmaran_(sheet.getRange(2, 1, lastR - 1, 1), 'Kod konsep BahasaPerkara — jangan ubah.');
      }
    } catch (styleErr) {
      /* noop */
    }
  }

  return {
    namaTab: 'BahasaPerkara',
    dicipta,
    jumlahBaris: sheet ? sheet.getLastRow() : 0,
  };
}

/**
 * Orkestrasi penyediaan kesemua 5 Lembaran rasmi Sheet Sistem secara idempoten.
 * PENTING: Mengekalkan tab "nizom RPH" di posisi pertama jika wujud, dan hanya memadam
 * tab kosong lalai "Sheet1"/"Helaian1" sekiranya benar-benar kosong.
 * @param {object} pilihan
 * @returns {object}
 */
function inisialisasiSheetSistemLengkap_(pilihan) {
  const mulaMs = Date.now();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sedang sibuk memproses struktur sheet. Sila cuba sebentar lagi.');
  }

  try {
    const opts = pilihan && typeof pilihan === 'object' ? pilihan : {};
    const ss = getSystemSpreadsheet_();
    PropertiesService.getScriptProperties().setProperty('MASTER_SHEET_ID', ss.getId());

    const pemilikAsal = dapatkanInfoPemilikSheetSistem_(ss);
    const infoPemilik = {
      email: String(opts.pemilik_email || pemilikAsal.email || '')
        .trim()
        .toLowerCase(),
      name: String(opts.pemilik_nama || pemilikAsal.name || 'Pengurus nizom').trim(),
      panggilan: String(opts.pemilik_panggilan || pemilikAsal.panggilan || 'Cikgu').trim(),
      jawatan: String(opts.pemilik_jawatan || pemilikAsal.jawatan || 'Pengurus nizom RPH').trim(),
      sapaan: String(opts.pemilik_sapaan || pemilikAsal.sapaan || 'Assalamualaikum / Salam Sejahtera').trim(),
      ia_pengesah_rph: opts.pemilik_pengesah !== false,
      ia_pentadbir_sekolah: opts.pemilik_pentadbir !== false,
    };

    const laporanTabs = [
      siapkanTabsheetTetapanAsas_(ss, opts),
      siapkanTabsheetSenaraiGuru_(ss, infoPemilik),
      siapkanTabsheetMataPelajaran_(ss),
      siapkanTabsheetAIPrompt_(ss),
      siapkanTabsheetBahasaPerkara_(ss),
    ];

    // Kekalkan tab "nizom RPH" di posisi pertama (jika wujud), susun 5 tab rasmi selepasnya
    const allSheets = ss.getSheets();
    const nizomTab =
      allSheets.find(
        sh =>
          String(sh.getName() || '')
            .trim()
            .toLowerCase() === 'nizom rph',
      ) || null;

    let posisi = 1;
    if (nizomTab) {
      try {
        ss.setActiveSheet(nizomTab);
        ss.moveActiveSheet(posisi);
        posisi++;
      } catch (mvErr) {
        /* noop */
      }
    }

    for (const tabName of TAB_RASMI_SISTEM_) {
      const shObj = ss.getSheetByName(tabName);
      if (shObj) {
        try {
          ss.setActiveSheet(shObj);
          ss.moveActiveSheet(posisi);
          posisi++;
        } catch (mvErr2) {
          /* noop */
        }
      }
    }

    // Padam Sheet1/Helaian1 HANYA jika wujud, bukan "nizom RPH", dan kosong sepenuhnya
    const dipadamTabKosong = [];
    ['Sheet1', 'Helaian1'].forEach(namaLalai => {
      const shKosong = ss.getSheetByName(namaLalai);
      if (shKosong && shKosong.getLastRow() === 0 && shKosong.getLastColumn() === 0 && ss.getSheets().length > 1) {
        try {
          ss.deleteSheet(shKosong);
          dipadamTabKosong.push(namaLalai);
        } catch (delErr) {
          /* noop */
        }
      }
    });

    // Fokus pada TetapanAsas (atau nizom RPH jika wujud)
    if (nizomTab) {
      try {
        ss.setActiveSheet(nizomTab);
      } catch (actErr) {
        /* noop */
      }
    } else {
      const shTetapan = ss.getSheetByName('TetapanAsas');
      if (shTetapan) ss.setActiveSheet(shTetapan);
    }

    SpreadsheetApp.flush();

    try {
      if (typeof loadSystemInfoFromSheet_ === 'function') {
        const freshSys = loadSystemInfoFromSheet_();
        if (typeof robustCacheSet_ === 'function') {
          robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
        }
      }
      if (infoPemilik.email && typeof refreshUserInfoCache === 'function') {
        refreshUserInfoCache(infoPemilik.email);
      }
    } catch (syncErr) {
      /* noop */
    }

    return {
      success: true,
      masterSheetId: ss.getId(),
      tabs: laporanTabs,
      tabNizomRphDikekalkan: Boolean(nizomTab),
      tabKosongDipadam: dipadamTabKosong,
      pemilikDidaftar: infoPemilik.email,
      masaMs: Date.now() - mulaMs,
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Memindahkan fail Sheet Sistem ke folder induk khusus jika kini berada di root My Drive.
 * @param {string} namaFolderOptional
 * @returns {object}
 */
function pindahSheetSistemKeFolderInduk_(namaFolderOptional) {
  const ss = getSystemSpreadsheet_();
  const file = DriveApp.getFileById(ss.getId());
  const namaFolder = String(namaFolderOptional || 'nizom RPH').trim() || 'nizom RPH';

  const rootId = DriveApp.getRootFolder().getId();
  const parents = file.getParents();
  const currentParent = parents.hasNext() ? parents.next() : null;
  if (currentParent && currentParent.getId() !== rootId) {
    return {
      dipindah: false,
      folderId: currentParent.getId(),
      folderNama: currentParent.getName(),
      mesej: `Sheet Sistem sudah berada di dalam folder "${currentParent.getName()}".`,
    };
  }

  const rootFolder = DriveApp.getRootFolder();
  const existingIter = rootFolder.getFoldersByName(namaFolder);
  let targetFolder = null;
  while (existingIter.hasNext()) {
    const cand = existingIter.next();
    if (!cand.isTrashed?.()) {
      targetFolder = cand;
      break;
    }
  }
  if (!targetFolder) {
    targetFolder = rootFolder.createFolder(namaFolder);
  }

  file.moveTo(targetFolder);
  return {
    dipindah: true,
    folderId: targetFolder.getId(),
    folderNama: targetFolder.getName(),
    mesej: `Sheet Sistem berjaya dipindahkan ke folder "${targetFolder.getName()}".`,
  };
}

/**
 * Mengesahkan sama ada folder Drive wujud dan belum dipindahkan ke Trash.
 * @param {string} id
 * @returns {boolean}
 */
function disediakanAsetDriveValidateFolder_(id) {
  const cleanId = String(id || '').trim();
  if (!cleanId) return false;
  try {
    const f = DriveApp.getFolderById(cleanId);
    return Boolean(f && !f.isTrashed?.());
  } catch (e) {
    return false;
  }
}

/**
 * Menyediakan folder PerkaraRPH, FotoGuru dan Google Doc Templat Gabungan RPH secara idempoten.
 * @returns {object}
 */
function sediakanAsetDriveSistem_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Sistem sibuk menyediakan aset Google Drive. Sila cuba sebentar lagi.');
  }
  try {
    const ss = getSystemSpreadsheet_();
    const shTetapan = ss.getSheetByName('TetapanAsas');
    if (!shTetapan) {
      throw new Error('Lembaran TetapanAsas belum wujud. Sila jalankan Langkah 1 terlebih dahulu.');
    }

    const kv = readKeyValueSheet_(shTetapan).map;
    const perkaraId = ensureSystemSubfolder_(kv.id_folder_perkara_rph || '', 'PerkaraRPH');
    const fotoId = ensureSystemSubfolder_(kv.id_folder_foto_guru || '', 'FotoGuru');
    let templateId = String(kv.id_gdoc_templat_rph || '').trim();

    let templatSah = false;
    if (templateId) {
      try {
        const docFile = DriveApp.getFileById(templateId);
        if (docFile && !docFile.isTrashed() && docFile.getMimeType() === MimeType.GOOGLE_DOCS) {
          templatSah = true;
        }
      } catch (e) {
        Logger.log(`sediakanAsetDriveSistem_ amaran semakan templat: ${e?.message || e}`);
      }
    }
    if (!templatSah) {
      templateId = wujudkanDocTemplatRPH(kv.id_logo_sekolah || '');
    }

    writeKeyValueSheet_(shTetapan, {
      id_folder_perkara_rph: perkaraId,
      id_folder_foto_guru: fotoId,
      id_gdoc_templat_rph: templateId,
    });

    const props = PropertiesService.getScriptProperties();
    props.setProperties(
      {
        ID_FOLDER_PERKARA_RPH: perkaraId,
        ID_FOLDER_FOTO_GURU: fotoId,
        ID_DOC_TEMPLATE_RPH: templateId,
      },
      false,
    );

    const freshSys = loadSystemInfoFromSheet_();
    if (typeof robustCacheSet_ === 'function') {
      robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    }

    return {
      id_folder_perkara_rph: perkaraId,
      id_folder_foto_guru: fotoId,
      id_gdoc_templat_rph: templateId,
      mesej: 'Aset global Google Drive (PerkaraRPH, FotoGuru, Templat Gabungan RPH) berjaya disahkan/dijana.',
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menguji ping HTTP terus ke Owner Relay URL (tanpa token/OAuth) untuk mengesahkan
 * deployment ialah USER_DEPLOYING + ANYONE_ANONYMOUS.
 * @param {string} ownerRelayUrl
 * @returns {object}
 */
function ujiPingOwnerRelayLangsung_(ownerRelayUrl) {
  const cleanUrl = String(ownerRelayUrl || '').trim();
  if (!cleanUrl || !isValidOwnerRelayExecUrl_(cleanUrl)) {
    return {
      lulus: false,
      statusCode: 0,
      mesej: 'Format URL Owner Relay /exec tidak sah.',
    };
  }

  const fetchUrls = typeof buildOwnerRelayFetchUrls_ === 'function' ? buildOwnerRelayFetchUrls_(cleanUrl) : [cleanUrl];
  const pingPayload = JSON.stringify({ action: 'ping_owner_relay', ts: Date.now() });
  let lastFetchErr = '';

  for (const fetchUrl of fetchUrls) {
    try {
      const res = UrlFetchApp.fetch(fetchUrl, {
        method: 'post',
        contentType: 'application/json',
        muteHttpExceptions: true,
        followRedirects: true,
        payload: pingPayload,
      });
      const code = res.getResponseCode();
      const txt = String(res.getContentText() || '');
      let parsed = null;
      try {
        parsed = JSON.parse(txt);
      } catch (jsonErr) {
        /* noop */
      }

      if (code >= 200 && code < 300 && parsed && typeof parsed.success !== 'undefined') {
        return {
          lulus: true,
          statusCode: code,
          urlDiuji: fetchUrl,
          pong: Boolean(parsed.pong),
          mesej: `Semakan sambungan Owner Relay berjaya (HTTP ${code}, respons JSON sah untuk ANYONE_ANONYMOUS).`,
        };
      }

      const txtLower = txt.toLowerCase();
      if (txtLower.includes('accounts.google.com') || txtLower.includes('<html')) {
        return {
          lulus: false,
          statusCode: code,
          urlDiuji: fetchUrl,
          mesej:
            'Owner Relay memulangkan halaman log masuk HTML — pastikan "Who has access" ditetapkan kepada "Anyone" (bukan Domain atau Only myself).',
        };
      }
      lastFetchErr = `HTTP ${code} — respons bukan JSON yang sah.`;
    } catch (fetchErr) {
      lastFetchErr = fetchErr?.message || String(fetchErr);
    }
  }

  return {
    lulus: false,
    statusCode: 0,
    mesej:
      lastFetchErr ?
        `Ralat sambungan ke Owner Relay: ${lastFetchErr}`
      : 'Owner Relay tidak memberikan respons JSON yang sah.',
  };
}

/**
 * Mendaftarkan dan mengesahkan pautan aplikasi (Owner Relay & Aplikasi Utama Web App)
 * serta menyimpan URL Editor Apps Script (gas_url).
 * ID deployment diekstrak secara automatik daripada URL masing-masing.
 * @param {object} payload
 * @returns {object}
 */
function daftarDanSahkanKeduaDeployment_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Sistem sibuk mengemas kini pautan deployment. Sila cuba sebentar lagi.');
  }
  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const ss = getSystemSpreadsheet_();
    let shTetapan = ss.getSheetByName('TetapanAsas');
    if (!shTetapan) {
      siapkanTabsheetTetapanAsas_(ss, {});
      shTetapan = ss.getSheetByName('TetapanAsas');
    }

    const gasUrl = String(p.gas_url || '').trim() || getCurrentGasEditorUrl_();
    const uiUrl = String(p.webapp_url || '').trim();
    const relayUrl = String(p.owner_relay_url || '').trim();

    if (gasUrl && !/^https:\/\/script\.google\.com\//i.test(gasUrl)) {
      throw new Error('URL Editor Google Apps Script (gas_url) tidak sah.');
    }
    if (!relayUrl || !isValidOwnerRelayExecUrl_(relayUrl)) {
      throw new Error(
        'Pautan Akses Pengurus (owner_relay_url) mestilah alamat /exec yang sah (cth: https://script.google.com/macros/s/.../exec).',
      );
    }
    if (!uiUrl || !isValidOwnerRelayExecUrl_(uiUrl)) {
      throw new Error(
        'Pautan Aplikasi Guru (webapp_url) mestilah alamat /exec yang sah (cth: https://script.google.com/a/macros/moe-dl.edu.my/s/.../exec).',
      );
    }

    writeKeyValueSheet_(shTetapan, {
      gas_url: gasUrl,
      owner_relay_url: relayUrl,
      webapp_url: uiUrl,
    });

    if (gasUrl) {
      PropertiesService.getScriptProperties().setProperty('GAS_URL', gasUrl);
    }

    const uiReg = registerUiDeploymentFromSheet_();
    const relaySetup =
      typeof setupOwnerRelayDeployment_ === 'function' ?
        setupOwnerRelayDeployment_(relayUrl)
      : setupOwnerRelayDeployment(relayUrl);
    if (!relaySetup?.success) {
      throw new Error(relaySetup?.error || 'Gagal menyimpan pautan akses pengurus.');
    }

    const pingResult = ujiPingOwnerRelayLangsung_(relayUrl);
    const statusRelay =
      typeof getOwnerRelayStatus_ === 'function' ? getOwnerRelayStatus_(null) : apiGetOwnerRelayStatus();

    return {
      gasUrl,
      scriptId: extractScriptIdFromGasUrl_(gasUrl) || String(ScriptApp.getScriptId() || '').trim(),
      uiDeployment: uiReg,
      ownerRelay: relaySetup.data,
      pingResult,
      relayStatus: statusRelay?.success ? statusRelay.data : null,
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Memasang semua trigger sistem secara idempoten (Queue, Analytics, Daily Cache Refresh, GitHub Release).
 * @returns {object}
 */
function pasangSemuaTriggerSistem_() {
  const keputusan = {
    queue: null,
    analytics: null,
    dailyCacheRefresh: 'sedia_ada',
    githubReleaseCheck: 'sedia_ada',
    calendarSync: 'dilangkau',
  };

  if (typeof setupQueueSystemComplete === 'function') {
    keputusan.queue = setupQueueSystemComplete();
  }
  if (typeof setupAnalyticsTriggers === 'function') {
    keputusan.analytics = setupAnalyticsTriggers();
  }

  const triggers = ScriptApp.getProjectTriggers();
  const adaDailyRefresh = triggers.some(t => t.getHandlerFunction() === 'dailyCacheRefresh');
  const adaGithubCheck = triggers.some(t => t.getHandlerFunction() === 'semakKemasKiniGitHubBerkala');

  if (!adaDailyRefresh) {
    ScriptApp.newTrigger('dailyCacheRefresh').timeBased().everyDays(1).atHour(6).create();
    keputusan.dailyCacheRefresh = 'dicipta_baharu';
  }
  if (!adaGithubCheck && typeof semakKemasKiniGitHubBerkala === 'function') {
    ScriptApp.newTrigger('semakKemasKiniGitHubBerkala').timeBased().everyDays(1).atHour(7).create();
    keputusan.githubReleaseCheck = 'dicipta_baharu';
  }

  let adaCalendarWeekly = false;
  let adaCalendarDaily = false;
  const defaultSesi =
    typeof getDefaultSesi_ === 'function' ?
      typeof resolveValidSesi_ === 'function' ?
        resolveValidSesi_(getDefaultSesi_())
      : getDefaultSesi_()
    : '';

  if (typeof inspectCalendarTriggersForSession_ === 'function' && defaultSesi) {
    const defaultCalInsp = inspectCalendarTriggersForSession_(defaultSesi);
    adaCalendarWeekly = Boolean(defaultCalInsp?.weeklyCount > 0);
    adaCalendarDaily = Boolean(defaultCalInsp?.dailyCount > 0);
  } else {
    for (const trig of triggers) {
      const cfn = trig.getHandlerFunction();
      if (typeof CALENDAR_SYNC_WEEKLY_HANDLER === 'string' && cfn === CALENDAR_SYNC_WEEKLY_HANDLER) {
        adaCalendarWeekly = true;
      }
      if (typeof CALENDAR_SYNC_DAILY_HANDLER === 'string' && cfn === CALENDAR_SYNC_DAILY_HANDLER) {
        adaCalendarDaily = true;
      }
    }
  }

  if (typeof setupCalendarSyncTriggersAsOwner_ === 'function' && defaultSesi) {
    const defaultExtra =
      typeof readKalendarPdpExtraFromSesi_ === 'function' ? readKalendarPdpExtraFromSesi_(defaultSesi) : null;
    const defaultIsArchived = String(defaultExtra?.sInfo?.status_sesi || '').toLowerCase() === 'arkib';
    const defaultExplicitOff = defaultExtra?.cfg?.aktif === false;

    if (defaultIsArchived) {
      keputusan.calendarSync = 'dilangkau_arkib';
    } else if (!adaCalendarWeekly || !adaCalendarDaily) {
      if (defaultExplicitOff && !adaCalendarWeekly && !adaCalendarDaily) {
        keputusan.calendarSync = 'dinyahaktif';
      } else {
        try {
          setupCalendarSyncTriggersAsOwner_(defaultSesi, true);
          keputusan.calendarSync = adaCalendarWeekly || adaCalendarDaily ? 'dibaiki' : 'dicipta_baharu';
        } catch (calTrigErr) {
          keputusan.calendarSync = `ralat: ${calTrigErr.message}`;
        }
      }
    } else {
      if (typeof ensureCalendarTriggersMappedForSessionAsOwner_ === 'function') {
        try {
          ensureCalendarTriggersMappedForSessionAsOwner_(defaultSesi);
        } catch (mapErr) {
          /* noop */
        }
      }
      keputusan.calendarSync = 'sedia_ada';
    }
  }

  // Semak dan baiki sesi aktif lain yang pernah mengaktifkan trigger kalendar jika salah satu triggernya hilang
  const repairedOtherSessions = [];
  if (
    typeof inspectCalendarTriggersForSession_ === 'function' &&
    typeof setupCalendarSyncTriggersAsOwner_ === 'function' &&
    typeof getSystemInfo_ === 'function'
  ) {
    try {
      const sysInfo = getSystemInfo_(false) || {};
      const allSesi = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
      allSesi.forEach(sKey => {
        if (!sKey || sKey === defaultSesi) return;
        try {
          const sInfoOther = getSessionInfo(sKey, true) || {};
          if (String(sInfoOther.status_sesi || '').toLowerCase() === 'arkib') return;
          const kCfgOther = sInfoOther.tetapan_tambahan?.kalendar_pdp;
          if (!kCfgOther || kCfgOther.aktif !== true) return;
          const otherInsp = inspectCalendarTriggersForSession_(sKey);
          if (!otherInsp || otherInsp.weeklyCount === 0 || otherInsp.dailyCount === 0) {
            setupCalendarSyncTriggersAsOwner_(sKey, true);
            repairedOtherSessions.push(sKey);
          } else if (typeof ensureCalendarTriggersMappedForSessionAsOwner_ === 'function') {
            ensureCalendarTriggersMappedForSessionAsOwner_(sKey);
          }
        } catch (otherErr) {
          /* noop */
        }
      });
    } catch (sysErr) {
      /* noop */
    }
  }

  keputusan.calendarSyncDetail = {
    sesi: defaultSesi,
    adaMingguan: adaCalendarWeekly,
    adaHarian: adaCalendarDaily,
    sesiLainDibaiki: repairedOtherSessions,
  };

  return keputusan;
}

/**
 * Mengaktifkan runtime awal: selaraskan ScriptProperties, pasang trigger, cipta sesi pertama (pilihan),
 * dan segarkan semua cache sistem serta guru.
 * @param {object} opsi
 * @returns {object}
 */
function aktifkanRuntimePemasanganAwal_(opsi) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Sistem sibuk mengaktifkan runtime awal. Sila cuba sebentar lagi.');
  }
  try {
    const opts = opsi && typeof opsi === 'object' ? opsi : {};
    const ss = getSystemSpreadsheet_();
    PropertiesService.getScriptProperties().setProperty('MASTER_SHEET_ID', ss.getId());

    const sysInfo = loadSystemInfoFromSheet_();

    // Cipta sesi pertama dahulu supaya defaultSesi, peta_sesi & hari_cuti_minggu sedia sebelum trigger dipasang
    let sesiDicipta = null;
    if (opts.ciptaSesi && opts.sesiBaharu?.tahun_persekolahan) {
      const sesiBaru = String(opts.sesiBaharu.tahun_persekolahan || '').trim();
      const sudahAda = (sysInfo.senarai_sesi || []).some(s => String(s).toLowerCase() === sesiBaru.toLowerCase());
      if (!sudahAda) {
        sesiDicipta = createSessionAsOwner_(opts.sesiBaharu);
        if (typeof setSesiSemasaAsOwner_ === 'function') {
          setSesiSemasaAsOwner_({ sesi: sesiBaru });
        }
      }
    }

    let triggersRes = null;
    if (opts.pasangTrigger !== false) {
      triggersRes = pasangSemuaTriggerSistem_();
    }

    const cacheRes = typeof refreshAllCaches === 'function' ? refreshAllCaches() : null;
    const userCacheRes = typeof refreshAllUserCaches === 'function' ? refreshAllUserCaches() : null;

    return {
      triggers: triggersRes,
      sesiDicipta,
      cacheSistem: cacheRes,
      cacheGuru: userCacheRes,
      statusKesihatan: semakKeadaanPemasanganAsas_(),
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengumpul status penuh kesemua 7 semakan kesihatan sistem untuk Bestari Pemasangan.
 * @returns {object}
 */
function semakKeadaanPemasanganAsas_() {
  const fallbackScriptId = (() => {
    try {
      return String(ScriptApp.getScriptId() || '').trim();
    } catch (e) {
      return '';
    }
  })();
  const fallbackGasUrl =
    typeof buildGasEditorUrl_ === 'function' ? buildGasEditorUrl_(fallbackScriptId)
    : fallbackScriptId ? `https://script.google.com/home/projects/${fallbackScriptId}/edit`
    : '';

  const ss = getSystemSpreadsheet_();
  let diRootMyDrive = true;
  let parentFolder = null;
  let parentFolderName = 'My Drive';
  let driveAccessError = '';

  try {
    const ssFile = DriveApp.getFileById(ss.getId());
    const rootId = DriveApp.getRootFolder().getId();
    const parents = ssFile.getParents();
    parentFolder = parents.hasNext() ? parents.next() : null;
    diRootMyDrive = !parentFolder || parentFolder.getId() === rootId;
    parentFolderName = parentFolder ? parentFolder.getName() : 'My Drive';
  } catch (driveErr) {
    driveAccessError = String(driveErr?.message || driveErr || '');
    Logger.log(`semakKeadaanPemasanganAsas_ amaran DriveApp: ${driveAccessError}`);
  }

  const shTetapan = ss.getSheetByName('TetapanAsas');
  const kv = shTetapan ? readKeyValueSheet_(shTetapan).map : {};
  const pemilikInfo = dapatkanInfoPemilikSheetSistem_(ss);

  const semakTabs = {};
  let semuaTabWujud = true;
  for (const namaTab of TAB_RASMI_SISTEM_) {
    const wujud = Boolean(ss.getSheetByName(namaTab));
    semakTabs[namaTab] = wujud;
    if (!wujud) semuaTabWujud = false;
  }

  const adaPengurus = semakAdaPengurusAktifDalamSheet_(ss);
  const perkaraOk = driveAccessError ? false : disediakanAsetDriveValidateFolder_(kv.id_folder_perkara_rph);
  const fotoOk = driveAccessError ? false : disediakanAsetDriveValidateFolder_(kv.id_folder_foto_guru);
  let templatOk = false;
  if (!driveAccessError && kv.id_gdoc_templat_rph) {
    try {
      const tf = DriveApp.getFileById(String(kv.id_gdoc_templat_rph).trim());
      templatOk = Boolean(tf && !tf.isTrashed() && tf.getMimeType() === MimeType.GOOGLE_DOCS);
    } catch (tErr) {
      /* noop */
    }
  }

  const relayUrl = String(kv.owner_relay_url || '').trim();
  const uiUrl = String(kv.webapp_url || '').trim();
  const gasUrl = String(kv.gas_url || '').trim() || fallbackGasUrl;
  const derivedUiDepId = extractDeploymentIdFromUrl_(uiUrl);
  const derivedRelayDepId = extractDeploymentIdFromUrl_(relayUrl);
  const relayUrlSah = Boolean(relayUrl && isValidOwnerRelayExecUrl_(relayUrl));
  const uiUrlSah = Boolean(uiUrl && isValidOwnerRelayExecUrl_(uiUrl));

  let triggers = [];
  let triggerError = '';
  try {
    triggers = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction());
  } catch (trErr) {
    triggerError = String(trErr?.message || trErr || '');
  }
  const triggerOk =
    triggers.includes('processAllQueues') &&
    triggers.includes('dailyCacheRefresh') &&
    triggers.includes('semakKemasKiniGitHubBerkala');

  const senaraiSesi = typeof parseSenaraiSesi_ === 'function' ? parseSenaraiSesi_(kv.senarai_sesi) : [];
  const sesiSemasa = String(kv.sesi_semasa || '').trim();
  const sesiOk = senaraiSesi.length > 0 && Boolean(sesiSemasa);

  const masterProp = String(PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID') || '').trim();

  const senaraiSemak = [
    {
      kod: 'OWNER_RELAY',
      label: 'Pautan Akses Pengurus (Owner Relay)',
      lulus: relayUrlSah,
      butiran: relayUrlSah ? 'Sudah disimpan' : 'Belum diisi',
    },
    {
      kod: 'UI_WEBAPP',
      label: 'Pautan Aplikasi Utama Guru (Web App)',
      lulus: uiUrlSah,
      butiran: uiUrlSah ? 'Sudah disimpan' : 'Belum diisi',
    },
    {
      kod: 'FOLDER_INDUK',
      label: 'Fail Utama Disusun dalam Folder Khusus Drive',
      lulus: !driveAccessError && !diRootMyDrive && Boolean(masterProp),
      butiran:
        driveAccessError ? 'Memerlukan semakan kebenaran Google Drive'
        : diRootMyDrive ? 'Masih di ruang utama My Drive'
        : parentFolderName,
    },
    {
      kod: 'TABSHEET_DAN_PENGURUS',
      label: '5 Helaian Asas Sistem & Pentadbir Pertama Aktif',
      lulus: semuaTabWujud && adaPengurus,
      butiran:
        semuaTabWujud ?
          adaPengurus ? '5/5 helaian & pentadbir aktif'
          : '5/5 helaian, pentadbir belum didaftar'
        : 'Helaian belum lengkap',
    },
    {
      kod: 'ASET_DRIVE',
      label: 'Folder & Templat Google Drive (PerkaraRPH, FotoGuru, Templat RPH)',
      lulus: perkaraOk && fotoOk && templatOk,
      butiran:
        driveAccessError ?
          'Menunggu kebenaran Google Drive'
        : [
            perkaraOk ? 'PerkaraRPH✓' : 'PerkaraRPH✗',
            fotoOk ? 'FotoGuru✓' : 'FotoGuru✗',
            templatOk ? 'Templat✓' : 'Templat✗',
          ].join(' · '),
    },
    {
      kod: 'TRIGGER_DAN_CACHE',
      label: 'Penjadualan Automatik & Penyegaran Data',
      lulus: triggerOk && Boolean(masterProp),
      butiran: triggerError ? 'Menunggu kebenaran penjadualan' : `${triggers.length} jadual aktif`,
    },
    {
      kod: 'SESI_PERTAMA',
      label: 'Sesi Persekolahan Pertama Ditetapkan',
      lulus: sesiOk,
      butiran: sesiOk ? `Sesi semasa: ${sesiSemasa}` : 'Belum ada sesi persekolahan',
    },
  ];

  const bilLulus = senaraiSemak.filter(item => item.lulus).length;
  const namaSekolahClean = String(kv.nama_sekolah || '').trim();
  const sebabKritikal = [];
  if (!shTetapan) sebabKritikal.push('TIADA_TETAPAN_ASAS');
  if (!adaPengurus) sebabKritikal.push('TIADA_PENGURUS');
  if (!namaSekolahClean) sebabKritikal.push('NAMA_SEKOLAH_KOSONG');
  if (!sesiOk) sebabKritikal.push('TIADA_SESI');
  const pascaPemasangan = kiraStatusPascaPemasangan_(ss);

  return {
    scriptId: extractScriptIdFromGasUrl_(gasUrl) || fallbackScriptId,
    gasUrl,
    driveAccessError,
    triggerError,
    masterSheetId: ss.getId(),
    masterSheetName: ss.getName(),
    diRootMyDrive,
    parentFolderName,
    pemilik: pemilikInfo,
    tabsStatus: semakTabs,
    semuaTabWujud,
    adaPengurus,
    asetDrive: {
      id_folder_perkara_rph: String(kv.id_folder_perkara_rph || ''),
      id_folder_foto_guru: String(kv.id_folder_foto_guru || ''),
      id_gdoc_templat_rph: String(kv.id_gdoc_templat_rph || ''),
      perkaraOk,
      fotoOk,
      templatOk,
    },
    tetapanAsas: {
      nama_sekolah: namaSekolahClean,
      emel_sekolah: String(kv.emel_sekolah || ''),
      aras_kelas: String(kv.aras_kelas || 'Tingkatan'),
      bahasa_rph_aktif: String(kv.bahasa_rph_aktif || '').trim() || 'BM|Jawi|BA|BI|BC|BT|IBN|KDZ|SEM|FR|JP|DE|KR',
      gas_url: gasUrl,
      owner_relay_url: relayUrl,
      webapp_url: uiUrl,
      deployment_id: derivedUiDepId,
      owner_relay_deployment_id: derivedRelayDepId,
      versi_sistem: String(kv.versi_sistem || (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0')),
      github_repo: String(
        kv.github_repo ||
          (typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH'),
      ),
      senarai_sesi: senaraiSesi,
      sesi_semasa: sesiSemasa,
    },
    triggersAktif: triggers,
    senaraiSemak,
    bilLulus,
    jumlahSemakan: senaraiSemak.length,
    semuaSiap: bilLulus === senaraiSemak.length,
    perluKunciBestari: sebabKritikal.length > 0,
    sebabKritikal,
    pascaPemasangan,
  };
}

/**
 * Mengira status pasca-pemasangan ringan: bilangan guru aktif & status Kunci API Gemini AI.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ssOptional
 * @returns {{ bilanganGuruAktif: number, adaKunciApiAi: boolean }}
 */
function kiraStatusPascaPemasangan_(ssOptional) {
  let bilanganGuruAktif = 0;
  let adaKunciApiAi = false;

  try {
    const ss = ssOptional || getSystemSpreadsheet_();
    const shGuru = ss ? ss.getSheetByName('SenaraiGuru') : null;
    if (shGuru && shGuru.getLastRow() > 1) {
      const numCols = Math.min(Math.max(shGuru.getLastColumn(), 12), 13);
      const rows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, numCols).getValues();
      for (const row of rows) {
        const email = String(row[0] || '').trim();
        const isAktif =
          String(row[11] || '')
            .trim()
            .toLowerCase() === 'ya';
        if (email && isAktif) {
          bilanganGuruAktif += 1;
        }
      }
    }
  } catch (guruErr) {
    Logger.log(`kiraStatusPascaPemasangan_ amaran guru: ${guruErr?.message || guruErr}`);
  }

  try {
    const rawKeys = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEYS');
    if (rawKeys) {
      const parsed = JSON.parse(rawKeys);
      if (Array.isArray(parsed)) {
        adaKunciApiAi = parsed.some(k => String(k || '').trim().length >= 10);
      }
    }
  } catch (aiErr) {
    Logger.log(`kiraStatusPascaPemasangan_ amaran AI keys: ${aiErr?.message || aiErr}`);
  }

  return { bilanganGuruAktif, adaKunciApiAi };
}

/**
 * Penilaian ringan status pemasangan untuk kegunaan doGet() pada Web App nRPH_Urusnizom.html.
 * Mengasingkan syarat kritikal (kunci Mod Fokus Bestari) daripada kekurangan bukan kritikal
 * supaya pentadbir sekolah sedia ada tidak terkunci keluar semasa menaik taraf versi.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ssOptional
 * @returns {object}
 */
function nilaiStatusPemasanganWebApp_(ssOptional) {
  const hasil = {
    perluKunciBestari: false,
    sebabKritikal: [],
    adaTetapanAsas: false,
    adaPengurusAktif: false,
    namaSekolah: '',
    adaSesi: false,
    pascaPemasangan: {
      bilanganGuruAktif: 0,
      adaKunciApiAi: false,
    },
  };

  try {
    const ss = ssOptional || getSystemSpreadsheet_();
    if (!ss) {
      hasil.perluKunciBestari = true;
      hasil.sebabKritikal.push('TIADA_SHEET_SISTEM');
      return hasil;
    }

    const shTetapan = ss.getSheetByName('TetapanAsas');
    hasil.adaTetapanAsas = Boolean(shTetapan);
    const kv = shTetapan ? readKeyValueSheet_(shTetapan).map : {};
    hasil.namaSekolah = String(kv.nama_sekolah || '').trim();
    const senaraiSesi = typeof parseSenaraiSesi_ === 'function' ? parseSenaraiSesi_(kv.senarai_sesi) : [];
    const sesiSemasa = String(kv.sesi_semasa || '').trim();
    hasil.adaSesi = senaraiSesi.length > 0 && Boolean(sesiSemasa);
    hasil.adaPengurusAktif = semakAdaPengurusAktifDalamSheet_(ss);

    if (!hasil.adaTetapanAsas) hasil.sebabKritikal.push('TIADA_TETAPAN_ASAS');
    if (!hasil.adaPengurusAktif) hasil.sebabKritikal.push('TIADA_PENGURUS');
    if (!hasil.namaSekolah) hasil.sebabKritikal.push('NAMA_SEKOLAH_KOSONG');
    if (!hasil.adaSesi) hasil.sebabKritikal.push('TIADA_SESI');
    hasil.perluKunciBestari = hasil.sebabKritikal.length > 0;
    hasil.pascaPemasangan = kiraStatusPascaPemasangan_(ss);
  } catch (err) {
    Logger.log(`nilaiStatusPemasanganWebApp_ amaran: ${err?.message || err}`);
  }

  return hasil;
}

/**
 * Mengesahkan Pemilik Google Sheet sebagai pengguna Bootstrap sementara bagi Web App
 * HANYA apabila belum ada sebarang Pengurus aktif dalam lembaran SenaraiGuru.
 * @returns {object|null} Objek userInfo bootstrap atau null jika tidak layak
 */
function dapatkanPenggunaBootstrapWebApp_() {
  try {
    const activeEmail = String(Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    if (!activeEmail) return null;

    const ss = getSystemSpreadsheet_();
    if (!ss) return null;

    // Sebaik sahaja sudah ada pengurus aktif dalam SenaraiGuru, laluan bootstrap ditutup sepenuhnya
    if (semakAdaPengurusAktifDalamSheet_(ss)) {
      return null;
    }

    const ownerInfo = dapatkanInfoPemilikSheetSistem_(ss);
    if (!ownerInfo?.email || ownerInfo.email !== activeEmail) {
      return null;
    }

    return {
      authorized: true,
      bootstrapOwner: true,
      emel_guru: activeEmail,
      nama_guru: ownerInfo.name || 'Pemilik nizom RPH',
      panggilan: ownerInfo.panggilan || 'Cikgu',
      jawatan: ownerInfo.jawatan || 'Pemilik / Pengurus nizom RPH',
      sapaan: ownerInfo.sapaan || 'Assalamualaikum / Salam Sejahtera',
      id_foto: '',
      ia_pengesah_rph: true,
      ia_pentadbir_sekolah: true,
      ia_pengurus_nizom: true,
      ia_pelawat: false,
      tema_ui: 'cerah',
      aktif: true,
      tarikh_akhir_aktif: '',
    };
  } catch (err) {
    Logger.log(`dapatkanPenggunaBootstrapWebApp_ amaran: ${err?.message || err}`);
    return null;
  }
}

// ==========================================
// API RPC UNTUK DIALOG BESTARI_PEMASANGAN.HTML
// ==========================================

function apiBestariDapatkanStatus() {
  let fallbackScriptId = '';
  let fallbackGasUrl = '';
  try {
    fallbackScriptId = String(ScriptApp.getScriptId() || '').trim();
    fallbackGasUrl =
      typeof buildGasEditorUrl_ === 'function' ? buildGasEditorUrl_(fallbackScriptId)
      : fallbackScriptId ? `https://script.google.com/home/projects/${fallbackScriptId}/edit`
      : '';
  } catch (idErr) {
    /* noop */
  }

  let stage = 'ensurePemilikAtauPengurusBootstrap_';
  try {
    ensurePemilikAtauPengurusBootstrap_();
    stage = 'semakKeadaanPemasanganAsas_';
    return { success: true, data: semakKeadaanPemasanganAsas_(), error: null };
  } catch (err) {
    let authUrl = '';
    try {
      const info = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL);
      if (info && info.getAuthorizationUrl) {
        authUrl = String(info.getAuthorizationUrl() || '');
      }
    } catch (aiErr) {
      /* noop */
    }
    return {
      success: false,
      data: {
        scriptId: fallbackScriptId,
        gasUrl: fallbackGasUrl,
        stage,
        authUrl,
      },
      error: String(err?.message || err),
    };
  }
}

function apiBestariPindahFolderInduk(namaFolder) {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const res = pindahSheetSistemKeFolderInduk_(namaFolder);
    return {
      success: true,
      data: { pindah: res, status: semakKeadaanPemasanganAsas_() },
      error: null,
    };
  } catch (err) {
    return { success: false, data: null, error: String(err?.message || err) };
  }
}

function apiBestariInisialisasiSheet(payloadJson) {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const opts = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : payloadJson || {};
    const res = inisialisasiSheetSistemLengkap_(opts);
    return {
      success: true,
      data: { init: res, status: semakKeadaanPemasanganAsas_() },
      error: null,
    };
  } catch (err) {
    return { success: false, data: null, error: String(err?.message || err) };
  }
}

function apiBestariSediaAsetDrive() {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const res = sediakanAsetDriveSistem_();
    return {
      success: true,
      data: { aset: res, status: semakKeadaanPemasanganAsas_() },
      error: null,
    };
  } catch (err) {
    return { success: false, data: null, error: String(err?.message || err) };
  }
}

function apiBestariDaftarDanUjiDeployment(payloadJson) {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const p = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : payloadJson || {};
    const res = daftarDanSahkanKeduaDeployment_(p);
    return {
      success: true,
      data: { deployment: res, status: semakKeadaanPemasanganAsas_() },
      error: null,
    };
  } catch (err) {
    return { success: false, data: null, error: String(err?.message || err) };
  }
}

function apiBestariAktifkanRuntime(payloadJson) {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    const p = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : payloadJson || {};
    const res = aktifkanRuntimePemasanganAwal_(p);
    return { success: true, data: res, error: null };
  } catch (err) {
    return { success: false, data: null, error: String(err?.message || err) };
  }
}
