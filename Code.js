/**
 * Kod Pelayan (Server-side) untuk Sistem nizom RPH
 * Menguruskan routing halaman, pengesahan pengguna, dan pangkalan data RPH.
 */

// 1. Fungsi Routing Halaman (doGet)
function doGet(e) {
  var page = e.parameter.page || 'index';
  var template;

  var userInfo = getUserInfo();

  if (!userInfo.authorized) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif; text-align:center; margin-top:50px;">' +
        '<h1>Akses Ditolak</h1>' +
        '<p>Emel anda (' +
        userInfo.email +
        ') tidak didaftarkan dalam sistem SenaraiGuru.</p>' +
        '<p>Sila hubungi pentadbir sistem.</p></div>',
    )
      .setTitle('Akses Ditolak')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  switch (page) {
    case 'jadual':
      template = HtmlService.createTemplateFromFile('RPH_Jadual');
      break;
    case 'entri':
      template = HtmlService.createTemplateFromFile('RPH_Entri');
      break;
    case 'pantau':
      if (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah) {
        template = HtmlService.createTemplateFromFile('RPH_Pantau');
      } else {
        return HtmlService.createHtmlOutput(
          '<h1>Akses Ditolak</h1><p>Hanya Pengesah RPH atau Pentadbir Sekolah dibenarkan.</p>',
        );
      }
      break;
    case 'rekod':
      template = HtmlService.createTemplateFromFile('RPH_Rekod');
      break;
    case 'profil':
      template = HtmlService.createTemplateFromFile('RPH_Profil');
      break;

    case 'urusnizom':
      // Verify Admin Access
      if (userInfo.ia_pengurus_nizom) {
        template = HtmlService.createTemplateFromFile('RPH_Urusnizom');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya Pengurus nizom dibenarkan.</p>');
      }
      break;
    default:
      template = HtmlService.createTemplateFromFile('index');
      break;
  }

  template.jsonUserData = JSON.stringify(userInfo);
  template.appUrl = ScriptApp.getService().getUrl();

  return template
    .evaluate()
    .setTitle('nizom RPH')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes',
    )
    .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// 3. Fungsi Mendapatkan Maklumat Pengguna
function getUserInfo() {
  var email = Session.getActiveUser().getEmail();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SenaraiGuru');

  if (!sheet) {
    return {
      authorized: false,
      email: email,
      error: 'Sheet SenaraiGuru hilang',
    };
  }

  var data = sheet.getDataRange().getValues();
  var userFound = null;

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    if (row[0] == email) {
      userFound = {
        authorized: true,
        emel_guru: email,
        nama_guru: row[1],
        panggilan: row[2],
        jawatan: row[3],
        sapaan: row[4],
        url_foto: row[5],
        ia_pengesah_rph: String(row[6]).toLowerCase() === 'ya',
        ia_pentadbir_sekolah: String(row[7]).toLowerCase() === 'ya',
        ia_pengurus_nizom: String(row[8]).toLowerCase() === 'ya',
        ia_pelawat: String(row[9]).toLowerCase() === 'ya',
        tema_ui: row[10],
        id_gsheet_rph: row[12],
        nama_sekolah: getSchoolInfo().school_name,
        tarikh_mula_persekolahan: getSchoolInfo().start_date,
        tarikh_akhir_persekolahan: getSchoolInfo().last_day,
        schedulesSummary: getTeacherSchedulesChronological(email),
        minggu_terkini: PropertiesService.getScriptProperties().getProperty('MINGGU_TERKINI') || '1',
      };
      break;
    }
  }

  return userFound ? userFound : { authorized: false, email: email };
}

function apiGetUserInfo() {
  return getUserInfo();
}

/**
 * Helper: Dapatkan maklumat sekolah dari caching (ScriptProperties) untuk kepantasan
 * Updated: Caches ALL important fields (B1-B11)
 */
function getSchoolInfo() {
  var props = PropertiesService.getScriptProperties();
  var cachedName = props.getProperty('NAMA_SEKOLAH');
  var cachedLastDay = props.getProperty('TARIKH_AKHIR_PERSEKOLAHAN');

  // Jika cache tak lengkap (cth: ID folder), reload semua
  if (!cachedName || !cachedLastDay) {
    return reloadSchoolInfoCache();
  }

  return {
    school_name: cachedName,
    last_day: cachedLastDay,
    // Add other read-heavy props if needed
    year: props.getProperty('TAHUN_PERSEKOLAHAN'),
    start_date: props.getProperty('TARIKH_MULA_PERSEKOLAHAN'),
  };
}

function reloadSchoolInfoCache() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('MaklumatSekolah');
  if (!sheet) return { school_name: '', last_day: '' };

  // Read B1:B11
  var data = sheet.getRange('B1:B11').getValues();

  var info = {
    nama_sekolah: data[0][0],
    emel_sekolah: data[1][0],
    tahun_persekolahan: data[2][0],
    hari_cuti_minggu: data[3][0],
    tarikh_mula_persekolahan: formatDateVal(data[4][0]),
    tarikh_akhir_persekolahan: formatDateVal(data[5][0]),
    id_gsheet_rph: data[6][0],
    id_gdrive_folder_rph: data[7][0],
    id_gdrive_folder_salinan: data[8][0],
    id_gcalendar_rph: data[9][0],
    id_gchat_rph: data[10][0],
    id_gdoc_templat_rph: data[11][0],
  };

  var props = PropertiesService.getScriptProperties();
  props.setProperties({
    NAMA_SEKOLAH: info.nama_sekolah || '',
    EMEL_SEKOLAH: info.emel_sekolah || '',
    TAHUN_PERSEKOLAHAN: String(info.tahun_persekolahan || ''),
    HARI_CUTI: info.hari_cuti_minggu || '',
    TARIKH_MULA_PERSEKOLAHAN: info.tarikh_mula_persekolahan || '',
    TARIKH_AKHIR_PERSEKOLAHAN: info.tarikh_akhir_persekolahan || '',
    ID_SHEET_RPH: info.id_gsheet_rph || '',
    ID_FOLDER_RPH: info.id_gdrive_folder_rph || '',
    ID_FOLDER_SALINAN: info.id_gdrive_folder_salinan || '',
    ID_CALENDAR: info.id_gcalendar_rph || '',
    ID_CHAT: info.id_gchat_rph || '',
    ID_DOC_TEMPLATE_RPH: info.id_gdoc_templat_rph || '',
  });

  return {
    school_name: info.nama_sekolah,
    last_day: info.tarikh_akhir_persekolahan,
    start_date: info.tarikh_mula_persekolahan,
  };
}

function formatDateVal(val) {
  return val instanceof Date ? formatDateYMD(val) : val;
}

function apiGetSchoolInfo() {
  return getSchoolInfo();
}

/**
 * Mendapatkan semua maklumat sekolah untuk bosom admin (12 Fields)
 * DIKEMASKINI: Baca B1 hingga B12 (bukan B11)
 */
function apiGetSchoolSettings() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('MaklumatSekolah');

  if (!sheet) {
    return {
      nama_sekolah: '',
      emel_sekolah: '',
      tahun_persekolahan: '',
      hari_cuti_minggu: '',
      tarikh_mula_persekolahan: '',
      tarikh_akhir_persekolahan: '',
      id_gsheet_rph: '',
      id_gdrive_folder_rph: '',
      id_gdrive_folder_salinan: '',
      id_gcalendar_rph: '',
      id_gchat_rph: '',
      id_gdoc_templat_rph: '',
    };
  }

  // Read B1 to B12 (12 rows, 1 column)
  var data = sheet.getRange('B1:B12').getValues();

  return {
    nama_sekolah: data[0][0] || '',
    emel_sekolah: data[1][0] || '',
    tahun_persekolahan: data[2][0] || '',
    hari_cuti_minggu: data[3][0] || '',
    tarikh_mula_persekolahan: formatDateVal(data[4][0]) || '',
    tarikh_akhir_persekolahan: formatDateVal(data[5][0]) || '',
    id_gsheet_rph: data[6][0] || '',
    id_gdrive_folder_rph: data[7][0] || '',
    id_gdrive_folder_salinan: data[8][0] || '',
    id_gcalendar_rph: data[9][0] || '',
    id_gchat_rph: data[10][0] || '',
    id_gdoc_templat_rph: data[11][0] || '',
  };
}

/**
 * Menyimpan maklumat sekolah ke Sheet dan ScriptProperties
 */
function apiSaveSchoolInfo(payloadJson) {
  try {
    var p = JSON.parse(payloadJson);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MaklumatSekolah');

    // Array nilaidan lokasi baris
    // B1:nama, B2:emel, B3:TAHUN, B4:cuti, B5:mula, B6:tamat, B7:sheet_id, B8:main_folder, B9:copy_folder, B10:calendar, B11:chat

    var values = [
      [p.nama_sekolah],
      [p.emel_sekolah],
      [p.tahun_persekolahan],
      [p.hari_cuti_minggu],
      [p.tarikh_mula_persekolahan],
      [p.tarikh_akhir_persekolahan],
      [p.id_gsheet_rph],
      [p.id_gdrive_folder_rph],
      [p.id_gdrive_folder_salinan],
      [p.id_gcalendar_rph],
      [p.id_gchat_rph],
      [p.id_gdoc_templat_rph],
    ];

    sheet.getRange('B1:B11').setValues(values);

    // Simpan SEMUA data ke ScriptProperties
    var props = PropertiesService.getScriptProperties();
    props.setProperties({
      NAMA_SEKOLAH: p.nama_sekolah || '',
      EMEL_SEKOLAH: p.emel_sekolah || '',
      TAHUN_PERSEKOLAHAN: String(p.tahun_persekolahan || ''),
      HARI_CUTI_MINGGU: p.hari_cuti_minggu || '',
      TARIKH_MULA_PERSEKOLAHAN: p.tarikh_mula_persekolahan || '',
      TARIKH_AKHIR_PERSEKOLAHAN: p.tarikh_akhir_persekolahan || '',
      ID_SHEET_RPH: p.id_gsheet_rph || '',
      ID_FOLDER_RPH: p.id_gdrive_folder_rph || '',
      ID_FOLDER_SALINAN: p.id_gdrive_folder_salinan || '',
      ID_CALENDAR: p.id_gcalendar_rph || '',
      ID_CHAT: p.id_gchat_rph || '',
      ID_DOC_TEMPLATE_RPH: p.id_gdoc_templat_rph || '',
    });

    return { success: true, message: 'Maklumat sekolah berjaya disimpan.' };
  } catch (e) {
    return { success: false, message: 'Ralat Simpan Sekolah: ' + e.message };
  }
}

/**
 * 4. Simpan Profil Guru
 */
function apiSimpanProfil(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) throw new Error('Sheet SenaraiGuru tidak dijumpai.');

    var data = sheet.getDataRange().getValues();
    var rowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == email) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) throw new Error('Pengguna tidak ditemui.');

    // Kemaskini kolum: C(panggilan), D(jawatan), E(sapaan), F(url_foto), K(tema_ui)
    // Index: 2, 3, 4, 5, 10
    sheet.getRange(rowIndex, 3).setValue(payload.panggilan);
    sheet.getRange(rowIndex, 4).setValue(payload.jawatan);
    sheet.getRange(rowIndex, 5).setValue(payload.sapaan);
    sheet.getRange(rowIndex, 6).setValue(payload.url_foto);
    sheet.getRange(rowIndex, 11).setValue(payload.tema_ui);

    return { success: true, message: 'Profil berjaya dikemaskini.' };
  } catch (e) {
    return { success: false, message: 'Ralat: ' + e.message };
  }
}

// ==========================================
// PENGURUSAN ADMIN (URUSNIZOM)
// ==========================================

function apiGetTeacherList() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SenaraiGuru');
  var data = sheet.getDataRange().getValues();
  var teachers = [];

  // Skip header, start from row 1 (index 1)
  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    teachers.push({
      email: r[0],
      name: r[1],
      panggilan: r[2],
      jawatan: r[3],
      sapaan: r[4],
      ia_pengesah_rph: String(r[6]).toLowerCase() === 'ya',
      ia_pentadbir_sekolah: String(r[7]).toLowerCase() === 'ya',
      ia_pengurus_nizom: String(r[8]).toLowerCase() === 'ya',
      aktif: String(r[11]).toLowerCase() === 'ya', // Check boolean consistency
      gsheet_id: r[12],
      folder_id: r[13],
    });
  }
  return teachers;
}

function apiUpdateTeacherStatusBatch(payloadJson) {
  try {
    var updates = JSON.parse(payloadJson); // Array of {email, colIndex, value} or {email, changes: {field: val}}
    // Let's use structure: [ { email: "...", changes: { active: true, admin: false... } } ]
    // Mapping fields to column indexes (1-based)
    // G(6)=>7: pengesah, H(7)=>8: pentadbir, I(8)=>9: pengurus, L(11)=>12: aktif
    var colMap = {
      ia_pengesah_rph: 7,
      ia_pentadbir_sekolah: 8,
      ia_pengurus_nizom: 9,
      aktif: 12,
    };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();
    var emailRowMap = {};

    // Map email to row index (1-based because data includes header at 0, but sheet rows start at 1)
    // data[i] corresponds to row i+1
    for (var i = 1; i < data.length; i++) {
      emailRowMap[data[i][0]] = i + 1;
    }

    var updateCount = 0;

    updates.forEach(function (u) {
      var rowIndex = emailRowMap[u.email];
      if (rowIndex) {
        // Apply changes
        for (var key in u.changes) {
          if (colMap[key]) {
            var val = u.changes[key] ? 'ya' : ''; // Convert boolean to "ya"/empty
            sheet.getRange(rowIndex, colMap[key]).setValue(val);
            updateCount++;
          }
        }
      }
    });

    return { success: true, message: updateCount + ' status berjaya dikemaskini.' };
  } catch (e) {
    return { success: false, message: 'Ralat Batch Update: ' + e.message };
  }
}

