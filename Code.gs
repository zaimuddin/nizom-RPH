/**
 * Kod Pelayan (Server-side) untuk Sistem nizom RPH
 * Menguruskan routing halaman, pengesahan pengguna, dan pangkalan data.
 */

// 1. Fungsi Routing Halaman (doGet)
function doGet(e) {
  var page = e.parameter.page || 'index'; 
  var template;

  var userInfo = getUserInfo();

  if (!userInfo.authorized) {
    return HtmlService.createHtmlOutput('<div style="font-family:sans-serif; text-align:center; margin-top:50px;">' +
      '<h1>Akses Ditolak</h1>' +
      '<p>Emel anda (' + userInfo.email + ') tidak didaftarkan dalam sistem SenaraiGuru.</p>' +
      '<p>Sila hubungi pentadbir sistem.</p></div>')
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
      template = HtmlService.createTemplateFromFile('RPH_Pantau');
      break;
    default:
      template = HtmlService.createTemplateFromFile('index');
      break;
  }

  template.jsonUserData = JSON.stringify(userInfo);
  template.appUrl = ScriptApp.getService().getUrl();

  return template.evaluate()
    .setTitle('nizom RPH - ciptaan Ustaz Zaimuddin Hassan')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes')
    .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// 3. Fungsi Mendapatkan Maklumat Pengguna
function getUserInfo() {
  var email = Session.getActiveUser().getEmail();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("SenaraiGuru");

  if (!sheet) {
    return { authorized: false, email: email, error: "Sheet SenaraiGuru hilang" };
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
        tema_ui: row[10]
      };
      break;
    }
  }

  return userFound ? userFound : { authorized: false, email: email };
}

function apiGetUserInfo() {
  return getUserInfo();
}

// ==========================================
// LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
// ==========================================

// Helper: Dapatkan Sheet JadualGuru, cipta jika tiada
function getSheetJadualGuru() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("JadualGuru");
  if (!sheet) {
    sheet = ss.insertSheet("JadualGuru");
    // Header: id, emel_guru, nama_jadual, jadual_bermula, jadual_berakhir, hari, mata_pelajaran, kelas, masa, perkara_rph
    sheet.appendRow(["id", "emel_guru", "nama_jadual", "jadual_bermula", "jadual_berakhir", "hari", "mata_pelajaran", "kelas", "masa", "perkara_rph"]);
  }
  return sheet;
}

// API: Simpan Jadual (Create/Update/Overwrite)
function simpanJadual(jsonString) {
  try {
    var payload = JSON.parse(jsonString);
    var email = Session.getActiveUser().getEmail();
    var sheet = getSheetJadualGuru();
    
    var scheduleName = payload.scheduleName;
    if (!scheduleName) throw new Error("Nama Jadual diperlukan.");

    // 1. Baca semua data sedia ada
    var range = sheet.getDataRange();
    var values = range.getValues();
    var header = values[0];
    var existingData = values.slice(1);

    // 2. Tapis data: Buang entri lama untuk user ini & nama jadual ini (Padam untuk overwrite)
    var newData = existingData.filter(function(row) {
      var rowEmail = row[1];
      var rowScheduleName = row[2];
      // Kekalkan baris jika BUKAN (user sama DAN nama jadual sama)
      return !(rowEmail === email && rowScheduleName === scheduleName);
    });

    // 3. Sediakan data baharu dari payload
    var startDate = payload.startDate || "";
    var endDate = payload.endDate || "";
    var dayGroups = payload.dayGroups || [];

    dayGroups.forEach(function(group) {
      var dayName = group.dayName;
      if (!dayName) return; // Skip jika tiada nama hari

      group.entries.forEach(function(entry) {
        // Validasi: Abaikan jika medan utama kosong
        if (!entry.subject || !entry.class || !entry.timeSlot || entry.timeSlot.length === 0) {
          return;
        }

        var uniqueId = Utilities.getUuid();
        var mataPelajaran = entry.subject;
        
        // Format array kepada string koma (kelas & masa)
        var kelasStr = Array.isArray(entry.class) ? entry.class.join(",") : entry.class;
        // Jika format dari React adalah string comma-separated, kekalkan. Jika array, join.
        // Payload dari frontend menghantar string untuk class (join(',')) tapi array untuk timeSlot? 
        // Mari kita pastikan konsisten. Di frontend React code: class dihantar sebagai string, timeSlot array.
        
        var masaStr = Array.isArray(entry.timeSlot) ? entry.timeSlot.join(",") : entry.timeSlot;

        // Struktur Row:
        // 0:id, 1:emel, 2:nama_jadual, 3:mula, 4:tamat, 5:hari, 6:subjek, 7:kelas, 8:masa, 9:perkara_rph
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
          "" // perkara_rph (json kosong permulaan)
        ]);
      });
    });

    // 4. Tulis semula data ke Sheet (Overwrite method)
    // Kosongkan sheet dahulu (kecuali header)
    if (sheet.getLastRow() > 1) {
      sheet.getRange(2, 1, sheet.getLastRow() - 1, header.length).clearContent();
    }
    
    // Masukkan data baharu jika ada
    if (newData.length > 0) {
      sheet.getRange(2, 1, newData.length, header.length).setValues(newData);
    }

    return { success: true, message: "Jadual berjaya disimpan." };

  } catch (e) {
    return { success: false, message: "Ralat: " + e.message };
  }
}

