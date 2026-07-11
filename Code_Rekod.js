/**
 * Kod Pelayan untuk RPH_Rekod.html
 * Menguruskan rekod RPH, sync, penjanaan dokumen, emel, dan semakan fail.
 */

var RPH_IMAGE_TOKEN_REGEX = /^\[\[IMG:([a-zA-Z0-9_-]{20,})\]\]$/;

/**
 * BUILD EFFECTIVE SCHEDULE LOOKUP (FOR REKOD - Single Teacher)
 * Transform raw schedules into structured format with explicit date ranges
 * Output: { byTeacher: { "guru@email.com": [{ scheduleId, startDate, endDate, effectiveSlots: {0:[],1:[],2:[],...} }] }, byTeacherDate: {...} }
 */
function buildEffectiveScheduleLookupForRekod_(rawSchedules, teacherEmail) {
  var result = {
    byTeacher: {},
    byTeacherDate: {},
  };

  if (!Array.isArray(rawSchedules) || rawSchedules.length === 0 || !teacherEmail) {
    return result;
  }

  var email = String(teacherEmail).trim().toLowerCase();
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

    var startRaw = row[3];
    var endRaw = row[4];

    var startDate = startRaw instanceof Date ? startRaw : new Date(startRaw);
    var endDate = endRaw instanceof Date ? endRaw : new Date(endRaw);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return;
    }

    // Set to noon for consistency
    startDate.setHours(12, 0, 0, 0);
    endDate.setHours(12, 0, 0, 0);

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

  result.byTeacher[email] = [];
  Object.keys(groups).forEach(function (key) {
    var sched = groups[key];
    result.byTeacher[email].push({
      scheduleId: key,
      startDate: sched.startDate,
      endDate: sched.endDate,
      effectiveSlots: sched.slots,
    });

    result.byTeacherDate[key] = sched.slots;
  });

  return result;
}