function apiGenerateInfrastructureBatch(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var emails = payload.emails; // Array of emails

    if (!emails || !Array.isArray(emails) || emails.length === 0) {
      throw new Error('Tiada senarai emel diberikan.');
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();

    var emailMap = {};
    // Store data needed for generation: index, name, rowData
    data.forEach(function (r, i) {
      if (i > 0) emailMap[r[0]] = { index: i + 1, name: r[1], row: r };
    });

    var successCount = 0;

    emails.forEach(function (email) {
      var teacherInfo = emailMap[email];
      if (teacherInfo) {
        // Call existing infrastructure logic
        // ensureTeacherInfrastructure(email, name, rowIndex, rowData)
        // We pass the rowData. Note: rowData might be stale if we just updated it,
        // but for infra check (Ms/Ns cols) it reads from sheet inside if we wanted,
        // but ensureTeacherInfrastructure actually reads from the passed rowData/sheet.
        // *Optimized*: The function re-reads sheet if needed or updates it.
        // Let's look at ensureTeacherInfrastructure: it uses input rowData for existing IDs.

        var result = ensureTeacherInfrastructure(email, teacherInfo.name, teacherInfo.index, teacherInfo.row);
        if (result.folderId && result.sheetId) {
          successCount++;
        }
      }
    });

    return { success: true, message: successCount + ' infrastruktur berjaya dijana/disahkan.' };
  } catch (e) {
    return { success: false, message: 'Ralat Infra Batch: ' + e.message };
  }
}

function apiRegisterTeacher(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var newEmail = payload.email.trim();
    var newName = payload.name.trim();

    if (!newEmail || !newName) throw new Error('Emel dan Nama wajib diisi.');

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();

    // Check duplicate email
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == newEmail) {
        throw new Error('Emel guru sudah wujud dalam sistem.');
      }
    }

    // Default Values
    // A:emel, B:nama, C:panggilan, D:jawatan, E:sapaan, F:foto, G:pengesah, H:pentadbir, I:pengurus, J:pelawat, K:tema, L:aktif, M:id_sheet, N:id_folder
    var newRow = [
      newEmail,
      newName,
      'Cikgu', // Default Panggilan
      'Guru', // Default Jawatan
      'Hai', // Default Sapaan
      '', // Foto
      '', // Pengesah
      '', // Pentadbir
      '', // Pengurus
      '', // Pelawat
      'Cerah', // Default UI
      'ya', // Default Aktif
      '', // ID Sheet (To be filled)
      '', // ID Folder (To be filled)
      '', // ID Calendar
    ];

    // Append first to get a row index/ensure it exists
    sheet.appendRow(newRow);
    var newRowIndex = sheet.getLastRow();

    // Now create Infrastructure
    // Pass the row data (reconstructed) to helper
    // Note: ensureTeacherInfrastructure expects full row data array at index position
    var infrastructure = ensureTeacherInfrastructure(newEmail, newName, newRowIndex, newRow);

    return { success: true, message: 'Guru berjaya didaftarkan.' };
  } catch (e) {
    return { success: false, message: 'Ralat Pendaftaran: ' + e.message };
  }
}

function apiUpdateTeacher(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == payload.email) {
        var rowIdx = i + 1;
        // Allow updates to non-key fields if needed
        // For now, assume this might be used for edits
        if (payload.name) sheet.getRange(rowIdx, 2).setValue(payload.name);
        // Add more fields as requirement changes
        return { success: true, message: 'Maklumat dikemaskini.' };
      }
    }
    throw new Error('Guru tidak dijumpai.');
  } catch (e) {
    return { success: false, message: 'Ralat Kemaskini: ' + e.message };
  }
}

function apiDeleteTeacher(payloadJson) {
  // Implementation optional based on strictness. Often soft-delete is better.
  // Requirement says CRUD, so delete is implied.
  try {
    var payload = JSON.parse(payloadJson);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == payload.email) {
        sheet.deleteRow(i + 1);
        return { success: true, message: 'Guru dipadam dari senarai.' };
      }
    }
    throw new Error('Guru tidak dijumpai.');
  } catch (e) {
    return { success: false, message: 'Ralat Padam: ' + e.message };
  }
}

/**
 * 5. Pengurusan Infrastruktur Guru (Folder & Sheet Individu)
 * DIKEMASKINI: Memberi akses EDITOR kepada guru.
 */
function ensureTeacherInfrastructure(email, name, rowIndex, rowData) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetSenarai = ss.getSheetByName('SenaraiGuru');
    var sheetSekolah = ss.getSheetByName('MaklumatSekolah');

    // 1. Dapatkan/Wujudkan Folder Utama (RPH-[Tahun])
    var mainFolderId = sheetSekolah.getRange('B8').getValue();
    var mainFolder;

    if (mainFolderId) {
      try {
        mainFolder = DriveApp.getFolderById(mainFolderId);
      } catch (e) {
        // ID ada tapi folder tak jumpa/akses
        mainFolderId = '';
      }
    }

    if (!mainFolderId) {
      // Wujudkan folder utama baru
      var year = sheetSekolah.getRange('B3').getValue() || new Date().getFullYear();
      var folderName = 'RPH-' + year;
      // Note: This creates in the root of the user running the script (usually owner)
      // or in the same location as the container if we could detect it, but DriveApp creates in Root by default.
      // Better to check if we can put it in the same parent as the container spreadsheet.
      var parentFolders = DriveApp.getFileById(ss.getId()).getParents();
      if (parentFolders.hasNext()) {
        mainFolder = parentFolders.next().createFolder(folderName);
      } else {
        mainFolder = DriveApp.createFolder(folderName);
      }
      mainFolderId = mainFolder.getId();
      sheetSekolah.getRange('B8').setValue(mainFolderId);
    }

    // 2. Semak Folder & Sheet Guru
    var teacherFolderId = rowData[13]; // Kolum N (Index 13)
    var teacherSheetId = rowData[12]; // Kolum M (Index 12)
    var isDirty = false;

    // A. Setup Folder Guru
    var teacherFolder;
    if (teacherFolderId) {
      try {
        teacherFolder = DriveApp.getFolderById(teacherFolderId);
      } catch (e) {
        teacherFolder = null;
      }
    }

    if (!teacherFolder) {
      var teacherFolderName = email;
      teacherFolder = mainFolder.createFolder(teacherFolderName);
      teacherFolder.setDescription(name);

      // Share EDITOR Access
      try {
        teacherFolder.addEditor(email);
      } catch (e) {
        // Ignore if email is invalid or same as owner
      }

      teacherFolderId = teacherFolder.getId();
      sheetSenarai.getRange(rowIndex, 14).setValue(teacherFolderId); // Col N
      isDirty = true;
    }

    // B. Setup Sheet Guru
    var teacherSheet;
    if (teacherSheetId) {
      try {
        teacherSheet = DriveApp.getFileById(teacherSheetId); // Check data
      } catch (e) {
        teacherSheet = null;
      }
    }

    if (!teacherSheet) {
      var sheetName = email + ',' + name;
      var newSs = SpreadsheetApp.create(sheetName);
      var newFile = DriveApp.getFileById(newSs.getId());

      // Move to teacher folder
      teacherFolder.addFile(newFile);
      // Remove from root (optional, good practice to avoid clutter)
      DriveApp.getRootFolder().removeFile(newFile);

      // Share EDITOR Access
      try {
        newFile.addEditor(email);
      } catch (e) {}

      teacherSheetId = newSs.getId();
      sheetSenarai.getRange(rowIndex, 13).setValue(teacherSheetId); // Col M

      // Initialize Sheets
      var jSheet = newSs.insertSheet('JadualGuru');
      jSheet.appendRow([
        'id',
        'emel_guru',
        'nama_jadual',
        'jadual_bermula',
        'jadual_berakhir',
        'hari',
        'mata_pelajaran',
        'kelas',
        'masa',
        'perkara_rph',
      ]);
      // Delete default Sheet1
      var defaultSheet = newSs.getSheetByName('Sheet1');
      if (defaultSheet) newSs.deleteSheet(defaultSheet);

      var rSheet = newSs.insertSheet('RPH');
      rSheet.appendRow([
        'id',
        'id_jadual',
        'emel_guru',
        'tarikh',
        'mata_pelajaran',
        'kelas',
        'masa',
        'bahasa',
        'rph',
        'refleksi',
        'catatan',
        'tarikh_hantar',
        'tarikh_pengesahan',
        'emel_pengesah',
        'pbd',
      ]);

      isDirty = true;
    } else {
      // Optional: Double check structure if exists?
      // For now, assume if ID exists, structure is fine or managed manually.
    }

    return {
      folderId: teacherFolderId,
      sheetId: teacherSheetId,
    };
  } catch (e) {
    console.error('Error in ensureTeacherInfrastructure: ' + e.message);
    return { folderId: '', sheetId: '' }; // Fail gracefully
  }
}

// ==========================================
// LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
// ==========================================

// ==========================================
// PENGURUSAN SHEET PRIVATE & CONTAINER
// ==========================================

// -- ACCESSORS UNTUK CONTAINER (Milik Sekolah/Admin) --
function getContainerSheetJadual() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('JadualGuru');
  if (!sheet) {
    sheet = ss.insertSheet('JadualGuru');
    sheet.appendRow([
      'id',
      'emel_guru',
      'nama_jadual',
      'jadual_bermula',
      'jadual_berakhir',
      'hari',
      'mata_pelajaran',
      'kelas',
      'masa',
      'perkara_rph',
    ]);
  }
  return sheet;
}

function getContainerSheetRPH() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('RPH');
  if (!sheet) {
    sheet = ss.insertSheet('RPH');
    sheet.appendRow([
      'id',
      'id_jadual',
      'emel_guru',
      'tarikh',
      'mata_pelajaran',
      'kelas',
      'masa',
      'bahasa',
      'rph',
      'refleksi',
      'catatan',
      'tarikh_hantar',
      'tarikh_pengesahan',
      'emel_pengesah',
      'pbd',
    ]);
  }
  return sheet;
}

// -- ACCESSORS UNTUK PRIVATE SHEET (Milik Guru) --
function getTeacherSheetId(email) {
  if (!email) return null;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SenaraiGuru');
  var data = sheet.getDataRange().getValues();
  var searchEmail = String(email).trim().toLowerCase();

  for (var i = 1; i < data.length; i++) {
    var rowEmail = String(data[i][0] || '')
      .trim()
      .toLowerCase();
    if (rowEmail === searchEmail) {
      return data[i][12]; // Col M: id_gsheet_rph
    }
  }
  return null;
}

function getTeacherSpreadsheet(email) {
  var id = getTeacherSheetId(email);
  if (!id) throw new Error('ID Google Sheet RPH tidak dijumpai untuk guru ini.');
  try {
    return SpreadsheetApp.openById(id);
  } catch (e) {
    throw new Error('Gagal membuka Google Sheet RPH peribadi. Pastikan ID sah.');
  }
}

function getTeacherSheetJadual(email) {
  var ss = getTeacherSpreadsheet(email);
  var sheet = ss.getSheetByName('JadualGuru');
  if (!sheet) {
    // Fallback init if missing
    sheet = ss.insertSheet('JadualGuru');
    sheet.appendRow([
      'id',
      'emel_guru',
      'nama_jadual',
      'jadual_bermula',
      'jadual_berakhir',
      'hari',
      'mata_pelajaran',
      'kelas',
      'masa',
      'perkara_rph',
    ]);
  }
  return sheet;
}

function getTeacherSheetRPH(email) {
  var ss = getTeacherSpreadsheet(email);
  var sheet = ss.getSheetByName('RPH');
  if (!sheet) {
    sheet = ss.insertSheet('RPH');
    sheet.appendRow([
      'id',
      'id_jadual',
      'emel_guru',
      'tarikh',
      'mata_pelajaran',
      'kelas',
      'masa',
      'bahasa',
      'rph',
      'refleksi',
      'catatan',
      'tarikh_hantar',
      'tarikh_pengesahan',
      'emel_pengesah',
      'pbd',
    ]);
  }
  return sheet;
}

