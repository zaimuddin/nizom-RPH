/**
 * Kod Pelayan untuk RPH_Urusnizom.html
 * Menguruskan tetapan sekolah, pengurusan guru, infrastruktur,
 * takwim/cuti, dan tetapan AI.
 */

// ==========================================
// TETAPAN SEKOLAH
// ==========================================

/**
 * Mendapatkan tetapan sekolah dari Sheet MaklumatSekolah
 * DIKEMASKINI: Baca B1 hingga B12 (bukan B11)
 * ADMIN ONLY
 */
function apiGetSchoolSettings() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('MaklumatSekolah');

  if (!sheet) {
    return {
      success: true,
      data: {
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
      },
      error: null,
    };
  }

  // Read B1 to B12 (12 rows, 1 column)
  var data = sheet.getRange('B1:B12').getValues();

  return {
    success: true,
    data: {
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
    },
    error: null,
  };
}

/**
 * Menyimpan maklumat sekolah ke Sheet dan ScriptProperties
 * ADMIN ONLY
 */
function apiSaveSchoolInfo(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  try {
    var p = JSON.parse(payloadJson);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MaklumatSekolah');

    var templateId = String(p.id_gdoc_templat_rph || '').trim();

    if (templateId) {
      try {
        var templateFile = DriveApp.getFileById(templateId);
        if (templateFile.isTrashed()) {
          templateId = '';
        }
      } catch (templateCheckErr) {
        templateId = '';
      }
    }

    if (!templateId) {
      templateId = wujudkanDocTemplatRPH();
    }

    p.id_gdoc_templat_rph = templateId;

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

    sheet.getRange('B1:B12').setValues(values);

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

    return {
      success: true,
      data: {
        message: 'Maklumat sekolah berjaya disimpan.',
        id_gdoc_templat_rph: p.id_gdoc_templat_rph || '',
      },
      error: null,
    };
  } catch (e) {
    return { success: false, data: null, error: 'Ralat Simpan Sekolah: ' + e.message };
  }
}

/**
 * Mewujudkan fail Google Doc templat jika belum ada
 * ADMIN/PENGURUS ONLY - dipanggil dari apiSaveSchoolInfo
 */
function wujudkanDocTemplatRPH() {
  var newDocName = 'Templat Gabungan RPH';
  var props = PropertiesService.getScriptProperties();

  var applyTemplateSharing = function (templateId) {
    try {
      var templateFile = DriveApp.getFileById(templateId);
      templateFile.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {}
  };

  var validateTemplateId = function (id) {
    var cleanId = String(id || '').trim();
    if (!cleanId) return '';

    try {
      var file = DriveApp.getFileById(cleanId);
      if (file.isTrashed()) return '';
      if (file.getMimeType() !== MimeType.GOOGLE_DOCS) return '';
      return cleanId;
    } catch (e) {
      return '';
    }
  };

  var persistTemplateId = function (templateId) {
    props.setProperty('ID_DOC_TEMPLATE_RPH', templateId);

    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var schoolSheet = ss.getSheetByName('MaklumatSekolah');
      if (schoolSheet) {
        schoolSheet.getRange(12, 2).setValue(templateId);
      }
    } catch (e) {}
  };

  // 1) Guna template sedia ada jika sah
  var existingTemplateId = validateTemplateId(props.getProperty('ID_DOC_TEMPLATE_RPH'));
  if (existingTemplateId) {
    applyTemplateSharing(existingTemplateId);
    persistTemplateId(existingTemplateId);
    return existingTemplateId;
  }

  // 2) Jika ada fail template dalam folder utama, guna semula
  var folderId = String(props.getProperty('ID_FOLDER_RPH') || '').trim();
  if (folderId) {
    try {
      var folder = DriveApp.getFolderById(folderId);
      var files = folder.getFilesByName(newDocName);
      while (files.hasNext()) {
        var candidate = files.next();
        if (!candidate.isTrashed() && candidate.getMimeType() === MimeType.GOOGLE_DOCS) {
          var reusedTemplateId = candidate.getId();
          applyTemplateSharing(reusedTemplateId);
          persistTemplateId(reusedTemplateId);
          return reusedTemplateId;
        }
      }
    } catch (e) {}
  }

  // 3) Cipta template baharu jika belum ada
  var LINES_DATA = [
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
      color: null,
      spaceBefore: 0,
      spaceAfter: 6,
      lineSpacing: 1,
    },
  ];

  var newDoc = DocumentApp.create(newDocName);
  var newBody = newDoc.getBody();
  newBody.setMarginTop(21.6);
  newBody.setMarginBottom(21.6);
  newBody.setMarginLeft(43.2);
  newBody.setMarginRight(21.6);
  newBody.setPageWidth(595.275);
  newBody.setPageHeight(841.89);

  // Nota: appendPageNumber tidak tersedia pada sesetengah runtime DocumentApp.
  // Fallback tanpa nombor halaman untuk elak Ralat Simpan Sekolah.
  try {
    var footer = newDoc.addFooter();
    var footerParagraph = footer.appendParagraph('');
    footerParagraph.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    if (typeof footerParagraph.appendPageNumber === 'function') {
      footerParagraph.appendPageNumber();
    }
  } catch (e) {}

  LINES_DATA.forEach(function (lineData, index) {
    var newParagraph;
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

    var attributes = {};
    attributes[DocumentApp.Attribute.FONT_FAMILY] = lineData.font;
    attributes[DocumentApp.Attribute.BOLD] = lineData.weight === 'Semi Bold';
    if (lineData.color) {
      attributes[DocumentApp.Attribute.FOREGROUND_COLOR] = lineData.color;
    }
    newParagraph.setAttributes(attributes);
  });

  newDoc.saveAndClose();

  var templateId = newDoc.getId();

  if (folderId) {
    try {
      var folder = DriveApp.getFolderById(folderId);
      var file = DriveApp.getFileById(templateId);
      folder.addFile(file);
      DriveApp.getRootFolder().removeFile(file);
    } catch (e) {}
  }

  persistTemplateId(templateId);
  applyTemplateSharing(templateId);

  return templateId;
}