function apiGetRekodRPHData() {
  try {
    var email = Session.getActiveUser().getEmail();

    // Catat sesi buka halaman RPH_Rekod (senyap)
    try {
      trackAnalyticsEvent('rekod_s');
    } catch (e) {}

    // 1. Dapatkan Senarai Minggu Dasar
    var allWeeks = processCalendarWeeks(false);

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

    // 1.2 PENTING: Return ALL weeks dari start hingga current+2 (untuk paparkan semua RPH)
    var displayLimitIdx =
      currentWeekIdx !== -1 ? Math.min(currentWeekIdx + 2, allWeeks.length - 1) : allWeeks.length - 1;
    var filteredWeeks = allWeeks.slice(0, displayLimitIdx + 1); // 0 to current+2

    // 2. Dapatkan Senarai Jadual Lengkap (Raw Data) - LOAD FIRST for deriving subjects/forms
    var schedulesRaw = [];
    try {
      var sheetJ = getTeacherSheetJadual(email);
      if (sheetJ) {
        // Columns: [id, email, name, start, end, day, subject, class, time, ...]
        schedulesRaw = sheetJ.getDataRange().getValues().slice(1);
      }
    } catch (e) {
      Logger.log('ERROR Gagal ambil data Jadual peribadi: ' + e.message);
      Logger.log('ERROR Stack: ' + e.stack);
      schedulesRaw = [];
    }

    // 2.5 Build Teacher Name Mapping untuk Verifier Names (cache/properties only, no master sheet access)
    var teacherNameByEmail = {};
    try {
      var namesJson = PropertiesService.getScriptProperties().getProperty('TEACHER_NAMES_MAP');
      if (namesJson) {
        teacherNameByEmail = JSON.parse(namesJson) || {};
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            'DEBUG: Loaded teacherNameByEmail from TEACHER_NAMES_MAP with ' +
              Object.keys(teacherNameByEmail).length +
              ' entries',
          );
        }
      }
    } catch (e) {
      Logger.log('DEBUG: Gagal baca TEACHER_NAMES_MAP (non-critical): ' + e.message);
      teacherNameByEmail = {};
    }

    // 3. Dapatkan Senarai Mata Pelajaran & Tingkatan DARI JADUAL GURU (not container)
    // This avoids container sheet permission issues for regular users
    var dynamicSubjects = [];
    var dynamicClasses = [];

    try {
      var seenS = {};
      var seenF = {};

      // Extract unique subjects and forms from teacher's schedule
      schedulesRaw.forEach(function (row) {
        // JadualGuru layout: [id, email, name, start, end, day, subject, class, time, ...]
        var subject = String(row[6] || '').trim();
        var className = String(row[7] || '').trim();

        if (subject && !seenS[subject]) {
          seenS[subject] = true;
          dynamicSubjects.push(subject);
        }

        if (className && !seenF[className]) {
          seenF[className] = true;
          dynamicClasses.push(className);
        }
      });

      dynamicSubjects.sort();
      dynamicClasses.sort();

      if (DEBUG_LOGS_ENABLED) {
        Logger.log(
          'DEBUG: Extracted from schedule - Subjects: ' + dynamicSubjects.length + ', Forms: ' + dynamicClasses.length,
        );
      }
    } catch (e) {
      Logger.log('ERROR Gagal mengekstrak senarai mata pelajaran dari jadual: ' + e.message);
      // Use empty arrays as fallback
      dynamicSubjects = [];
      dynamicClasses = [];
    }

    // 4. Dapatkan Data RPH Peribadi (Dari Private Sheet)
    var teacherRPHRaw = [];
    try {
      var sheetRPH = getTeacherSheetRPH(email);
      if (sheetRPH) {
        var allRPHData = sheetRPH.getDataRange().getValues();
        teacherRPHRaw = allRPHData.slice(1);
      }
    } catch (e) {
      Logger.log('ERROR Gagal ambil data RPH peribadi: ' + e.message);
      Logger.log('ERROR Stack: ' + e.stack);
      teacherRPHRaw = [];
    }

    // 4. Transform Data RPH ke dalam Grid Mingguan
    var rphByWeek = {}; // keyed by weekValue

    // Process RPH entries

    // Helper to get weekValue for a date (Uses full boundaries to avoid gaps)
    var getWeekValueForDate = function (dateObj) {
      if (!(dateObj instanceof Date)) {
        return null;
      }
      var d = new Date(dateObj.getTime());
      d.setHours(12, 0, 0, 0); // Mid-day bypasses TZ edge cases

      for (var i = 0; i < allWeeks.length; i++) {
        var start = new Date(allWeeks[i].weekStart || allWeeks[i].startDate);
        start.setHours(0, 0, 0, 0);
        var end = new Date(allWeeks[i].weekEnd || allWeeks[i].endDate);
        end.setHours(23, 59, 59, 999);

        if (d >= start && d <= end) {
          return allWeeks[i].value;
        }
      }
      return null;
    };

    teacherRPHRaw.forEach(function (r, idx) {
      // Case-insensitive email check + trust private sheet content
      var rowEmail = String(r[2] || '')
        .trim()
        .toLowerCase();

      if (!rowEmail) {
        return;
      }

      if (rowEmail !== email.toLowerCase()) {
        return;
      }

      var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
      if (isNaN(rDate.getTime())) {
        return;
      }

      var weekVal = getWeekValueForDate(rDate);
      if (!weekVal) {
        return;
      }

      if (!rphByWeek[weekVal]) rphByWeek[weekVal] = [[], [], [], [], [], [], []];
      var dIdx = rDate.getDay();

      var dateStr = formatDateYMD(rDate);
      var isVerified = r[12] ? true : false;
      var sentDateRaw = r[11];
      var sentDateIso = '';

      if (sentDateRaw instanceof Date && !isNaN(sentDateRaw.getTime())) {
        sentDateIso = sentDateRaw.toISOString();
      } else if (sentDateRaw) {
        var parsedSentDate = new Date(sentDateRaw);
        if (!isNaN(parsedSentDate.getTime())) {
          sentDateIso = parsedSentDate.toISOString();
        }
      }

      // Extract verifier info from columns 13 & 14
      var verifierEmail = r[13] ? String(r[13]).trim() : '';
      var verifierName = verifierEmail ? teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail : '';

      // Parse content - ensure it's serializable
      var content = [];
      try {
        var parsed = parseRPHMarkdownSim(r[8]);
        content = Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        content = [];
      }

      // Ensure all values are primitive types (strings, numbers, booleans)
      var rphEntry = {
        id: String(r[0] || ''),
        date: String(dateStr || ''),
        subject: String(r[4] || ''),
        className: String(r[5] || ''),
        language: String(r[7] || ''),
        status: 'SELESAI',
        tarikh_hantar: String(sentDateIso || ''),
        verified: isVerified === true,
        emel_pengesah: String(verifierEmail || ''),
        nama_pengesah: String(verifierName || ''),
        refleksi: String(r[9] || ''),
        content: content,
        catatan: String(r[10] || ''),
      };

      rphByWeek[weekVal][dIdx].push(rphEntry);
    });

    // RPH data aggregated by week (schedulesRaw already loaded above)

    // CRITICAL: Convert to JSON-safe format to avoid serialization issues
    // Google Apps Script's automatic serialization can fail with complex nested structures
    try {
      var jsonStr = JSON.stringify({
        weeks: filteredWeeks,
        currentWeek: allWeeks[currentWeekIdx] ? allWeeks[currentWeekIdx].value : '',
        rphData: rphByWeek,
        schedules: schedulesRaw,
        subjects: dynamicSubjects,
        forms: dynamicClasses,
      });

      var result = JSON.parse(jsonStr);

      // Add scheduleLookupData for optimized frontend slot rendering
      result.scheduleLookupData = buildEffectiveScheduleLookupForRekod_(schedulesRaw, email);

      return result;
    } catch (serializeError) {
      console.error('ERROR: Failed to serialize result: ' + serializeError.toString());
      // Fallback: Return minimal data
      return {
        weeks: filteredWeeks,
        currentWeek: allWeeks[currentWeekIdx] ? allWeeks[currentWeekIdx].value : '',
        rphData: {}, // Return empty rphData if serialization fails
        schedules: [],
        subjects: dynamicSubjects,
        forms: dynamicClasses,
        error: 'Serialization failed: ' + serializeError.toString(),
      };
    }
  } catch (error) {
    console.error('ERROR in apiGetRekodRPHData: ' + error.toString());
    console.error('ERROR Stack: ' + error.stack);
    return {
      weeks: [],
      currentWeek: '',
      rphData: {},
      schedules: [],
      subjects: [],
      forms: [],
      error: error.toString(),
    };
  }
}