// ==========================================
// LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
// ==========================================

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
function simpanJadual(jsonString) {
  try {
    var payload = JSON.parse(jsonString);
    var email = Session.getActiveUser().getEmail();
    var sheet = getTeacherSheetJadual(email); // Guna sheet peribadi

    var scheduleName = payload.scheduleName;
    if (!scheduleName) throw new Error('Nama Jadual diperlukan.');

    // VALIDATION: Start date is mandatory
    var startDate = payload.startDate || '';
    if (!startDate) {
      throw new Error('Tarikh Bermula wajib ditetapkan.');
    }

    var endDate = payload.endDate || '';

    // DEFAULT: If no end date, use academic year's last day
    if (!endDate) {
      endDate = getSchoolInfo().last_day;
    }

    // VALIDATION: End date must be after start date if provided
    if (endDate && compareDates(endDate, startDate) < 0) {
      throw new Error('Tarikh Berakhir mestilah lebih ke hadapan daripada Tarikh Bermula.');
    }

    var range = sheet.getDataRange();
    var values = range.getValues();
    var header = values[0];
    var existingData = values.slice(1);

    // AUTO-ADJUST: Update end dates of previous schedules
    // Get all existing schedules for this teacher (excluding current one being saved)
    var allTeacherData = existingData.filter(function (row) {
      return row[1] === email;
    });

    // Group by schedule name to find schedules that need end date adjustment
    var schedulesToUpdate = {};
    allTeacherData.forEach(function (row) {
      var rowScheduleName = row[2];
      var rowStartDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
      var rowEndDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];

      // Skip the current schedule being saved
      if (rowScheduleName === scheduleName) return;

      // If this schedule overlaps with the new schedule's start date, update it
      if (rowStartDate && compareDates(rowStartDate, startDate) < 0) {
        // This schedule starts before the new one
        if (!rowEndDate || compareDates(rowEndDate, startDate) >= 0) {
          // End date is empty or >= new start date, needs adjustment
          schedulesToUpdate[rowScheduleName] = addDaysToDate(startDate, -1);
        }
      }
    });

    // Filter out the current schedule being saved from existing data
    var newData = existingData.filter(function (row) {
      var rowEmail = row[1];
      var rowScheduleName = row[2];
      return !(rowEmail === email && rowScheduleName === scheduleName);
    });

    // Update end dates for schedules that need adjustment
    newData = newData.map(function (row) {
      var rowEmail = row[1];
      var rowScheduleName = row[2];

      if (rowEmail === email && schedulesToUpdate[rowScheduleName]) {
        row[4] = schedulesToUpdate[rowScheduleName]; // Update end date
      }

      return row;
    });

    var dayGroups = payload.dayGroups || [];

    dayGroups.forEach(function (group) {
      var dayName = group.dayName;
      if (!dayName) return;

      group.entries.forEach(function (entry) {
        if (!entry.subject || !entry.class || !entry.timeSlot || entry.timeSlot.length === 0) {
          return;
        }

        var uniqueId = Utilities.getUuid();
        var mataPelajaran = entry.subject;
        var kelasStr = Array.isArray(entry.class) ? entry.class.join(',') : entry.class;
        var masaStr = Array.isArray(entry.timeSlot) ? entry.timeSlot.join(',') : entry.timeSlot;

        newData.push([
          uniqueId,
          email,
          scheduleName,
          startDate,
          endDate,
          dayName,
          mataPelajaran,
          kelasStr,
          masaStr,
          '',
        ]);
      });
    });

    if (sheet.getLastRow() > 1) {
      sheet.getRange(2, 1, sheet.getLastRow() - 1, header.length).clearContent();
    }

    if (newData.length > 0) {
      sheet.getRange(2, 1, newData.length, header.length).setValues(newData);
    }

    // SYNC ke Container Sheet dengan Lock
    syncJadualToContainer(email, scheduleName, startDate, endDate, dayGroups);

    return { success: true, message: 'Jadual berjaya disimpan.' };
  } catch (e) {
    return { success: false, message: 'Ralat: ' + e.message };
  }
}

// Helper: Sync Jadual ke Container Sheet dengan Lock
function syncJadualToContainer(email, scheduleName, startDate, endDate, dayGroups) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Tidak dapat mengunci container sheet. Cuba lagi.');
  }

  try {
    var containerSheet = getContainerSheetJadual();
    var values = containerSheet.getDataRange().getValues();
    var header = values[0];
    var existingData = values.slice(1);

    // Remove old entries for this teacher + schedule
    var filteredData = existingData.filter(function (row) {
      return !(row[1] === email && row[2] === scheduleName);
    });

    // Create new rows for container
    var newRows = [];
    dayGroups.forEach(function (group) {
      var dayName = group.dayName;
      if (!dayName) return;

      group.entries.forEach(function (entry) {
        if (!entry.subject || !entry.class || !entry.timeSlot || entry.timeSlot.length === 0) {
          return;
        }

        var uniqueId = Utilities.getUuid();
        var kelasStr = Array.isArray(entry.class) ? entry.class.join(',') : entry.class;
        var masaStr = Array.isArray(entry.timeSlot) ? entry.timeSlot.join(',') : entry.timeSlot;

        newRows.push([
          uniqueId,
          email,
          scheduleName,
          startDate,
          endDate,
          dayName,
          entry.subject,
          kelasStr,
          masaStr,
          '',
        ]);
      });
    });

    // Combine and update container sheet
    var allData = filteredData.concat(newRows);
    containerSheet.clearContents();
    containerSheet.appendRow(header);
    if (allData.length > 0) {
      containerSheet.getRange(2, 1, allData.length, header.length).setValues(allData);
    }
  } finally {
    lock.releaseLock();
  }
}

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
function apiGetLatestJadual() {
  var email = Session.getActiveUser().getEmail();

  // Handle case where teacher sheet might not exist yet (e.g. first run logic quirk)
  // Usually ensureTeacherInfrastructure handles this, but allow fail safe
  var sheet;
  try {
    sheet = getTeacherSheetJadual(email);
  } catch (e) {
    return { found: false };
  }

  var data = sheet.getDataRange().getValues().slice(1);
  var teacherData = data.filter(function (row) {
    return row[1] === email;
  });

  if (teacherData.length === 0) return { found: false };

  var schedules = {};
  teacherData.forEach(function (row) {
    var name = row[2];
    var start = row[3];
    if (!schedules[name]) {
      schedules[name] = { name: name, start: new Date(start) };
    }
  });

  var today = new Date();
  var selectedScheduleName = null;
  var minDiff = Infinity;
  var scheduleNames = Object.keys(schedules);
  if (scheduleNames.length > 0) selectedScheduleName = scheduleNames[0];

  for (var name in schedules) {
    var sDate = schedules[name].start;
    if (sDate instanceof Date && !isNaN(sDate)) {
      var diff = Math.abs(today - sDate);
      if (diff < minDiff) {
        minDiff = diff;
        selectedScheduleName = name;
      }
    }
  }

  if (selectedScheduleName) {
    return apiGetJadualByName(selectedScheduleName);
  } else {
    return { found: false };
  }
}

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
function apiGetSenaraiJadual() {
  var email = Session.getActiveUser().getEmail();
  var sheet;
  try {
    sheet = getTeacherSheetJadual(email);
  } catch (e) {
    return [];
  }
  var data = sheet.getDataRange().getValues().slice(1);
  var uniqueNames = [];
  var seen = {};
  data.forEach(function (row) {
    if (row[1] === email) {
      var name = row[2];
      if (!seen[name]) {
        seen[name] = true;
        uniqueNames.push(name);
      }
    }
  });
  return uniqueNames;
}

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
function apiGetJadualByName(scheduleName) {
  var email = Session.getActiveUser().getEmail();
  var sheet = getTeacherSheetJadual(email);
  var data = sheet.getDataRange().getValues().slice(1);
  var rows = data.filter(function (row) {
    return row[1] === email && row[2] === scheduleName;
  });

  if (rows.length === 0) return { found: false };

  var cleanRows = rows.map(function (r) {
    var sDate = r[3] instanceof Date ? formatDateYMD(r[3]) : r[3];
    var eDate = r[4] instanceof Date ? formatDateYMD(r[4]) : r[4];
    return {
      id: r[0],
      scheduleName: r[2],
      startDate: sDate,
      endDate: eDate,
      day: r[5],
      subject: r[6],
      class: r[7],
      time: r[8],
    };
  });

  return {
    found: true,
    scheduleName: rows[0][2],
    startDate: rows[0][3] instanceof Date ? formatDateYMD(rows[0][3]) : rows[0][3],
    endDate: rows[0][4] instanceof Date ? formatDateYMD(rows[0][4]) : rows[0][4],
    data: cleanRows,
  };
}

// Helper: Format Date object to YYYY-MM-DD
function formatDateYMD(date) {
  if (!date) return '';
  try {
    var d = new Date(date);
    var month = '' + (d.getMonth() + 1);
    var day = '' + d.getDate();
    var year = d.getFullYear();
    if (month.length < 2) month = '0' + month;
    if (day.length < 2) day = '0' + day;
    return [year, month, day].join('-');
  } catch (e) {
    return '';
  }
}

// Helper: Add/subtract days from a date string (YYYY-MM-DD format)
function addDaysToDate(dateStr, days) {
  if (!dateStr) return '';
  try {
    var d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return formatDateYMD(d);
  } catch (e) {
    return '';
  }
}

// Helper: Compare two date strings, return -1 (date1 < date2), 0 (equal), 1 (date1 > date2)
function compareDates(date1, date2) {
  if (!date1 || !date2) return 0;
  try {
    var d1 = new Date(date1);
    var d2 = new Date(date2);
    if (d1 < d2) return -1;
    if (d1 > d2) return 1;
    return 0;
  } catch (e) {
    return 0;
  }
}

// Helper: Get all schedules for a teacher sorted by start date
function getTeacherSchedulesChronological(email) {
  var sheet;
  try {
    sheet = getTeacherSheetJadual(email);
  } catch (e) {
    return [];
  }
  var data = sheet.getDataRange().getValues().slice(1);

  // Group by schedule name to get unique schedules
  var schedulesMap = {};
  data.forEach(function (row) {
    if (row[1] === email) {
      var scheduleName = row[2];
      var startDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
      var endDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];

      if (!schedulesMap[scheduleName]) {
        schedulesMap[scheduleName] = {
          scheduleName: scheduleName,
          startDate: startDate,
          endDate: endDate,
        };
      }
    }
  });

  // Convert to array and sort by start date
  var schedules = [];
  for (var name in schedulesMap) {
    schedules.push(schedulesMap[name]);
  }

  schedules.sort(function (a, b) {
    return compareDates(a.startDate, b.startDate);
  });

  return schedules;
}

// Helper: Get minimum start date for new schedule (most recent schedule start + 1 day)
function getMinimumStartDateForTeacher(email) {
  var schedules = getTeacherSchedulesChronological(email);

  if (schedules.length === 0) {
    return null; // No previous schedules, no minimum
  }

  // Find the most recent start date
  var mostRecentStart = schedules[schedules.length - 1].startDate;

  // Add one day to it
  return addDaysToDate(mostRecentStart, 1);
}

// API: Get minimum start date for new schedule
function apiGetMinStartDate() {
  var email = Session.getActiveUser().getEmail();
  return getMinimumStartDateForTeacher(email);
}

// API: Check if end date can be edited for a given schedule
function apiCanEditEndDate(scheduleName) {
  var email = Session.getActiveUser().getEmail();
  var schedules = getTeacherSchedulesChronological(email);

  // Find the current schedule
  var currentSchedule = null;
  for (var i = 0; i < schedules.length; i++) {
    if (schedules[i].scheduleName === scheduleName) {
      currentSchedule = schedules[i];
      break;
    }
  }

  if (!currentSchedule) return true; // Schedule not found, allow edit

  // Check if there are any schedules with start dates after this schedule's start date
  for (var j = 0; j < schedules.length; j++) {
    if (schedules[j].scheduleName !== scheduleName) {
      if (compareDates(schedules[j].startDate, currentSchedule.startDate) > 0) {
        return false; // There's a future schedule
      }
    }
  }

  return true; // No future schedules, can edit
}

// ==========================================
// LOGIK PENGURUSAN RPH & MATA PELAJARAN
// ==========================================

// getSheetRPH dialihkan ke atas sebagai getContainerSheetRPH dan getTeacherSheetRPH

function getSheetKalendar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('KalendarCuti');
  return sheet;
}

// --- FUNGSI BAHARU: PENGURUSAN MATA PELAJARAN (CACHE) ---
function getSheetMataPelajaran() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('MataPelajaran');
  if (!sheet) {
    sheet = ss.insertSheet('MataPelajaran');
    sheet.appendRow(['mata_pelajaran', 'tingkatan_tahun', 'bahasa_rph', 'perkara_rph']);
  }
  return sheet;
}

// Mendapatkan sheet KelasMurid (Container)
function getSheetKelasMurid() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('KelasMurid');
  if (!sheet) {
    sheet = ss.insertSheet('KelasMurid');
    sheet.appendRow(['nama_kelas', 'nama_guru_kelas', 'murid_murid']);
  }
  return sheet;
}

// Mendapatkan data MataPelajaran dan menyimpannya dalam Cache
function getCachedMataPelajaranMap() {
  var cache = CacheService.getUserCache();
  var cachedData = cache.get('matapelajaran_config');

  if (cachedData) {
    return JSON.parse(cachedData);
  }

  var sheet = getSheetMataPelajaran();
  var data = sheet.getDataRange().getValues().slice(1); // Skip header

  var configMap = {};

  data.forEach(function (row) {
    var subject = String(row[0]).trim();
    var form = String(row[1]).trim();
    var lang = String(row[2]).trim();
    var sidebarStr = String(row[3]).trim();

    // Kunci unik: "Subject_Form" (Contoh: "Bahasa Arab_1")
    var key = subject + '_' + form;

    configMap[key] = {
      bahasa: lang,
      perkara: sidebarStr
        .split('|')
        .map(function (s) {
          return s.trim();
        })
        .filter(function (s) {
          return s.length > 0;
        }),
    };
  });

  // Simpan dalam cache selama 6 jam (21600 saat)
  cache.put('matapelajaran_config', JSON.stringify(configMap), 21600);

  return configMap;
}