// ==========================================
// PENGURUSAN GURU
// ==========================================

function apiGetTeacherList() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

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
  return { success: true, data: teachers, error: null };
}

function apiUpdateTeacherStatusBatch(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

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
    var pengurusToAdd = {};
    var pengurusToRemove = {};

    updates.forEach(function (u) {
      // Validate: item must have email and changes object
      if (!u || !u.email || !u.changes || typeof u.changes !== 'object') {
        return; // Skip invalid items
      }

      var rowIndex = emailRowMap[u.email];
      if (rowIndex) {
        // Apply changes
        for (var key in u.changes) {
          if (colMap[key]) {
            var val = u.changes[key] ? 'ya' : ''; // Convert boolean to "ya"/empty
            sheet.getRange(rowIndex, colMap[key]).setValue(val);
            updateCount++;

            if (key === 'ia_pengurus_nizom') {
              if (u.changes[key]) {
                pengurusToAdd[u.email] = true;
                delete pengurusToRemove[u.email];
              } else {
                pengurusToRemove[u.email] = true;
                delete pengurusToAdd[u.email];
              }
            }
          }
        }
      }
    });

    var addList = Object.keys(pengurusToAdd);
    var removeList = Object.keys(pengurusToRemove);

    if (addList.length > 0 || removeList.length > 0) {
      var mainFolder = ensureMainRphFolder();

      addList.forEach(function (email) {
        try {
          mainFolder.addEditor(email);
        } catch (e) {
          // Ignore invalid email or permission errors to keep batch running
        }
      });

      removeList.forEach(function (email) {
        try {
          mainFolder.removeEditor(email);
        } catch (e) {
          // Ignore if editor not found or permission errors
        }
      });
    }

    return { success: true, data: { message: updateCount + ' status berjaya dikemaskini.' }, error: null };
  } catch (e) {
    return { success: false, data: null, error: 'Ralat Batch Update: ' + e.message };
  }
}

function apiGenerateInfrastructureBatch(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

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
        var result = ensureTeacherInfrastructure(email, teacherInfo.name, teacherInfo.index, teacherInfo.row);
        if (result.folderId && result.sheetId) {
          successCount++;
        }
      }
    });

    return { success: true, data: { message: successCount + ' infrastruktur berjaya dijana/disahkan.' }, error: null };
  } catch (e) {
    return { success: false, data: null, error: 'Ralat Infra Batch: ' + e.message };
  }
}

