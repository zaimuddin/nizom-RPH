/**
 * Modul Pemasangan Pantas & Bootstrap Sheet Sistem — nizom RPH
 *
 * Menguruskan:
 * 1. Pengesanan keizinan OAuth penuh dan paparan panduan Tetapan Semula Akaun DELIMa.
 * 2. Pengawal pemilikan bootstrap sebelum pengurus didaftarkan.
 * 3. Pembinaan & pemformatan penuh kesemua 5 tabsheet rasmi Sheet Sistem
 *    (TetapanAsas, SenaraiGuru, MataPelajaran, AIPrompt, BahasaPerkara)
 *    secara idempoten tanpa memadam data sedia ada atau tab asal "nizom RPH".
 * 4. API & pembantu untuk Bestari_Pemasangan.html (Langkah 0 hingga 5).
 */

var TAB_RASMI_SISTEM_ = [
  'TetapanAsas',
  'SenaraiGuru',
  'MataPelajaran',
  'AIPrompt',
  'BahasaPerkara',
];

var SENARAI_GURU_HEADERS_ = [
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

var MATA_PELAJARAN_HEADERS_ = [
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
  return String(str === undefined || str === null ? '' : str)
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
  var bilBaris = data2D.length;
  var bilLajur = data2D[0].length;
  if (bilLajur === 0) return;

  var perluBaris = barisMula + bilBaris - 1;
  var perluLajur = lajurMula + bilLajur - 1;
  var maksBaris = sheet.getMaxRows();
  var maksLajur = sheet.getMaxColumns();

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
    var sheet = range.getSheet();
    var targetA1 = range.getA1Notation();
    var existing = sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE) || [];
    for (var i = 0; i < existing.length; i++) {
      try {
        if (existing[i].getRange().getA1Notation() === targetA1) {
          existing[i].setDescription(keterangan);
          existing[i].setWarningOnly(true);
          return;
        }
      } catch (innerErr) {}
    }
    var prot = range.protect().setDescription(keterangan);
    prot.setWarningOnly(true);
  } catch (err) {}
}

/**
 * Menghasilkan halaman HTML panduan Tetapan Semula Akaun DELIMa apabila kebenaran OAuth tidak penuh.
 * Mengekalkan semua 7 langkah rasmi dengan penggayaan kad moden dan responsif.
 * @param {string} konteks - 'sheet' (modal Google Sheet) atau 'webapp' (halaman penuh Web App)
 * @returns {string}
 */
function binaHtmlPanduanTetapanSemulaOAuth_(konteks) {
  var isWebApp = String(konteks || 'sheet') === 'webapp';
  var appUrl = '';
  try {
    var sys = typeof getSystemInfo === 'function' ? getSystemInfo(false) : null;
    appUrl = (sys && sys.webapp_url) || '';
  } catch (e) {}

  var html =
    '<!DOCTYPE html><html><head><meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1" />' +
    '<style>' +
    '*{box-sizing:border-box;}' +
    'body{margin:0;padding:' + (isWebApp ? '24px 16px' : '14px') + ';font-family:"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:' + (isWebApp ? '#f8fafc' : '#ffffff') + ';color:#1e293b;line-height:1.55;}' +
    '.card{max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #fecaca;border-radius:16px;box-shadow:0 12px 30px -12px rgba(220,38,38,0.18);overflow:hidden;}' +
    '.hdr{background:linear-gradient(135deg,#fef2f2 0%,#fff1f2 100%);border-bottom:1px solid #fecaca;padding:18px 22px;display:flex;align-items:flex-start;gap:12px;}' +
    '.badge{width:40px;height:40px;border-radius:12px;background:#fee2e2;color:#dc2626;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;}' +
    'h2{margin:0;font-size:17px;font-weight:800;color:#b91c1c;line-height:1.35;}' +
    '.sub{margin:4px 0 0;font-size:12.5px;color:#7f1d1d;}' +
    '.body{padding:18px 22px;}' +
    '.intro{margin:0 0 12px;font-size:13.5px;font-weight:700;color:#0f172a;}' +
    '.steps{margin:0;padding:0;list-style:none;counter-reset:step;}' +
    '.steps li{counter-increment:step;position:relative;padding:10px 12px 10px 44px;margin-bottom:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:13px;color:#334155;}' +
    '.steps li::before{content:counter(step);position:absolute;left:12px;top:10px;width:22px;height:22px;border-radius:999px;background:#1e3a8a;color:#ffffff;font-size:11.5px;font-weight:800;display:flex;align-items:center;justify-content:center;}' +
    '.note{display:block;margin-top:5px;padding:7px 10px;background:#fffbeb;border-left:3px solid #f59e0b;border-radius:6px;color:#78350f;font-size:12px;}' +
    '.hl-red{color:#dc2626;font-weight:800;}' +
    '.btn-link{display:inline-flex;align-items:center;gap:6px;margin-top:5px;padding:6px 12px;background:#1d4ed8;color:#ffffff !important;text-decoration:none;border-radius:8px;font-size:12.5px;font-weight:700;}' +
    '.btn-link:hover{background:#1e40af;}' +
    '.done-box{margin-top:14px;padding:12px 16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}' +
    '.done-txt{color:#047857;font-weight:800;font-size:14px;}' +
    '.btn-retry{padding:8px 14px;border-radius:8px;border:1px solid #059669;background:#059669;color:#ffffff !important;text-decoration:none;font-size:12.5px;font-weight:700;cursor:pointer;}' +
    '</style></head><body>' +
    '<div class="card">' +
      '<div class="hdr">' +
        '<div class="badge">&#9888;&#65039;</div>' +
        '<div>' +
          '<h2>Anda Perlu Melakukan Tetapan Semula Akaun DELIMa Dengan Aplikasi Ini</h2>' +
          '<p class="sub">Kebenaran akses penuh Google Apps Script belum diberikan atau hanya diberi secara separa.</p>' +
        '</div>' +
      '</div>' +
      '<div class="body">' +
        '<p class="intro">Sila ikuti langkah-langkah berikut:</p>' +
        '<ol class="steps">' +
          '<li>Buka halaman ini: <a class="btn-link" href="https://myaccount.google.com/linkedapps" target="_blank" rel="noopener noreferrer">https://myaccount.google.com/linkedapps &#8599;</a>' +
          '<span class="note">Pastikan ikon profil di atas kanan ialah ikon profil <strong>akaun DELIMa</strong> anda, bukan akaun Google biasa. Lakukan <em>switch account</em> jika perlu.</span></li>' +
          '<li>Dalam ruangan Carian, taipkan: <strong>nizom RPH</strong></li>' +
          '<li>Klik di bawah hasil carian: <strong>nizom RPH</strong></li>' +
          '<li>Skrol ke bawah, tekan: <strong>Delete all</strong></li>' +
          '<li>Klik: <strong>Confirm</strong></li>' +
          '<li>Buka semula aplikasi nizom RPH dengan menggunakan URL yang diedarkan kepada semua guru' + (isWebApp ? ' (atau muat semula halaman ini).' : ' atau buka semula menu Bestari Pemasangan dalam Google Sheet.') + '</li>' +
          '<li>Apabila sistem Google Apps Script memerlukan anda memberikan akses, anda <strong class="hl-red">MESTILAH</strong> memberikan akses penuh dengan menanda checkbox <strong>&ldquo;Select all&rdquo;</strong> sebelum menekan butang <strong>Continue</strong>.</li>' +
        '</ol>' +
        '<div class="done-box">' +
          '<span class="done-txt">&#10003; Selesai!</span>' +
          (appUrl
            ? '<a class="btn-retry" href="' + escapeHtml_(appUrl) + '" target="_top">Buka Semula nizom RPH</a>'
            : (isWebApp
              ? '<a class="btn-retry" href="javascript:window.top.location.reload()">Muat Semula Aplikasi</a>'
              : '<button class="btn-retry" type="button" onclick="google.script.host.close()">Tutup &amp; Cuba Semula</button>')) +
        '</div>' +
      '</div>' +
    '</div>' +
    '</body></html>';

  return html;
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
  } catch (modeErr) {}

  try {
    var authInfo = ScriptApp.getAuthorizationInfo(ScriptApp.AuthMode.FULL);
    if (authInfo && authInfo.getAuthorizationStatus() === ScriptApp.AuthorizationStatus.REQUIRED) {
      return {
        lengkap: false,
        sebab: 'SKOP_TIDAK_LENGKAP',
        authUrl: authInfo.getAuthorizationUrl ? String(authInfo.getAuthorizationUrl() || '') : '',
      };
    }
  } catch (authCheckErr) {
    var msgA = String((authCheckErr && authCheckErr.message) || authCheckErr || '').toLowerCase();
    if (
      msgA.indexOf('permission') !== -1 ||
      msgA.indexOf('authorization') !== -1 ||
      msgA.indexOf('authmode') !== -1 ||
      msgA.indexOf('not authorized') !== -1
    ) {
      return { lengkap: false, sebab: 'RALAT_KEIZINAN', ralat: msgA };
    }
  }

  try {
    var emailCheck = String(Session.getActiveUser().getEmail() || '').trim();
    if (!emailCheck) {
      // Pada konteks domain/pengguna tertentu, semak sama ada PropertiesService boleh diakses
      PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
    }
  } catch (sessErr) {
    var msgS = String((sessErr && sessErr.message) || sessErr || '').toLowerCase();
    if (
      msgS.indexOf('permission') !== -1 ||
      msgS.indexOf('authorization') !== -1 ||
      msgS.indexOf('not authorized') !== -1 ||
      msgS.indexOf('required') !== -1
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
  var htmlOutput = HtmlService.createHtmlOutput(binaHtmlPanduanTetapanSemulaOAuth_(konteks || 'sheet'))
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
  var ss = ssOptional || getSystemSpreadsheet_();
  var email = '';
  try {
    var owner = ss.getOwner();
    if (owner && owner.getEmail) {
      email = String(owner.getEmail() || '').trim().toLowerCase();
    }
  } catch (ownerErr) {}

  if (!email) {
    try {
      email = String(Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '')
        .trim()
        .toLowerCase();
    } catch (sessErr) {}
  }

  var localPart = email ? email.split('@')[0] : 'pengurus';
  var fallbackName = localPart
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, function (c) {
      return c.toUpperCase();
    })
    .trim();

  return {
    email: email,
    name: fallbackName || 'Pengurus nizom',
    panggilan: 'Cikgu',
    jawatan: 'Penyelaras / Pengurus nizom RPH',
    sapaan: 'Assalamualaikum / Salam Sejahtera',
  };
}

