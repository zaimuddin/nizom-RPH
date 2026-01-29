/**
 * Kod Pelayan (Server-side) untuk Sistem nizom RPH
 * Menguruskan routing halaman, pengesahan pengguna, dan pangkalan data RPH.
 */

// 1. Fungsi Routing Halaman (doGet)
function doGet(e) {
  var page = e.parameter.page || "index";
  var template;

  var userInfo = getUserInfo();

  if (!userInfo.authorized) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif; text-align:center; margin-top:50px;">' +
      "<h1>Akses Ditolak</h1>" +
      "<p>Emel anda (" +
      userInfo.email +
      ") tidak didaftarkan dalam sistem SenaraiGuru.</p>" +
      "<p>Sila hubungi pentadbir sistem.</p></div>"
    )
      .setTitle("Akses Ditolak")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  switch (page) {
    case "jadual":
      template = HtmlService.createTemplateFromFile("RPH_Jadual");
      break;
    case "entri":
      template = HtmlService.createTemplateFromFile("RPH_Entri");
      break;
    case "pantau":
      template = HtmlService.createTemplateFromFile("RPH_Pantau");
      break;
    case "profil":
      template = HtmlService.createTemplateFromFile("RPH_Profil");
      break;
    default:
      template = HtmlService.createTemplateFromFile("index");
      break;
  }

  template.jsonUserData = JSON.stringify(userInfo);
  template.appUrl = ScriptApp.getService().getUrl();

  return template
    .evaluate()
    .setTitle("nizom RPH")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag(
      "viewport",
      "width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes"
    )
    .setFaviconUrl(
      "https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png"
    );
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
    return {
      authorized: false,
      email: email,
      error: "Sheet SenaraiGuru hilang",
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
        ia_pengesah_rph: String(row[6]).toLowerCase() === "ya",
        ia_pentadbir_sekolah: String(row[7]).toLowerCase() === "ya",
        ia_pengurus_nizom: String(row[8]).toLowerCase() === "ya",
        ia_pelawat: String(row[9]).toLowerCase() === "ya",
        tema_ui: row[10],
        id_gsheet_rph: row[12],
        nama_sekolah: getSchoolInfo().school_name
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
 * Helper: Dapatkan maklumat sekolah dan tahun persekolahan
 */
function getSchoolInfo() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("MaklumatSekolah");
  if (!sheet) return { school_name: "SMK Padang Pak Amat, Pasir Puteh, Kelantan", last_day: "" };
  
  var data = sheet.getRange(1, 2, 6, 1).getValues();
  // B1: nama_sekolah, B6: tarikh_akhir_persekolahan
  var name = data[0][0] || "SMK Padang Pak Amat, Pasir Puteh, Kelantan";
  var lastDay = data[5][0] instanceof Date ? formatDateYMD(data[5][0]) : data[5][0];
  
  return {
    school_name: name,
    last_day: lastDay
  };
}

function apiGetSchoolInfo() {
  return getSchoolInfo();
}

/**
 * 4. Simpan Profil Guru
 */
function apiSimpanProfil(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("SenaraiGuru");
    
    if (!sheet) throw new Error("Sheet SenaraiGuru tidak dijumpai.");
    
    var data = sheet.getDataRange().getValues();
    var rowIndex = -1;
    
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == email) {
        rowIndex = i + 1;
        break;
      }
    }
    
    if (rowIndex === -1) throw new Error("Pengguna tidak ditemui.");
    
    // Kemaskini kolum: C(panggilan), D(jawatan), E(sapaan), F(url_foto), K(tema_ui)
    // Index: 2, 3, 4, 5, 10
    sheet.getRange(rowIndex, 3).setValue(payload.panggilan);
    sheet.getRange(rowIndex, 4).setValue(payload.jawatan);
    sheet.getRange(rowIndex, 5).setValue(payload.sapaan);
    sheet.getRange(rowIndex, 6).setValue(payload.url_foto);
    sheet.getRange(rowIndex, 11).setValue(payload.tema_ui);
    
    return { success: true, message: "Profil berjaya dikemaskini." };
  } catch (e) {
    return { success: false, message: "Ralat: " + e.message };
  }
}