function apiRegisterTeacher(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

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
    ensureTeacherInfrastructure(newEmail, newName, newRowIndex, newRow);

    return { success: true, data: { message: 'Guru berjaya didaftarkan.' }, error: null };
  } catch (e) {
    return { success: false, data: null, error: 'Ralat Pendaftaran: ' + e.message };
  }
}

function apiUpdateTeacher(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  try {
    var payload = JSON.parse(payloadJson);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == payload.email) {
        var rowIdx = i + 1;
        if (payload.name) sheet.getRange(rowIdx, 2).setValue(payload.name);
        return { success: true, data: { message: 'Maklumat dikemaskini.' }, error: null };
      }
    }
    throw new Error('Guru tidak dijumpai.');
  } catch (e) {
    return { success: false, data: null, error: 'Ralat Kemaskini: ' + e.message };
  }
}

function apiDeleteTeacher(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  try {
    var payload = JSON.parse(payloadJson);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == payload.email) {
        sheet.deleteRow(i + 1);
        return { success: true, data: { message: 'Guru dipadam dari senarai.' }, error: null };
      }
    }
    throw new Error('Guru tidak dijumpai.');
  } catch (e) {
    return { success: false, data: null, error: 'Ralat Padam: ' + e.message };
  }
}

// ==========================================
// INFRASTRUKTUR GURU
// ==========================================

/**
 * 5. Pengurusan Infrastruktur Guru (Folder & Sheet Individu)
 * DIKEMASKINI: Memberi akses EDITOR kepada guru.
 */
function ensureTeacherInfrastructure(email, name, rowIndex, rowData) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetSenarai = ss.getSheetByName('SenaraiGuru');
    var mainFolder = ensureMainRphFolder();

    // 2. Semak Folder & Sheet Guru
    var teacherFolderId = rowData[13]; // Kolum N (Index 13)
    var teacherSheetId = rowData[12]; // Kolum M (Index 12)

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
// TAKWIM & CUTI
// ==========================================

function ensureKalendarDates() {
  var info = getSchoolInfo();
  if (!info.start_date || !info.last_day) return;

  var start = new Date(info.start_date);
  var end = new Date(info.last_day);
  var sheet = getSheetKalendar();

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
    if (lastRow > 1) sheet.getRange('A2:E' + lastRow).clearContent();
    sheet.getRange(2, 1, newRows.length, 5).setValues(newRows);
  }
}

function apiGetCutiList() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  var sheet = getSheetKalendar();
  if (!sheet) return { success: true, data: [], error: null };

  var data = sheet.getRange('C2:E' + sheet.getLastRow()).getValues();
  var cutiSets = [];

  var currentSet = null;

  for (var i = 0; i < data.length; i++) {
    var d = data[i][0];
    var desc = data[i][1];
    var rep = data[i][2];

    if (d instanceof Date && desc) {
      if (currentSet && currentSet.desc === desc && !currentSet.repDate) {
        currentSet.endDate = formatDateYMD(d);
      } else {
        if (currentSet) cutiSets.push(currentSet);
        currentSet = {
          startDate: formatDateYMD(d),
          endDate: formatDateYMD(d),
          desc: desc,
          repDate: rep instanceof Date ? formatDateYMD(rep) : '',
        };
      }
    } else {
      if (currentSet) {
        cutiSets.push(currentSet);
        currentSet = null;
      }
    }
  }
  if (currentSet) cutiSets.push(currentSet);

  return { success: true, data: cutiSets, error: null };
}

function apiSimpanCuti(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { success: false, data: null, error: 'Sistem sibuk.' };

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
          if (ymd === s.startDate && s.repDate) {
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

    // 5. Setup Daily Cache Refresh Trigger if needed
    var triggers = ScriptApp.getProjectTriggers();
    var found = false;
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'dailyCacheRefresh') {
        found = true;
        break;
      }
    }
    if (!found) {
      ScriptApp.newTrigger('dailyCacheRefresh').timeBased().everyDays(1).atHour(6).create();
    }

    return { success: true, data: { message: 'Cuti disimpan & Takwim dikemaskini.' }, error: null };
  } catch (e) {
    return { success: false, data: null, error: 'Ralat Simpan Cuti: ' + e.message };
  } finally {
    lock.releaseLock();
  }
}

