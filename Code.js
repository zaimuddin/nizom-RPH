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
    default:
      template = HtmlService.createTemplateFromFile("index");
      break;
  }

  template.jsonUserData = JSON.stringify(userInfo);
  template.appUrl = ScriptApp.getService().getUrl();

  return template
    .evaluate()
    .setTitle("nizom RPH - ciptaan Ustaz Zaimuddin Hassan")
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

    var range = sheet.getDataRange();
    var values = range.getValues();
    var header = values[0];
    var existingData = values.slice(1);

    var newData = existingData.filter(function (row) {
      var rowEmail = row[1];
      var rowScheduleName = row[2];
      return !(rowEmail === email && rowScheduleName === scheduleName);
    });

    var startDate = payload.startDate || "";
    var endDate = payload.endDate || "";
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
      perkara: sidebarStr.split("|").map(function (s) { return s.trim(); })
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
  try {
    var entries = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();
    var sheet = getSheetRPH();
    var data = sheet.getDataRange().getValues();

    var idMap = {};
    for (var i = 1; i < data.length; i++) {
      var rowId = data[i][0];
      if (rowId) idMap[rowId] = i + 1;
    }

    var savedResults = [];

    entries.forEach(function (entry) {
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
        var originalRow = data[rowNum - 1];
        rowData[11] = originalRow[11];
        rowData[12] = originalRow[12];
        rowData[13] = originalRow[13];

        sheet.getRange(rowNum, 1, 1, rowData.length).setValues([rowData]);
      }

      savedResults.push({
        tempId: entry.id,
        rphId: rphId,
        tarikh: entry.tarikh,
      });
    });

    return {
      success: true,
      message: "Entri RPH berjaya disimpan.",
      savedEntries: savedResults,
    };
  } catch (e) {
    return { success: false, message: "Ralat Simpan: " + e.message };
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
    var jsonString = data.candidates[0].content.parts[0].text;

    jsonString = jsonString.replace(/```json|```/g, '').trim();

    return JSON.parse(jsonString);

  } catch (e) {
    console.error(e);
    throw new Error("Gagal memproses permintaan AI: " + e.message);
  }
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
    rphData: rphEntries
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