/**
 * Memeriksa sama ada tabsheet SenaraiGuru sudah mempunyai sekurang-kurangnya seorang Pengurus aktif.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @returns {boolean}
 */
function semakAdaPengurusAktifDalamSheet_(ss) {
  if (!ss) return false;
  var shGuru = ss.getSheetByName('SenaraiGuru');
  if (!shGuru || shGuru.getLastRow() <= 1) return false;
  var numCols = Math.min(Math.max(shGuru.getLastColumn(), 12), 13);
  var rows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, numCols).getValues();
  for (var i = 0; i < rows.length; i++) {
    var email = String(rows[i][0] || '').trim();
    var isPengurus = String(rows[i][8] || '').trim().toLowerCase() === 'ya';
    var isAktif = String(rows[i][11] || '').trim().toLowerCase() === 'ya';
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
  var semakOauth = semakKebenaranOAuthPenuh_();
  if (!semakOauth.lengkap) {
    throw new Error(
      'OAUTH_TIDAK_LENGKAP: Kebenaran penuh aplikasi belum diluluskan (' +
        semakOauth.sebab +
        '). Sila lakukan tetapan semula akses akaun DELIMa dan pilih "Select all".',
    );
  }

  var ss = getSystemSpreadsheet_();
  if (semakAdaPengurusAktifDalamSheet_(ss)) {
    return ensurePengurusNizomAccess_();
  }

  var activeEmail = '';
  try {
    activeEmail = String(Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
  } catch (e) {}

  var ownerInfo = dapatkanInfoPemilikSheetSistem_(ss);
  if (ownerInfo.email && activeEmail && ownerInfo.email !== activeEmail) {
    throw new Error(
      'Akses Bootstrap Ditolak. Hanya pemilik Google Sheet (' +
        ownerInfo.email +
        ') dibenarkan memulakan pemasangan awal.',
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
  var status = {
    adaTetapanAsas: false,
    adaSenaraiGuru: false,
    adaPengurusAktif: false,
    sudahDipasang: false,
  };
  try {
    var ss = ssOptional || SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return status;
    status.adaTetapanAsas = !!ss.getSheetByName('TetapanAsas');
    status.adaSenaraiGuru = !!ss.getSheetByName('SenaraiGuru');
    status.adaPengurusAktif = semakAdaPengurusAktifDalamSheet_(ss);
    status.sudahDipasang = status.adaTetapanAsas && status.adaPengurusAktif;
  } catch (e) {}
  return status;
}

/**
 * Membina dan memformat tabsheet TetapanAsas (19 baris kunci-nilai + lajur keterangan C) secara idempoten.
 * Kekal tanpa baris header di Baris 1 supaya B10 (deployment_id), B11 (webapp_url), B12 (owner_relay_url) tepat.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @param {object} pilihanAwal
 * @returns {object}
 */
function siapkanTabsheetTetapanAsas_(ss, pilihanAwal) {
  var opts = pilihanAwal && typeof pilihanAwal === 'object' ? pilihanAwal : {};
  var sheet = ss.getSheetByName('TetapanAsas');
  var dicipta = false;
  if (!sheet) {
    sheet = ss.insertSheet('TetapanAsas');
    dicipta = true;
  }

  var existingKv = readKeyValueSheet_(sheet);
  var existingMap = existingKv.map || {};
  var versiSemasa = typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0';
  var repoLalai = typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH';

  var defaultModelsJson = '{}';
  try {
    if (typeof getConfiguredGeminiModels_ === 'function') {
      defaultModelsJson = JSON.stringify(getConfiguredGeminiModels_());
    }
  } catch (mErr) {}

  var senaraiBahasaLalai =
    typeof ALL_SUPPORTED_LANGUAGE_CODES_ !== 'undefined'
      ? ALL_SUPPORTED_LANGUAGE_CODES_.join('|')
      : 'BM|Jawi|BA|BI|BC|BT|IBN|KDZ|SEM|FR|JP|DE|KR';

  var definisiBaris = [
    {
      key: 'nama_sekolah',
      nilai: opts.nama_sekolah !== undefined ? String(opts.nama_sekolah).trim() : String(existingMap.nama_sekolah || ''),
      nota: 'Nama rasmi sekolah yang dipaparkan pada header Web App & Templat RPH',
    },
    {
      key: 'emel_sekolah',
      nilai: opts.emel_sekolah !== undefined ? String(opts.emel_sekolah).trim() : String(existingMap.emel_sekolah || ''),
      nota: 'Emel rasmi sekolah (pentadbiran & amaran kesihatan sistem)',
    },
    {
      key: 'id_logo_sekolah',
      nilai: opts.id_logo_sekolah !== undefined ? String(opts.id_logo_sekolah).trim() : String(existingMap.id_logo_sekolah || ''),
      nota: 'ID fail imej PNG/JPG logo rasmi sekolah dalam Google Drive',
    },
    {
      key: 'senarai_sesi',
      nilai: existingMap.senarai_sesi !== undefined && String(existingMap.senarai_sesi).trim() !== '' ? String(existingMap.senarai_sesi) : '',
      nota: 'Senarai sesi persekolahan dipisahkan paip | (cth: 2026|2027)',
    },
    {
      key: 'sesi_semasa',
      nilai: existingMap.sesi_semasa !== undefined && String(existingMap.sesi_semasa).trim() !== '' ? String(existingMap.sesi_semasa) : '',
      nota: 'Sesi aktif lalai apabila cache pengguna tamat tempoh',
    },
    {
      key: 'peta_sesi',
      nilai: existingMap.peta_sesi !== undefined && String(existingMap.peta_sesi).trim() !== '' ? String(existingMap.peta_sesi) : '{}',
      nota: 'JSON pemetaan ID Sheet & Folder setiap sesi: {"2026":{"s":"...","f":"..."}}',
    },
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
    {
      key: 'deployment_id',
      nilai: opts.deployment_id !== undefined ? String(opts.deployment_id).trim() : String(existingMap.deployment_id || ''),
      nota: 'ID Deployment Web App UI GAS (Baris 10 / sel B10)',
    },
    {
      key: 'webapp_url',
      nilai: opts.webapp_url !== undefined ? String(opts.webapp_url).trim() : String(existingMap.webapp_url || ''),
      nota: 'URL /exec Web App UI GAS rasmi untuk diedarkan kepada guru (sel B11)',
    },
    {
      key: 'owner_relay_url',
      nilai: opts.owner_relay_url !== undefined ? String(opts.owner_relay_url).trim() : String(existingMap.owner_relay_url || ''),
      nota: 'URL /exec Owner Relay (Execute as: Me, Access: Anyone) (sel B12)',
    },
    {
      key: 'aras_kelas',
      nilai:
        opts.aras_kelas === 'Tahun' || opts.aras_kelas === 'Tingkatan'
          ? opts.aras_kelas
          : String(existingMap.aras_kelas || '').trim() === 'Tahun'
          ? 'Tahun'
          : 'Tingkatan',
      nota: 'Aras kelas sekolah: "Tingkatan" (menengah) atau "Tahun" (rendah)',
    },
    {
      key: 'url_perakam_suara',
      nilai: String(existingMap.url_perakam_suara || '').trim() || 'https://zaimuddin.github.io/perakam-nizomRPH/',
      nota: 'URL Perakam Suara & Gemini 4 Live luaran',
    },
    {
      key: 'tetapan_model_ai',
      nilai: String(existingMap.tetapan_model_ai || '').trim() || defaultModelsJson,
      nota: 'JSON 4 penetapan model Gemini berpusat (Teks, Panitia, Transkripsi, Live)',
    },
    {
      key: 'bahasa_rph_aktif',
      nilai:
        opts.bahasa_rph_aktif !== undefined && String(opts.bahasa_rph_aktif).trim()
          ? String(opts.bahasa_rph_aktif).trim()
          : String(existingMap.bahasa_rph_aktif || '').trim() || senaraiBahasaLalai,
      nota: 'Senarai kod bahasa penulisan RPH aktif dipisahkan paip |',
    },
    {
      key: 'versi_sistem',
      nilai: versiSemasa,
      nota: 'Versi kod GAS nizom RPH yang dipasang dalam projek ini',
    },
    {
      key: 'github_repo',
      nilai: opts.github_repo !== undefined && String(opts.github_repo).trim() ? String(opts.github_repo).trim() : String(existingMap.github_repo || '').trim() || repoLalai,
      nota: 'Repositori GitHub rasmi untuk pengesanan kemas kini release terkini',
    },
    {
      key: 'owner_relay_deployment_id',
      nilai:
        opts.owner_relay_deployment_id !== undefined
          ? String(opts.owner_relay_deployment_id).trim()
          : String(existingMap.owner_relay_deployment_id || ''),
      nota: 'ID Deployment Owner Relay (untuk skrip PowerShell/Bun & Tampermonkey)',
    },
  ];

  // Susun atau tambah kunci tanpa memadam kunci tersuai tambahan yang mungkin ditambah sekolah
  if (sheet.getLastRow() === 0) {
    var rowsBaru = definisiBaris.map(function (d) {
      return [d.key, d.nilai, d.nota];
    });
    tulisJulatSelamat_(sheet, 1, 1, rowsBaru);
  } else {
    var kemaskiniObj = {};
    var notaByKey = {};
    for (var i = 0; i < definisiBaris.length; i++) {
      var item = definisiBaris[i];
      notaByKey[item.key] = item.nota;
      // Hanya tulis nilai jika sel belum ada, nilai kosong, atau diberi eksplisit dalam pilihanAwal, atau versi_sistem
      var sediaAda = existingMap[item.key];
      var adaEksplisit = opts[item.key] !== undefined && String(opts[item.key]).trim() !== '';
      if (existingKv.rowMap[item.key] === undefined || String(sediaAda || '').trim() === '' || adaEksplisit || item.key === 'versi_sistem') {
        kemaskiniObj[item.key] = item.nilai;
      }
    }
    writeKeyValueSheet_(sheet, kemaskiniObj);

    // Kemaskini Lajur C keterangan bagi semua baris kunci rasmi
    var kvSelepas = readKeyValueSheet_(sheet);
    var totalBaris = Math.max(sheet.getLastRow(), definisiBaris.length);
    if (sheet.getMaxColumns() < 3) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), 3 - sheet.getMaxColumns());
    }
    var notaKolum = [];
    var kunciKolum = sheet.getRange(1, 1, totalBaris, 1).getValues();
    var sediaNota = sheet.getRange(1, 3, totalBaris, 1).getValues();
    for (var r = 0; r < totalBaris; r++) {
      var kNama = String(kunciKolum[r][0] || '').trim();
      notaKolum.push([notaByKey[kNama] || String(sediaNota[r][0] || '')]);
    }
    sheet.getRange(1, 3, totalBaris, 1).setValues(notaKolum);
    existingKv = kvSelepas;
  }

  var jumlahBaris = Math.max(sheet.getLastRow(), definisiBaris.length);
  var kvAkhir = readKeyValueSheet_(sheet);

  // Pemformatan visual & validasi profesional
  try {
    sheet.setTabColor('#0f766e');
    sheet.setFrozenColumns(1);
    sheet.setColumnWidth(1, 240);
    sheet.setColumnWidth(2, 440);
    sheet.setColumnWidth(3, 430);

    var julatA = sheet.getRange(1, 1, jumlahBaris, 1);
    var julatB = sheet.getRange(1, 2, jumlahBaris, 1);
    var julatC = sheet.getRange(1, 3, jumlahBaris, 1);
    var julatSemua = sheet.getRange(1, 1, jumlahBaris, 3);

    julatSemua
      .setVerticalAlignment('middle')
      .setFontFamily('Arial')
      .setFontSize(10)
      .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);

    julatA.setBackground('#f0fdfa').setFontColor('#134e4a').setFontWeight('bold');
    julatB.setBackground('#ffffff').setFontColor('#0f172a').setWrap(true).setNumberFormat('@');
    julatC.setBackground('#f8fafc').setFontColor('#475569').setFontSize(9).setWrap(true);

    // Gaya khas untuk baris kritikal B10-B12 & versi_sistem
    if (kvAkhir.rowMap.aras_kelas) {
      var dvAras = SpreadsheetApp.newDataValidation()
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
    ['webapp_url', 'owner_relay_url'].forEach(function (urlKey) {
      var rNum = kvAkhir.rowMap[urlKey];
      var uVal = rNum ? String(kvAkhir.map[urlKey] || '').trim() : '';
      if (rNum && /^https?:\/\//i.test(uVal)) {
        try {
          sheet
            .getRange(rNum, 2)
            .setRichTextValue(SpreadsheetApp.newRichTextValue().setText(uVal).setLinkUrl(uVal).build());
        } catch (rtErr) {}
      }
    });

    tetapkanPerlindunganAmaran_(julatA, 'Kunci sistem TetapanAsas — jangan ubah nama kunci.');
  } catch (styleErr) {}

  return {
    namaTab: 'TetapanAsas',
    dicipta: dicipta,
    bilanganBaris: jumlahBaris,
    versi: versiSemasa,
  };
}

