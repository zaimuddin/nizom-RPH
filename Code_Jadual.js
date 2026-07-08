/**
 * Kod Pelayan untuk RPH_Jadual.html
 * Menguruskan jadual waktu guru: simpan, papar, edit, dan sync.
 */

// ==========================================
// LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
// ==========================================

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
function simpanJadual(jsonString) {
  try {
    var payload = JSON.parse(jsonString);
    var email = Session.getActiveUser().getEmail();

    // Safe wrapper for private sheet access
    var sheet;
    try {
      sheet = getTeacherSheetJadual(email);
    } catch (sheetError) {
      Logger.log('Failed to access teacher schedule sheet for ' + email + ': ' + sheetError.toString());
      return {
        success: false,
        message: 'Gagal mengakses sheet jadual peribadi. Sila hubungi pentadbir untuk setup sheet.',
      };
    }

    if (!sheet) {
      return {
        success: false,
        message: 'Sheet jadual peribadi tidak dijumpai. Sila hubungi pentadbir.',
      };
    }

    var scheduleName = payload.scheduleName;
    if (!scheduleName) throw new Error('Nama Jadual diperlukan.');

    var startDate = payload.startDate || '';
    if (!startDate) {
      throw new Error('Tarikh Bermula wajib ditetapkan.');
    }

    var endDate = payload.endDate || '';
    if (!endDate) {
      endDate = getSchoolInfo().last_day;
    }

    if (endDate && compareDates(endDate, startDate) < 0) {
      throw new Error('Tarikh Berakhir mestilah lebih ke hadapan daripada Tarikh Bermula.');
    }

    var range = sheet.getDataRange();
    var values = range.getValues();
    var header = values[0];
    var existingData = values.slice(1);

    // Build map of existing IDs to row data for this teacher
    var existingIdMap = {}; // { id: { rowNum: n, data: [...] } }
    var existingScheduleNames = {}; // { scheduleName: [ids...] }

    for (var i = 0; i < existingData.length; i++) {
      var row = existingData[i];
      if (row[1] === email) {
        var rowId = row[0];
        var rowScheduleName = row[2];

        existingIdMap[rowId] = {
          rowNum: i + 2, // +2 because: +1 for header, +1 for 0-based to 1-based
          data: row,
        };

        if (!existingScheduleNames[rowScheduleName]) {
          existingScheduleNames[rowScheduleName] = [];
        }
        existingScheduleNames[rowScheduleName].push(rowId);
      }
    }

    // Collect IDs from payload
    var payloadIds = [];
    var dayGroups = payload.dayGroups || [];

    dayGroups.forEach(function (group) {
      group.entries.forEach(function (entry) {
        if (entry.jadualId) {
          payloadIds.push(entry.jadualId);
        }
      });
    });

    // Determine IDs to delete (existing IDs for this schedule that are NOT in payload)
    var currentScheduleIds = existingScheduleNames[scheduleName] || [];
    var idsToDelete = currentScheduleIds.filter(function (id) {
      return payloadIds.indexOf(id) === -1;
    });

    // Prepare updates and inserts
    var rowsToUpdate = []; // { rowNum: n, data: [...] }
    var rowsToInsert = []; // [...]

    dayGroups.forEach(function (group) {
      var dayName = group.dayName;
      if (!dayName) return;

      group.entries.forEach(function (entry) {
        if (!entry.subject || !entry.class || !entry.timeSlot || entry.timeSlot.length === 0) {
          return;
        }

        var kelasStr = Array.isArray(entry.class) ? entry.class.join(',') : entry.class;
        var masaStr = Array.isArray(entry.timeSlot) ? entry.timeSlot.join(',') : entry.timeSlot;

        if (entry.jadualId && existingIdMap[entry.jadualId]) {
          // UPDATE existing row
          var rowData = [
            entry.jadualId, // Keep same ID
            email,
            scheduleName,
            startDate,
            endDate,
            dayName,
            entry.subject,
            kelasStr,
            masaStr,
            '',
          ];

          rowsToUpdate.push({
            rowNum: existingIdMap[entry.jadualId].rowNum,
            data: rowData,
          });
        } else {
          // INSERT new row
          var newId = Utilities.getUuid();
          var rowData = [newId, email, scheduleName, startDate, endDate, dayName, entry.subject, kelasStr, masaStr, ''];

          rowsToInsert.push(rowData);
        }
      });
    });

    // Execute updates
    rowsToUpdate.forEach(function (update) {
      sheet.getRange(update.rowNum, 1, 1, update.data.length).setValues([update.data]);
    });

    // Execute deletes (from bottom to top to avoid index shifting)
    var rowNumsToDelete = idsToDelete
      .map(function (id) {
        return existingIdMap[id] ? existingIdMap[id].rowNum : null;
      })
      .filter(function (n) {
        return n !== null;
      })
      .sort(function (a, b) {
        return b - a;
      });

    rowNumsToDelete.forEach(function (rowNum) {
      sheet.deleteRow(rowNum);
    });

    // Execute inserts
    if (rowsToInsert.length > 0) {
      var lastRow = sheet.getLastRow();
      sheet.getRange(lastRow + 1, 1, rowsToInsert.length, header.length).setValues(rowsToInsert);
    }

    // Auto-adjust end dates of previous schedules
    var allCurrentData = sheet.getDataRange().getValues().slice(1);
    var schedulesToUpdate = {};

    allCurrentData.forEach(function (row) {
      if (row[1] !== email) return;

      var rowScheduleName = row[2];
      var rowStartDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
      var rowEndDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];

      if (rowScheduleName === scheduleName) return;

      if (rowStartDate && compareDates(rowStartDate, startDate) < 0) {
        if (!rowEndDate || compareDates(rowEndDate, startDate) >= 0) {
          schedulesToUpdate[rowScheduleName] = addDaysToDate(startDate, -1);
        }
      }
    });

    // Apply end date adjustments
    if (Object.keys(schedulesToUpdate).length > 0) {
      var finalData = sheet.getDataRange().getValues();
      for (var j = 1; j < finalData.length; j++) {
        var row = finalData[j];
        if (row[1] === email && schedulesToUpdate[row[2]]) {
          sheet.getRange(j + 1, 5).setValue(schedulesToUpdate[row[2]]);
        }
      }
    }

    // QUEUE current schedule untuk sync ke Container (via Time Trigger)
    queueJadualSync(email, scheduleName, startDate, endDate, dayGroups);

    // QUEUE jadual-jadual lama yang telah di-adjust end date-nya ke container juga
    if (Object.keys(schedulesToUpdate).length > 0) {
      for (var oldScheduleName in schedulesToUpdate) {
        var newEndDate = schedulesToUpdate[oldScheduleName];
        // Baca entries untuk jadual lama dari private sheet
        var oldScheduleEntries = sheet
          .getDataRange()
          .getValues()
          .slice(1)
          .filter(function (row) {
            return row[1] === email && row[2] === oldScheduleName;
          });

        if (oldScheduleEntries.length > 0) {
          // Dapatkan jadual mula dan tamat untuk sync
          var oldStartDate =
            oldScheduleEntries[0][3] instanceof Date ?
              formatDateYMD(oldScheduleEntries[0][3])
            : oldScheduleEntries[0][3];

          // Queue jadual lama dengan end date yang telah di-adjust
          queueJadualSync(email, oldScheduleName, oldStartDate, newEndDate, []);
        }
      }
    }

    return { success: true, message: 'Jadual berjaya disimpan dan akan disegerakkan ke sistem dalam beberapa minit.' };
  } catch (e) {
    return { success: false, message: 'Ralat: ' + e.message };
  }
}