function hapusCacheSenaraiMinggu() {
  CacheService.getUserCache().put('weeks_list', '');
  CacheService.getUserCache().put('matapelajaran_config', ''); // Hapus juga cache mata pelajaran
  CacheService.getUserCache().put('jadual_dropdown_options', ''); // Hapus juga cache mata pelajaran dan kelas
}

/**
 * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
 * DIKEMASKINI: Menerima needSubjectConfig dan needWeeksData
 */
function apiGetRPHContext(needSubjectConfig, needWeeksData) {
  var email = Session.getActiveUser().getEmail();
  var cache = CacheService.getUserCache();

  // 1. Dapatkan Senarai Minggu
  var weeksData = [];
  var defaultWeekValue = '';
  var cachedWeeks = cache.get('weeks_list');

  // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
  var forceReturnWeeks = !cachedWeeks;

  if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
    if (cachedWeeks) {
      weeksData = JSON.parse(cachedWeeks);
    } else {
      weeksData = processCalendarWeeks();
      if (weeksData.length > 0) {
        cache.put('weeks_list', JSON.stringify(weeksData), 21600);
      }
    }

    // Tentukan Minggu Semasa (Hanya jika kita return weeksData)
    if (weeksData.length > 0) {
      var today = new Date();
      var currentWeek = weeksData[0]; // Default M1

      for (var i = 0; i < weeksData.length; i++) {
        var wStart = new Date(weeksData[i].startDate);
        var wEnd = new Date(weeksData[i].endDate);
        if (today >= wStart && today <= wEnd) {
          currentWeek = weeksData[i];
          break;
        }
        if (today > wEnd) {
          currentWeek = weeksData[i];
        }
      }
      defaultWeekValue = currentWeek ? currentWeek.value : '';
    }
  }

  // 2. Dapatkan Jadual Guru (Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
  // Fallback: Jika sheet peribadi belum wujud, return array kosong (atau handle error)
  var sheetJadual;
  try {
    sheetJadual = getTeacherSheetJadual(email);
  } catch (e) {
    sheetJadual = null;
  }

  var rawJadual = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];
  var teacherSchedule = rawJadual
    .filter(function (r) {
      return r[1] === email;
    })
    .map(function (r) {
      return {
        id: r[0], // id jadual
        name: r[2],
        startDate: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
        endDate: r[4] instanceof Date ? formatDateYMD(r[4]) : r[4],
        day: r[5],
        subject: r[6],
        className: r[7],
        time: r[8],
      };
    });

  // 3. Dapatkan Data RPH (Semua entri guru ini - Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
  var sheetRPH;
  try {
    sheetRPH = getTeacherSheetRPH(email);
  } catch (e) {
    sheetRPH = null;
  }
  var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
  var teacherRPH = rawRPH
    .filter(function (r) {
      return r[2] === email;
    })
    .map(function (r) {
      return {
        id: r[0],
        id_jadual: r[1],
        tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
        mata_pelajaran: r[4],
        kelas: r[5],
        masa: r[6],
        bahasa: r[7],
        rph: r[8], // Markdown content
        refleksi: r[9],
        catatan: r[10],
        tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
        pbd: r[14],
      };
    });

  // 4. Konfigurasi Mata Pelajaran (Jika diminta)
  var mataPelajaranConfig = {};
  if (needSubjectConfig === true || needSubjectConfig === undefined) {
    mataPelajaranConfig = getCachedMataPelajaranMap();
  }

  // 5. Dapatkan Data Hari Ganti
  var sheetKalendar = getSheetKalendar();
  var replacementDays = [];
  if (sheetKalendar) {
    var kalendarData = sheetKalendar.getDataRange().getValues().slice(1);
    kalendarData.forEach(function (row) {
      var dateCutiGanti = row[2]; // C
      var dateGanti = row[4]; // E

      if (dateGanti instanceof Date && dateCutiGanti instanceof Date) {
        replacementDays.push({
          actualDate: formatDateYMD(dateGanti),
          originalDate: formatDateYMD(dateCutiGanti),
        });
      }
    });
  }

  return {
    weeks: weeksData, // Akan kosong jika client dah ada (needWeeksData=false)
    defaultWeekValue: defaultWeekValue, // Akan kosong jika needWeeksData=false
    schedules: teacherSchedule,
    rphEntries: teacherRPH,
    replacementDays: replacementDays,
    subjectConfig: mataPelajaranConfig, // Akan kosong jika client dah ada (needSubjectConfig=false)
  };
}

// Proses KalendarCuti kepada format Minggu
function processCalendarWeeks() {
  var sheet = getSheetKalendar();
  if (!sheet) return [];

  // Read C (Date), D (Keterangan), E (Ganti)
  // Skip header, data starts at row 2
  var dataRange = sheet.getRange('C2:E' + sheet.getLastRow());
  var dataValues = dataRange.getValues();

  // Filter valid dates and determine school days
  // School Day = (Date is valid) AND (No Keterangan in D OR Date is in Replacement List)
  // Wait, standard logic: Keterangan = Holiday.
  // Replacement Date (E) means: The date in E is a school day replacing the holiday in C.
  // So we need to collect all dates in E (replacement targets) first.

  var replacementDates = new Set();
  dataValues.forEach(function (r) {
    if (r[2] instanceof Date) {
      replacementDates.add(formatDateYMD(r[2]));
    }
  });

  // Collect School Days
  var schoolDays = [];
  var schoolInfo = getSchoolInfo();
  var weekendDays = (schoolInfo.hari_cuti_minggu || '').toLowerCase(); // e.g. "jumaat, sabtu"

  // Map day names to index
  var dayMap = { ahad: 0, isnin: 1, selasa: 2, rabu: 3, khamis: 4, jumaat: 5, sabtu: 6 };
  var weekendIndices = [];
  weekendDays.split(',').forEach(function (d) {
    var dTrim = d.trim();
    if (dayMap[dTrim] !== undefined) weekendIndices.push(dayMap[dTrim]);
  });

  dataValues.forEach(function (r) {
    var d = r[0]; // Col C
    var holiday = r[1]; // Col D

    if (d instanceof Date) {
      var dateStr = formatDateYMD(d);
      var dayIdx = d.getDay();

      var isWeekend = weekendIndices.indexOf(dayIdx) !== -1;
      var isHoliday = holiday && String(holiday).trim() !== '';
      var isReplacement = replacementDates.has(dateStr);

      // Logic: It is a school day if:
      // (Not Weekend AND Not Holiday) OR (Is Replacement)
      // Note: Even if it's a holiday, if it's a replacement date it counts?
      // No, replacement date is usually a weekend date that acts as school.
      // So: (Not Weekend OR Is Replacement) AND (Not Holiday)
      // If a date is both a replacement target AND marked as holiday, it's a holiday (e.g. public holiday falls on replacement saturday).

      if (!isHoliday) {
        if (!isWeekend || isReplacement) {
          schoolDays.push(d);
        }
      }
    }
  });

  // Sort dates
  schoolDays.sort(function (a, b) {
    return a - b;
  });

  var weeks = [];
  var weekNum = 1;

  if (schoolDays.length === 0) return [];

  var currentWeekStart = null;
  var currentWeekEnd = null;
  var daysInWeek = [];

  for (var i = 0; i < schoolDays.length; i++) {
    var d = schoolDays[i];

    if (currentWeekStart === null) {
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    }

    // Determine week boundaries (Sun-Sat) for grouping
    var startDay = currentWeekStart.getDay();
    var sundayOfStart = new Date(currentWeekStart);
    sundayOfStart.setDate(currentWeekStart.getDate() - startDay);

    var saturdayOfStart = new Date(sundayOfStart);
    saturdayOfStart.setDate(sundayOfStart.getDate() + 6);
    saturdayOfStart.setHours(23, 59, 59, 999);

    if (d > saturdayOfStart) {
      // Minggu dah tamat, push minggu lepas
      weeks.push({
        label: 'M' + weekNum + ': ' + formatDateDayMonth(currentWeekStart) + ' > ' + formatDateDayMonth(currentWeekEnd),
        value: 'week-' + weekNum,
        startDate: formatDateYMD(currentWeekStart),
        endDate: formatDateYMD(currentWeekEnd),
        weekStart: formatDateYMD(sundayOfStart),
        weekEnd: formatDateYMD(saturdayOfStart),
        days: daysInWeek,
      });

      weekNum++;
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    } else {
      currentWeekEnd = d;
    }

    daysInWeek.push({
      date: formatDateYMD(d),
      name: getDayNameLocal(d),
      dayIdx: d.getDay(),
    });
  }

  // Push last week
  if (currentWeekStart !== null) {
    weeks.push({
      label: 'M' + weekNum + ': ' + formatDateDayMonth(currentWeekStart) + ' > ' + formatDateDayMonth(currentWeekEnd),
      value: 'week-' + weekNum,
      startDate: formatDateYMD(currentWeekStart),
      endDate: formatDateYMD(currentWeekEnd),
      weekStart: formatDateYMD(sundayOfStart),
      weekEnd: formatDateYMD(saturdayOfStart),
      days: daysInWeek,
    });
  }

  // --- CACHING & CURRENT WEEK LOGIC ---

  // 1. Determine Current Week
  var today = new Date();
  today.setHours(12, 0, 0, 0);
  var currentWeekVal = '';
  var currentWeekNum = '';

  for (var k = 0; k < weeks.length; k++) {
    var wStart = new Date(weeks[k].weekStart || weeks[k].startDate);
    wStart.setHours(0, 0, 0, 0);
    var wEnd = new Date(weeks[k].weekEnd || weeks[k].endDate);
    wEnd.setHours(23, 59, 59, 999);

    if (today >= wStart && today <= wEnd) {
      currentWeekVal = weeks[k].value;
      currentWeekNum = weeks[k].value.replace('week-', '');
      break;
    }
  }

  // 2. Save to ScriptCache (Global)
  var cache = CacheService.getScriptCache();
  cache.put('weeks_list', JSON.stringify(weeks), 21600); // 6 hours

  // 3. Save MINGGU_TERKINI to ScriptProperties
  if (currentWeekNum) {
    PropertiesService.getScriptProperties().setProperty('MINGGU_TERKINI', currentWeekNum);
  }

  return weeks;
}

// Helper Day Name
function getDayNameLocal(d) {
  var days = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
  return days[d.getDay()];
}

function formatDateDayMonth(date) {
  var months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  return date.getDate() + '-' + months[date.getMonth()] + '-' + date.getFullYear();
}

function recreateCacheWeeksList() {
  processCalendarWeeks();
}

// Ensure KalendarCuti has all dates C2:C based on School Start/End
function ensureKalendarDates() {
  var info = getSchoolInfo();
  if (!info.start_date || !info.last_day) return;

  var start = new Date(info.start_date);
  var end = new Date(info.last_day);
  var sheet = getSheetKalendar();

  // Get existing dates to avoid re-writing if not needed?
  // Prompt implies "Kolum C... mengandungi semua tarikh".
  // Simplest way: regenerate all dates in range.

  // Read existing data map to preserve D (Keterangan) & E (Ganti) if we were just adding dates.
  // But `apiSimpanCuti` logic says "baca semula semua tarikh...".
  // `apiSimpanCuti` calls this *before* writing new holidays.
  // To be safe, we read existing D & E, map by Date, then rewrite C with full range and restore D & E.

  var lastRow = sheet.getLastRow();
  var existingMap = {};
  if (lastRow > 1) {
    var data = sheet.getRange('C2:E' + lastRow).getValues();
    data.forEach(function (r) {
      if (r[0] instanceof Date) {
        existingMap[formatDateYMD(r[0])] = { desc: r[1], replace: r[2] };
      }
    });
  }

  var newRows = [];
  var curr = new Date(start);
  while (curr <= end) {
    var ymd = formatDateYMD(curr);
    var existing = existingMap[ymd] || { desc: '', replace: '' };

    // Col A: Week/Year (Optional, let's put Year-Month for clarity), Col B: Day Name
    var dayName = getDayNameLocal(curr);
    var label = curr.getFullYear() + '-' + (curr.getMonth() + 1);

    newRows.push([
      label, // A
      dayName, // B
      new Date(curr), // C
      existing.desc, // D
      existing.replace, // E
    ]);

    curr.setDate(curr.getDate() + 1);
  }

  if (newRows.length > 0) {
    // Clear old and set new
    if (lastRow > 1) sheet.getRange('A2:E' + lastRow).clearContent();
    sheet.getRange(2, 1, newRows.length, 5).setValues(newRows);
  }
}