// ==========================================
// TETAPAN AI (GEMINI)
// ==========================================

var AI_PROMPT_PROP_GENERATE = 'AI_PROMPT_GENERATE';
var AI_PROMPT_PROP_TRANSLATE = 'AI_PROMPT_TRANSLATE';
var AI_PROMPT_PROP_MERGE = 'AI_PROMPT_MERGE';

/**
 * Helper: Dapatkan atau cipta sheet AIPrompt
 */
function getSheetAIPrompt() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('AIPrompt');

  if (!sheet) {
    // Cipta sheet baru jika belum wujud
    sheet = ss.insertSheet('AIPrompt');

    // Setup header dan struktur
    sheet.getRange('A1').setValue('Function');
    sheet.getRange('B1').setValue('Prompt Tambahan');

    // Setup rows untuk setiap function
    sheet.getRange('A2').setValue('handleGenerateAI');
    sheet.getRange('A3').setValue('handleTranslateDay');
    sheet.getRange('A4').setValue('handleMergeProcess');

    // Freeze header row
    sheet.setFrozenRows(1);

    // Format cells
    sheet.setColumnWidth(1, 200);
    sheet.setColumnWidth(2, 600);
    sheet.getRange('A1:B1').setFontWeight('bold').setBackground('#4f46e5').setFontColor('#ffffff');
    sheet.getRange('A2:A4').setFontWeight('bold').setBackground('#f1f5f9');
  }

  return sheet;
}

/**
 * API: Dapatkan tetapan AI (GEMINI_API_KEYS)
 * ADMIN ONLY
 */
function apiGetAISettings() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var keysJson = props.getProperty('GEMINI_API_KEYS');
    var keys = [];

    if (keysJson) {
      try {
        keys = JSON.parse(keysJson);
        if (!Array.isArray(keys)) keys = [];
      } catch (e) {
        keys = [];
      }
    }

    // Dapatkan prompts dari ScriptProperties (utama, selamat untuk runtime AI)
    var promptGenerate = props.getProperty(AI_PROMPT_PROP_GENERATE) || '';
    var promptTranslate = props.getProperty(AI_PROMPT_PROP_TRANSLATE) || '';
    var promptMerge = props.getProperty(AI_PROMPT_PROP_MERGE) || '';

    // Legacy fallback: baca dari AIPrompt sheet jika properties masih kosong
    if (!promptGenerate && !promptTranslate && !promptMerge) {
      try {
        var sheet = getSheetAIPrompt();
        promptGenerate = sheet.getRange('B2').getValue() || '';
        promptTranslate = sheet.getRange('B3').getValue() || '';
        promptMerge = sheet.getRange('B4').getValue() || '';
      } catch (sheetErr) {
        // Abaikan fallback error; kekalkan nilai kosong
      }
    }

    return {
      success: true,
      data: {
        apiKeys: keys,
        count: keys.length,
        promptGenerate: promptGenerate,
        promptTranslate: promptTranslate,
        promptMerge: promptMerge,
      },
      error: null,
    };
  } catch (e) {
    return { success: false, data: null, error: e.toString() };
  }
}

/**
 * API: Simpan tetapan AI (GEMINI_API_KEYS dan AI Prompts)
 * Menerima array of API keys atau newline-separated string
 * ADMIN ONLY
 */
