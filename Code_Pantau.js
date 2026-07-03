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
  var teacherNameByEmail = {};
  teachers.forEach(function (t) {
    if (t && t.email) {
      teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
    }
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

      var verifierEmail = r[13] ? String(r[13]).trim() : '';
      var verifierName = verifierEmail ? teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail : '';

      rphEntries.push({
        id: r[0],
        teacherEmail: r[2], // Foreign Key ke Guru
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
        language: r[7], // K: Bahasa
        status: 'SELESAI', // Anggap selesai jika ada rekod
        verified: isVerified,
        emel_pengesah: verifierEmail,
        nama_pengesah: verifierName,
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
var PANTAU_FILTER_PREFS_KEY = 'RPH_PANTAU_FILTER_PREFS_V1';

function getDefaultPantauFilterPreferences_() {
  return {
    rememberSubject: false,
    rememberForm: false,
    rememberTeacher: false,
    filterSubject: [],
    filterForm: [],
    filterTeacherIds: [],
  };
}

function normalizePantauStringArray_(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  var seen = {};
  var result = [];

  value.forEach(function (item) {
    var str = String(item || '').trim();
    if (!str || seen[str]) {
      return;
    }
    seen[str] = true;
    result.push(str);
  });

  return result;
}

function sanitizePantauFilterPreferences_(input) {
  var source = input || {};
  var legacyRemember = !!source.remember;

  var rememberSubject = typeof source.rememberSubject === 'undefined' ? legacyRemember : !!source.rememberSubject;
  var rememberForm = typeof source.rememberForm === 'undefined' ? legacyRemember : !!source.rememberForm;
  var rememberTeacher = typeof source.rememberTeacher === 'undefined' ? legacyRemember : !!source.rememberTeacher;

  return {
    rememberSubject: rememberSubject,
    rememberForm: rememberForm,
    rememberTeacher: rememberTeacher,
    filterSubject: normalizePantauStringArray_(source.filterSubject),
    filterForm: normalizePantauStringArray_(source.filterForm),
    filterTeacherIds: normalizePantauStringArray_(source.filterTeacherIds),
  };
}

function apiGetPantauFilterPreferences() {
  var userInfo = getUserInfoLightweight();
  if (!canVerifyPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.',
    };
  }

  try {
    var props = PropertiesService.getUserProperties();
    var raw = String(props.getProperty(PANTAU_FILTER_PREFS_KEY) || '').trim();
    if (!raw) {
      return {
        success: true,
        data: getDefaultPantauFilterPreferences_(),
        error: null,
      };
    }

    var parsed = JSON.parse(raw);
    var safeData = sanitizePantauFilterPreferences_(parsed);
    return {
      success: true,
      data: safeData,
      error: null,
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: 'Ralat mendapatkan tetapan tapisan Pantau: ' + error.message,
    };
  }
}

function apiSavePantauFilterPreferences(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!canVerifyPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.',
    };
  }

  try {
    var payload = {};
    if (typeof payloadJson === 'string' && payloadJson.trim()) {
      payload = JSON.parse(payloadJson);
    } else if (payloadJson && typeof payloadJson === 'object') {
      payload = payloadJson;
    }

    var safeData = sanitizePantauFilterPreferences_(payload);
    var props = PropertiesService.getUserProperties();
    var hasAnyRememberEnabled = !!(safeData.rememberSubject || safeData.rememberForm || safeData.rememberTeacher);

    if (!hasAnyRememberEnabled) {
      props.deleteProperty(PANTAU_FILTER_PREFS_KEY);
      return {
        success: true,
        data: getDefaultPantauFilterPreferences_(),
        error: null,
      };
    }

    props.setProperty(PANTAU_FILTER_PREFS_KEY, JSON.stringify(safeData));
    return {
      success: true,
      data: safeData,
      error: null,
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: 'Ralat menyimpan tetapan tapisan Pantau: ' + error.message,
    };
  }
}

function canVerifyPantauUser_(userInfo) {
  return !!(userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom));
}