/**
 * API: Sync RPH Mingguan ke Container (UPDATED: Queue-based)
 * Menguruskan logik hantar RPH menggunakan queue system.
 * Data akan diproses oleh Time Trigger untuk sync ke Container Sheet.
 */
function apiSyncRPH(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var weekValue = payload.minggu; // e.g., "week-1"
    var sDateStr = payload.tarikhMula; // "YYYY-MM-DD"
    var eDateStr = payload.tarikhTamat; // "YYYY-MM-DD"

    var email = Session.getActiveUser().getEmail();

    // Validation: Check if there are RPH entries for this week (with safe wrapper)
    var sheetPrivate;
    var dataPrivate = [];

    try {
      sheetPrivate = getTeacherSheetRPH(email);
      dataPrivate = sheetPrivate.getDataRange().getValues();
    } catch (sheetError) {
      Logger.log('Failed to access teacher sheet for ' + email + ': ' + sheetError.toString());
      return {
        success: false,
        message: 'Gagal mengakses data RPH peribadi. Sila pastikan sheet sudah diwujudkan.',
      };
    }

    var startDate = new Date(sDateStr);
    startDate.setHours(0, 0, 0, 0);
    var endDate = new Date(eDateStr);
    endDate.setHours(23, 59, 59, 999);

    var count = 0;
    for (var i = 1; i < dataPrivate.length; i++) {
      var row = dataPrivate[i];
      var rDate = row[3] instanceof Date ? row[3] : new Date(row[3]);

      if (!isNaN(rDate) && rDate >= startDate && rDate <= endDate && row[0]) {
        count++;
      }
    }

    if (count === 0) {
      return { success: true, message: 'Tiada RPH untuk disync pada minggu ini.' };
    }

    // Queue RPH sync untuk diproses oleh Time Trigger
    var queueResult = queueRphSync(email, weekValue, sDateStr, eDateStr);

    if (!queueResult.success) {
      return queueResult;
    }

    // Catat sync berjaya (senyap)
    try {
      trackAnalyticsEvent('sync');
    } catch (e) {}

    return {
      success: true,
      message:
        'RPH minggu ini berjaya dijadualkan untuk sync (' +
        count +
        ' entri). Data akan disegerakkan ke sistem dalam beberapa minit.',
      count: count,
      queueKey: queueResult.queueKey,
    };
  } catch (e) {
    return { success: false, message: 'Ralat Sync: ' + e.message };
  }
}