function apiGetCutiList() {
  var sheet = getSheetKalendar();
  if (!sheet) return [];

  var data = sheet.getRange('C2:E' + sheet.getLastRow()).getValues();
  var cutiSets = [];

  // Group consecutive holidays with same description
  var currentSet = null;

  for (var i = 0; i < data.length; i++) {
    var d = data[i][0];
    var desc = data[i][1];
    var rep = data[i][2];

    if (d instanceof Date && desc) {
      // It's a holiday
      if (currentSet && currentSet.desc === desc && !currentSet.repDate) {
        // Extend current set (Only if no replacement date involved in middle, usually rep date is unique)
        // Actually replacement date is usually single. If set has replacement date, it might be a single day event.
        // If rep date is same (unlikely for range) or empty.
        // Let's group by Desc.
        currentSet.endDate = formatDateYMD(d);
      } else {
        // Push old, start new
        if (currentSet) cutiSets.push(currentSet);
        currentSet = {
          startDate: formatDateYMD(d),
          endDate: formatDateYMD(d),
          desc: desc,
          repDate: rep instanceof Date ? formatDateYMD(rep) : '',
        };
      }
    } else {
      // Not a holiday
      if (currentSet) {
        cutiSets.push(currentSet);
        currentSet = null;
      }
    }
  }
  if (currentSet) cutiSets.push(currentSet);

  return cutiSets;
}

function apiSimpanCuti(payloadJson) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { success: false, message: 'Sistem sibuk.' };

  try {
    var sets = JSON.parse(payloadJson); // Array of { startDate, endDate, desc, repDate }

    // 1. Ensure Dates
    ensureKalendarDates();

    var sheet = getSheetKalendar();
    var data = sheet.getRange('C2:E' + sheet.getLastRow()).getValues();
    var updates = data.map(function (r) {
      return ['', ''];
    }); // Init D, E updates as empty

    // Map Date -> Index
    var dateMap = {};
    data.forEach(function (r, i) {
      if (r[0] instanceof Date) dateMap[formatDateYMD(r[0])] = i;
    });

    // 2. Apply Sets
    sets.forEach(function (s) {
      var start = new Date(s.startDate);
      var end = s.endDate ? new Date(s.endDate) : new Date(s.startDate);

      var curr = new Date(start);
      while (curr <= end) {
        var ymd = formatDateYMD(curr);
        var idx = dateMap[ymd];
        if (idx !== undefined) {
          updates[idx][0] = s.desc;
          // Replacement date only on first day? Or all?
          // Logic: "masukkan 'Tarikh Ganti' jika ada... ke kolum E44".
          // Usually replacement is one-to-one.
          // We put it on the date matching current loop.
          // If user put range Start-End, and one RepDate, does it apply to all?
          // Usually 1 rep date for 1 holiday.
          // If range, maybe RepDate applies to StartDate?
          // Let's assume RepDate applies to the StartDate row.
          if (ymd === s.startDate && s.repDate) {
            updates[idx][1] = s.repDate; // Save string or date object? Sheet prefers string YMD or Date obj.
            // ensureKalendarDates writes Date obj.
            // Let's write string YMD for input, sheet will parse or keep as string.
            // Better: Write string, sheet format handles it.
            updates[idx][1] = s.repDate;
          }
        }
        curr.setDate(curr.getDate() + 1);
      }
    });

    // 3. Write updates to D:E
    if (updates.length > 0) {
      sheet.getRange(2, 4, updates.length, 2).setValues(updates);
    }

    // 4. Process Weeks & Cache
    processCalendarWeeks();

    // 5. Setup Trigger if needed
    var triggers = ScriptApp.getProjectTriggers();
    var found = false;
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'recreateCacheWeeksList') {
        found = true;
        break;
      }
    }
    if (!found) {
      ScriptApp.newTrigger('recreateCacheWeeksList').timeBased().everyDays(1).atHour(6).create();
    }

    return { success: true, message: 'Cuti disimpan & Takwim dikemaskini.' };
  } catch (e) {
    return { success: false, message: e.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
 * DIKEMASKINI: Menerima needSubjectConfig dan needWeeksData
 */
function apiGetRPHContext(needSubjectConfig, needWeeksData) {
  var email = Session.getActiveUser().getEmail();

  // Use ScriptCache for Weeks
  var scriptCache = CacheService.getScriptCache();
  var userCache = CacheService.getUserCache();

  // 1. Dapatkan Senarai Minggu
  var weeksData = [];
  var defaultWeekValue = '';
  var cachedWeeks = scriptCache.get('weeks_list'); // Changed to ScriptCache

  var forceReturnWeeks = !cachedWeeks;

  if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
    if (cachedWeeks) {
      weeksData = JSON.parse(cachedWeeks);
    } else {
      weeksData = processCalendarWeeks();
      // Cache set inside processCalendarWeeks
    }

    // Tentukan Minggu Semasa (Guna Property jika ada, atau kira)
    var propWeek = PropertiesService.getScriptProperties().getProperty('MINGGU_TERKINI');
    if (propWeek && weeksData.length > 0) {
      var foundW = weeksData.find(function (w) {
        return w.value === 'week-' + propWeek;
      });
      if (foundW) defaultWeekValue = foundW.value;
    }

    // Fallback calculation if property missing
    if (!defaultWeekValue && weeksData.length > 0) {
      var today = new Date();
      var currentWeek = weeksData[0]; // Default M1

      for (var i = 0; i < weeksData.length; i++) {
        var wStart = new Date(weeksData[i].startDate);
        var wEnd = new Date(weeksData[i].endDate);
        if (today >= wStart && today <= wEnd) {
          currentWeek = weeksData[i];
          break;
        }
        if (today > wEnd) {
          currentWeek = weeksData[i];
        }
      }
      defaultWeekValue = currentWeek ? currentWeek.value : '';
    }
  }

  // 2. Dapatkan Jadual Guru (Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
  // Fallback: Jika sheet peribadi belum wujud, return array kosong (atau handle error)
  var sheetJadual;
  try {
    sheetJadual = getTeacherSheetJadual(email);
  } catch (e) {
    sheetJadual = null;
  }

  var rawJadual = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];
  var teacherSchedule = rawJadual
    .filter(function (r) {
      return r[1] === email;
    })
    .map(function (r) {
      return {
        id: r[0], // id jadual
        name: r[2],
        startDate: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
        endDate: r[4] instanceof Date ? formatDateYMD(r[4]) : r[4],
        day: r[5],
        subject: r[6],
        className: r[7],
        time: r[8],
      };
    });

  // 3. Dapatkan Data RPH (Semua entri guru ini - Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
  var sheetRPH;
  try {
    sheetRPH = getTeacherSheetRPH(email);
  } catch (e) {
    sheetRPH = null;
  }
  var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
  var teacherRPH = rawRPH
    .filter(function (r) {
      return r[2] === email;
    })
    .map(function (r) {
      return {
        id: r[0],
        id_jadual: r[1],
        tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
        mata_pelajaran: r[4],
        kelas: r[5],
        masa: r[6],
        bahasa: r[7],
        rph: r[8], // Markdown content
        refleksi: r[9],
        catatan: r[10],
        tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
        pbd: r[14],
      };
    });

  // 4. Konfigurasi Mata Pelajaran (Jika diminta)
  var mataPelajaranConfig = {};
  if (needSubjectConfig === true || needSubjectConfig === undefined) {
    mataPelajaranConfig = getCachedMataPelajaranMap();
  }

  // 5. Dapatkan Data Hari Ganti
  var sheetKalendar = getSheetKalendar();
  var replacementDays = [];
  if (sheetKalendar) {
    var kalendarData = sheetKalendar.getDataRange().getValues().slice(1);
    kalendarData.forEach(function (row) {
      var dateCutiGanti = row[2]; // C: Holiday Date
      var dateGanti = row[4]; // E: Replacement Date

      if (dateGanti instanceof Date && dateCutiGanti instanceof Date) {
        replacementDays.push({
          actualDate: formatDateYMD(dateGanti),
          originalDate: formatDateYMD(dateCutiGanti),
        });
      }
    });
  }

  return {
    weeks: weeksData, // Akan kosong jika client dah ada (needWeeksData=false)
    defaultWeekValue: defaultWeekValue, // Akan kosong jika needWeeksData=false
    schedules: teacherSchedule,
    rphEntries: teacherRPH,
    replacementDays: replacementDays,
    subjectConfig: mataPelajaranConfig, // Akan kosong jika client dah ada (needSubjectConfig=false)
  };
}

function apiGetRekodRPHData() {
  var email = Session.getActiveUser().getEmail();
  var cache = CacheService.getScriptCache(); // Use ScriptCache

  // 1. Dapatkan Senarai Minggu Dasar
  var allWeeks = [];
  var cachedWeeks = cache.get('weeks_list'); // Use "weeks_list" consistently
  if (cachedWeeks) {
    allWeeks = JSON.parse(cachedWeeks);
  } else {
    allWeeks = processCalendarWeeks();
  }

  // 1.1 Tentukan Minggu Semasa
  var serverToday = new Date();
  serverToday.setHours(12, 0, 0, 0); // Mid-day
  var currentWeekIdx = -1;

  for (var w = 0; w < allWeeks.length; w++) {
    var wStart = new Date(allWeeks[w].weekStart || allWeeks[w].startDate);
    wStart.setHours(0, 0, 0, 0);
    var wEnd = new Date(allWeeks[w].weekEnd || allWeeks[w].endDate);
    wEnd.setHours(23, 59, 59, 999);

    if (serverToday >= wStart && serverToday <= wEnd) {
      currentWeekIdx = w;
      break;
    }
  }

  // Logic for limit: If not found, find closest past week for 'past' limit
  var limitIdx = currentWeekIdx;
  if (limitIdx === -1) {
    if (allWeeks.length > 0) {
      if (serverToday < new Date(allWeeks[0].startDate)) {
        limitIdx = 0; // Show first week if we are before start
      } else {
        limitIdx = allWeeks.length - 1; // Show everything if we are past end
      }
    }
  }

  // 1.2 Hadkan Minggu: Past + 2 Weeks Ahead (only if current week exists)
  var displayLimitIdx = currentWeekIdx !== -1 ? Math.min(currentWeekIdx + 2, allWeeks.length - 1) : allWeeks.length - 1;
  var filteredWeeks = allWeeks.slice(0, displayLimitIdx + 1);

  // 2. Dapatkan Data RPH Peribadi (Dari Private Sheet)

  var teacherRPHRaw = [];
  try {
    var sheetRPH = getTeacherSheetRPH(email);
    teacherRPHRaw = sheetRPH.getDataRange().getValues().slice(1);
  } catch (e) {
    console.error('Gagal ambil data RPH peribadi: ' + e.message);
  }

  // 3. Dapatkan Senarai Mata Pelajaran & Tingkatan secara dinamik
  var sheetMP = getSheetMataPelajaran();
  var dataMP = sheetMP.getDataRange().getValues().slice(1);
  var dynamicSubjects = [];
  var dynamicForms = [];
  var seenS = {};
  var seenF = {};
  dataMP.forEach(function (row) {
    var s = String(row[0]).trim();
    var f = String(row[1]).trim();
    if (s && !seenS[s]) {
      seenS[s] = true;
      dynamicSubjects.push(s);
    }
    if (f && !seenF[f]) {
      seenF[f] = true;
      dynamicForms.push(f);
    }
  });
  dynamicSubjects.sort();
  dynamicForms.sort();

  // 4. Transform Data RPH ke dalam Grid Mingguan
  var rphByWeek = {}; // keyed by weekValue

  // Helper to get weekValue for a date (Uses full boundaries to avoid gaps)
  var getWeekValueForDate = function (dateObj) {
    if (!(dateObj instanceof Date)) return null;
    var d = new Date(dateObj.getTime());
    d.setHours(12, 0, 0, 0); // Mid-day bypasses TZ edge cases

    for (var i = 0; i < allWeeks.length; i++) {
      var start = new Date(allWeeks[i].weekStart || allWeeks[i].startDate);
      start.setHours(0, 0, 0, 0);
      var end = new Date(allWeeks[i].weekEnd || allWeeks[i].endDate);
      end.setHours(23, 59, 59, 999);

      if (d >= start && d <= end) return allWeeks[i].value;
    }
    return null;
  };

  teacherRPHRaw.forEach(function (r) {
    // Case-insensitive email check + trust private sheet content
    var rowEmail = String(r[2] || '')
      .trim()
      .toLowerCase();
    if (rowEmail && rowEmail !== email.toLowerCase()) return;

    var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
    if (isNaN(rDate.getTime())) return; // Skip invalid dates

    var weekVal = getWeekValueForDate(rDate);

    if (weekVal) {
      if (!rphByWeek[weekVal]) rphByWeek[weekVal] = [[], [], [], [], [], [], []];
      var dIdx = rDate.getDay();

      var dateStr = formatDateYMD(rDate);
      var isVerified = r[12] ? true : false;

      var content = {};
      try {
        content = parseRPHMarkdownSim(r[8]);
      } catch (e) {
        content = { topik: 'Ralat Parsing', objektif: '', aktiviti: '', refleksi: r[9] };
      }
      if (r[9]) content.refleksi = r[9];

      rphByWeek[weekVal][dIdx].push({
        id: r[0],
        date: dateStr,
        subject: r[4],
        className: r[5],
        language: r[7],
        status: 'SELESAI',
        verified: isVerified,
        content: content,
      });
    }
  });

  return {
    weeks: filteredWeeks,
    currentWeek: allWeeks[currentWeekIdx] ? allWeeks[currentWeekIdx].value : '',
    rphData: rphByWeek,
    subjects: dynamicSubjects,
    forms: dynamicForms,
  };
}