// API: Dapatkan Jadual Terkini (Paling hampir dengan tarikh hari ini)
function apiGetLatestJadual() {
  var email = Session.getActiveUser().getEmail();
  var sheet = getSheetJadualGuru();
  var data = sheet.getDataRange().getValues().slice(1); // Skip header

  // Tapis data milik guru sahaja
  var teacherData = data.filter(function(row) { return row[1] === email; });

  if (teacherData.length === 0) {
    return { found: false };
  }

  // Kumpulkan nama jadual yang unik berserta tarikh mulanya
  var schedules = {};
  teacherData.forEach(function(row) {
    var name = row[2];
    var start = row[3];
    if (!schedules[name]) {
      schedules[name] = { name: name, start: new Date(start) };
    }
  });

  // Cari jadual yang tarikh mulanya paling hampir dengan hari ini (tetapi tidak melebihi masa depan yang terlalu jauh, logik mudah: latest start date <= today OR just latest created logic if no dates)
  // Logic Ustaz: "paling hampir dengan tarikh hari ini".
  // Kita cari jadual yang (Hari Ini - Tarikh Mula) adalah positif dan paling kecil (sedang berlaku)
  // Atau jika semua di masa depan, ambil yang paling dekat.
  
  var today = new Date();
  var selectedScheduleName = null;
  var minDiff = Infinity;
  
  // Jika tiada tarikh, kita ambil yang pertama jumpa.
  var scheduleNames = Object.keys(schedules);
  if (scheduleNames.length > 0) selectedScheduleName = scheduleNames[0];

  // Logic perbandingan tarikh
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

// API: Dapatkan Senarai Nama Jadual (Untuk butang BUKA)
function apiGetSenaraiJadual() {
  var email = Session.getActiveUser().getEmail();
  var sheet = getSheetJadualGuru();
  var data = sheet.getDataRange().getValues().slice(1);
  
  var uniqueNames = [];
  var seen = {};
  
  data.forEach(function(row) {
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

// API: Dapatkan Jadual Spesifik mengikut Nama
function apiGetJadualByName(scheduleName) {
  var email = Session.getActiveUser().getEmail();
  var sheet = getSheetJadualGuru();
  var data = sheet.getDataRange().getValues().slice(1);

  // Filter baris berkaitan
  var rows = data.filter(function(row) {
    return row[1] === email && row[2] === scheduleName;
  });

  if (rows.length === 0) return { found: false };

  // Bentuk semula data untuk Frontend
  // Struktur output: { found: true, scheduleName: "", startDate: "", endDate: "", rows: [...] }
  // rows perlu dikelompokkan oleh frontend, kita hantar raw data yang relevan
  
  var cleanRows = rows.map(function(r) {
    // Format tarikh ke string YYYY-MM-DD untuk input HTML date
    var sDate = r[3] instanceof Date ? formatDateYMD(r[3]) : r[3];
    var eDate = r[4] instanceof Date ? formatDateYMD(r[4]) : r[4];
    
    return {
      id: r[0],
      scheduleName: r[2],
      startDate: sDate,
      endDate: eDate,
      day: r[5],
      subject: r[6],
      class: r[7], // String comma separated
      time: r[8]   // String comma separated
    };
  });

  // Ambil metadata dari baris pertama yang dijumpai
  return {
    found: true,
    scheduleName: rows[0][2],
    startDate: rows[0][3] instanceof Date ? formatDateYMD(rows[0][3]) : rows[0][3],
    endDate: rows[0][4] instanceof Date ? formatDateYMD(rows[0][4]) : rows[0][4],
    data: cleanRows
  };
}

// Helper: Format Date object to YYYY-MM-DD
function formatDateYMD(date) {
  if (!date) return "";
  try {
    var d = new Date(date);
    var month = '' + (d.getMonth() + 1);
    var day = '' + d.getDate();
    var year = d.getFullYear();

    if (month.length < 2) month = '0' + month;
    if (day.length < 2) day = '0' + day;

    return [year, month, day].join('-');
  } catch (e) {
    return "";
  }
}