function apiSaveAISettings(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  try {
    var payload = JSON.parse(payloadJson);
    var keysInput = payload.apiKeys; // Boleh array atau string (newline-separated)

    var keys = [];

    if (Array.isArray(keysInput)) {
      keys = keysInput
        .filter(function (k) {
          return k && String(k).trim().length > 0;
        })
        .map(function (k) {
          return String(k).trim();
        });
    } else if (typeof keysInput === 'string') {
      keys = keysInput
        .split('\n')
        .filter(function (k) {
          return k && k.trim().length > 0;
        })
        .map(function (k) {
          return k.trim();
        });
    }

    if (keys.length === 0) {
      return { success: false, data: null, error: 'Sila masukkan sekurang-kurangnya satu API Key.' };
    }

    var props = PropertiesService.getScriptProperties();
    props.setProperty('GEMINI_API_KEYS', JSON.stringify(keys));
    props.setProperty('CURRENT_KEY_INDEX', '0'); // Reset index

    // Simpan AI prompts ke ScriptProperties (utama untuk runtime apiCallGemini)
    props.setProperty(AI_PROMPT_PROP_GENERATE, String(payload.promptGenerate || ''));
    props.setProperty(AI_PROMPT_PROP_TRANSLATE, String(payload.promptTranslate || ''));
    props.setProperty(AI_PROMPT_PROP_MERGE, String(payload.promptMerge || ''));

    // Legacy mirror: cuba simpan juga ke AIPrompt sheet (best-effort)
    try {
      var sheet = getSheetAIPrompt();
      sheet.getRange('B2').setValue(payload.promptGenerate || '');
      sheet.getRange('B3').setValue(payload.promptTranslate || '');
      sheet.getRange('B4').setValue(payload.promptMerge || '');
    } catch (sheetWriteErr) {
      // Tidak gagalkan save settings jika sheet gagal diakses
    }

    return {
      success: true,
      data: { message: keys.length + ' API Key Gemini dan prompt tambahan berjaya disimpan.' },
      error: null,
    };
  } catch (e) {
    return { success: false, data: null, error: 'Ralat Simpan AI Settings: ' + e.message };
  }
}

// ==========================================
// AUDIT & SYNC PERMISSIONS
// ==========================================

/**
 * Audit guru permissions dan sync dengan Container Sheet
 * - Baca semua guru dari SenaraiGuru
 * - Identify guru yang patut ada akses (ia_pengesah_rph/ia_pentadbir_sekolah/ia_pengurus_nizom = ya)
 * - addEditor untuk guru yang layak
 * - removeEditor untuk guru yang tidak layak
 * - Return audit report
 * ADMIN ONLY
 */
function apiAuditAndSyncPermissions() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();

    // Get container sheets
    var containerSheetJadual = getContainerSheetJadual();
    var containerSheetRPH = getContainerSheetRPH();

    if (!containerSheetJadual || !containerSheetRPH) {
      return {
        success: false,
        data: null,
        error: 'Container sheets tidak dijumpai. Sila pastikan sistem telah dikonfigurasi dengan betul.',
      };
    }

    var ssJadual = containerSheetJadual.getParent();
    var ssRPH = containerSheetRPH.getParent();

    var shouldHaveAccess = [];
    var shouldNotHaveAccess = [];
    var allEmails = [];

    // Analyze permissions from SenaraiGuru (skip header)
    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      var email = r[0];
      var pengesah = String(r[6]).toLowerCase() === 'ya';
      var pentadbir = String(r[7]).toLowerCase() === 'ya';
      var pengurus = String(r[8]).toLowerCase() === 'ya';

      if (!email) continue;
      allEmails.push(email);

      if (pengesah || pentadbir || pengurus) {
        shouldHaveAccess.push(email);
      } else {
        shouldNotHaveAccess.push(email);
      }
    }

    var addedCount = 0;
    var removedCount = 0;
    var errors = [];

    // Add editors for those who should have access
    shouldHaveAccess.forEach(function (email) {
      try {
        ssJadual.addEditor(email);
        ssRPH.addEditor(email);
        addedCount++;
      } catch (e) {
        errors.push('Gagal add editor: ' + email + ' - ' + e.message);
      }
    });

    // Remove editors for those who should NOT have access
    shouldNotHaveAccess.forEach(function (email) {
      try {
        ssJadual.removeEditor(email);
        ssRPH.removeEditor(email);
        removedCount++;
      } catch (e) {
        // Ignore errors for removeEditor (user might not be editor already)
      }
    });

    return {
      success: true,
      data: {
        message: 'Audit selesai. ' + addedCount + ' editor ditambah, ' + removedCount + ' editor dikemas kini.',
        report: {
          totalTeachers: allEmails.length,
          shouldHaveAccess: shouldHaveAccess.length,
          shouldNotHaveAccess: shouldNotHaveAccess.length,
          addedCount: addedCount,
          removedCount: removedCount,
          errors: errors,
        },
      },
      error: null,
    };
  } catch (e) {
    return {
      success: false,
      data: null,
      error: 'Ralat semasa audit: ' + e.message,
    };
  }
}