/**
 * Membina dan memformat tabsheet SenaraiGuru (13 lajur A-M) serta menyemai Pengurus Pertama jika kosong.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @param {object} infoPemilik
 * @returns {object}
 */
function siapkanTabsheetSenaraiGuru_(ss, infoPemilik) {
  var sheet = ss.getSheetByName('SenaraiGuru');
  var dicipta = false;
  if (!sheet) {
    sheet = ss.insertSheet('SenaraiGuru');
    dicipta = true;
  }

  // Pastikan kesemua 13 pengepala hadir tanpa memadam baris data
  if (sheet.getLastRow() === 0) {
    tulisJulatSelamat_(sheet, 1, 1, [SENARAI_GURU_HEADERS_]);
  } else {
    var curCols = Math.max(sheet.getLastColumn(), SENARAI_GURU_HEADERS_.length);
    if (sheet.getMaxColumns() < SENARAI_GURU_HEADERS_.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), SENARAI_GURU_HEADERS_.length - sheet.getMaxColumns());
    }
    var curHeaders = sheet.getRange(1, 1, 1, curCols).getValues()[0];
    var headerNeedsFix = false;
    for (var h = 0; h < SENARAI_GURU_HEADERS_.length; h++) {
      if (String(curHeaders[h] || '').trim() !== SENARAI_GURU_HEADERS_[h]) {
        curHeaders[h] = SENARAI_GURU_HEADERS_[h];
        headerNeedsFix = true;
      }
    }
    if (headerNeedsFix) {
      sheet.getRange(1, 1, 1, SENARAI_GURU_HEADERS_.length).setValues([curHeaders.slice(0, SENARAI_GURU_HEADERS_.length)]);
    }
  }

  var disemaiPengurus = false;
  var pemilik = infoPemilik && typeof infoPemilik === 'object' ? infoPemilik : dapatkanInfoPemilikSheetSistem_(ss);
  if (sheet.getLastRow() <= 1 && pemilik.email) {
    var barisPengurus = [
      [
        pemilik.email,
        pemilik.name || 'Pengurus nizom',
        pemilik.panggilan || 'Cikgu',
        pemilik.jawatan || 'Penyelaras / Pengurus nizom RPH',
        pemilik.sapaan || 'Assalamualaikum / Salam Sejahtera',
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

    var lebar = [240, 230, 110, 170, 120, 210, 120, 130, 130, 105, 95, 85, 145];
    for (var c = 0; c < lebar.length; c++) {
      sheet.setColumnWidth(c + 1, lebar[c]);
    }

    var hdrRange = sheet.getRange(1, 1, 1, SENARAI_GURU_HEADERS_.length);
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

    var maxDataRows = Math.max(sheet.getLastRow(), 50);
    if (sheet.getMaxRows() < maxDataRows) {
      sheet.insertRowsAfter(sheet.getMaxRows(), maxDataRows - sheet.getMaxRows());
    }

    var dvYa = SpreadsheetApp.newDataValidation().requireValueInList(['ya'], true).setAllowInvalid(true).build();
    var dvTema = SpreadsheetApp.newDataValidation().requireValueInList(['cerah', 'gelap'], true).setAllowInvalid(false).build();
    sheet.getRange(2, 7, maxDataRows - 1, 4).setDataValidation(dvYa);
    sheet.getRange(2, 11, maxDataRows - 1, 1).setDataValidation(dvTema);
    sheet.getRange(2, 12, maxDataRows - 1, 1).setDataValidation(dvYa);
    sheet.getRange(2, 13, maxDataRows - 1, 1).setNumberFormat('yyyy-mm-dd');
    sheet.getRange(2, 7, maxDataRows - 1, 6).setHorizontalAlignment('center');

    // Pemformatan bersyarat: lencana hijau peranan, biru pengurus, pudar jika tidak aktif
    var rules = [];
    rules.push(
      SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo('ya')
        .setBackground('#dbeafe')
        .setFontColor('#1e40af')
        .setBold(true)
        .setRanges([sheet.getRange(2, 9, maxDataRows - 1, 1)])
        .build(),
    );
    rules.push(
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
    );
    rules.push(
      SpreadsheetApp.newConditionalFormatRule()
        .whenFormulaSatisfied('=AND($A2<>"", LOWER(TRIM($L2))<>"ya")')
        .setBackground('#f1f5f9')
        .setFontColor('#94a3b8')
        .setRanges([sheet.getRange(2, 1, maxDataRows - 1, SENARAI_GURU_HEADERS_.length)])
        .build(),
    );
    sheet.setConditionalFormatRules(rules);

    if (!sheet.getFilter()) {
      sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 1), SENARAI_GURU_HEADERS_.length).createFilter();
    }
  } catch (styleErr) {}

  return {
    namaTab: 'SenaraiGuru',
    dicipta: dicipta,
    disemaiPengurusPertama: disemaiPengurus,
    jumlahBaris: sheet.getLastRow(),
  };
}

