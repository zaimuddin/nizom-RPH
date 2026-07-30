/**
 * Kod Pelayan untuk RPH_Pantau.html
 * Menguruskan pemantauan dan pengesahan RPH.
 */

function apiGetPemantauanData(weekValue, needWeeksData, clientWeeksCount, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_DATA',
      payload: {
        weekValue: weekValue,
        needWeeksData: needWeeksData,
        clientWeeksCount: clientWeeksCount,
      },
    }),
    userInfoJson,
  );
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
    rememberStatisticsWeeks: false,
    filterSubject: [],
    filterForm: [],
    filterTeacherIds: [],
    selectedStatisticWeeks: [],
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
  var rememberStatisticsWeeks = !!source.rememberStatisticsWeeks;

  return {
    rememberSubject: rememberSubject,
    rememberForm: rememberForm,
    rememberTeacher: rememberTeacher,
    rememberStatisticsWeeks: rememberStatisticsWeeks,
    filterSubject: normalizePantauStringArray_(source.filterSubject),
    filterForm: normalizePantauStringArray_(source.filterForm),
    filterTeacherIds: normalizePantauStringArray_(source.filterTeacherIds),
    selectedStatisticWeeks: normalizePantauStringArray_(source.selectedStatisticWeeks),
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
    var hasAnyRememberEnabled = !!(
      safeData.rememberSubject ||
      safeData.rememberForm ||
      safeData.rememberTeacher ||
      safeData.rememberStatisticsWeeks
    );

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

function parsePantauDateToLocalNoon_(dateValue, endOfDay) {
  if (!dateValue) {
    return null;
  }

  var parsedDate = null;
  if (dateValue instanceof Date) {
    parsedDate = new Date(dateValue.getTime());
  } else {
    var raw = String(dateValue || '').trim();
    if (!raw) {
      return null;
    }

    var ymd = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (ymd) {
      parsedDate = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0);
    } else {
      var generic = new Date(raw);
      if (!isNaN(generic.getTime())) {
        parsedDate = new Date(generic.getFullYear(), generic.getMonth(), generic.getDate(), 12, 0, 0, 0);
      }
    }
  }

  if (!parsedDate || isNaN(parsedDate.getTime())) {
    return null;
  }

  parsedDate.setHours(endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
  return parsedDate;
}

function getWeekDatesByDayIdx_(weekObj) {
  var result = {};
  if (!weekObj) {
    return result;
  }

  var schoolDays =
    Array.isArray(weekObj.daysInWeek) ? weekObj.daysInWeek
    : Array.isArray(weekObj.days) ? weekObj.days
    : [];

  if (schoolDays.length > 0) {
    schoolDays.forEach(function (day) {
      var idx = Number(day && day.dayIdx);
      var parsed = parsePantauDateToLocalNoon_(day && day.date, false);
      if (idx >= 0 && idx <= 6 && parsed) {
        result[idx] = parsed;
      }
    });
    return result;
  }

  var start = parsePantauDateToLocalNoon_(weekObj.weekStart || weekObj.startDate, false);
  if (!start) {
    return result;
  }

  for (var idx = 0; idx <= 6; idx++) {
    var d = new Date(start.getTime());
    d.setDate(start.getDate() + idx);
    d.setHours(12, 0, 0, 0);
    result[idx] = d;
  }

  return result;
}

function resolvePantauWeekNumber_(weekObj) {
  if (!weekObj || !weekObj.value) {
    return '';
  }

  var value = String(weekObj.value);
  var match = value.match(/(\d+)/);
  return match ? String(Number(match[1])) : value;
}

/**
 * BUILD EFFECTIVE SCHEDULE LOOKUP
 * Transform raw schedules into structured format per teacher with explicit date ranges
 * Output: { byTeacher: { "guru@email.com": [{ scheduleId, startDate, endDate, effectiveSlots: {0:[],1:[],2:[],...} }] }, byTeacherDate: {...} }
 */
function buildEffectiveScheduleLookup_(rawSchedules, weeks) {
  var result = {
    byTeacher: {},
    byTeacherDate: {},
  };

  if (!Array.isArray(rawSchedules) || rawSchedules.length === 0) {
    return result;
  }

  var dayMap = {
    AHAD: 0,
    ISNIN: 1,
    SELASA: 2,
    RABU: 3,
    KHAMIS: 4,
    JUMAAT: 5,
    SABTU: 6,
  };

  var groups = {};

  rawSchedules.forEach(function (row) {
    if (!Array.isArray(row) || row.length < 9) {
      return;
    }

    var email = String(row[1] || '')
      .trim()
      .toLowerCase();
    var startRaw = row[3];
    var endRaw = row[4];

    if (!email) {
      return;
    }

    var startDate = parsePantauDateToLocalNoon_(startRaw, false);
    var endDate = parsePantauDateToLocalNoon_(endRaw, true);

    if (!startDate || !endDate) {
      return;
    }

    var startYmd = formatDateYMD(startDate);
    var endYmd = formatDateYMD(endDate);
    var key = email + '|' + startYmd + '|' + endYmd;

    if (!groups[key]) {
      groups[key] = {
        email: email,
        startDate: startYmd,
        endDate: endYmd,
        slots: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
      };
    }

    var dayKey = String(row[5] || '')
      .trim()
      .toUpperCase();
    var dayIdx = dayMap[dayKey];

    if (typeof dayIdx !== 'undefined' && dayIdx >= 0 && dayIdx <= 6) {
      groups[key].slots[dayIdx].push({
        subject: String(row[6] || ''),
        className: String(row[7] || ''),
        time: String(row[8] || ''),
      });
    }
  });

  Object.keys(groups).forEach(function (key) {
    var sched = groups[key];
    if (!result.byTeacher[sched.email]) {
      result.byTeacher[sched.email] = [];
    }
    result.byTeacher[sched.email].push({
      scheduleId: key,
      startDate: sched.startDate,
      endDate: sched.endDate,
      effectiveSlots: sched.slots,
    });

    result.byTeacherDate[key] = sched.slots;
  });

  return result;
}

function apiGetPemantauanStatistics(payloadJson, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_STATISTICS',
      payload: payloadJson,
    }),
    userInfoJson,
  );
}