// CATATAN: Fungsi syncJadualToContainer telah dipindahkan ke Code.js
// sebagai syncJadualToContainerAsOwner() dan dijalankan oleh Time Trigger.
// Ini membolehkan Container Sheet tidak perlu dishare kepada semua guru.
// Sync sekarang menggunakan queue system untuk keselamatan yang lebih baik.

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
  try {
    var email = Session.getActiveUser().getEmail();
    var sheet = getTeacherSheetJadual(email);

    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) { Logger.log('Teacher sheet not found for ' + email); }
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
  } catch (e) {
    Logger.log('apiGetSenaraiJadual failed for ' + Session.getActiveUser().getEmail() + ': ' + e.toString());
    return [];
  }
}

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet)
function apiGetJadualByName(scheduleName) {
  try {
    var email = Session.getActiveUser().getEmail();
    var sheet = getTeacherSheetJadual(email);

    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) { Logger.log('Teacher sheet not found for ' + email); }
      return { found: false };
    }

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
  } catch (e) {
    Logger.log('apiGetJadualByName failed for scheduleName=' + scheduleName + ': ' + e.toString());
    return { found: false };
  }
}

// Helper: Get all schedules for a teacher sorted by start date
// SAFE VERSION: Returns empty array if sheet access fails
function getTeacherSchedulesChronological(email) {
  try {
    var sheet = getTeacherSheetJadual(email);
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
  } catch (e) {
    // Return empty array if sheet access fails
    // This prevents blocking the entire getUserInfo() call
    Logger.log('getTeacherSchedulesChronological failed for ' + email + ': ' + e.toString());
    return [];
  }
}

