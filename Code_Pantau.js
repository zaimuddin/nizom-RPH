/**
 * Kod Pelayan untuk RPH_Pantau.html
 * Menguruskan pemantauan dan pengesahan RPH.
 */

function apiGetPemantauanData(weekValue, needWeeksData, clientWeeksCount) {
  var email = Session.getActiveUser().getEmail();

  // 1. Dapatkan Senarai Minggu & Tentukan Tarikh Mula/Tamat
  var weeks = [];
  var cachedWeeks = processCalendarWeeks(false);
  var clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;
  var forceReturnWeeks = !cachedWeeks || cachedWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

  if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
    if (cachedWeeks && cachedWeeks.length > 0) {
      weeks = cachedWeeks;
    } else {
      weeks = processCalendarWeeks();
    }
  } else {
    if (cachedWeeks && cachedWeeks.length > 0) {
      weeks = cachedWeeks;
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
        catatan: r[10], // K: Catatan/Keterangan
      });
    }
  });

  // 4. Dapatkan Semua Jadual Guru dari Container (untuk detect missing RPH slots)
  var sheetJadual = getContainerSheetJadual();
  var rawSchedules = [];
  try {
    if (sheetJadual) {
      var allSchedulesData = sheetJadual.getDataRange().getValues();
      rawSchedules = allSchedulesData.slice(1); // Skip header

      // Convert all values to primitive types for proper JSON serialization
      rawSchedules = rawSchedules.map(function (row) {
        return row.map(function (cell) {
          if (cell instanceof Date) {
            // Convert Date to ISO string
            return cell.toISOString();
          }
          // Convert all other values to string to ensure serialization
          return cell === null || cell === undefined ? '' : String(cell);
        });
      });
    } else {
    }
  } catch (e) {}

  // 5. Tentukan Minggu Semasa (Logic Server-Side yang lebih tepat)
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
    schedules: JSON.parse(JSON.stringify(rawSchedules)),
    subjects: dynamicSubjects,
    forms: dynamicForms,
    debug: {
      schedulesCount: rawSchedules.length,
      teachersCount: teachers.length,
      rphEntriesCount: rphEntries.length,
      weeksCount: weeks.length,
    },
  };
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