function apiGetPemantauanData(weekValue, needWeeksData) {
  var email = Session.getActiveUser().getEmail();
  var cache = CacheService.getScriptCache(); // ScriptCache

  // 1. Dapatkan Senarai Minggu & Tentukan Tarikh Mula/Tamat
  var weeks = [];
  var cachedWeeks = cache.get('weeks_list'); // Consistent Key
  var forceReturnWeeks = !cachedWeeks;

  if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
    if (cachedWeeks) {
      weeks = JSON.parse(cachedWeeks);
    } else {
      weeks = processCalendarWeeks();
    }
  } else {
    if (cachedWeeks) {
      weeks = JSON.parse(cachedWeeks);
    } else {
      weeks = processCalendarWeeks();
    }
  }

  // 1.1 Dapatkan Senarai Mata Pelajaran & Tingkatan secara dinamik
  var sheetMP = getSheetMataPelajaran();
  var dataMP = sheetMP.getDataRange().getValues().slice(1);
  var dynamicSubjects = [];
  var dynamicForms = [];
  var seenS = {};
  var seenF = {};

  dataMP.forEach(function (row) {
    var s = String(row[0]).trim();
    var f = String(row[1]).trim();
    if (s && !seenS[s]) {
      seenS[s] = true;
      dynamicSubjects.push(s);
    }
    if (f && !seenF[f]) {
      seenF[f] = true;
      dynamicForms.push(f);
    }
  });
  dynamicSubjects.sort();
  dynamicForms.sort();

  var selectedWeek = weeks.find(function (w) {
    return w.value === weekValue;
  });

  if (!selectedWeek && weeks.length > 0) selectedWeek = weeks[0];

  var startDate = selectedWeek ? new Date(selectedWeek.startDate) : new Date();
  var endDate = selectedWeek ? new Date(selectedWeek.endDate) : new Date();
  // Set time boundaries
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  // 2. Dapatkan Senarai Guru (Dari SenaraiGuru)
  var sheetGuru = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SenaraiGuru');
  var rawGuru = sheetGuru ? sheetGuru.getDataRange().getValues().slice(1) : [];

  var teachers = rawGuru.map(function (r) {
    // A:emel, B:nama, C:panggilan, D:jawatan
    return {
      id: r[0], // Gunakan Emel sebagai ID unik buat masa ini, atau mapping lain
      name: r[1],
      role: r[3],
      email: r[0],
    };
  });

  // 3. Dapatkan Semua RPH dalam Julat Tarikh
  // UNTUK PEMANTAUAN: KITA BACA DARI CONTAINER (Sheet Utama)
  // Sebab data guru disync ke sini (logic sync akan dibuat kemudian)
  var sheetRPH = getContainerSheetRPH();
  var rawRPH = sheetRPH.getDataRange().getValues().slice(1);
  var rphEntries = [];

  rawRPH.forEach(function (r) {
    var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
    // Filter ikut tarikh minggu
    if (rDate >= startDate && rDate <= endDate) {
      var isVerified = r[12] ? true : false; // M:tarikh_pengesahan ada isi?

      var content = {};
      try {
        content = parseRPHMarkdownSim(r[8]);
      } catch (e) {
        content = { topik: 'Ralat Parsing', objektif: '', aktiviti: '', refleksi: r[9] };
      }
      // Force replace refleksi from column J if available
      if (r[9]) content.refleksi = r[9];

      rphEntries.push({
        id: r[0],
        teacherEmail: r[2], // Foreign Key ke Guru
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
        language: r[7], // K: Bahasa
        status: 'SELESAI', // Anggap selesai jika ada rekod
        verified: isVerified,
        content: content,
      });
    }
  });

  // 4. Tentukan Minggu Semasa (Logic Server-Side yang lebih tepat)
  var serverToday = new Date();
  serverToday.setHours(0, 0, 0, 0);
  var calculatedCurrentWeek = weeks.length > 0 ? weeks[0].value : '';

  for (var w = 0; w < weeks.length; w++) {
    var wStart = new Date(weeks[w].startDate);
    var wEnd = new Date(weeks[w].endDate);
    wEnd.setHours(23, 59, 59, 999); // Hujung hari

    if (serverToday >= wStart && serverToday <= wEnd) {
      calculatedCurrentWeek = weeks[w].value;
      break;
    }
    if (serverToday > wEnd) {
      calculatedCurrentWeek = weeks[w].value; // Terus ambil minggu terakhir yang lepas jika tiada match
    }
  }

  return {
    currentWeek: calculatedCurrentWeek, // Gunakan hasil kiraan server
    weeks: needWeeksData === true || needWeeksData === undefined || forceReturnWeeks ? weeks : [],
    teachers: teachers,
    rphData: rphEntries,
    subjects: dynamicSubjects,
    forms: dynamicForms,
  };
}

/**
 * API: Simpan Entri RPH
 */