/**
 * Membina dan memformat tabsheet MataPelajaran (8 lajur lengkap A-H termasuk tetapan_analisis_rph).
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @returns {object}
 */
function siapkanTabsheetMataPelajaran_(ss) {
  var sheet = ss.getSheetByName('MataPelajaran');
  var dicipta = false;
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
    var curCols = Math.max(sheet.getLastColumn(), MATA_PELAJARAN_HEADERS_.length);
    var curHeaders = sheet.getRange(1, 1, 1, curCols).getValues()[0];
    var changed = false;
    for (var i = 0; i < MATA_PELAJARAN_HEADERS_.length; i++) {
      if (String(curHeaders[i] || '').trim() !== MATA_PELAJARAN_HEADERS_[i]) {
        curHeaders[i] = MATA_PELAJARAN_HEADERS_[i];
        changed = true;
      }
    }
    if (changed) {
      sheet.getRange(1, 1, 1, MATA_PELAJARAN_HEADERS_.length).setValues([curHeaders.slice(0, MATA_PELAJARAN_HEADERS_.length)]);
    }
  }

  try {
    sheet.setTabColor('#7c3aed');
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(3);
    sheet.setRowHeight(1, 36);

    var lebar = [165, 220, 140, 110, 380, 340, 85, 320];
    for (var c = 0; c < lebar.length; c++) {
      sheet.setColumnWidth(c + 1, lebar[c]);
    }

    var hdrRange = sheet.getRange(1, 1, 1, MATA_PELAJARAN_HEADERS_.length);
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
    sheet.getRange('H1').setNote('Objek JSON tetapan tersuai Analisis RPH (perkaraMap, excludedFromDefault, meaningful).');

    var maxDataRows = Math.max(sheet.getLastRow(), 50);
    if (sheet.getMaxRows() < maxDataRows) {
      sheet.insertRowsAfter(sheet.getMaxRows(), maxDataRows - sheet.getMaxRows());
    }

    var langList =
      typeof ALL_SUPPORTED_LANGUAGE_CODES_ !== 'undefined'
        ? ALL_SUPPORTED_LANGUAGE_CODES_
        : ['BM', 'Jawi', 'BA', 'BI', 'BC', 'BT', 'IBN', 'KDZ', 'SEM', 'FR', 'JP', 'DE', 'KR'];
    var dvLang = SpreadsheetApp.newDataValidation().requireValueInList(langList, true).setAllowInvalid(true).build();
    var dvAktif = SpreadsheetApp.newDataValidation().requireValueInList(['1', '0'], true).setAllowInvalid(true).build();
    sheet.getRange(2, 4, maxDataRows - 1, 1).setDataValidation(dvLang).setHorizontalAlignment('center');
    sheet.getRange(2, 7, maxDataRows - 1, 1).setDataValidation(dvAktif).setHorizontalAlignment('center');
    sheet.getRange(2, 5, maxDataRows - 1, 2).setWrap(true).setVerticalAlignment('top');
    sheet.getRange(2, 8, maxDataRows - 1, 1).setWrap(true).setVerticalAlignment('top');

    var rules = [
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
  } catch (styleErr) {}

  return {
    namaTab: 'MataPelajaran',
    dicipta: dicipta,
    jumlahBaris: sheet.getLastRow(),
  };
}

/**
 * Membina dan memformat tabsheet AIPrompt (4 lajur A-D, 8 gesaan AI utama) dengan helper Code_AI.js.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @returns {object}
 */