// ==========================================
// LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
// ==========================================

function getSheetJadualGuru() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("JadualGuru");
  if (!sheet) {
    sheet = ss.insertSheet("JadualGuru");
    sheet.appendRow([
      "id",
      "emel_guru",
      "nama_jadual",
      "jadual_bermula",
      "jadual_berakhir",
      "hari",
      "mata_pelajaran",
      "kelas",
      "masa",
      "perkara_rph",
    ]);
  }
  return sheet;
}

// Digunakan oleh RPH_Jadual.html (Kekalkan)
function simpanJadual(jsonString) {
  try {
    var payload = JSON.parse(jsonString);
    var email = Session.getActiveUser().getEmail();
    var sheet = getSheetJadualGuru();

    var scheduleName = payload.scheduleName;
    if (!scheduleName) throw new Error("Nama Jadual diperlukan.");
    
    // VALIDATION: Start date is mandatory
    var startDate = payload.startDate || "";
    if (!startDate) {
      throw new Error("Tarikh Bermula wajib ditetapkan.");
    }
    
    var endDate = payload.endDate || "";
    
    // DEFAULT: If no end date, use academic year's last day
    if (!endDate) {
      endDate = getSchoolInfo().last_day;
    }
    
    // VALIDATION: End date must be after start date if provided
    if (endDate && compareDates(endDate, startDate) < 0) {
      throw new Error("Tarikh Berakhir mestilah lebih ke hadapan daripada Tarikh Bermula.");
    }

    var range = sheet.getDataRange();
    var values = range.getValues();
    var header = values[0];
    var existingData = values.slice(1);

    // AUTO-ADJUST: Update end dates of previous schedules
    // Get all existing schedules for this teacher (excluding current one being saved)
    var allTeacherData = existingData.filter(function(row) {
      return row[1] === email;
    });
    
    // Group by schedule name to find schedules that need end date adjustment
    var schedulesToUpdate = {};
    allTeacherData.forEach(function(row) {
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
    newData = newData.map(function(row) {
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
        if (
          !entry.subject ||
          !entry.class ||
          !entry.timeSlot ||
          entry.timeSlot.length === 0
        ) {
          return;
        }

        var uniqueId = Utilities.getUuid();
        var mataPelajaran = entry.subject;
        var kelasStr = Array.isArray(entry.class)
          ? entry.class.join(",")
          : entry.class;
        var masaStr = Array.isArray(entry.timeSlot)
          ? entry.timeSlot.join(",")
          : entry.timeSlot;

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
          "",
        ]);
      });
    });

    if (sheet.getLastRow() > 1) {
      sheet
        .getRange(2, 1, sheet.getLastRow() - 1, header.length)
        .clearContent();
    }

    if (newData.length > 0) {
      sheet.getRange(2, 1, newData.length, header.length).setValues(newData);
    }

    return { success: true, message: "Jadual berjaya disimpan." };
  } catch (e) {
    return { success: false, message: "Ralat: " + e.message };
  }
}