/**
 * ==========================================
 * PENJANAAN DOKUMEN RPH (MUAT TURUN)
 * ==========================================
 */

/**
 * Semak sama ada pengguna semasa boleh mengakses folder guru lain.
 * Kebenaran diberikan kepada:
 * - Guru sendiri (emel sama)
 * - ia_pengesah_rph (Pengesah RPH)
 * - ia_pentadbir_sekolah (Pentadbir Sekolah)
 * - ia_pengurus_nizom (Pengurus nizom)
 *
 * @param {string} targetTeacherEmail - Email guru sasaran
 * @return {boolean} true jika mempunyai kebenaran, false jika tidak
 */
function canAccessTeacherFolder(targetTeacherEmail, actorUserInfo) {
  var targetEmail = String(targetTeacherEmail || '')
    .trim()
    .toLowerCase();
  if (!targetEmail) {
    return false;
  }

  var currentUserEmail = '';
  var userInfo = actorUserInfo || null;

  if (userInfo && typeof userInfo === 'object') {
    currentUserEmail = String(userInfo.emel_guru || userInfo.email || '')
      .trim()
      .toLowerCase();
  }

  if (!currentUserEmail) {
    try {
      currentUserEmail = String(Session.getActiveUser().getEmail() || '')
        .trim()
        .toLowerCase();
    } catch (sessionErr) {
      currentUserEmail = '';
    }
  }

  // Guru boleh mengakses folder sendiri
  if (currentUserEmail && currentUserEmail === targetEmail) {
    return true;
  }

  // Dapatkan maklumat pengguna semasa jika belum dibekalkan
  if (!userInfo) {
    userInfo = getUserInfoLightweight();
  }

  // Semak kebenaran admin/pengesah
  if (userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom)) {
    return true;
  }

  return false;
}

function removeTablesAndEmptyParagraphs(body) {
  const totalChildren = body.getNumChildren();

  // Iterate backwards to avoid index shifting when deleting elements
  for (let idx = totalChildren - 1; idx >= 0; idx--) {
    const element = body.getChild(idx);
    const elementType = element.getType();

    // 1. Remove all tables
    if (elementType === DocumentApp.ElementType.TABLE) {
      element.removeFromParent();
      continue;
    }

    // 2. Process paragraphs
    if (elementType === DocumentApp.ElementType.PARAGRAPH) {
      const paragraph = element.asParagraph();

      // Safety check: Never delete the very last paragraph in a document body
      if (idx === body.getNumChildren() - 1) {
        continue;
      }

      // Only delete if the text is empty AND it contains no media/shapes
      if (paragraph.getText().trim() === '') {
        const hasImages = paragraph.getNumChildren() > 0;

        if (!hasImages) {
          paragraph.removeFromParent();
        }
      }
    }
  }
}

/**
 * Menjana Google Doc untuk RPH mingguan guru mengikut templat
 */