function siapkanTabsheetAIPrompt_(ss) {
  var sheet = ss.getSheetByName('AIPrompt');
  var dicipta = false;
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
    var lastR = Math.max(sheet.getLastRow(), 2);
    if (lastR > 1) {
      sheet.setRowHeights(2, lastR - 1, 72);
      tetapkanPerlindunganAmaran_(sheet.getRange(2, 1, lastR - 1, 1), 'Kod fungsi AIPrompt — jangan ubah.');
    }
  } catch (styleErr) {}

  return {
    namaTab: 'AIPrompt',
    dicipta: dicipta,
    jumlahBaris: sheet.getLastRow(),
  };
}

/**
 * Membina dan memformat tabsheet BahasaPerkara (17 lajur A-Q, 29 konsep x 13 bahasa) dengan helper Code_Urusnizom.js.
 * @param {GoogleAppsScript.Spreadsheet.Spreadsheet} ss
 * @returns {object}
 */
function siapkanTabsheetBahasaPerkara_(ss) {
  var sheet = ss.getSheetByName('BahasaPerkara');
  var dicipta = !sheet;

  if (typeof ensureBahasaPerkaraSheetAsOwner_ === 'function') {
    var res = ensureBahasaPerkaraSheetAsOwner_(ss, true);
    sheet = res && res.sheet ? res.sheet : ss.getSheetByName('BahasaPerkara');
    if (res && res.created) dicipta = true;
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
      for (var c = 4; c <= 16; c++) {
        sheet.setColumnWidth(c, 175);
      }
      sheet.setColumnWidth(17, 340);

      var lastR = Math.max(sheet.getLastRow(), 2);
      if (lastR > 1) {
        sheet.getRange(2, 2, lastR - 1, 1).setHorizontalAlignment('center');
        sheet.getRange(2, 3, lastR - 1, 1).insertCheckboxes().setHorizontalAlignment('center');
        // Lajur E (Jawi) & F (BA) dijajar ke kanan (RTL)
        sheet.getRange(2, 5, lastR - 1, 2).setHorizontalAlignment('right');
        sheet.getRange(2, 17, lastR - 1, 1).setWrap(true);
        sheet.getRange(2, 1, lastR - 1, 1).setFontWeight('bold').setBackground('#ecfeff');

        var rules = [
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
    } catch (styleErr) {}
  }

  return {
    namaTab: 'BahasaPerkara',
    dicipta: dicipta,
    jumlahBaris: sheet ? sheet.getLastRow() : 0,
  };
}

/**
 * Orkestrasi penyediaan kesemua 5 tabsheet rasmi Sheet Sistem secara idempoten.
 * PENTING: Mengekalkan tab "nizom RPH" di posisi pertama jika wujud, dan hanya memadam
 * tab kosong lalai "Sheet1"/"Helaian1" sekiranya benar-benar kosong.
 * @param {object} pilihan
 * @returns {object}
 */
function inisialisasiSheetSistemLengkap_(pilihan) {
  var mulaMs = Date.now();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sedang sibuk memproses struktur sheet. Sila cuba sebentar lagi.');
  }

  try {
    var opts = pilihan && typeof pilihan === 'object' ? pilihan : {};
    var ss = getSystemSpreadsheet_();
    PropertiesService.getScriptProperties().setProperty('MASTER_SHEET_ID', ss.getId());

    var pemilikAsal = dapatkanInfoPemilikSheetSistem_(ss);
    var infoPemilik = {
      email: String(opts.pemilik_email || pemilikAsal.email || '').trim().toLowerCase(),
      name: String(opts.pemilik_nama || pemilikAsal.name || 'Pengurus nizom').trim(),
      panggilan: String(opts.pemilik_panggilan || pemilikAsal.panggilan || 'Cikgu').trim(),
      jawatan: String(opts.pemilik_jawatan || pemilikAsal.jawatan || 'Penyelaras / Pengurus nizom RPH').trim(),
      sapaan: String(opts.pemilik_sapaan || pemilikAsal.sapaan || 'Assalamualaikum / Salam Sejahtera').trim(),
      ia_pengesah_rph: opts.pemilik_pengesah !== false,
      ia_pentadbir_sekolah: opts.pemilik_pentadbir !== false,
    };

    var laporanTabs = [];
    laporanTabs.push(siapkanTabsheetTetapanAsas_(ss, opts));
    laporanTabs.push(siapkanTabsheetSenaraiGuru_(ss, infoPemilik));
    laporanTabs.push(siapkanTabsheetMataPelajaran_(ss));
    laporanTabs.push(siapkanTabsheetAIPrompt_(ss));
    laporanTabs.push(siapkanTabsheetBahasaPerkara_(ss));

    // Kekalkan tab "nizom RPH" di posisi pertama (jika wujud), susun 5 tab rasmi selepasnya
    var allSheets = ss.getSheets();
    var nizomTab = null;
    for (var s = 0; s < allSheets.length; s++) {
      if (String(allSheets[s].getName() || '').trim().toLowerCase() === 'nizom rph') {
        nizomTab = allSheets[s];
        break;
      }
    }

    var posisi = 1;
    if (nizomTab) {
      try {
        ss.setActiveSheet(nizomTab);
        ss.moveActiveSheet(posisi);
        posisi++;
      } catch (mvErr) {}
    }

    for (var t = 0; t < TAB_RASMI_SISTEM_.length; t++) {
      var shObj = ss.getSheetByName(TAB_RASMI_SISTEM_[t]);
      if (shObj) {
        try {
          ss.setActiveSheet(shObj);
          ss.moveActiveSheet(posisi);
          posisi++;
        } catch (mvErr2) {}
      }
    }

    // Padam Sheet1/Helaian1 HANYA jika wujud, bukan "nizom RPH", dan kosong sepenuhnya
    var dipadamTabKosong = [];
    ['Sheet1', 'Helaian1'].forEach(function (namaLalai) {
      var shKosong = ss.getSheetByName(namaLalai);
      if (
        shKosong &&
        shKosong.getLastRow() === 0 &&
        shKosong.getLastColumn() === 0 &&
        ss.getSheets().length > 1
      ) {
        try {
          ss.deleteSheet(shKosong);
          dipadamTabKosong.push(namaLalai);
        } catch (delErr) {}
      }
    });

    // Fokus pada TetapanAsas (atau nizom RPH jika wujud)
    if (nizomTab) {
      try {
        ss.setActiveSheet(nizomTab);
      } catch (actErr) {}
    } else {
      var shTetapan = ss.getSheetByName('TetapanAsas');
      if (shTetapan) ss.setActiveSheet(shTetapan);
    }

    SpreadsheetApp.flush();

    try {
      if (typeof loadSystemInfoFromSheet_ === 'function') {
        var freshSys = loadSystemInfoFromSheet_();
        if (typeof robustCacheSet === 'function') {
          robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
        }
      }
      if (infoPemilik.email && typeof refreshUserInfoCache === 'function') {
        refreshUserInfoCache(infoPemilik.email);
      }
    } catch (syncErr) {}

    return {
      success: true,
      masterSheetId: ss.getId(),
      tabs: laporanTabs,
      tabNizomRphDikekalkan: !!nizomTab,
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
  var ss = getSystemSpreadsheet_();
  var file = DriveApp.getFileById(ss.getId());
  var namaFolder = String(namaFolderOptional || 'nizom RPH').trim() || 'nizom RPH';

  var rootId = DriveApp.getRootFolder().getId();
  var parents = file.getParents();
  var currentParent = parents.hasNext() ? parents.next() : null;
  if (currentParent && currentParent.getId() !== rootId) {
    return {
      dipindah: false,
      folderId: currentParent.getId(),
      folderNama: currentParent.getName(),
      mesej: 'Sheet Sistem sudah berada di dalam folder "' + currentParent.getName() + '".',
    };
  }

  var rootFolder = DriveApp.getRootFolder();
  var existingIter = rootFolder.getFoldersByName(namaFolder);
  var targetFolder = null;
  while (existingIter.hasNext()) {
    var cand = existingIter.next();
    if (!cand.isTrashed || !cand.isTrashed()) {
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
    mesej: 'Sheet Sistem berjaya dipindahkan ke folder "' + targetFolder.getName() + '".',
  };
}

/**
 * Menyediakan folder PerkaraRPH, FotoGuru dan Google Doc Templat Gabungan RPH secara idempoten.
 * @returns {object}
 */
function disediakanAsetDriveValidateFolder_(id) {
  var cleanId = String(id || '').trim();
  if (!cleanId) return false;
  try {
    var f = DriveApp.getFolderById(cleanId);
    return !!(f && (!f.isTrashed || !f.isTrashed()));
  } catch (e) {
    return false;
  }
}

function sediakanAsetDriveSistem_() {
  var ss = getSystemSpreadsheet_();
  var shTetapan = ss.getSheetByName('TetapanAsas');
  if (!shTetapan) {
    throw new Error('Tabsheet TetapanAsas belum wujud. Sila jalankan Langkah 1 terlebih dahulu.');
  }

  var kv = readKeyValueSheet_(shTetapan).map;
  var perkaraId = ensureSystemSubfolder_(kv.id_folder_perkara_rph || '', 'PerkaraRPH');
  var fotoId = ensureSystemSubfolder_(kv.id_folder_foto_guru || '', 'FotoGuru');
  var templateId = String(kv.id_gdoc_templat_rph || '').trim();

  var templatSah = false;
  if (templateId) {
    try {
      var docFile = DriveApp.getFileById(templateId);
      if (docFile && !docFile.isTrashed() && docFile.getMimeType() === MimeType.GOOGLE_DOCS) {
        templatSah = true;
      }
    } catch (e) {}
  }
  if (!templatSah) {
    templateId = wujudkanDocTemplatRPH(kv.id_logo_sekolah || '');
  }

  writeKeyValueSheet_(shTetapan, {
    id_folder_perkara_rph: perkaraId,
    id_folder_foto_guru: fotoId,
    id_gdoc_templat_rph: templateId,
  });

  var props = PropertiesService.getScriptProperties();
  props.setProperties(
    {
      ID_FOLDER_PERKARA_RPH: perkaraId,
      ID_FOLDER_FOTO_GURU: fotoId,
      ID_DOC_TEMPLATE_RPH: templateId,
    },
    false,
  );

  var freshSys = loadSystemInfoFromSheet_();
  if (typeof robustCacheSet === 'function') {
    robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
  }

  return {
    id_folder_perkara_rph: perkaraId,
    id_folder_foto_guru: fotoId,
    id_gdoc_templat_rph: templateId,
    mesej: 'Aset global Google Drive (PerkaraRPH, FotoGuru, Templat Gabungan RPH) berjaya disahkan/dijana.',
  };
}

/**
 * Menguji ping HTTP terus ke Owner Relay URL (tanpa token/OAuth) untuk mengesahkan
 * deployment ialah USER_DEPLOYING + ANYONE_ANONYMOUS.
 * @param {string} ownerRelayUrl
 * @returns {object}
 */
function ujiPingOwnerRelayLangsung_(ownerRelayUrl) {
  var cleanUrl = String(ownerRelayUrl || '').trim();
  if (!cleanUrl || !isValidOwnerRelayExecUrl_(cleanUrl)) {
    return {
      lulus: false,
      statusCode: 0,
      mesej: 'Format URL Owner Relay /exec tidak sah.',
    };
  }

  var fetchUrls = typeof buildOwnerRelayFetchUrls_ === 'function' ? buildOwnerRelayFetchUrls_(cleanUrl) : [cleanUrl];
  var pingPayload = JSON.stringify({ action: 'ping_owner_relay', ts: Date.now() });

  for (var i = 0; i < fetchUrls.length; i++) {
    try {
      var res = UrlFetchApp.fetch(fetchUrls[i], {
        method: 'post',
        contentType: 'application/json',
        muteHttpExceptions: true,
        followRedirects: true,
        payload: pingPayload,
      });
      var code = res.getResponseCode();
      var txt = String(res.getContentText() || '');
      var parsed = null;
      try {
        parsed = JSON.parse(txt);
      } catch (jsonErr) {}

      if (code >= 200 && code < 300 && parsed && typeof parsed.success !== 'undefined') {
        return {
          lulus: true,
          statusCode: code,
          urlDiuji: fetchUrls[i],
          pong: !!parsed.pong,
          mesej: 'Ping Owner Relay berjaya (HTTP ' + code + ', respons JSON sah untuk ANYONE_ANONYMOUS).',
        };
      }

      if (txt.indexOf('accounts.google.com') !== -1 || txt.indexOf('<html') !== -1) {
        return {
          lulus: false,
          statusCode: code,
          urlDiuji: fetchUrls[i],
          mesej: 'Owner Relay memulangkan halaman log masuk HTML — pastikan "Who has access" ditetapkan kepada "Anyone" (bukan Domain atau Only myself).',
        };
      }
    } catch (fetchErr) {
      return {
        lulus: false,
        statusCode: 0,
        mesej: 'Ralat sambungan ke Owner Relay: ' + fetchErr.message,
      };
    }
  }

  return {
    lulus: false,
    statusCode: 0,
    mesej: 'Owner Relay tidak memberikan respons JSON yang sah.',
  };
}

/**
 * Mendaftarkan dan mengesahkan kedua-dua deployment (Owner Relay & UI Web App).
 * @param {object} payload
 * @returns {object}
 */
function daftarDanSahkanKeduaDeployment_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var ss = getSystemSpreadsheet_();
  var shTetapan = ss.getSheetByName('TetapanAsas');
  if (!shTetapan) {
    throw new Error('Tabsheet TetapanAsas belum wujud. Lengkapkan Langkah 1 dahulu.');
  }

  var uiUrl = String(p.webapp_url || '').trim();
  var uiDepId = String(p.deployment_id || '').trim();
  var relayUrl = String(p.owner_relay_url || '').trim();
  var relayDepId = String(p.owner_relay_deployment_id || '').trim();

  if (!uiUrl || !isValidOwnerRelayExecUrl_(uiUrl)) {
    throw new Error('URL UI Web App (webapp_url) mestilah URL /exec produksi yang sah.');
  }
  if (!relayUrl || !isValidOwnerRelayExecUrl_(relayUrl)) {
    throw new Error('URL Owner Relay (owner_relay_url) mestilah URL /exec produksi yang sah.');
  }

  writeKeyValueSheet_(shTetapan, {
    deployment_id: uiDepId,
    webapp_url: uiUrl,
    owner_relay_url: relayUrl,
    owner_relay_deployment_id: relayDepId,
  });

  if (relayDepId) {
    PropertiesService.getScriptProperties().setProperty('OWNER_RELAY_DEPLOYMENT_ID', relayDepId);
  }

  var uiReg = registerUiDeploymentFromSheet_();
  var relaySetup = setupOwnerRelayDeployment(relayUrl);
  if (!relaySetup || !relaySetup.success) {
    throw new Error((relaySetup && relaySetup.error) || 'Gagal mendaftar Owner Relay.');
  }

  var pingResult = ujiPingOwnerRelayLangsung_(relayUrl);
  var statusRelay = apiGetOwnerRelayStatus();

  return {
    uiDeployment: uiReg,
    ownerRelay: relaySetup.data,
    pingResult: pingResult,
    relayStatus: statusRelay && statusRelay.success ? statusRelay.data : null,
  };
}

/**
 * Memasang semua trigger sistem secara idempoten (Queue, Analytics, Daily Cache Refresh, GitHub Release).
 * @returns {object}
 */
function pasangSemuaTriggerSistem_() {
  var keputusan = {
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

  var triggers = ScriptApp.getProjectTriggers();
  var adaDailyRefresh = false;
  var adaGithubCheck = false;
  for (var i = 0; i < triggers.length; i++) {
    var fn = triggers[i].getHandlerFunction();
    if (fn === 'dailyCacheRefresh') adaDailyRefresh = true;
    if (fn === 'semakKemasKiniGitHubBerkala') adaGithubCheck = true;
  }

  if (!adaDailyRefresh) {
    ScriptApp.newTrigger('dailyCacheRefresh').timeBased().everyDays(1).atHour(6).create();
    keputusan.dailyCacheRefresh = 'dicipta_baharu';
  }
  if (!adaGithubCheck && typeof semakKemasKiniGitHubBerkala === 'function') {
    ScriptApp.newTrigger('semakKemasKiniGitHubBerkala').timeBased().everyDays(1).atHour(7).create();
    keputusan.githubReleaseCheck = 'dicipta_baharu';
  }

  var adaCalendarWeekly = false;
  var adaCalendarDaily = false;
  var defaultSesi =
    typeof getDefaultSesi_ === 'function'
      ? (typeof resolveValidSesi_ === 'function' ? resolveValidSesi_(getDefaultSesi_()) : getDefaultSesi_())
      : '';

  if (typeof inspectCalendarTriggersForSession_ === 'function' && defaultSesi) {
    var defaultCalInsp = inspectCalendarTriggersForSession_(defaultSesi);
    adaCalendarWeekly = !!(defaultCalInsp && defaultCalInsp.weeklyCount > 0);
    adaCalendarDaily = !!(defaultCalInsp && defaultCalInsp.dailyCount > 0);
  } else {
    for (var ci = 0; ci < triggers.length; ci++) {
      var cfn = triggers[ci].getHandlerFunction();
      if (typeof CALENDAR_SYNC_WEEKLY_HANDLER === 'string' && cfn === CALENDAR_SYNC_WEEKLY_HANDLER) {
        adaCalendarWeekly = true;
      }
      if (typeof CALENDAR_SYNC_DAILY_HANDLER === 'string' && cfn === CALENDAR_SYNC_DAILY_HANDLER) {
        adaCalendarDaily = true;
      }
    }
  }

  if (typeof setupCalendarSyncTriggersAsOwner_ === 'function' && defaultSesi) {
    var defaultExtra = typeof readKalendarPdpExtraFromSesi_ === 'function' ? readKalendarPdpExtraFromSesi_(defaultSesi) : null;
    var defaultIsArchived = !!(
      defaultExtra &&
      defaultExtra.sInfo &&
      String(defaultExtra.sInfo.status_sesi || '').toLowerCase() === 'arkib'
    );
    var defaultExplicitOff = !!(defaultExtra && defaultExtra.cfg && defaultExtra.cfg.aktif === false);

    if (defaultIsArchived) {
      keputusan.calendarSync = 'dilangkau_arkib';
    } else if (!adaCalendarWeekly || !adaCalendarDaily) {
      if (defaultExplicitOff && !adaCalendarWeekly && !adaCalendarDaily) {
        keputusan.calendarSync = 'dinyahaktif';
      } else {
        try {
          setupCalendarSyncTriggersAsOwner_(defaultSesi, true);
          keputusan.calendarSync = (adaCalendarWeekly || adaCalendarDaily) ? 'dibaiki' : 'dicipta_baharu';
        } catch (calTrigErr) {
          keputusan.calendarSync = 'ralat: ' + calTrigErr.message;
        }
      }
    } else {
      if (typeof ensureCalendarTriggersMappedForSessionAsOwner_ === 'function') {
        try {
          ensureCalendarTriggersMappedForSessionAsOwner_(defaultSesi);
        } catch (mapErr) {}
      }
      keputusan.calendarSync = 'sedia_ada';
    }
  }

  // Semak dan baiki sesi aktif lain yang pernah mengaktifkan trigger kalendar jika salah satu triggernya hilang
  var repairedOtherSessions = [];
  if (
    typeof inspectCalendarTriggersForSession_ === 'function' &&
    typeof setupCalendarSyncTriggersAsOwner_ === 'function' &&
    typeof getSystemInfo === 'function'
  ) {
    try {
      var sysInfo = getSystemInfo(false) || {};
      var allSesi = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
      allSesi.forEach(function (sKey) {
        if (!sKey || sKey === defaultSesi) return;
        try {
          var sInfoOther = getSessionInfo(sKey, true) || {};
          if (String(sInfoOther.status_sesi || '').toLowerCase() === 'arkib') return;
          var kCfgOther = sInfoOther.tetapan_tambahan && sInfoOther.tetapan_tambahan.kalendar_pdp;
          if (!kCfgOther || kCfgOther.aktif !== true) return;
          var otherInsp = inspectCalendarTriggersForSession_(sKey);
          if (!otherInsp || otherInsp.weeklyCount === 0 || otherInsp.dailyCount === 0) {
            setupCalendarSyncTriggersAsOwner_(sKey, true);
            repairedOtherSessions.push(sKey);
          } else if (typeof ensureCalendarTriggersMappedForSessionAsOwner_ === 'function') {
            ensureCalendarTriggersMappedForSessionAsOwner_(sKey);
          }
        } catch (otherErr) {}
      });
    } catch (sysErr) {}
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
  var opts = opsi && typeof opsi === 'object' ? opsi : {};
  var ss = getSystemSpreadsheet_();
  PropertiesService.getScriptProperties().setProperty('MASTER_SHEET_ID', ss.getId());

  var sysInfo = loadSystemInfoFromSheet_();
  var triggersRes = null;
  if (opts.pasangTrigger !== false) {
    triggersRes = pasangSemuaTriggerSistem_();
  }

  var sesiDicipta = null;
  if (opts.ciptaSesi && opts.sesiBaharu && opts.sesiBaharu.tahun_persekolahan) {
    var sesiBaru = String(opts.sesiBaharu.tahun_persekolahan || '').trim();
    var sudahAda = (sysInfo.senarai_sesi || []).some(function (s) {
      return String(s).toLowerCase() === sesiBaru.toLowerCase();
    });
    if (!sudahAda) {
      sesiDicipta = createSessionAsOwner_(opts.sesiBaharu);
      if (typeof setSesiSemasaAsOwner_ === 'function') {
        setSesiSemasaAsOwner_({ sesi: sesiBaru });
      }
    }
  }

  var cacheRes = typeof refreshAllCaches === 'function' ? refreshAllCaches() : null;
  var userCacheRes = typeof refreshAllUserCaches === 'function' ? refreshAllUserCaches() : null;

  return {
    triggers: triggersRes,
    sesiDicipta: sesiDicipta,
    cacheSistem: cacheRes,
    cacheGuru: userCacheRes,
    statusKesihatan: semakKeadaanPemasanganAsas_(),
  };
}

/**
 * Mengumpul status penuh kesemua 7 semakan kesihatan sistem untuk Bestari Pemasangan.
 * @returns {object}
 */
function semakKeadaanPemasanganAsas_() {
  var ss = getSystemSpreadsheet_();
  var ssFile = DriveApp.getFileById(ss.getId());
  var rootId = DriveApp.getRootFolder().getId();
  var parents = ssFile.getParents();
  var parentFolder = parents.hasNext() ? parents.next() : null;
  var diRootMyDrive = !parentFolder || parentFolder.getId() === rootId;

  var shTetapan = ss.getSheetByName('TetapanAsas');
  var kv = shTetapan ? readKeyValueSheet_(shTetapan).map : {};
  var pemilikInfo = dapatkanInfoPemilikSheetSistem_(ss);

  var semakTabs = {};
  var semuaTabWujud = true;
  for (var i = 0; i < TAB_RASMI_SISTEM_.length; i++) {
    var namaTab = TAB_RASMI_SISTEM_[i];
    var wujud = !!ss.getSheetByName(namaTab);
    semakTabs[namaTab] = wujud;
    if (!wujud) semuaTabWujud = false;
  }

  var adaPengurus = semakAdaPengurusAktifDalamSheet_(ss);
  var perkaraOk = disediakanAsetDriveValidateFolder_(kv.id_folder_perkara_rph);
  var fotoOk = disediakanAsetDriveValidateFolder_(kv.id_folder_foto_guru);
  var templatOk = false;
  if (kv.id_gdoc_templat_rph) {
    try {
      var tf = DriveApp.getFileById(String(kv.id_gdoc_templat_rph).trim());
      templatOk = !!(tf && !tf.isTrashed() && tf.getMimeType() === MimeType.GOOGLE_DOCS);
    } catch (tErr) {}
  }

  var relayUrl = String(kv.owner_relay_url || '').trim();
  var uiUrl = String(kv.webapp_url || '').trim();
  var relayUrlSah = !!(relayUrl && isValidOwnerRelayExecUrl_(relayUrl));
  var uiUrlSah = !!(uiUrl && isValidOwnerRelayExecUrl_(uiUrl));

  var triggers = [];
  try {
    triggers = ScriptApp.getProjectTriggers().map(function (t) {
      return t.getHandlerFunction();
    });
  } catch (trErr) {}
  var triggerOk = triggers.indexOf('processAllQueues') !== -1 && triggers.indexOf('dailyCacheRefresh') !== -1;

  var senaraiSesi = typeof parseSenaraiSesi_ === 'function' ? parseSenaraiSesi_(kv.senarai_sesi) : [];
  var sesiSemasa = String(kv.sesi_semasa || '').trim();
  var sesiOk = senaraiSesi.length > 0 && !!sesiSemasa;

  var masterProp = String(PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID') || '').trim();

  var senaraiSemak = [
    {
      kod: 'FOLDER_INDUK',
      label: 'Kedudukan Sheet Sistem dalam Folder Induk Drive',
      lulus: !diRootMyDrive && !!masterProp,
      butiran: diRootMyDrive ? 'Masih di root My Drive' : parentFolder.getName(),
    },
    {
      kod: 'TABSHEET_DAN_PENGURUS',
      label: '5 Tabsheet Sistem Lengkap & Pengurus Pertama Aktif',
      lulus: semuaTabWujud && adaPengurus,
      butiran: semuaTabWujud ? (adaPengurus ? '5/5 tab & pengurus aktif' : '5/5 tab, pengurus belum didaftar') : 'Tabsheet belum lengkap',
    },
    {
      kod: 'ASET_DRIVE',
      label: 'Aset Drive Global (PerkaraRPH, FotoGuru, Templat RPH)',
      lulus: perkaraOk && fotoOk && templatOk,
      butiran: [perkaraOk ? 'PerkaraRPH✓' : 'PerkaraRPH✗', fotoOk ? 'FotoGuru✓' : 'FotoGuru✗', templatOk ? 'Templat✓' : 'Templat✗'].join(' · '),
    },
    {
      kod: 'OWNER_RELAY',
      label: 'Owner Relay Web App (/exec sah)',
      lulus: relayUrlSah,
      butiran: relayUrlSah ? 'Dikonfigurasi' : 'Belum didaftar',
    },
    {
      kod: 'UI_WEBAPP',
      label: 'UI Web App (webapp_url sah)',
      lulus: uiUrlSah,
      butiran: uiUrlSah ? 'Dikonfigurasi' : 'Belum didaftar',
    },
    {
      kod: 'TRIGGER_DAN_CACHE',
      label: 'Trigger Berjadual & Cache Sistem',
      lulus: triggerOk && !!masterProp,
      butiran: triggers.length + ' trigger aktif',
    },
    {
      kod: 'SESI_PERTAMA',
      label: 'Sesi Persekolahan Pertama & Sesi Semasa',
      lulus: sesiOk,
      butiran: sesiOk ? 'Sesi semasa: ' + sesiSemasa : 'Belum ada sesi persekolahan',
    },
  ];

  var bilLulus = 0;
  for (var sIdx = 0; sIdx < senaraiSemak.length; sIdx++) {
    if (senaraiSemak[sIdx].lulus) bilLulus++;
  }

  return {
    scriptId: String(ScriptApp.getScriptId() || '').trim(),
    masterSheetId: ss.getId(),
    masterSheetName: ss.getName(),
    diRootMyDrive: diRootMyDrive,
    parentFolderName: parentFolder ? parentFolder.getName() : 'My Drive',
    pemilik: pemilikInfo,
    tabsStatus: semakTabs,
    semuaTabWujud: semuaTabWujud,
    adaPengurus: adaPengurus,
    asetDrive: {
      id_folder_perkara_rph: String(kv.id_folder_perkara_rph || ''),
      id_folder_foto_guru: String(kv.id_folder_foto_guru || ''),
      id_gdoc_templat_rph: String(kv.id_gdoc_templat_rph || ''),
      perkaraOk: perkaraOk,
      fotoOk: fotoOk,
      templatOk: templatOk,
    },
    tetapanAsas: {
      nama_sekolah: String(kv.nama_sekolah || ''),
      emel_sekolah: String(kv.emel_sekolah || ''),
      aras_kelas: String(kv.aras_kelas || 'Tingkatan'),
      bahasa_rph_aktif:
        String(kv.bahasa_rph_aktif || '').trim() || 'BM|Jawi|BA|BI|BC|BT|IBN|KDZ|SEM|FR|JP|DE|KR',
      deployment_id: String(kv.deployment_id || ''),
      webapp_url: uiUrl,
      owner_relay_url: relayUrl,
      owner_relay_deployment_id: String(kv.owner_relay_deployment_id || ''),
      versi_sistem: String(kv.versi_sistem || (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0')),
      github_repo: String(kv.github_repo || (typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH')),
      senarai_sesi: senaraiSesi,
      sesi_semasa: sesiSemasa,
    },
    triggersAktif: triggers,
    senaraiSemak: senaraiSemak,
    bilLulus: bilLulus,
    jumlahSemakan: senaraiSemak.length,
    semuaSiap: bilLulus === senaraiSemak.length,
  };
}

// ==========================================
// API RPC UNTUK DIALOG BESTARI_PEMASANGAN.HTML
// ==========================================

function apiBestariDapatkanStatus() {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    return { success: true, data: semakKeadaanPemasanganAsas_(), error: null };
  } catch (err) {
    return { success: false, data: null, error: String(err && err.message ? err.message : err) };
  }
}

function apiBestariPindahFolderInduk(namaFolder) {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    var res = pindahSheetSistemKeFolderInduk_(namaFolder);
    return {
      success: true,
      data: { pindah: res, status: semakKeadaanPemasanganAsas_() },
      error: null,
    };
  } catch (err) {
    return { success: false, data: null, error: String(err && err.message ? err.message : err) };
  }
}

function apiBestariInisialisasiSheet(payloadJson) {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    var opts = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : (payloadJson || {});
    var res = inisialisasiSheetSistemLengkap_(opts);
    return {
      success: true,
      data: { init: res, status: semakKeadaanPemasanganAsas_() },
      error: null,
    };
  } catch (err) {
    return { success: false, data: null, error: String(err && err.message ? err.message : err) };
  }
}

function apiBestariSediaAsetDrive() {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    var res = sediakanAsetDriveSistem_();
    return {
      success: true,
      data: { aset: res, status: semakKeadaanPemasanganAsas_() },
      error: null,
    };
  } catch (err) {
    return { success: false, data: null, error: String(err && err.message ? err.message : err) };
  }
}

function apiBestariDaftarDanUjiDeployment(payloadJson) {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    var p = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : (payloadJson || {});
    var res = daftarDanSahkanKeduaDeployment_(p);
    return {
      success: true,
      data: { deployment: res, status: semakKeadaanPemasanganAsas_() },
      error: null,
    };
  } catch (err) {
    return { success: false, data: null, error: String(err && err.message ? err.message : err) };
  }
}

function apiBestariAktifkanRuntime(payloadJson) {
  try {
    ensurePemilikAtauPengurusBootstrap_();
    var p = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : (payloadJson || {});
    var res = aktifkanRuntimePemasanganAwal_(p);
    return { success: true, data: res, error: null };
  } catch (err) {
    return { success: false, data: null, error: String(err && err.message ? err.message : err) };
  }
}