// Digunakan oleh RPH_Jadual.html (Kekalkan)
function apiGetLatestJadual() {
  var email = Session.getActiveUser().getEmail();
  var sheet = getSheetJadualGuru();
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

// Digunakan oleh RPH_Jadual.html (Kekalkan)
function apiGetSenaraiJadual() {
  var email = Session.getActiveUser().getEmail();
  var sheet = getSheetJadualGuru();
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

// Digunakan oleh RPH_Jadual.html (Kekalkan)
function apiGetJadualByName(scheduleName) {
  var email = Session.getActiveUser().getEmail();
  var sheet = getSheetJadualGuru();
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
    startDate:
      rows[0][3] instanceof Date ? formatDateYMD(rows[0][3]) : rows[0][3],
    endDate:
      rows[0][4] instanceof Date ? formatDateYMD(rows[0][4]) : rows[0][4],
    data: cleanRows,
  };
}

// Helper: Format Date object to YYYY-MM-DD
function formatDateYMD(date) {
  if (!date) return "";
  try {
    var d = new Date(date);
    var month = "" + (d.getMonth() + 1);
    var day = "" + d.getDate();
    var year = d.getFullYear();
    if (month.length < 2) month = "0" + month;
    if (day.length < 2) day = "0" + day;
    return [year, month, day].join("-");
  } catch (e) {
    return "";
  }
}

// Helper: Add/subtract days from a date string (YYYY-MM-DD format)
function addDaysToDate(dateStr, days) {
  if (!dateStr) return "";
  try {
    var d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return formatDateYMD(d);
  } catch (e) {
    return "";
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
  var sheet = getSheetJadualGuru();
  var data = sheet.getDataRange().getValues().slice(1);
  
  // Group by schedule name to get unique schedules
  var schedulesMap = {};
  data.forEach(function(row) {
    if (row[1] === email) {
      var scheduleName = row[2];
      var startDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
      var endDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];
      
      if (!schedulesMap[scheduleName]) {
        schedulesMap[scheduleName] = {
          scheduleName: scheduleName,
          startDate: startDate,
          endDate: endDate
        };
      }
    }
  });
  
  // Convert to array and sort by start date
  var schedules = [];
  for (var name in schedulesMap) {
    schedules.push(schedulesMap[name]);
  }
  
  schedules.sort(function(a, b) {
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

function getSheetRPH() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("RPH");
  if (!sheet) {
    sheet = ss.insertSheet("RPH");
    // A:id, B:id_jadual, C:emel_guru, D:tarikh, E:mata_pelajaran, F:kelas, G:masa, H:bahasa, I:rph, J:refleksi, K:catatan, L:tarikh_hantar, M:tarikh_pengesahan, N:emel_pengesah, O:pbd
    sheet.appendRow([
      "id",
      "id_jadual",
      "emel_guru",
      "tarikh",
      "mata_pelajaran",
      "kelas",
      "masa",
      "bahasa",
      "rph",
      "refleksi",
      "catatan",
      "tarikh_hantar",
      "tarikh_pengesahan",
      "emel_pengesah",
      "pbd",
    ]);
  }
  return sheet;
}

function getSheetKalendar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("KalendarCuti");
  return sheet;
}

// --- FUNGSI BAHARU: PENGURUSAN MATA PELAJARAN (CACHE) ---
function getSheetMataPelajaran() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("MataPelajaran");
  if (!sheet) {
    sheet = ss.insertSheet("MataPelajaran");
    sheet.appendRow([
      "mata_pelajaran",
      "tingkatan_tahun",
      "bahasa_rph",
      "perkara_rph",
    ]);
  }
  return sheet;
}

// Mendapatkan data MataPelajaran dan menyimpannya dalam Cache
function getCachedMataPelajaranMap() {
  var cache = CacheService.getUserCache();
  var cachedData = cache.get("matapelajaran_config");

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
    var key = subject + "_" + form;

    configMap[key] = {
      bahasa: lang,
      perkara: sidebarStr.split("|").map(function (s) { return s.trim(); }).filter(function(s) { return s.length > 0; })
    };
  });

  // Simpan dalam cache selama 6 jam (21600 saat)
  cache.put("matapelajaran_config", JSON.stringify(configMap), 21600);

  return configMap;
}

function hapusCacheSenaraiMinggu() {
  CacheService.getUserCache().put("weeks_list", "");
  CacheService.getUserCache().put("matapelajaran_config", ""); // Hapus juga cache mata pelajaran
}

/**
 * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
 * DIKEMASKINI: Menerima needSubjectConfig dan needWeeksData
 */