function createRphDoc(teacherEmail, weekLabel, weekDateRange, teacherName, rphList, actorUserInfo) {
  try {
    // ⭐ PEMERIKSAAN KEBENARAN: Pastikan pengguna mempunyai hak mengakses folder guru ini
    if (!canAccessTeacherFolder(teacherEmail, actorUserInfo)) {
      throw new Error(
        'Anda tidak mempunyai kebenaran untuk mengakses folder guru ini. ' +
          'Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom yang boleh menghasilkan dokumen untuk guru lain.',
      );
    }

    // 1. Dapatkan Folder RPH Guru
    var folderId = getTeacherFolderId(teacherEmail);
    if (!folderId && actorUserInfo) {
      folderId = getTeacherFolderIdFromMasterAsOwner_(teacherEmail);
    }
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

    var templateId = validateTemplateId(props.getProperty('ID_DOC_TEMPLATE_RPH'));

    if (!templateId) {
      throw new Error(
        'Templat Google Doc RPH belum disediakan. Sila hubungi Pengurus nizom untuk mewujudkan templat terlebih dahulu melalui halaman Urusnizom > Maklumat Sekolah (Simpan Tetapan).',
      );
    }

    if (!validateTemplateId(templateId)) {
      throw new Error(
        'Templat Google Doc RPH tidak sah atau tidak dapat diakses. Sila hubungi Pengurus nizom untuk mengemaskini templat melalui halaman Urusnizom > Maklumat Sekolah (Simpan Tetapan).',
      );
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

    // Padamkan semua jadual sedia ada dalam dokumen (tetap kekalkan perenggan teks)
    removeTablesAndEmptyParagraphs(body);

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

    // Catat penjanaan dokumen berjaya (senyap)
    try {
      trackAnalyticsEvent('doc');
    } catch (e) {}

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
 * API: Hasilkan Dokumen RPH (dengan pemeriksaan kebenaran)
 * Ini adalah wrapper API yang boleh dipanggil dari frontend
 * dengan keselamatan dan pemeriksaan kebenaran penuh.
 *
 * @param {string} payloadJson - JSON string containing:
 *   - teacherEmail: Email guru
 *   - weekLabel: Label minggu (e.g., "M1")
 *   - weekDateRange: Julat tarikh (e.g., "3-7 Jan")
 *   - teacherName: Nama guru
 *   - rphList: Senarai RPH
 *
 * @return {object} { success, data: {url, id, name}, error }
 */
function apiGenerateRphDoc(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);

    // Validasi input
    if (!payload.teacherEmail || !payload.weekLabel || !payload.rphList) {
      return {
        success: false,
        error: 'Parameter tidak lengkap (teacherEmail, weekLabel, rphList diperlukan)',
      };
    }

    // Owner relay sahaja: pastikan janaan dokumen berjalan sebagai owner deployment.
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GENERATE_RPH_DOC',
        payload: {
          teacherEmail: payload.teacherEmail,
          weekLabel: payload.weekLabel,
          weekDateRange: payload.weekDateRange || '',
          teacherName: payload.teacherName || '',
          rphList: payload.rphList || [],
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        error: (relayResponse && relayResponse.error) || 'Owner relay gagal menghasilkan dokumen RPH.',
      };
    }

    var ownerDocResult = relayResponse.data || {};
    if (ownerDocResult.success === true) {
      return ownerDocResult;
    }

    return {
      success: false,
      error: ownerDocResult.error || ownerDocResult.message || 'Owner relay gagal menghasilkan dokumen RPH.',
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Ralat menghasilkan dokumen RPH',
    };
  }
}

/**
 * API: Janakankan dokumen RPH di background untuk semua guru (gunakan untuk pre-generation)
 * Ini dipanggil ketika pengesah klik "Sah semua RPH" untuk pre-generate dokumen
 * supaya lebih pantas apabila user klik "Muat Turun" atau "Emel" kemudian.
 *
 * @param {string} weekLabel - Label minggu (e.g., "M1")
 * @param {string} weekDateRange - Julat tarikh
 * @param {Array} teachers - Array guru {email, nama_guru}
 *
 * @return {object} {success, count, message}
 */
function apiPreGenerateRphDocsForWeek(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);

    if (!payload.weekLabel || !payload.weekDateRange || !Array.isArray(payload.teachers)) {
      return {
        success: false,
        count: 0,
        message: 'Parameter tidak lengkap',
      };
    }

    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'PREGENERATE_RPH_DOCS_FOR_WEEK',
        payload: {
          weekLabel: payload.weekLabel,
          weekDateRange: payload.weekDateRange,
          teachers: payload.teachers,
          rphListByTeacher: payload.rphListByTeacher || {},
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        count: 0,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal pre-generate dokumen RPH.',
      };
    }

    var ownerBatchResult = relayResponse.data || {};
    if (ownerBatchResult.success === false) {
      return {
        success: false,
        count: Number(ownerBatchResult.count || 0),
        totalTeachers: Number(ownerBatchResult.totalTeachers || payload.teachers.length || 0),
        failureCount: Number(ownerBatchResult.failureCount || 0),
        message: ownerBatchResult.message || 'Owner relay gagal pre-generate dokumen RPH.',
      };
    }

    return {
      success: true,
      count: Number(ownerBatchResult.count || 0),
      totalTeachers: Number(ownerBatchResult.totalTeachers || payload.teachers.length || 0),
      failureCount: Number(ownerBatchResult.failureCount || 0),
      message:
        ownerBatchResult.message ||
        'Pre-generation selesai: ' +
          Number(ownerBatchResult.count || 0) +
          ' dokumen berjaya dijana dari ' +
          Number(ownerBatchResult.totalTeachers || payload.teachers.length || 0) +
          ' guru.',
    };
  } catch (error) {
    return {
      success: false,
      count: 0,
      message: 'Ralat dalam pre-generation: ' + error.message,
    };
  }
}