/**
 * API: Get teacher schedules (for client-side async loading)
 * Safe wrapper that returns empty array on error
 */
function apiGetTeacherSchedules() {
  try {
    var email = Session.getActiveUser().getEmail();
    return {
      success: true,
      schedules: getTeacherSchedulesChronological(email),
    };
  } catch (e) {
    return {
      success: false,
      schedules: [],
      error: e.toString(),
    };
  }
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
  try {
    var email = Session.getActiveUser().getEmail();
    return getMinimumStartDateForTeacher(email);
  } catch (e) {
    Logger.log('apiGetMinStartDate failed: ' + e.toString());
    // Return tomorrow as safe default
    var tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return formatDateYMD(tomorrow);
  }
}

// API: Check if end date can be edited for a given schedule
function apiCanEditEndDate(scheduleName) {
  try {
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
  } catch (e) {
    Logger.log('apiCanEditEndDate failed: ' + e.toString());
    return true; // On error, allow edit as safe default
  }
}

function apiGetJadualDropdownOptions() {
  try {
    var cache = CacheService.getScriptCache();
    // Untuk data yang jarang berubah seperti senarai kelas/subjek, cache 1 jam (3600 saat) memadai
    var cached = cache.get('jadual_dropdown_options');
    if (cached) {
      try {
        var parsedCached = JSON.parse(cached);
        // If old cache polluted subject labels (e.g., "Matematik_1"), rebuild.
        if (
          parsedCached &&
          Array.isArray(parsedCached.subjects) &&
          parsedCached.subjects.some(function (s) {
            return String(s || '').indexOf('_') !== -1 || String(s || '').indexOf('|') !== -1;
          })
        ) {
          if (DEBUG_LOGS_ENABLED) { Logger.log('apiGetJadualDropdownOptions: Detected stale subject labels in cache, rebuilding...'); }
        } else {
          return parsedCached;
        }
      } catch (e) {
        // fallthrough to rebuild
      }
    }

    // Use ROBUST CACHE instead of direct sheet access
    // 1. Dapatkan Senarai Mata Pelajaran (Unik) - FROM CACHE
    var subjects = [];
    var mataPelajaranMap = robustCacheGet(CACHE_KEY_SUBJECT_CONFIG);
    if (mataPelajaranMap) {
      var seenS = {};
      Object.keys(mataPelajaranMap).forEach(function (key) {
        // Key format in system: "Subject_Form" (e.g., "Matematik_1")
        // Older variants may have used "Subject|Form". Support both.
        var subjectName = '';
        if (key && key.indexOf('|') !== -1) {
          subjectName = String(key).split('|')[0];
        } else if (key && key.indexOf('_') !== -1) {
          subjectName = String(key).split('_')[0];
        } else {
          subjectName = String(key);
        }

        var s = String(subjectName || '').trim();
        if (s && !seenS[s]) {
          seenS[s] = true;
          subjects.push(s);
        }
      });
      subjects.sort();
    }

    // 2. Dapatkan Senarai Kelas (Unik) - FROM ROBUST CACHE
    // This avoids container permission issues for regular users.
    var classes = [];
    try {
      classes = getCachedClassList() || [];
    } catch (e) {
      Logger.log('Failed to get class list from robust cache: ' + e.toString());
      classes = [];
    }

    var result = {
      subjects: subjects,
      classes: classes,
    };

    cache.put('jadual_dropdown_options', JSON.stringify(result), 3600);
    return result;
  } catch (e) {
    Logger.log('apiGetJadualDropdownOptions failed: ' + e.toString());
    // Return empty arrays as safe fallback
    return {
      subjects: [],
      classes: [],
    };
  }
}