function apiGetRPHContext(needSubjectConfig, needWeeksData) {
  var email = Session.getActiveUser().getEmail();
  var cache = CacheService.getUserCache();

  // 1. Dapatkan Senarai Minggu (Jika diminta)
  var weeksData = [];
  var defaultWeekValue = "";

  if (needWeeksData === true || needWeeksData === undefined) {
    var cachedWeeks = cache.get("weeks_list");

    if (cachedWeeks) {
      weeksData = JSON.parse(cachedWeeks);
    } else {
      weeksData = processCalendarWeeks();
      if (weeksData.length > 0) {
        cache.put("weeks_list", JSON.stringify(weeksData), 21600);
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
      defaultWeekValue = currentWeek ? currentWeek.value : "";
    }
  }

  // 2. Dapatkan Jadual Guru (Sentiasa perlu yang terkini)
  var sheetJadual = getSheetJadualGuru();
  var rawJadual = sheetJadual.getDataRange().getValues().slice(1);
  var teacherSchedule = rawJadual
    .filter(function (r) {
      return r[1] === email;
    })
    .map(function (r) {
      return {
        id: r[0], // id jadual
        name: r[2],
        day: r[5],
        subject: r[6],
        className: r[7],
        time: r[8],
      };
    });

  // 3. Dapatkan Data RPH (Semua entri guru ini - Sentiasa perlu yang terkini)
  var sheetRPH = getSheetRPH();
  var rawRPH = sheetRPH.getDataRange().getValues().slice(1);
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

  var dates = sheet
    .getRange("A2:A" + sheet.getLastRow())
    .getValues()
    .flat();
  // Filter valid dates
  dates = dates.filter(function (d) {
    return d instanceof Date;
  });

  // Sort dates
  dates.sort(function (a, b) {
    return a - b;
  });

  var weeks = [];
  var weekNum = 1;

  if (dates.length === 0) return [];

  var currentWeekStart = null;
  var currentWeekEnd = null;

  var daysInWeek = []; // Simpan tarikh-tarikh persekolahan dalam minggu ni

  for (var i = 0; i < dates.length; i++) {
    var d = dates[i];

    if (currentWeekStart === null) {
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    }

    var startDay = currentWeekStart.getDay();
    var sundayOfStart = new Date(currentWeekStart);
    sundayOfStart.setDate(currentWeekStart.getDate() - startDay);

    var saturdayOfStart = new Date(sundayOfStart);
    saturdayOfStart.setDate(sundayOfStart.getDate() + 6);
    saturdayOfStart.setHours(23, 59, 59, 999);

    if (d > saturdayOfStart) {
      // Minggu dah tamat, push minggu lepas
      weeks.push({
        label:
          "M" +
          weekNum +
          ": " +
          formatDateDayMonth(currentWeekStart) +
          " > " +
          formatDateDayMonth(currentWeekEnd),
        value: "week-" + weekNum,
        startDate: formatDateYMD(currentWeekStart),
        endDate: formatDateYMD(currentWeekEnd),
        days: daysInWeek // Attach days list
      });
      weekNum++;
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = []; // Reset days
    } else {
      currentWeekEnd = d;
    }

    // Add current date to daysInWeek if it is within range (which it is)
    // Format day object: { date: "YYYY-MM-DD", name: "AHAD", dayIdx: 0-6 }
    daysInWeek.push({
      date: formatDateYMD(d),
      name: getDayNameLocal(d),
      dayIdx: d.getDay()
    });
  }

  // Push last week
  if (currentWeekStart !== null) {
    weeks.push({
      label:
        "M" +
        weekNum +
        ": " +
        formatDateDayMonth(currentWeekStart) +
        " > " +
        formatDateDayMonth(currentWeekEnd),
      value: "week-" + weekNum,
      startDate: formatDateYMD(currentWeekStart),
      endDate: formatDateYMD(currentWeekEnd),
      days: daysInWeek
    });
  }

  return weeks;
}

// Helper Day Name
function getDayNameLocal(d) {
  var days = ["AHAD", "ISNIN", "SELASA", "RABU", "KHAMIS", "JUMAAT", "SABTU"];
  return days[d.getDay()];
}

function formatDateDayMonth(date) {
  var months = [
    "Jan",
    "Feb",
    "Mac",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Ogo",
    "Sep",
    "Okt",
    "Nov",
    "Dis",
  ];
  return (
    date.getDate() + "-" + months[date.getMonth()] + "-" + date.getFullYear()
  );
}

/**
 * API: Simpan Entri RPH
 */
function apiSimpanRPH(payloadJson) {
  var lock = LockService.getScriptLock();
  // Cuba dapatkan lock selama 30 saat
  try {
      if (!lock.tryLock(30000)) {
          return { success: false, message: "Sistem sedang sibuk. Sila cuba sebentar lagi." };
      }

      var entries = JSON.parse(payloadJson);
      var email = Session.getActiveUser().getEmail();
      var sheet = getSheetRPH();
      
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
          entry.id_jadual || "",
          email,
          entry.tarikh,
          entry.mata_pelajaran,
          entry.kelas,
          entry.masa,
          entry.bahasa,
          entry.rph,
          entry.refleksi,
          entry.catatan || "",
          isNew ? new Date() : data[idMap[rphId] - 1][11],
          "",
          "",
          entry.pbd || "",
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
          var uniqueRows = rowsToDelete.filter(function(item, pos) {
               return rowsToDelete.indexOf(item) == pos;
          }).sort(function(a, b){ return b - a });

          uniqueRows.forEach(function(rNum){
               sheet.deleteRow(rNum);
          });
      }

      // PENTING: Flush perubahan sebelum release lock
      SpreadsheetApp.flush();

      return {
        success: true,
        message: "Entri RPH berjaya disimpan/dikemaskini.",
        savedEntries: savedResults,
      };

  } catch (e) {
    return { success: false, message: "Ralat Simpan: " + e.message };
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
    var apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");

    if (!apiKey) {
      throw new Error("API Key Gemini belum dikonfigurasi dalam Script Properties.");
    }

    var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey;

    var options = {
      'method': 'post',
      'contentType': 'application/json',
      'payload': JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      }),
      'muteHttpExceptions': true
    };

    var response = UrlFetchApp.fetch(url, options);
    var responseCode = response.getResponseCode();
    var responseBody = response.getContentText();

    if (responseCode !== 200) {
      throw new Error("Gemini Error (" + responseCode + "): " + responseBody);
    }

    var data = JSON.parse(responseBody);
    
    if (data.candidates && data.candidates.length > 0 && data.candidates[0].content && data.candidates[0].content.parts.length > 0) {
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
       return { success: false, message: "Tiada respons dari Gemini." };
    }

  } catch (e) {
    console.error(e);
    return { success: false, message: "Ralat Gemini: " + e.message };
  }
}