function verifyRPHAsOwner_(actorEmail, rphId, shouldVerify) {
  var cleanActorEmail = String(actorEmail || '').trim();
  if (!cleanActorEmail) {
    throw new Error('Emel pengesah tidak sah.');
  }

  var sheet = getContainerSheetRPH();
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (data[i][0] == rphId) {
      var rowNum = i + 1;

      try {
        if (shouldVerify) {
          // ✅ SIMPAN TARIKH PENGESAHAN & EMEL PENGESAH
          var verificationDateTime = new Date();

          // Kolom M (13): tarikh_pengesahan
          sheet.getRange(rowNum, 13).setValue(verificationDateTime);
          Logger.log('✓ Tarikh pengesahan disimpan: ' + verificationDateTime.toString() + ' (Row ' + rowNum + ')');

          // Kolom N (14): emel_pengesah
          sheet.getRange(rowNum, 14).setValue(cleanActorEmail);
          Logger.log('✓ Emel pengesah disimpan: ' + cleanActorEmail + ' (Row ' + rowNum + ')');
        } else {
          // ❌ PADAM TARIKH PENGESAHAN & EMEL PENGESAH

          // Kolom M (13): tarikh_pengesahan
          sheet.getRange(rowNum, 13).clearContent();
          Logger.log('✗ Tarikh pengesahan dihapus (Row ' + rowNum + ')');

          // Kolom N (14): emel_pengesah
          sheet.getRange(rowNum, 14).clearContent();
          Logger.log('✗ Emel pengesah dihapus (Row ' + rowNum + ')');
        }

        // ⭐ Invalidate cache untuk memastikan data terbaru diambil
        try {
          var cacheKey = 'pantau_data_week_*'; // Cache untuk pemantauan perlu di-refresh
          CacheService.getScriptCache().remove(cacheKey);
          Logger.log('✓ Cache invalidated untuk pantau_data');
        } catch (cacheError) {
          Logger.log('⚠ Cache invalidation warning: ' + cacheError.toString());
        }

        return {
          message: shouldVerify ? 'RPH berjaya disahkan.' : 'Pengesahan RPH berjaya dibatalkan.',
          rphId: rphId,
          verified: !!shouldVerify,
          emel_pengesah: shouldVerify ? cleanActorEmail : '',
          tarikh_pengesahan: shouldVerify ? new Date().toISOString() : '',
          saved: true,
        };
      } catch (saveError) {
        Logger.log('❌ ERROR menyimpan pengesahan RPH: ' + saveError.toString());
        throw new Error('Gagal menyimpan pengesahan RPH: ' + saveError.message);
      }
    }
  }

  throw new Error('RPH tidak dijumpai (ID: ' + rphId + ').');
}

function apiVerifyRPH(rphId, shouldVerify) {
  var userInfo = getUserInfoLightweight();
  if (!canVerifyPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.',
    };
  }

  try {
    var actorEmail = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '').trim();
    var verificationResult = verifyRPHAsOwner_(actorEmail, rphId, shouldVerify);

    // ✅ VERIFIKASI PEMBACAAN BALIK DARI SHEET
    var sheet = getContainerSheetRPH();
    var data = sheet.getDataRange().getValues();
    var verificationSucceeded = false;

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == rphId) {
        var savedTarikh = data[i][12]; // Column M (index 12 = column 13)
        var savedEmel = data[i][13]; // Column N (index 13 = column 14)

        if (shouldVerify) {
          // Pastikan data disimpan dengan benar untuk verification
          verificationSucceeded = savedTarikh && savedEmel === actorEmail;
        } else {
          // Pastikan data dihapus dengan benar untuk unverification
          verificationSucceeded = !savedTarikh && !savedEmel;
        }

        Logger.log(
          '[VERIFY_READBACK] RPH ' +
            rphId +
            ' - shouldVerify: ' +
            shouldVerify +
            ', savedTarikh: ' +
            savedTarikh +
            ', savedEmel: ' +
            savedEmel +
            ', success: ' +
            verificationSucceeded,
        );
        break;
      }
    }

    return {
      success: true,
      data: {
        ...verificationResult,
        verificationReadbackSuccess: verificationSucceeded,
      },
      error: null,
    };
  } catch (error) {
    Logger.log('❌ [VERIFY_ERROR] ' + error.toString());
    return {
      success: false,
      data: null,
      error: 'Ralat Pengesahan RPH: ' + error.message,
    };
  }
}