function apiSimpanRPH(payloadJson) {
  var lock = LockService.getScriptLock();
  // Cuba dapatkan lock selama 30 saat
  try {
    if (!lock.tryLock(30000)) {
      return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
    }

    var entries = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();
    var sheet = getTeacherSheetRPH(email); // Guna PRIVATE SHEET

    // Ambil data TERKINI selepas dapat lock
    var data = sheet.getDataRange().getValues();

    var idMap = {};
    for (var i = 1; i < data.length; i++) {
      var rowId = data[i][0];
      if (rowId) idMap[rowId] = i + 1;
    }

    var savedResults = [];
    var rowsToDelete = [];
    var activeEntries = [];

    // Asingkan delete requests
    entries.forEach(function (entry) {
      if (entry.isDelete) {
        if (entry.id && idMap[entry.id]) {
          rowsToDelete.push(idMap[entry.id]);
        }
      } else {
        activeEntries.push(entry);
      }
    });

    // 1. Simpan/Update Entri Aktif
    activeEntries.forEach(function (entry) {
      var rphId = entry.id;
      var isNew = false;

      if (!rphId || !idMap[rphId]) {
        rphId = Utilities.getUuid();
        isNew = true;
      }

      var rowData = [
        rphId,
        entry.id_jadual || '',
        email,
        entry.tarikh,
        entry.mata_pelajaran,
        entry.kelas,
        entry.masa,
        entry.bahasa,
        entry.rph,
        entry.refleksi,
        entry.catatan || '',
        isNew ? new Date() : data[idMap[rphId] - 1][11],
        '',
        '',
        entry.pbd || '',
      ];

      if (isNew) {
        sheet.appendRow(rowData);
      } else {
        var rowNum = idMap[rphId];
        // Pastikan row ini belum disenaraikan untuk dipadam (redundancy check)
        if (rowsToDelete.indexOf(rowNum) === -1) {
          var originalRow = data[rowNum - 1];
          rowData[11] = originalRow[11];
          rowData[12] = originalRow[12];
          rowData[13] = originalRow[13];
          sheet.getRange(rowNum, 1, 1, rowData.length).setValues([rowData]);
        }
      }

      savedResults.push({
        tempId: entry.id,
        rphId: rphId,
        tarikh: entry.tarikh,
      });
    });

    // 2. Hapus Entri (Dari bawah ke atas untuk elak shift index)
    if (rowsToDelete.length > 0) {
      // Unik dan sort descending
      var uniqueRows = rowsToDelete
        .filter(function (item, pos) {
          return rowsToDelete.indexOf(item) == pos;
        })
        .sort(function (a, b) {
          return b - a;
        });

      uniqueRows.forEach(function (rNum) {
        sheet.deleteRow(rNum);
      });
    }

    // PENTING: Flush perubahan sebelum release lock
    SpreadsheetApp.flush();

    return {
      success: true,
      message: 'Entri RPH berjaya disimpan/dikemaskini.',
      savedEntries: savedResults,
    };
  } catch (e) {
    return { success: false, message: 'Ralat Simpan: ' + e.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * API: Panggil Gemini AI (Server-Side)
 * Menggunakan UrlFetchApp untuk keselamatan API Key
 */
function apiCallGemini(prompt) {
  try {
    var apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');

    if (!apiKey) {
      throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties.');
    }

    var url =
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=' + apiKey;

    var options = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
      muteHttpExceptions: true,
    };

    var response = UrlFetchApp.fetch(url, options);
    var responseCode = response.getResponseCode();
    var responseBody = response.getContentText();

    if (responseCode !== 200) {
      throw new Error('Gemini Error (' + responseCode + '): ' + responseBody);
    }

    var data = JSON.parse(responseBody);

    if (
      data.candidates &&
      data.candidates.length > 0 &&
      data.candidates[0].content &&
      data.candidates[0].content.parts.length > 0
    ) {
      var jsonString = data.candidates[0].content.parts[0].text;
      // Bersihkan markdown formatting jika ada
      jsonString = jsonString.replace(/```json|```/g, '').trim();

      try {
        return JSON.parse(jsonString);
      } catch (e) {
        // Jika bukan JSON, return teks biasa dalam format seragam
        return { success: true, text: jsonString };
      }
    } else {
      return { success: false, message: 'Tiada respons dari Gemini.' };
    }
  } catch (e) {
    console.error(e);
    return { success: false, message: 'Ralat Gemini: ' + e.message };
  }
}

/**
 * API: Sync RPH Mingguan ke Container
 * Menguruskan logik hantar/update antara sheet private dan container.
 */
function apiSyncRPH(payloadJson) {
  var lock = LockService.getScriptLock();
  // Cuba dapatkan lock selama 30 saat untuk elak race condition pada container
  if (!lock.tryLock(30000)) {
    return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
  }

  try {
    var payload = JSON.parse(payloadJson);
    var weekValue = payload.minggu; // e.g., "week-1"
    var sDateStr = payload.tarikhMula; // "YYYY-MM-DD"
    var eDateStr = payload.tarikhTamat; // "YYYY-MM-DD"

    var email = Session.getActiveUser().getEmail();
    var now = new Date();

    // 1. Dapatkan Sheet Private & Data
    var sheetPrivate = getTeacherSheetRPH(email);
    var dataPrivate = sheetPrivate.getDataRange().getValues(); // Header row is index 0
    // Index mapping (Private & Container same structure):
    // 0:id, 1:id_jadual, 2:emel_guru, 3:tarikh, 4:subjek, 5:kelas, 6:masa, 7:bahasa, 8:rph, 9:refleksi, 10:catatan, 11:tarikh_hantar, 12:tarikh_pengesahan, 13:emel_pengesah, 14:pbd

    // 2. Filter Entri Private untuk Minggu Ini
    var targetPrivateRows = []; // Menyimpan { rowIndex: 5, data: [...] }
    var startDate = new Date(sDateStr);
    startDate.setHours(0, 0, 0, 0);
    var endDate = new Date(eDateStr);
    endDate.setHours(23, 59, 59, 999);

    for (var i = 1; i < dataPrivate.length; i++) {
      var row = dataPrivate[i];
      var rDate = row[3] instanceof Date ? row[3] : new Date(row[3]);

      // Pastikan tarikh valid dan dalam julat
      if (!isNaN(rDate) && rDate >= startDate && rDate <= endDate) {
        // Pastikan ID wujud (jika tiada ID, mungkin data rosak, skip)
        if (row[0]) {
          targetPrivateRows.push({
            rowIndex: i + 1, // 1-based index for getRange
            data: row,
          });
        }
      }
    }

    if (targetPrivateRows.length === 0) {
      return { success: true, message: 'Tiada RPH untuk disync pada minggu ini.', timestamp: now.getTime() };
    }

    // 3. Dapatkan Sheet Container & Data
    var sheetContainer = getContainerSheetRPH();
    var dataContainer = sheetContainer.getDataRange().getValues();

    // Map ID Container untuk carian pantas: { "uuid": rowIndex (1-based) }
    var containerIdMap = {};
    for (var j = 1; j < dataContainer.length; j++) {
      var cId = dataContainer[j][0];
      if (cId) containerIdMap[cId] = j + 1;
    }

    // 4. Proses Sync
    var privateUpdates = []; // { rowIndex: 10, colIndex: 12, value: val }
    var containerUpdates = []; // { rowIndex: 5, rowData: [...] }
    var containerAppends = []; // [ ... ]

    targetPrivateRows.forEach(function (item) {
      var pRow = item.data; // Array data private
      var pId = pRow[0];

      // Clone data private untuk diubah suai sebelum masuk container
      // Kita perlu pastikan data bersih
      var newContainerRow = pRow.slice();

      // Logic Tarikh Hantar: Kekalkan jika ada, jika tiada baru set NOW
      var sentDateToUse = pRow[11] ? pRow[11] : now;
      newContainerRow[11] = sentDateToUse;

      // Semak kewujudan dalam Container
      if (containerIdMap[pId]) {
        // --- KES: WUJUD (UPDATE) ---
        var cRowIndex = containerIdMap[pId];
        var cRowOriginal = dataContainer[cRowIndex - 1];

        // Kekalkan data pengesahan dari Container (Col M:12, N:13)
        var verifiedDate = cRowOriginal[12];
        var verifiedBy = cRowOriginal[13];

        newContainerRow[12] = verifiedDate;
        newContainerRow[13] = verifiedBy;

        // Masukkan ke senarai update Container
        containerUpdates.push({
          rowIndex: cRowIndex,
          data: newContainerRow,
        });

        // Simpan perubahan untuk Private Sheet (Reverse Sync)
        // Update Tarikh Hantar (L:12), Tarikh Pengesahan (M:13), Emel Pengesah (N:14) - (Note: col index is 1-based)
        // Private row perlu update L, M, N
        privateUpdates.push({ rowIndex: item.rowIndex, colIndex: 12, value: sentDateToUse }); // L
        privateUpdates.push({ rowIndex: item.rowIndex, colIndex: 13, value: verifiedDate }); // M
        privateUpdates.push({ rowIndex: item.rowIndex, colIndex: 14, value: verifiedBy }); // N
      } else {
        // --- KES: BARU (APPEND) ---
        // Pastikan pengesahan kosong untuk entri baru
        newContainerRow[12] = '';
        newContainerRow[13] = '';

        containerAppends.push(newContainerRow);

        // Update Private Sheet hanya Tarikh Hantar
        privateUpdates.push({ rowIndex: item.rowIndex, colIndex: 12, value: sentDateToUse });
      }
    });

    // 5. Laksanakan Write Operations (Batch jika boleh)

    // A. Update Container (Existing)
    // Kerana row index tidak berturutan, kita loop one-by-one atau guna rangeList (tapi rangeList limited value setting)
    // Untuk safety dan simple code, loop setValue row-by-row
    // *Optimization*: Jika jumlah update banyak, mungkin lambat. Tapi sync mingguan biasanya < 30 row. OK.
    containerUpdates.forEach(function (u) {
      sheetContainer.getRange(u.rowIndex, 1, 1, u.data.length).setValues([u.data]);
    });

    // B. Append Container (New)
    if (containerAppends.length > 0) {
      sheetContainer
        .getRange(sheetContainer.getLastRow() + 1, 1, containerAppends.length, containerAppends[0].length)
        .setValues(containerAppends);
    }

    // C. Update Private Sheet
    // Sama juga, random access updates
    // Kita kumpul updates per row untuk kurangkan panggilan .getRange()
    var privateRowUpdates = {}; // { rowIndex: { 12: val, 13: val } }

    privateUpdates.forEach(function (u) {
      if (!privateRowUpdates[u.rowIndex]) privateRowUpdates[u.rowIndex] = {};
      privateRowUpdates[u.rowIndex][u.colIndex] = u.value;
    });

    for (var rIdx in privateRowUpdates) {
      var updates = privateRowUpdates[rIdx];
      // Check if contiguous L, M, N (12, 13, 14)
      // Biasanya L, M, N akan update sekali.
      // Kita boleh setValues([[L, M, N]]) jika ada ketiga-tiganya.
      // Tapi logic entri baru hanya update L. Entri lama L, M, N.

      // Handle L (12)
      if (updates[12] !== undefined) sheetPrivate.getRange(rIdx, 12).setValue(updates[12]);

      // Handle M & N (13, 14)
      if (updates[13] !== undefined) sheetPrivate.getRange(rIdx, 13).setValue(updates[13]);
      if (updates[14] !== undefined) sheetPrivate.getRange(rIdx, 14).setValue(updates[14]);
    }

    SpreadsheetApp.flush(); // Pastikan semua data tertulis

    return {
      success: true,
      message: 'RPH minggu ini berjaya dihantar/disinkronasi.',
      timestamp: now.getTime(),
      count: targetPrivateRows.length,
    };
  } catch (e) {
    return { success: false, message: 'Ralat Sync: ' + e.message };
  } finally {
    lock.releaseLock();
  }
}

function apiGetJadualDropdownOptions() {
  var cache = CacheService.getUserCache();
  // Untuk data yang jarang berubah seperti senarai kelas/subjek, cache 1 jam (3600 saat) memadai
  var cached = cache.get('jadual_dropdown_options');
  if (cached) {
    return JSON.parse(cached);
  }

  // 1. Dapatkan Senarai Mata Pelajaran (Unik)
  var sheetMP = getSheetMataPelajaran();
  var dataMP = sheetMP.getDataRange().getValues().slice(1); // Skip header
  var subjects = [];
  var seenS = {};
  dataMP.forEach(function (row) {
    var s = String(row[0]).trim();
    if (s && !seenS[s]) {
      seenS[s] = true;
      subjects.push(s);
    }
  });
  subjects.sort();

  // 2. Dapatkan Senarai Kelas (Unik)
  var sheetKM = getSheetKelasMurid();
  var dataKM = sheetKM.getDataRange().getValues().slice(1); // Skip header
  var classes = [];
  var seenC = {};
  dataKM.forEach(function (row) {
    var c = String(row[0]).trim();
    if (c && !seenC[c]) {
      seenC[c] = true;
      classes.push(c);
    }
  });
  classes.sort();

  var result = {
    subjects: subjects,
    classes: classes,
  };

  cache.put('jadual_dropdown_options', JSON.stringify(result), 3600);
  return result;
}

// Helper untuk parse RPH Markdown kepada JSON (Ordered)
// Format output: Array of { key: "Tajuk", content: "Isi..." }
// Penting untuk kekalkan susunan asal markdown.
function parseRPHMarkdownSim(md) {
  if (!md) return [];

  var result = [];
  var lines = md.split('\n');
  var currentKey = 'Catatan';
  var currentContent = [];

  // Flag untuk detect jika header pertama dijumpai
  var firstHeaderFound = false;

  lines.forEach(function (line) {
    line = line.trim();
    if (!line) return;

    if (line.startsWith('##')) {
      // Simpan content sebelum ini (jika bukan permulaan kosong)
      if (firstHeaderFound || currentContent.length > 0) {
        result.push({
          key: currentKey,
          content: currentContent.join('\n'),
        });
      }

      // Set key baru
      currentKey = line.replace(/#/g, '').trim();
      currentContent = [];
      firstHeaderFound = true;
    } else if (line.startsWith('-')) {
      currentContent.push(line);
    } else {
      currentContent.push(line);
    }
  });

  // Simpan blok terakhir
  if (currentContent.length > 0 || firstHeaderFound) {
    result.push({
      key: currentKey,
      content: currentContent.join('\n'),
    });
  }

  return result;
}

/**
 * API: Pengesahan RPH
 */
function apiVerifyRPH(rphId, shouldVerify) {
  var email = Session.getActiveUser().getEmail(); // Pengesah
  // Verify biasanya dibuat oleh admin/pengesah ke atas data Container
  // Namun, jika kita nak verify data di sheet guru terus, kita kena traverse semua guru (mahal)
  // ATAU kita verify di container, dan sync balik ke guru?
  // Berdasarkan arahan: "Sheet JadualGuru dan sheet RPH akan dibuat merge/sync dengan Sheet utama/container"
  // Jadi Pentadbir likely tengok Container. Verify update Container.
  // Sync perlu handle update status balik ke sheet guru.
  // BUAT MASA NI: Kita verify di Container. Sync akan setelkan propagation nanti.
  var sheet = getContainerSheetRPH();
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (data[i][0] == rphId) {
      // Jumpa row
      var rowNum = i + 1;
      if (shouldVerify) {
        // M:tarikh_pengesahan, N:emel_pengesah
        sheet.getRange(rowNum, 13).setValue(new Date());
        sheet.getRange(rowNum, 14).setValue(email);
      } else {
        sheet.getRange(rowNum, 13).clearContent();
        sheet.getRange(rowNum, 14).clearContent();
      }
      return { success: true };
    }
  }
  return { success: false, message: 'RPH tidak dijumpai' };
}

/**
 * ==========================================
 * PENJANAAN DOKUMEN RPH (MUAT TURUN)
 * ==========================================
 */

/**
 * Menjana Google Doc untuk RPH mingguan guru mengikut templat
 */
function createRphDoc(teacherEmail, weekLabel, weekDateRange, teacherName, rphList) {
  try {
    // 1. Dapatkan Folder RPH Guru
    var folderId = getTeacherFolderId(teacherEmail);
    var parentFolder;

    if (folderId) {
      try {
        parentFolder = DriveApp.getFolderById(folderId);
      } catch (e) {
        throw new Error('Folder RPH Guru tidak dijumpai (ID tidak sah atau akses tiada).');
      }
    } else {
      throw new Error('Folder RPH Guru belum dikonfigurasi.');
    }

    // 2. Dapatkan ID Templat
    var props = PropertiesService.getScriptProperties();
    var templateId = props.getProperty('ID_DOC_TEMPLATE_RPH');

    // Jika tiada templat atau fail telah dihapuskan, wujudkan satu
    var needsNewTemplate = false;
    if (!templateId) {
      needsNewTemplate = true;
    } else {
      try {
        var tFile = DriveApp.getFileById(templateId);
        if (tFile.isTrashed()) needsNewTemplate = true;
      } catch (e) {
        needsNewTemplate = true;
      }
    }

    if (needsNewTemplate) {
      templateId = wujudkanDocTemplatRPH();
    }

    // 3. Cipta Nama Fail
    var cleanWeekLabel = weekLabel.replace(/:/g, '_').trim();
    var cleanRange = weekDateRange.replace(/:/g, '_').trim();
    var cleanName = teacherName.replace(/:/g, '_').trim();
    var docName = cleanWeekLabel + '_' + cleanRange + '_' + cleanName;

    // 4. Semak jika fail sudah wujud dalam folder guru
    var existingFiles = parentFolder.getFilesByName(docName);
    var docFile = null;
    var docId = null;

    while (existingFiles.hasNext()) {
      var f = existingFiles.next();
      if (!f.isTrashed()) {
        docFile = f;
        docId = f.getId();
        break;
      }
    }

    if (!docFile) {
      // Copy fail Doc daripada templat jika belum ada
      var templateFile = DriveApp.getFileById(templateId);
      docFile = templateFile.makeCopy(docName, parentFolder);
      docId = docFile.getId();

      // Kongsi sebagai Editor kepada guru (hanya jika baru dicipta)
      try {
        docFile.addEditor(teacherEmail);
      } catch (e) {
        console.warn('Gagal berkongsi dokumen dengan ' + teacherEmail);
      }
    }

    // 5. Buka dokumen dan gantikan placeholder
    var doc = DocumentApp.openById(docId);
    var body = doc.getBody();

    // Ekstrak nombor minggu (e.g., "M3" -> "3")
    var weekMatch = weekLabel.match(/M(\d+)/i);
    var weekNum = weekMatch ? weekMatch[1] : weekLabel;

    body.replaceText('{{nombor}}', weekNum);
    body.replaceText('{{tempoh}}', weekDateRange);
    body.replaceText('{{guru}}', teacherName);

    // 6. Tetapan Default Style Table (untuk RPH)
    var style = {};
    style[DocumentApp.Attribute.FONT_FAMILY] = 'Calibri';
    style[DocumentApp.Attribute.FONT_SIZE] = 10;

    // Loop RPH Data
    if (!rphList || rphList.length === 0) {
      body.appendParagraph('Tiada rekod RPH untuk minggu ini.');
    } else {
      rphList.forEach(function (rph) {
        var processed = false;
        var language = rph.language || '';

        if (rph.rph && typeof rph.rph === 'string') {
          appendRphTable(body, rph.rph, language);
          processed = true;
        } else if (rph.content && typeof rph.content === 'string') {
          appendRphTable(body, rph.content, language);
          processed = true;
        } else if (rph.content && typeof rph.content === 'object') {
          appendRphObject(body, rph.content, language);
          processed = true;
        }

        if (!processed) {
          body.appendParagraph('DEBUG: Data RPH tidak lengkap/dikenali.');
          try {
            body.appendParagraph(JSON.stringify(rph));
          } catch (e) {}
        }

        var spacer = body.appendParagraph('');
        spacer.setAttributes(style);
      });
    }

    doc.saveAndClose();

    return {
      success: true,
      url: doc.getUrl(),
      id: docId,
      name: docName,
    };
  } catch (e) {
    return { success: false, message: 'Ralat Create Doc: ' + e.message };
  }
}

/**
 * Mewujudkan fail Google Doc templat jika belum ada
 */
function wujudkanDocTemplatRPH() {
  const LINES_DATA = [
    {
      text: 'Rancangan Pengajaran Harian',
      heading: DocumentApp.ParagraphHeading.HEADING1,
      font: 'Oswald',
      weight: 'Medium',
      color: null,
      spaceBefore: 0,
      spaceAfter: 6,
      lineSpacing: 1.15,
    },
    {
      text: 'Minggu ke-{{nombor}}',
      heading: DocumentApp.ParagraphHeading.HEADING2,
      font: 'Roboto',
      weight: 'Semi Bold',
      color: '#0000FF',
      spaceBefore: 0,
      spaceAfter: 10,
      lineSpacing: 1,
    },
    {
      text: 'Tempoh: {{tempoh}}',
      heading: DocumentApp.ParagraphHeading.HEADING2,
      font: 'Oswald',
      weight: 'Medium',
      color: '#8B0000',
      spaceBefore: 0,
      spaceAfter: 10,
      lineSpacing: 1,
    },
    {
      text: 'Guru: {{guru}}',
      heading: DocumentApp.ParagraphHeading.HEADING2,
      font: 'Fjalla One',
      // weight: 'Semi Bold',
      color: null,
      spaceBefore: 0,
      spaceAfter: 6,
      lineSpacing: 1,
    },
  ];

  // 1. Cipta dokumen baharu
  const newDocName = 'Templat Gabungan RPH';
  const newDoc = DocumentApp.create(newDocName);
  const newBody = newDoc.getBody();
  newBody.setMarginTop(21.6);
  newBody.setMarginBottom(21.6);
  newBody.setMarginLeft(43.2); // 0.6 inches (72 * 0.6)
  newBody.setMarginRight(21.6);
  newBody.setPageWidth(595.275); // A4 Width
  newBody.setPageHeight(841.89); // A4 Height

  // Add footer with page numbering (Bottom Right)
  const footer = newDoc.addFooter();
  const footerParagraph = footer.appendParagraph('');
  footerParagraph.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  footerParagraph.appendPageNumber();

  // 2. Tulis teks dan terapkan gaya
  LINES_DATA.forEach((lineData, index) => {
    let newParagraph;
    if (index === 0) {
      newParagraph = newBody.getChild(0).asParagraph();
      newParagraph.setText(lineData.text);
    } else {
      newParagraph = newBody.appendParagraph(lineData.text);
    }
    newParagraph.setHeading(lineData.heading);
    newParagraph.setSpacingBefore(lineData.spaceBefore);
    newParagraph.setSpacingAfter(lineData.spaceAfter);
    newParagraph.setLineSpacing(lineData.lineSpacing);

    const attributes = {};
    attributes[DocumentApp.Attribute.FONT_FAMILY] = lineData.font;
    attributes[DocumentApp.Attribute.BOLD] = lineData.weight === 'Semi Bold';
    if (lineData.color) {
      attributes[DocumentApp.Attribute.FOREGROUND_COLOR] = lineData.color;
    }
    newParagraph.setAttributes(attributes);
  });

  // newBody.appendParagraph('');
  newDoc.saveAndClose();

  // Simpan ID dalam Script Properties
  var templateId = newDoc.getId();
  var props = PropertiesService.getScriptProperties();
  props.setProperty('ID_DOC_TEMPLATE_RPH', templateId);

  // Update juga MaklumatSekolah sheet (B12)
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MaklumatSekolah');
    if (sheet) {
      sheet.getRange(12, 2).setValue(templateId);
    }
  } catch (e) {}

  // Pindahkan ke folder RPH induk jika ada
  var folderId = props.getProperty('ID_FOLDER_RPH');
  if (folderId) {
    try {
      var folder = DriveApp.getFolderById(folderId);
      var file = DriveApp.getFileById(templateId);
      folder.addFile(file);
      DriveApp.getRootFolder().removeFile(file);
    } catch (e) {}
  }

  return templateId;
}

function appendRphObject(body, contentObj, language) {
  if (!contentObj) return;

  var table = body.appendTable();
  table.setBorderWidth(0.75);
  table.setBorderColor('#000000');

  var cellStyle = {};
  cellStyle[DocumentApp.Attribute.FONT_FAMILY] = 'Calibri';
  cellStyle[DocumentApp.Attribute.FONT_SIZE] = 10;

  var isRTL = language === 'BA' || language === 'Jawi';

  var items = [];
  if (Array.isArray(contentObj)) {
    items = contentObj;
  } else {
    for (var k in contentObj) {
      if (contentObj.hasOwnProperty(k)) {
        items.push({ key: k, content: contentObj[k] });
      }
    }
  }

  items.forEach(function (item) {
    var key = item.key || '';
    var val = item.content || '';

    var cleanKey = key.replace(/\s*:\s*$/, '').trim();

    if (cleanKey.toLowerCase() === 'nama guru') return;

    if (cleanKey.toLowerCase() === 'tarikh') {
      val = formatRphDateWithDay(val);
    }

    var isKeyLTR = ['tarikh', 'mata pelajaran', 'kelas', 'masa'].includes(cleanKey.toLowerCase());
    var currentRTL = isRTL && !isKeyLTR;

    var row = table.appendTableRow();
    var cell = row.appendTableCell();
    cell.setAttributes(cellStyle);

    var pHeader = cell.getChild(0).asParagraph();
    pHeader.setAttributes(cellStyle);

    if (key) {
      var headerText = String(key);
      if (!headerText.endsWith(':')) headerText += ':';
      pHeader.setText(headerText);

      var hAttrs = {
        [DocumentApp.Attribute.FONT_FAMILY]: 'Calibri',
        [DocumentApp.Attribute.FONT_SIZE]: 10,
        [DocumentApp.Attribute.BOLD]: true,
      };
      pHeader.setAttributes(hAttrs);

      // PENTING: Tetapkan text direction dahulu, kemudian alignment
      if (currentRTL) {
        pHeader.setLeftToRight(false);
        pHeader.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      } else {
        pHeader.setLeftToRight(true);
        // pHeader.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      }
    } else {
      pHeader.setText('');
    }

    if (typeof val === 'string') {
      var cleanedVal = val.trim();
      var lines = cleanedVal.split('\n');
      var buffer = [];

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (line.startsWith('-')) {
          if (buffer.length > 0) {
            buffer.forEach(function (l) {
              var p = cell.appendParagraph(l);
              p.setAttributes(cellStyle);
              if (currentRTL) {
                p.setLeftToRight(false);
                p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
              }
            });
            buffer = [];
          }
          var li = cell.appendListItem(line.substring(1).trim());
          li.setAttributes(cellStyle);
          li.setGlyphType(DocumentApp.GlyphType.BULLET);
          li.setNestingLevel(0);
          if (currentRTL) {
            li.setLeftToRight(false);
            li.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
          }
        } else if (line.length > 0 || buffer.length > 0) {
          buffer.push(line);
        }
      }
      while (buffer.length > 0 && buffer[buffer.length - 1] === '') {
        buffer.pop();
      }

      if (buffer.length > 0) {
        buffer.forEach(function (l) {
          var p = cell.appendParagraph(l);
          p.setAttributes(cellStyle);
          if (currentRTL) {
            p.setLeftToRight(false);
            p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
          }
        });
      }
    } else if (val !== undefined && val !== null) {
      var p = cell.appendParagraph(String(val));
      p.setAttributes(cellStyle);
      if (currentRTL) {
        p.setLeftToRight(false);
        p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      }
    }
  });

  if (table.getNumRows() === 0) {
    try {
      table.removeFromParent();
    } catch (e) {}
  }
}

/**
 * Helper to include Malay day name in date string
 */
function formatRphDateWithDay(dateStr) {
  if (!dateStr || dateStr.length < 8) return dateStr;
  try {
    var dayNames = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
    var d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    var dayName = dayNames[d.getDay()];
    return dateStr + ' (' + dayName + ')';
  } catch (e) {
    return dateStr;
  }
}

function getTeacherFolderId(email) {
  if (!email) return null;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SenaraiGuru');
  var data = sheet.getDataRange().getValues();
  var searchEmail = String(email).trim().toLowerCase();

  for (var i = 1; i < data.length; i++) {
    var rowEmail = String(data[i][0] || '')
      .trim()
      .toLowerCase();
    if (rowEmail === searchEmail) {
      return data[i][13]; // Kolum N (Index 13)
    }
  }
  return null;
}

function appendRphTable(body, markdownText, language) {
  if (!markdownText) return;

  var cleanedText = markdownText.replace(/\\#\\#/g, '##').replace(/\\-/g, '-');
  var isRTL = language === 'BA' || language === 'Jawi';

  var sections;
  if (cleanedText.indexOf('##') !== -1) {
    sections = cleanedText.split('##');
  } else {
    sections = ['', cleanedText];
  }

  var table = body.appendTable();
  table.setBorderWidth(0.75);
  table.setBorderColor('#000000');

  var cellStyle = {};
  cellStyle[DocumentApp.Attribute.FONT_FAMILY] = 'Calibri';
  cellStyle[DocumentApp.Attribute.FONT_SIZE] = 10;

  var hasContent = false;

  for (var i = 1; i < sections.length; i++) {
    var section = sections[i].trim();
    if (!section) continue;

    hasContent = true;
    var lines = section.split('\n');
    var header = lines[0].trim();
    var contentLines = lines.slice(1);

    var cleanHeader = header
      .replace(/\s*:\s*$/, '')
      .toLowerCase()
      .trim();
    var isKeyLTR = ['tarikh', 'mata pelajaran', 'kelas', 'masa'].includes(cleanHeader);
    var currentRTL = isRTL && !isKeyLTR;

    var row = table.appendTableRow();
    var cell = row.appendTableCell();
    cell.setAttributes(cellStyle);

    var pHeader = cell.getChild(0).asParagraph();
    pHeader.setAttributes(cellStyle);

    if (header) {
      if (!header.endsWith(':')) header += ':';
      pHeader.setText(header);

      var hAttrs = {
        [DocumentApp.Attribute.FONT_FAMILY]: 'Calibri',
        [DocumentApp.Attribute.FONT_SIZE]: 10,
        [DocumentApp.Attribute.BOLD]: true,
      };
      pHeader.setAttributes(hAttrs);

      // PENTING: Tetapkan text direction dahulu, kemudian alignment
      if (currentRTL) {
        pHeader.setLeftToRight(false);
        pHeader.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      } else {
        pHeader.setLeftToRight(true);
        // pHeader.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      }
    } else {
      pHeader.setText('');
    }

    var listItems = [];
    var otherLines = [];

    for (var k = 0; k < contentLines.length; k++) {
      var line = contentLines[k].trim();
      if (line.startsWith('-')) {
        listItems.push(line.substring(1).trim());
      } else if (line.length > 0 || otherLines.length > 0) {
        otherLines.push(line);
      }
    }
    while (otherLines.length > 0 && otherLines[otherLines.length - 1] === '') {
      otherLines.pop();
    }

    if (otherLines.length > 0) {
      otherLines.forEach(function (l) {
        var p = cell.appendParagraph(l);
        p.setAttributes(cellStyle);
        if (currentRTL) {
          p.setLeftToRight(false);
          p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
        }
      });
    }

    if (listItems.length === 1) {
      var pSingle = cell.appendParagraph(listItems[0]);
      pSingle.setAttributes(cellStyle);
      if (currentRTL) {
        pSingle.setLeftToRight(false);
        pSingle.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      }
    } else if (listItems.length > 1) {
      for (var j = 0; j < listItems.length; j++) {
        var li = cell.appendListItem(listItems[j]);
        li.setAttributes(cellStyle);
        li.setGlyphType(DocumentApp.GlyphType.BULLET);
        li.setNestingLevel(0);
        if (currentRTL) {
          li.setLeftToRight(false);
          li.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
        }
      }
    }
  }

  if (!hasContent) {
    try {
      table.removeFromParent();
    } catch (e) {}
  }
}

/**
 * API: Semak jika fail wujud dan tidak dibuang (trashed)
 */
function apiCheckFileExists(idOrUrl) {
  try {
    if (!idOrUrl) return { exists: false };

    var id = idOrUrl;
    // Jika ia adalah URL, cuba ekstrak ID
    if (idOrUrl.indexOf('/') !== -1 || idOrUrl.indexOf('id=') !== -1) {
      var match = idOrUrl.match(/\/d\/(.*?)(\/|$)/);
      if (match && match[1]) {
        id = match[1];
      } else {
        var match2 = idOrUrl.match(/[?&]id=([-\w]+)/);
        if (match2 && match2[1]) id = match2[1];
      }
    }

    if (!id) return { exists: false };

    var file = DriveApp.getFileById(id);
    if (file.isTrashed()) {
      return { exists: false };
    }
    return { exists: true };
  } catch (e) {
    return { exists: false };
  }
}

/**
 * API: Dapatkan tetapan emel sekolah
 */
function apiGetEmailSettings() {
  const props = PropertiesService.getScriptProperties();
  return {
    emel_sekolah: props.getProperty('EMEL_SEKOLAH') || '',
  };
}

/**
 * API: Hantar RPH melalui emel
 */
function apiSendRphEmail(params) {
  try {
    const { docId, emails, body, fileName, teacherEmail } = params;

    if (!docId || !emails || emails.length === 0) {
      throw new Error('Maklumat penghantaran tidak lengkap.');
    }

    // 1. Dapatkan Fail Doc dan convert ke PDF
    var docFile = DriveApp.getFileById(docId);
    var pdfBlob = docFile.getAs('application/pdf').setName(fileName + '.pdf');

    // 2. Simpan PDF dalam Folder Guru
    var folderId = getTeacherFolderId(teacherEmail);
    if (folderId) {
      try {
        var folder = DriveApp.getFolderById(folderId);
        folder.createFile(pdfBlob);
      } catch (e) {
        console.warn('Gagal simpan PDF dalam folder guru: ' + e.message);
      }
    }

    // 3. Hantar Emel
    var to = emails.join(',');
    var subject = fileName;

    // Gunakan htmlBody untuk kekalkan format barisan baru jika guna textarea
    var htmlBody = body.replace(/\n/g, '<br>');

    GmailApp.sendEmail(to, subject, body, {
      htmlBody: htmlBody,
      name: 'nizom RPH',
      noReply: true,
      attachments: [pdfBlob],
    });

    return { success: true, message: 'Emel berjaya dihantar ke ' + to };
  } catch (e) {
    return { success: false, message: 'Ralat Hantar Emel: ' + e.message };
  }
}