// --- FUNGSI BAHARU: PENGURUSAN DROPDOWN JADUAL (CACHE) ---
function getSheetKelasMurid() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("KelasMurid");
  if (!sheet) {
    sheet = ss.insertSheet("KelasMurid");
    sheet.appendRow(["nama_kelas", "nama_guru_kelas", "murid_murid"]);
  }
  return sheet;
}

function apiGetJadualDropdownOptions() {
  var cache = CacheService.getUserCache();
  // Untuk data yang jarang berubah seperti senarai kelas/subjek, cache 1 jam (3600 saat) memadai
  var cached = cache.get("jadual_dropdown_options");
  if (cached) {
    return JSON.parse(cached);
  }

  // 1. Dapatkan Senarai Mata Pelajaran (Unik)
  var sheetMP = getSheetMataPelajaran();
  var dataMP = sheetMP.getDataRange().getValues().slice(1); // Skip header
  var subjects = [];
  var seenS = {};
  dataMP.forEach(function(row) {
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
  dataKM.forEach(function(row) {
    var c = String(row[0]).trim();
    if (c && !seenC[c]) {
      seenC[c] = true;
      classes.push(c);
    }
  });
  classes.sort();

  var result = {
    subjects: subjects,
    classes: classes
  };

  cache.put("jadual_dropdown_options", JSON.stringify(result), 3600); 
  return result;
}

// ==========================================
// LOGIK PEMANTAUAN RPH (RPH_Pantau.html)
// ==========================================

/**
 * API: Dapatkan Data Pemantauan (Semua Guru & RPH Minggu Terpilih)
 */
function apiGetPemantauanData(weekValue) {
  var email = Session.getActiveUser().getEmail();

  // 1. Dapatkan Senarai Minggu & Tentukan Tarikh Mula/Tamat
  var weeks = processCalendarWeeks();

  // 1.1 Dapatkan Senarai Mata Pelajaran & Tingkatan secara dinamik
  var sheetMP = getSheetMataPelajaran();
  var dataMP = sheetMP.getDataRange().getValues().slice(1);
  var dynamicSubjects = [];
  var dynamicForms = [];
  var seenS = {};
  var seenF = {};

  dataMP.forEach(function(row) {
    var s = String(row[0]).trim();
    var f = String(row[1]).trim();
    if (s && !seenS[s]) { seenS[s] = true; dynamicSubjects.push(s); }
    if (f && !seenF[f]) { seenF[f] = true; dynamicForms.push(f); }
  });
  dynamicSubjects.sort();
  dynamicForms.sort();

  var selectedWeek = weeks.find(function (w) { return w.value === weekValue; });

  if (!selectedWeek && weeks.length > 0) selectedWeek = weeks[0];

  var startDate = selectedWeek ? new Date(selectedWeek.startDate) : new Date();
  var endDate = selectedWeek ? new Date(selectedWeek.endDate) : new Date();
  // Set time boundaries
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  // 2. Dapatkan Senarai Guru (Dari SenaraiGuru)
  var sheetGuru = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("SenaraiGuru");
  var rawGuru = sheetGuru ? sheetGuru.getDataRange().getValues().slice(1) : [];

  var teachers = rawGuru.map(function (r) {
    // A:emel, B:nama, C:panggilan, D:jawatan
    return {
      id: r[0], // Gunakan Emel sebagai ID unik buat masa ini, atau mapping lain
      name: r[1],
      role: r[3],
      email: r[0]
    };
  });

  // 3. Dapatkan Semua RPH dalam Julat Tarikh
  var sheetRPH = getSheetRPH();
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
        content = { topik: "Ralat Parsing", objektif: "", aktiviti: "", refleksi: r[9] };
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
        status: "SELESAI", // Anggap selesai jika ada rekod
        verified: isVerified,
        content: content
      });
    }
  });

  // 4. Tentukan Minggu Semasa (Logic Server-Side yang lebih tepat)
  var serverToday = new Date();
  serverToday.setHours(0, 0, 0, 0);
  var calculatedCurrentWeek = weeks.length > 0 ? weeks[0].value : "";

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
    weeks: weeks,
    teachers: teachers,
    rphData: rphEntries,
    subjects: dynamicSubjects,
    forms: dynamicForms
  };
}