function canVerifyPantauUser_(userInfo) {
  return !!(userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom));
}

function buildPemantauanDataAsOwner_(weekValue, needWeeksData, clientWeeksCount) {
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
  } else if (cachedWeeks && cachedWeeks.length > 0) {
    weeks = cachedWeeks;
  } else {
    weeks = processCalendarWeeks();
  }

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
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  var sheetGuru = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SenaraiGuru');
  var rawGuru = sheetGuru ? sheetGuru.getDataRange().getValues().slice(1) : [];

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('buildPemantauanDataAsOwner_: rawGuru rows: ' + rawGuru.length);
  }

  var teachers = rawGuru
    .filter(function (r) {
      // Filter out inactive teachers (aktif field at r[11])
      // Field adalah checkbox: "ya" = aktif, kosong/tiada = tidak aktif
      var isActive = String(r[11] || '').toLowerCase() === 'ya';
      if (DEBUG_LOGS_ENABLED && !isActive) {
        Logger.log('Filtering out inactive teacher: ' + r[0] + ' (aktif=' + r[11] + ')');
      }
      return isActive;
    })
    .map(function (r) {
      return {
        id: String(r[0] || ''),
        name: String(r[1] || ''),
        role: String(r[3] || ''),
        email: String(r[0] || ''),
      };
    })
    .filter(function (t) {
      return !!t.id && !!t.email;
    });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('buildPemantauanDataAsOwner_: filtered teachers count: ' + teachers.length);
  }

  var teacherNameByEmail = {};
  teachers.forEach(function (t) {
    if (t && t.email) {
      teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
    }
  });

  var sheetRPH = getContainerSheetRPH();
  var rawRPH = sheetRPH.getDataRange().getValues().slice(1);
  var rphEntries = [];

  rawRPH.forEach(function (r) {
    var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
    if (rDate >= startDate && rDate <= endDate) {
      var isVerified = r[12] ? true : false;
      var content = {};

      try {
        content = parseRPHMarkdownSim(r[8]);
      } catch (e) {
        content = { topik: 'Ralat Parsing', objektif: '', aktiviti: '', refleksi: r[9] };
      }

      if (r[9]) content.refleksi = r[9];

      var verifierEmail = r[13] ? String(r[13]).trim() : '';
      var verifierName = verifierEmail ? teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail : '';

      rphEntries.push({
        id: r[0],
        teacherEmail: r[2],
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
        language: r[7],
        status: 'SELESAI',
        verified: isVerified,
        emel_pengesah: verifierEmail,
        nama_pengesah: verifierName,
        content: content,
        catatan: r[10],
      });
    }
  });

  var sheetJadual = getContainerSheetJadual();
  var rawSchedules = [];
  try {
    if (sheetJadual) {
      var allSchedulesData = sheetJadual.getDataRange().getValues();
      rawSchedules = allSchedulesData.slice(1);

      rawSchedules = rawSchedules.map(function (row) {
        return row.map(function (cell) {
          if (cell instanceof Date) {
            return cell.toISOString();
          }
          return cell === null || cell === undefined ? '' : String(cell);
        });
      });
    }
  } catch (e) {}

  var serverToday = new Date();
  serverToday.setHours(0, 0, 0, 0);
  var calculatedCurrentWeek = weeks.length > 0 ? weeks[0].value : '';

  for (var w = 0; w < weeks.length; w++) {
    var wStart = new Date(weeks[w].startDate);
    var wEnd = new Date(weeks[w].endDate);
    wEnd.setHours(23, 59, 59, 999);

    if (serverToday >= wStart && serverToday <= wEnd) {
      calculatedCurrentWeek = weeks[w].value;
      break;
    }
    if (serverToday > wEnd) {
      calculatedCurrentWeek = weeks[w].value;
    }
  }

  return {
    currentWeek: calculatedCurrentWeek,
    weeks: needWeeksData === true || needWeeksData === undefined || forceReturnWeeks ? weeks : [],
    teachers: teachers,
    rphData: rphEntries,
    schedules: JSON.parse(JSON.stringify(rawSchedules)),
    scheduleLookupData: buildEffectiveScheduleLookup_(rawSchedules, weeks),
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

function buildPemantauanStatisticsAsOwner_(payloadJson) {
  var payload = {};
  if (typeof payloadJson === 'string' && payloadJson.trim()) {
    payload = JSON.parse(payloadJson);
  } else if (payloadJson && typeof payloadJson === 'object') {
    payload = payloadJson;
  }

  var selectedWeekValues = normalizePantauStringArray_(payload.selectedWeeks);
  var allWeeks = processCalendarWeeks(false);
  if (!Array.isArray(allWeeks) || allWeeks.length === 0) {
    allWeeks = processCalendarWeeks();
  }

  var selectedWeeks = allWeeks.filter(function (w) {
    return selectedWeekValues.indexOf(String((w && w.value) || '')) !== -1;
  });

  var sheetGuru = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SenaraiGuru');
  var rawGuru = sheetGuru ? sheetGuru.getDataRange().getValues().slice(1) : [];

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('buildPemantauanStatisticsAsOwner_: rawGuru rows: ' + rawGuru.length);
  }

  var teachers = rawGuru
    .filter(function (r) {
      // Filter out inactive teachers (aktif field at r[11])
      // Field adalah checkbox: "ya" = aktif, kosong/tiada = tidak aktif
      var isActive = String(r[11] || '').toLowerCase() === 'ya';
      if (DEBUG_LOGS_ENABLED && !isActive) {
        Logger.log('Filtering out inactive teacher in stats: ' + r[0] + ' (aktif=' + r[11] + ')');
      }
      return isActive;
    })
    .map(function (r) {
      return {
        id: String(r[0] || ''),
        name: String(r[1] || ''),
        role: String(r[3] || ''),
        email: String(r[0] || ''),
      };
    })
    .filter(function (t) {
      return !!t.id && !!t.email;
    });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('buildPemantauanStatisticsAsOwner_: filtered teachers count: ' + teachers.length);
  }

  var statsByTeacher = {};
  teachers.forEach(function (teacher) {
    var perWeek = {
      completed: 0,
      pending: 0,
      verified: 0,
    };

    selectedWeeks.forEach(function (weekObj) {
      perWeek[weekObj.value] = {
        completed: 0,
        pending: 0,
        verified: 0,
      };
    });

    statsByTeacher[teacher.id] = {
      perWeek: perWeek,
      totals: {
        completed: 0,
        pending: 0,
        verified: 0,
      },
    };
  });

  if (selectedWeeks.length === 0) {
    return {
      selectedWeeks: [],
      teachers: teachers,
      statsByTeacher: statsByTeacher,
    };
  }

  var selectedWeekMeta = selectedWeeks.map(function (w) {
    return {
      label: String(w.label || ''),
      value: String(w.value || ''),
      startDate: String(w.startDate || w.weekStart || ''),
      endDate: String(w.endDate || w.weekEnd || ''),
      weekNumber: resolvePantauWeekNumber_(w),
    };
  });

  var weekRanges = selectedWeeks
    .map(function (weekObj) {
      var start = parsePantauDateToLocalNoon_(weekObj.startDate || weekObj.weekStart, false);
      var end = parsePantauDateToLocalNoon_(weekObj.endDate || weekObj.weekEnd, true);
      return {
        value: weekObj.value,
        start: start,
        end: end,
        datesByDayIdx: getWeekDatesByDayIdx_(weekObj),
      };
    })
    .filter(function (w) {
      return !!w.start && !!w.end;
    });

  var minStart = null;
  var maxEnd = null;
  weekRanges.forEach(function (w) {
    if (!minStart || w.start < minStart) {
      minStart = w.start;
    }
    if (!maxEnd || w.end > maxEnd) {
      maxEnd = w.end;
    }
  });

  var completionLookup = {};
  var sheetRPH = getContainerSheetRPH();
  var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];

  rawRPH.forEach(function (row) {
    var teacherId = String(row[2] || '');
    if (!teacherId || !statsByTeacher[teacherId]) {
      return;
    }

    var rDate = parsePantauDateToLocalNoon_(row[3], false);
    if (!rDate || (minStart && rDate < minStart) || (maxEnd && rDate > maxEnd)) {
      return;
    }

    var subject = String(row[4] || '').trim();
    var className = String(row[5] || '').trim();
    var verified = !!row[12] && !!String(row[13] || '').trim();
    var dateYmd = formatDateYMD(rDate);

    weekRanges.forEach(function (range) {
      if (rDate < range.start || rDate > range.end) {
        return;
      }

      if (!statsByTeacher[teacherId].perWeek[range.value]) {
        return;
      }

      statsByTeacher[teacherId].perWeek[range.value].completed += 1;
      statsByTeacher[teacherId].totals.completed += 1;

      if (verified) {
        statsByTeacher[teacherId].perWeek[range.value].verified += 1;
        statsByTeacher[teacherId].totals.verified += 1;
      }

      var completionKey = [teacherId, range.value, dateYmd, subject, className].join('||');
      completionLookup[completionKey] = true;
    });
  });

  var dayMap = {
    AHAD: 0,
    ISNIN: 1,
    SELASA: 2,
    RABU: 3,
    KHAMIS: 4,
    JUMAAT: 5,
    SABTU: 6,
  };

  var sheetJadual = getContainerSheetJadual();
  var rawSchedules = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];
  rawSchedules.forEach(function (row) {
    var teacherId = String(row[1] || '').trim();
    if (!teacherId || !statsByTeacher[teacherId]) {
      return;
    }

    var scheduleStart = parsePantauDateToLocalNoon_(row[3], false);
    var scheduleEnd = parsePantauDateToLocalNoon_(row[4], true);
    if (!scheduleStart || !scheduleEnd) {
      return;
    }

    var dayKey = String(row[5] || '')
      .trim()
      .toUpperCase();
    var dayIdx = dayMap[dayKey];
    if (typeof dayIdx === 'undefined') {
      return;
    }

    var subject = String(row[6] || '').trim();
    var className = String(row[7] || '').trim();

    weekRanges.forEach(function (range) {
      if (!statsByTeacher[teacherId].perWeek[range.value]) {
        return;
      }

      var dayDate = range.datesByDayIdx[dayIdx];
      if (!dayDate) {
        return;
      }

      if (dayDate < scheduleStart || dayDate > scheduleEnd) {
        return;
      }

      var dateYmd = formatDateYMD(dayDate);
      var completionKey = [teacherId, range.value, dateYmd, subject, className].join('||');
      if (!completionLookup[completionKey]) {
        statsByTeacher[teacherId].perWeek[range.value].pending += 1;
        statsByTeacher[teacherId].totals.pending += 1;
      }
    });
  });

  return {
    selectedWeeks: selectedWeekMeta,
    teachers: teachers,
    statsByTeacher: statsByTeacher,
  };
}