function preGenerateRphDocsForWeekAsOwner_(payload, actorUserInfo) {
  var safePayload = payload || {};
  var weekLabel = String(safePayload.weekLabel || '').trim();
  var weekDateRange = String(safePayload.weekDateRange || '').trim();
  var teachers = Array.isArray(safePayload.teachers) ? safePayload.teachers : [];
  var rphListByTeacher = safePayload.rphListByTeacher || {};

  if (!weekLabel || !weekDateRange || !Array.isArray(teachers)) {
    return {
      success: false,
      count: 0,
      totalTeachers: teachers.length,
      failureCount: teachers.length,
      message: 'Parameter pre-generation tidak lengkap.',
    };
  }

  var successCount = 0;
  var failureCount = 0;

  teachers.forEach(function (teacher) {
    if (!teacher || !teacher.email) {
      failureCount++;
      return;
    }

    try {
      var teacherEmail = String(teacher.email || '').trim();
      var teacherName = String(teacher.nama_guru || teacher.name || 'Guru').trim();
      var rphList = rphListByTeacher[teacherEmail] || [];
      var result = createRphDoc(teacherEmail, weekLabel, weekDateRange, teacherName, rphList, actorUserInfo);

      if (result && result.success) {
        successCount++;
      } else {
        failureCount++;
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            'PREGEN FAIL: ' +
              teacherEmail +
              ' - ' +
              String((result && (result.error || result.message)) || 'Unknown error'),
          );
        }
      }
    } catch (teacherError) {
      failureCount++;
      Logger.log('PREGEN ERROR: ' + String((teacher && teacher.email) || '') + ' - ' + teacherError.toString());
    }
  });

  return {
    success: true,
    count: successCount,
    totalTeachers: teachers.length,
    failureCount: failureCount,
    message: 'Pre-generation selesai: ' + successCount + ' dokumen berjaya dijana dari ' + teachers.length + ' guru.',
  };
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

      var flushBuffer = function () {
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
        buffer = [];
      };

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line && buffer.length === 0) continue;

        var isBullet = line.startsWith('-');
        var payload = isBullet ? line.substring(1).trim() : line;
        var imageFileId = extractRphImageFileIdFromText(payload);

        if (imageFileId) {
          flushBuffer();
          appendRphImageToCell(cell, imageFileId, currentRTL);
          continue;
        }

        if (isBullet) {
          flushBuffer();
          var li = cell.appendListItem(payload);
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

      flushBuffer();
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

function extractRphImageFileIdFromText(text) {
  var match = String(text || '')
    .trim()
    .match(RPH_IMAGE_TOKEN_REGEX);
  return match ? match[1] : '';
}

function appendRphImageToCell(cell, fileId, currentRTL) {
  var paragraph = null;

  var ensureParagraph = function () {
    if (!paragraph) {
      paragraph = cell.appendParagraph('');
      if (currentRTL) {
        paragraph.setLeftToRight(false);
        paragraph.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
      } else {
        paragraph.setLeftToRight(true);
        paragraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      }
      paragraph.setSpacingBefore(4);
      paragraph.setSpacingAfter(4);
    }
    return paragraph;
  };

  var tryAppendBlob = function (candidateBlob) {
    if (!candidateBlob || !candidateBlob.getBytes) return false;
    var bytes = candidateBlob.getBytes();
    if (!bytes || bytes.length === 0) return false;

    var targetParagraph = ensureParagraph();
    var inlineImage = targetParagraph.appendInlineImage(candidateBlob);
    var maxWidth = 320;
    var width = inlineImage.getWidth();
    var height = inlineImage.getHeight();
    if (width > maxWidth) {
      var ratio = height / width;
      inlineImage.setWidth(maxWidth);
      inlineImage.setHeight(Math.max(1, Math.round(maxWidth * ratio)));
    }
    return true;
  };

  var fetchBlobFromUrl = function (url) {
    try {
      var response = UrlFetchApp.fetch(url, {
        muteHttpExceptions: true,
        followRedirects: true,
      });
      if (response.getResponseCode() !== 200) {
        return null;
      }
      var fetchedBlob = response.getBlob();
      if (!fetchedBlob || !fetchedBlob.getBytes || fetchedBlob.getBytes().length === 0) {
        return null;
      }
      return fetchedBlob;
    } catch (fetchErr) {
      Logger.log('appendRphImageToCell URL fetch warning: ' + fetchErr.toString());
      return null;
    }
  };

  try {
    var inserted = false;

    try {
      var file = DriveApp.getFileById(fileId);
      var directBlob = file.getBlob();
      if (directBlob) {
        inserted = tryAppendBlob(directBlob);
      }
    } catch (driveErr) {
      Logger.log('appendRphImageToCell Drive access warning: ' + driveErr.toString());
    }

    if (!inserted) {
      var thumbUrl = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fileId) + '&sz=w1600';
      var thumbBlob = fetchBlobFromUrl(thumbUrl);
      if (thumbBlob) {
        inserted = tryAppendBlob(thumbBlob);
      }
    }

    if (!inserted) {
      var viewUrl = 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(fileId);
      var viewBlob = fetchBlobFromUrl(viewUrl);
      if (viewBlob) {
        inserted = tryAppendBlob(viewBlob);
      }
    }

    if (!inserted) {
      throw new Error('Tiada sumber blob imej yang serasi untuk fail: ' + fileId);
    }

    return true;
  } catch (imgErr) {
    Logger.log('appendRphImageToCell final error: ' + imgErr.toString());
    var fallback = cell.appendParagraph('[Imej tidak dapat dimuatkan]');
    fallback.setForegroundColor('#9CA3AF');
    fallback.setItalic(true);
    return false;
  }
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

    for (var k = 0; k < contentLines.length; k++) {
      var rawLine = String(contentLines[k] || '');
      var line = rawLine.trim();
      if (!line) continue;

      var isBullet = line.startsWith('-');
      var payload = isBullet ? line.substring(1).trim() : line;
      var imageFileId = extractRphImageFileIdFromText(payload);

      if (imageFileId) {
        appendRphImageToCell(cell, imageFileId, currentRTL);
        continue;
      }

      if (isBullet) {
        var li = cell.appendListItem(payload);
        li.setAttributes(cellStyle);
        li.setGlyphType(DocumentApp.GlyphType.BULLET);
        li.setNestingLevel(0);
        if (currentRTL) {
          li.setLeftToRight(false);
          li.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
        }
      } else {
        var p = cell.appendParagraph(payload);
        p.setAttributes(cellStyle);
        if (currentRTL) {
          p.setLeftToRight(false);
          p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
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
    if (!idOrUrl) {
      return { exists: false };
    }

    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CHECK_FILE_EXISTS',
        payload: {
          idOrUrl: idOrUrl,
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        exists: false,
        error: (relayResponse && relayResponse.error) || 'Owner relay gagal menyemak kewujudan fail.',
      };
    }

    var ownerCheckResult = relayResponse.data || {};
    return {
      exists: !!ownerCheckResult.exists,
      id: ownerCheckResult.id || '',
      url: ownerCheckResult.url || '',
      name: ownerCheckResult.name || '',
    };
  } catch (e) {
    return { exists: false, error: e.message || 'Ralat menyemak kewujudan fail.' };
  }
}

function checkFileExistsAsOwner_(payload) {
  var rawInput = String((payload && payload.idOrUrl) || '').trim();
  if (!rawInput) {
    return { exists: false };
  }

  var id = rawInput;
  if (rawInput.indexOf('/') !== -1 || rawInput.indexOf('id=') !== -1) {
    var match = rawInput.match(/\/d\/(.*?)(\/|$)/);
    if (match && match[1]) {
      id = match[1];
    } else {
      var match2 = rawInput.match(/[?&]id=([-\w]+)/);
      if (match2 && match2[1]) {
        id = match2[1];
      }
    }
  }

  if (!id) {
    return { exists: false };
  }

  try {
    var file = DriveApp.getFileById(id);
    if (file.isTrashed()) {
      return { exists: false, id: id };
    }

    return {
      exists: true,
      id: id,
      url: file.getUrl(),
      name: file.getName(),
    };
  } catch (error) {
    Logger.log('checkFileExistsAsOwner_ error: ' + error.toString());
    return { exists: false, id: id };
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

function normalizeEmailRecipients_(emails) {
  if (!Array.isArray(emails)) {
    return [];
  }

  var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var seen = {};
  var recipients = [];

  emails.forEach(function (item) {
    var candidate = String(item || '')
      .trim()
      .toLowerCase();
    if (!candidate || seen[candidate]) {
      return;
    }
    if (!emailRegex.test(candidate)) {
      return;
    }
    seen[candidate] = true;
    recipients.push(candidate);
  });

  return recipients;
}

function isFileInTeacherFolder_(fileObj, teacherFolderId) {
  var expectedFolderId = String(teacherFolderId || '').trim();
  if (!fileObj || !expectedFolderId) {
    return false;
  }

  var parents = fileObj.getParents();
  while (parents.hasNext()) {
    var parent = parents.next();
    if (String(parent.getId()) === expectedFolderId) {
      return true;
    }
  }
  return false;
}

function sendRphEmailAsOwner_(params, actorUserInfo) {
  var payload = params || {};
  var docId = String(payload.docId || '').trim();
  var teacherEmail = String(payload.teacherEmail || '').trim();
  var emailBody = String(payload.body || '').trim();
  var requestedFileName = String(payload.fileName || '').trim();
  var recipients = normalizeEmailRecipients_(payload.emails || []);

  if (!docId || !teacherEmail || recipients.length === 0) {
    return { success: false, message: 'Maklumat penghantaran tidak lengkap.' };
  }

  if (recipients.length > 10) {
    return { success: false, message: 'Maksimum 10 penerima emel bagi setiap penghantaran.' };
  }

  if (!canAccessTeacherFolder(teacherEmail, actorUserInfo)) {
    return {
      success: false,
      message:
        'Anda tidak mempunyai kebenaran untuk menghantar dokumen bagi guru ini. ' +
        'Hanya guru sendiri, Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.',
    };
  }

  var teacherFolderId = getTeacherFolderId(teacherEmail);
  if (!teacherFolderId && actorUserInfo) {
    teacherFolderId = getTeacherFolderIdFromMasterAsOwner_(teacherEmail);
  }
  if (!teacherFolderId) {
    return { success: false, message: 'Folder RPH guru belum dikonfigurasi.' };
  }

  try {
    var docFile = DriveApp.getFileById(docId);

    if (!isFileInTeacherFolder_(docFile, teacherFolderId)) {
      return {
        success: false,
        message:
          'Dokumen tidak berada dalam folder RPH guru sasaran. ' +
          'Sila jana semula dokumen melalui sistem sebelum menghantar emel.',
      };
    }

    var safeFileName = requestedFileName || docFile.getName() || 'Dokumen_RPH';
    var pdfBlob = docFile.getAs('application/pdf').setName(safeFileName + '.pdf');

    // Simpan salinan PDF dalam folder guru sebagai rekod penghantaran.
    try {
      var folder = DriveApp.getFolderById(teacherFolderId);
      folder.createFile(pdfBlob.copyBlob());
    } catch (saveErr) {
      Logger.log('WARNING sendRphEmailAsOwner_: gagal simpan PDF ke folder guru - ' + saveErr.toString());
    }

    var to = recipients.join(',');
    var subject = safeFileName;
    var plainBody = emailBody || 'Dokumen RPH dilampirkan.';
    var htmlBody = plainBody.replace(/\n/g, '<br>');

    GmailApp.sendEmail(to, subject, plainBody, {
      htmlBody: htmlBody,
      name: 'nizom RPH',
      noReply: true,
      attachments: [pdfBlob],
    });

    try {
      trackAnalyticsEvent('email');
    } catch (analyticsErr) {}

    return { success: true, message: 'Emel berjaya dihantar ke ' + to };
  } catch (e) {
    return { success: false, message: 'Ralat Hantar Emel: ' + e.message };
  }
}

/**
 * API: Hantar RPH melalui emel
 */
function apiSendRphEmail(params) {
  try {
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'SEND_RPH_EMAIL',
        payload: params || {},
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal menghantar emel RPH.',
      };
    }

    var ownerSendResult = relayResponse.data || {};
    return {
      success: ownerSendResult.success === true,
      message:
        ownerSendResult.message || (ownerSendResult.success ? 'Emel berjaya dihantar.' : 'Penghantaran emel gagal.'),
    };
  } catch (e) {
    return { success: false, message: 'Ralat Hantar Emel: ' + e.message };
  }
}