// Helper untuk parse RPH Markdown kepada JSON (Ordered)
// Format output: Array of { key: "Tajuk", content: "Isi..." }
// Penting untuk kekalkan susunan asal markdown.
function parseRPHMarkdownSim(md) {
  if (!md) return [];

  var result = [];
  var lines = md.split("\n");
  var currentKey = "Catatan";
  var currentContent = [];

  // Flag untuk detect jika header pertama dijumpai
  var firstHeaderFound = false;

  lines.forEach(function (line) {
    line = line.trim();
    if (!line) return;

    if (line.startsWith("##")) {
      // Simpan content sebelum ini (jika bukan permulaan kosong)
      if (firstHeaderFound || currentContent.length > 0) {
        result.push({
          key: currentKey,
          content: currentContent.join("\n")
        });
      }

      // Set key baru
      currentKey = line.replace(/#/g, "").trim();
      currentContent = [];
      firstHeaderFound = true;
    } else if (line.startsWith("-")) {
      currentContent.push(line);
    } else {
      currentContent.push(line);
    }
  });

  // Simpan blok terakhir
  if (currentContent.length > 0 || firstHeaderFound) {
    result.push({
      key: currentKey,
      content: currentContent.join("\n")
    });
  }

  return result;
}

/**
 * API: Pengesahan RPH
 */
function apiVerifyRPH(rphId, shouldVerify) {
  var email = Session.getActiveUser().getEmail(); // Pengesah
  var sheet = getSheetRPH();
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
  return { success: false, message: "RPH tidak dijumpai" };
}