function verifyRPHAsOwner_(actorEmail, rphId, shouldVerify, skipBackgroundSync) {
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
        var teacherEmail = String(data[i][2] || '').trim();
        var verificationDateTime = new Date();

        if (shouldVerify) {
          // ✅ SIMPAN TARIKH PENGESAHAN & EMEL PENGESAH
          // Kolom M (13): tarikh_pengesahan
          sheet.getRange(rowNum, 13).setValue(verificationDateTime);
          sheet.getRange(rowNum, 14).setValue(cleanActorEmail);
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('✓ Tarikh pengesahan disimpan: ' + verificationDateTime.toString() + ' (Row ' + rowNum + ')');
            Logger.log('✓ Emel pengesah disimpan: ' + cleanActorEmail + ' (Row ' + rowNum + ')');
          }
        } else {
          // ❌ PADAM TARIKH PENGESAHAN & EMEL PENGESAH

          // Kolom M (13): tarikh_pengesahan
          sheet.getRange(rowNum, 13).clearContent();
          // Kolom N (14): emel_pengesah
          sheet.getRange(rowNum, 14).clearContent();
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('✗ Tarikh pengesahan dihapus (Row ' + rowNum + ')');
            Logger.log('✗ Emel pengesah dihapus (Row ' + rowNum + ')');
          }
        }

        var backgroundSync = null;
        if (!skipBackgroundSync && teacherEmail) {
          var syncPayload = [
            {
              id: rphId,
              verified: !!shouldVerify,
              emel_pengesah: shouldVerify ? cleanActorEmail : '',
            },
          ];

          try {
            backgroundSync = queueVerificationSyncAsOwner_(teacherEmail, syncPayload, 'verify_rph_single');
          } catch (queueError) {
            Logger.log('QUEUE_VERIFYSYNC fallback direct sync for ' + rphId + ': ' + queueError.toString());
            backgroundSync = syncVerificationToPrivateSheetAsOwner_(teacherEmail, syncPayload);
          }
        }

        var savedTarikh = sheet.getRange(rowNum, 13).getValue();
        var savedEmel = String(sheet.getRange(rowNum, 14).getValue() || '').trim();
        var verificationSucceeded =
          shouldVerify ? !!savedTarikh && savedEmel === cleanActorEmail : !savedTarikh && !savedEmel;

        return {
          message: shouldVerify ? 'RPH berjaya disahkan.' : 'Pengesahan RPH berjaya dibatalkan.',
          rphId: rphId,
          verified: !!shouldVerify,
          emel_pengesah: shouldVerify ? cleanActorEmail : '',
          tarikh_pengesahan: shouldVerify ? new Date().toISOString() : '',
          verificationReadbackSuccess: verificationSucceeded,
          backgroundSync: backgroundSync,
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

function apiVerifyRPH(rphId, shouldVerify, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'VERIFY_RPH',
      payload: {
        rphId: rphId,
        shouldVerify: !!shouldVerify,
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Sync Verification Status to Teacher's Private Sheet
 * Dipanggil selepas "Sah semua RPH" untuk copy verification status dari master sheet ke private sheet guru
 *
 * @param {string} teacherEmail - Email guru untuk di-sync
 * @param {array} rphList - Array of RPH objects dari master sheet dengan verification status
 * @return {object} { success: boolean, message: string }
 */
function apiSyncVerificationToPrivateSheet(teacherEmail, rphList, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'QUEUE_VERIFICATION_SYNC',
      payload: {
        teacherEmail: teacherEmail,
        rphList: rphList,
        source: 'pantau_batch',
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Batch verify RPH langsung dengan efficient batch operations
 * Menggunakan kaedah yang sama seperti Queue processing untuk mengelakkan timeout/contention
 * Dipanggil dari performBatchVerification() dengan semua perubahan dalam satu batch
 *
 * @param {array} batchItems - Array of {rphId, shouldVerify}
 * @param {string} userInfoJson - User info for owner relay auth
 * @return {object} { success, data: {batchResults, metrics}, error }
 */
function apiBatchVerifyRPH(batchItems, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'BATCH_VERIFY_RPH',
      payload: {
        batchItems: batchItems || [],
      },
    }),
    userInfoJson,
  );
}
