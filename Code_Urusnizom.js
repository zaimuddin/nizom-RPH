/**
 * Kod Pelayan untuk RPH_Urusnizom.html
 * Menguruskan tetapan sekolah, pengurusan guru, infrastruktur,
 * takwim/cuti, dan tetapan AI.
 */

function isPengurusNizomUser_(userInfo) {
  return !!(userInfo && userInfo.ia_pengurus_nizom);
}

// ==========================================
// TETAPAN SISTEM (TetapanAsas)
// ==========================================

function apiGetSchoolSettings(userInfoJsonOptional) {
  var res = apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_SYSTEM_SETTINGS',
      payload: {},
    }),
    userInfoJsonOptional,
  );
  try {
    if (res && res.success !== false && res.data && !res.data.sheet_sistem_url) {
      var masterId = '';
      try {
        masterId = String(PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID') || '').trim();
      } catch (pErr) {}
      if (!masterId && typeof getMasterSheetIds_ === 'function') {
        var ids = getMasterSheetIds_();
        if (ids && ids.length > 0) masterId = String(ids[0] || '').trim();
      }
      if (masterId) {
        res.data.master_sheet_id = masterId;
        res.data.sheet_sistem_url = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(masterId) + '/edit';
      }
    }
  } catch (enrichErr) {}
  return res;
}

function getSystemParentFolder_() {
  var sysSs = getSystemSpreadsheet_();
  try {
    var parents = DriveApp.getFileById(sysSs.getId()).getParents();
    if (parents.hasNext()) return parents.next();
  } catch (e) {}
  return DriveApp.getRootFolder();
}

function ensureSystemSubfolder_(folderId, folderName) {
  var cleanId = String(folderId || '').trim();
  if (cleanId) {
    try {
      var existing = DriveApp.getFolderById(cleanId);
      if (existing && (!existing.isTrashed || !existing.isTrashed())) {
        return cleanId;
      }
    } catch (e) {}
  }
  var parent = getSystemParentFolder_();
  var iter = parent.getFoldersByName(folderName);
  while (iter.hasNext()) {
    var f = iter.next();
    if (!f.isTrashed || !f.isTrashed()) {
      return f.getId();
    }
  }
  var created = parent.createFolder(folderName);
  return created.getId();
}

function saveSchoolInfoAsOwner_(p) {
  var payload = typeof p === 'string' ? JSON.parse(p || '{}') : (p || {});
  var sheet = getTetapanAsasSheet_();
  var currentKv = readKeyValueSheet_(sheet).map;

  var templateId = String(payload.id_gdoc_templat_rph !== undefined ? payload.id_gdoc_templat_rph : (currentKv.id_gdoc_templat_rph || '')).trim();
  var currentLogoId = String(payload.id_logo_sekolah !== undefined ? payload.id_logo_sekolah : (currentKv.id_logo_sekolah || '')).trim();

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
    try {
      templateId = wujudkanDocTemplatRPH(currentLogoId);
    } catch (createTemplateErr) {
      var errMsg = createTemplateErr.message || createTemplateErr.toString();
      if (errMsg.indexOf('permission') === -1) {
        throw createTemplateErr;
      }
    }
  }

  var perkaraFolderId = String(
    payload.id_folder_perkara_rph !== undefined ? payload.id_folder_perkara_rph : (currentKv.id_folder_perkara_rph || ''),
  ).trim();
  if (!perkaraFolderId) {
    perkaraFolderId = ensureSystemSubfolder_('', 'PerkaraRPH');
  }

  var fotoFolderId = String(
    payload.id_folder_foto_guru !== undefined ? payload.id_folder_foto_guru : (currentKv.id_folder_foto_guru || ''),
  ).trim();
  if (!fotoFolderId) {
    fotoFolderId = ensureSystemSubfolder_('', 'FotoGuru');
  }

  var arasKelasVal = String(
    payload.aras_kelas !== undefined ? payload.aras_kelas : (currentKv.aras_kelas || 'Tingkatan'),
  ).trim();
  if (arasKelasVal !== 'Tingkatan' && arasKelasVal !== 'Tahun') {
    arasKelasVal = 'Tingkatan';
  }

  var rawUrlPerakam = String(
    payload.url_perakam_suara !== undefined ? payload.url_perakam_suara : (currentKv.url_perakam_suara || ''),
  ).trim();
  var urlPerakamVal =
    rawUrlPerakam || (typeof getDefaultUrlPerakamSuara_ === 'function' ? getDefaultUrlPerakamSuara_() : 'https://zaimuddin.github.io/perakam-nizomRPH/');
  if (!/^https:\/\/[^\s]+$/i.test(urlPerakamVal)) {
    throw new Error('URL Perakam Suara mestilah URL HTTPS yang sah.');
  }

  var updates = {
    nama_sekolah: String(payload.nama_sekolah || '').trim(),
    emel_sekolah: String(payload.emel_sekolah || '').trim(),
    aras_kelas: arasKelasVal,
    id_logo_sekolah: currentLogoId,
    id_gdoc_templat_rph: templateId,
    id_folder_perkara_rph: perkaraFolderId,
    id_folder_foto_guru: fotoFolderId,
    url_perakam_suara: urlPerakamVal,
  };
  writeKeyValueSheet_(sheet, updates);
  try {
    PropertiesService.getScriptProperties().setProperty('UrlPerakamSuara', urlPerakamVal);
  } catch (urlPropErr) {}

  var freshSys = loadSystemInfoFromSheet_();
  robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);

  return {
    message: 'Maklumat asas sistem berjaya disimpan.',
    aras_kelas: arasKelasVal,
    id_gdoc_templat_rph: templateId,
    id_folder_perkara_rph: perkaraFolderId,
    id_folder_foto_guru: fotoFolderId,
    url_perakam_suara: urlPerakamVal,
    systemInfo: freshSys,
  };
}

function apiSaveSchoolInfo(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'SAVE_SYSTEM_INFO',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function apiUploadSchoolLogo(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'UPLOAD_SCHOOL_LOGO',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function apiGetSchoolLogoDataUrl(fileIdOptional) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_SCHOOL_LOGO_DATA_URL',
      payload: { fileId: fileIdOptional || '' },
    }),
  );
}

/**
 * Mewujudkan fail Google Doc templat jika belum ada
 * ADMIN/PENGURUS ONLY - dipanggil dari apiSaveSchoolInfo
 */
function wujudkanDocTemplatRPH(logoIdParam) {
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
      var sheet = getTetapanAsasSheet_();
      if (sheet) {
        writeKeyValueSheet_(sheet, { id_gdoc_templat_rph: templateId });
      }
      robustCacheInvalidate(CACHE_KEY_SYSTEM_INFO);
    } catch (e) {}
  };

  var getLogoId = function () {
    if (logoIdParam && String(logoIdParam).trim()) {
      return String(logoIdParam).trim();
    }
    var id = String(props.getProperty('ID_LOGO_SEKOLAH') || '').trim();
    if (!id) {
      try {
        var sysInfo = loadSystemInfoFromSheet_();
        id = String(sysInfo.id_logo_sekolah || '').trim();
      } catch (e) {}
    }
    return id;
  };

  var ensureLogoInDoc = function (docId, logoId) {
    if (!docId || !logoId) return;
    try {
      var logoFile = DriveApp.getFileById(logoId);
      var logoBlob = logoFile.getBlob();
      var doc = DocumentApp.openById(docId);
      var body = doc.getBody();
      var firstChild = body.getNumChildren() > 0 ? body.getChild(0) : null;
      var hasLogo = false;

      var logoParagraph = null;
      if (firstChild && firstChild.getType() === DocumentApp.ElementType.PARAGRAPH) {
        var p = firstChild.asParagraph();
        for (var i = p.getNumChildren() - 1; i >= 0; i--) {
          if (p.getChild(i).getType() === DocumentApp.ElementType.INLINE_IMAGE) {
            p.removeChild(p.getChild(i));
            logoParagraph = p;
          }
        }
      }

      if (!logoParagraph) {
        logoParagraph = body.insertParagraph(0, '');
      }

      var inlineImg = logoParagraph.appendInlineImage(logoBlob);
      var origW = inlineImg.getWidth();
      var origH = inlineImg.getHeight();
      if (origH > 0) {
        var targetH = 65;
        var scale = targetH / origH;
        var newW = Math.round(origW * scale);
        if (newW > 180) {
          scale = 180 / origW;
          newW = 180;
          targetH = Math.round(origH * scale);
        }
        inlineImg.setWidth(newW);
        inlineImg.setHeight(targetH);
      }
      logoParagraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      logoParagraph.setSpacingBefore(0);
      logoParagraph.setSpacingAfter(6);
      doc.saveAndClose();
    } catch (err) {
      Logger.log('ensureLogoInDoc error: ' + err.toString());
    }
  };

  var currentLogoId = getLogoId();

  // 1) Guna template sedia ada jika sah
  var existingTemplateId = validateTemplateId(props.getProperty('ID_DOC_TEMPLATE_RPH'));
  if (existingTemplateId) {
    ensureLogoInDoc(existingTemplateId, currentLogoId);
    applyTemplateSharing(existingTemplateId);
    persistTemplateId(existingTemplateId);
    return existingTemplateId;
  }

  // 2) Jika ada fail template dalam folder induk Sheet Sistem, guna semula
  var parentFolder = getSystemParentFolder_();
  if (parentFolder) {
    try {
      var files = parentFolder.getFilesByName(newDocName);
      while (files.hasNext()) {
        var candidate = files.next();
        if (!candidate.isTrashed() && candidate.getMimeType() === MimeType.GOOGLE_DOCS) {
          var reusedTemplateId = candidate.getId();
          ensureLogoInDoc(reusedTemplateId, currentLogoId);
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

  // Masukkan logo sekolah pada baris pertama sebelum 'Rancangan Pengajaran Harian' jika wujud
  var logoInserted = false;
  if (currentLogoId) {
    try {
      var logoFile = DriveApp.getFileById(currentLogoId);
      var logoBlob = logoFile.getBlob();
      var logoParagraph = newBody.getChild(0).asParagraph();
      var inlineImg = logoParagraph.appendInlineImage(logoBlob);
      var origW = inlineImg.getWidth();
      var origH = inlineImg.getHeight();
      if (origH > 0) {
        var targetH = 65;
        var scale = targetH / origH;
        var newW = Math.round(origW * scale);
        if (newW > 180) {
          scale = 180 / origW;
          newW = 180;
          targetH = Math.round(origH * scale);
        }
        inlineImg.setWidth(newW);
        inlineImg.setHeight(targetH);
      }
      logoParagraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      logoParagraph.setSpacingBefore(0);
      logoParagraph.setSpacingAfter(6);
      logoInserted = true;
    } catch (logoErr) {
      Logger.log('Gagal memasukkan logo sekolah dalam templat baharu: ' + logoErr.toString());
      logoInserted = false;
    }
  }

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
    if (index === 0 && !logoInserted) {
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

  if (parentFolder) {
    try {
      var file = DriveApp.getFileById(templateId);
      file.moveTo(parentFolder);
    } catch (e) {}
  }

  persistTemplateId(templateId);
  applyTemplateSharing(templateId);

  return templateId;
}

// ==========================================
// PENGURUSAN SESI / TAHUN PERSEKOLAHAN
// ==========================================

function apiGetSesiList() {
  return apiRelayOwnerOperation(JSON.stringify({ operation: 'GET_SESI_LIST', payload: {} }));
}

function apiCreateSession(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'CREATE_SESI',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function apiUpdateSession(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'UPDATE_SESI',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function apiRenameSession(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'RENAME_SESI',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function apiDeleteSession(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'DELETE_SESI',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function apiSetSesiSemasa(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'SET_SESI_SEMASA',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function apiScanSenaraiGSGuru(sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'SCAN_SENARAI_GS_GURU',
      payload: { sesi: sesi },
    }),
  );
}

function apiScanAndRepairPetaSesi(options) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'SCAN_REPAIR_PETA_SESI',
      payload: options || {},
    }),
  );
}

function isFolderCompletelyEmpty_(folderId) {
  if (!folderId) return true;
  try {
    var folder = DriveApp.getFolderById(folderId);
    if (folder.isTrashed && folder.isTrashed()) return true;
    if (folder.getFiles().hasNext()) return false;
    if (folder.getFolders().hasNext()) return false;
    return true;
  } catch (e) {
    return true;
  }
}

function checkSessionEmptyForModify_(sesi, folderId, knownTeacherCount) {
  if (Number(knownTeacherCount) > 0) {
    return {
      empty: false,
      reason: 'Terdapat ' + Number(knownTeacherCount) + ' guru berdaftar dalam SenaraiGSGuru.',
    };
  }
  var cleanFolderId = String(folderId || '').trim();
  if (cleanFolderId && !isFolderCompletelyEmpty_(cleanFolderId)) {
    return {
      empty: false,
      reason: 'Folder sesi (' + cleanFolderId + ') tidak kosong (mengandungi folder atau fail guru).',
    };
  }
  try {
    var ss = getSessionSpreadsheet_(sesi);
    var tabsToCheck = ['SenaraiGSGuru', 'RPH', 'JadualGuru', 'PBD'];
    for (var i = 0; i < tabsToCheck.length; i++) {
      var sh = ss.getSheetByName(tabsToCheck[i]);
      if (sh && sh.getLastRow() > 1) {
        return {
          empty: false,
          reason: 'Tab "' + tabsToCheck[i] + '" dalam RPH-' + sesi + ' sudah mempunyai ' + (sh.getLastRow() - 1) + ' rekod.',
        };
      }
    }
  } catch (e) {}
  return { empty: true, reason: '' };
}

function appendRowExplicitSafe_(sheet, rowValues) {
  if (!sheet || !Array.isArray(rowValues) || rowValues.length === 0) return;
  var targetRow = Math.max(sheet.getLastRow(), 0) + 1;
  var maxRows = sheet.getMaxRows();
  if (targetRow > maxRows) {
    sheet.insertRowsAfter(maxRows, targetRow - maxRows);
  }
  sheet.getRange(targetRow, 1, 1, rowValues.length).setValues([rowValues]);
}

function ensureSenaraiGsGuruHeader_(shGsGuru) {
  if (!shGsGuru) return;
  var headers = ['emel_guru', 'id_gsheet_rph', 'id_gdrive_folder_rph', 'id_gcalendar_rph', 'tarikh_tamat_sesi'];
  if (shGsGuru.getLastRow() === 0) {
    shGsGuru.getRange(1, 1, 1, headers.length).setValues([headers]);
    return;
  }
  try {
    if (shGsGuru.getLastColumn() < 5 || !String(shGsGuru.getRange(1, 5).getValue() || '').trim()) {
      shGsGuru.getRange(1, 5).setValue('tarikh_tamat_sesi');
    }
  } catch (e) {}
}

function ensureSenaraiGuruHeader_(shGuru) {
  if (!shGuru) return;
  if (typeof ensureSenaraiGuruTarikhAkhirHeader_ === 'function') {
    ensureSenaraiGuruTarikhAkhirHeader_(shGuru);
    return;
  }
  try {
    if (shGuru.getLastColumn() < 13 || !String(shGuru.getRange(1, 13).getValue() || '').trim()) {
      shGuru.getRange(1, 13).setValue('tarikh_akhir_aktif');
    }
  } catch (e) {}
}

function getSafeOnTimeConfig_(rawCfg) {
  if (typeof sanitizePantauOnTimeConfig_ === 'function') {
    return sanitizePantauOnTimeConfig_(rawCfg);
  }
  var obj = rawCfg && typeof rawCfg === 'object' ? rawCfg : {};
  var kaedah = String(obj.kaedah || 'sebelum_minggu_berikutnya').trim();
  if (
    kaedah !== 'sebelum_minggu_berikutnya' &&
    kaedah !== 'hari_selepas_tarikh_rph' &&
    kaedah !== 'sebelum_minggu_semasa'
  ) {
    kaedah = 'sebelum_minggu_berikutnya';
  }
  var maxDays = kaedah === 'sebelum_minggu_semasa' ? 7 : 14;
  var hari = parseInt(obj.hari_tambahan, 10);
  if (isNaN(hari) || hari < 0) hari = 0;
  if (hari > maxDays) hari = maxDays;
  return { kaedah: kaedah, hari_tambahan: hari };
}

function buildSessionBackupSummary_(sInfo, liveTriggerCount) {
  var info = sInfo && typeof sInfo === 'object' ? sInfo : {};
  var rawFolders = String(info.id_gdrive_folder_sesi_salinan || '').trim();
  var folderCount = 0;
  if (typeof parseBackupFolderIds_ === 'function') {
    folderCount = parseBackupFolderIds_(rawFolders).length;
  } else if (rawFolders) {
    folderCount = rawFolders.split(/[|,\r\n]+/).filter(function (x) {
      return String(x || '').trim().length > 0;
    }).length;
  }

  var rawSandaran = info.tetapan_tambahan && info.tetapan_tambahan.sandaran ? info.tetapan_tambahan.sandaran : {};
  var cfg =
    typeof sanitizeBackupConfig_ === 'function'
      ? sanitizeBackupConfig_(rawSandaran)
      : {
          aktif: rawSandaran.aktif === true,
          mod: String(rawSandaran.mod || 'harian').toLowerCase() === 'mingguan' ? 'mingguan' : 'harian',
          selang_hari: Math.max(1, parseInt(rawSandaran.selang_hari, 10) || 1),
          hari_minggu: String(rawSandaran.hari_minggu || 'FRIDAY').toUpperCase(),
          jam: isNaN(parseInt(rawSandaran.jam, 10)) ? 2 : Math.max(0, Math.min(23, parseInt(rawSandaran.jam, 10))),
        };

  var dayMap = {
    MONDAY: 'Isnin',
    TUESDAY: 'Selasa',
    WEDNESDAY: 'Rabu',
    THURSDAY: 'Khamis',
    FRIDAY: 'Jumaat',
    SATURDAY: 'Sabtu',
    SUNDAY: 'Ahad',
  };
  var jamVal = Math.max(0, Math.min(23, parseInt(cfg.jam, 10) || 0));
  var jamStart = ('0' + jamVal).slice(-2) + ':00';
  var jamEnd = ('0' + ((jamVal + 1) % 24)).slice(-2) + ':00';
  var scheduleLabel = 'Belum dijadualkan';
  if (cfg.aktif) {
    if (cfg.mod === 'mingguan') {
      scheduleLabel = 'Setiap ' + (dayMap[cfg.hari_minggu] || 'Jumaat') + ' (' + jamStart + ' – ' + jamEnd + ')';
    } else {
      scheduleLabel =
        (cfg.selang_hari <= 1 ? 'Setiap hari' : 'Setiap ' + cfg.selang_hari + ' hari') +
        ' (' +
        jamStart +
        ' – ' +
        jamEnd +
        ')';
    }
  }

  var trigCount = liveTriggerCount === null || liveTriggerCount === undefined ? null : Math.max(0, Number(liveTriggerCount) || 0);
  var isActive = trigCount === null ? !!cfg.aktif : !!(cfg.aktif && trigCount > 0);

  return {
    folderCount: folderCount,
    aktif: isActive,
    configAktif: !!cfg.aktif,
    triggerCount: trigCount === null ? (cfg.aktif ? 1 : 0) : trigCount,
    scheduleLabel: scheduleLabel,
  };
}

function getSesiListAsOwner_() {
  var sysInfo = getSystemInfo(true);
  var reg = sysInfo.peta_sesi || {};
  var sesiList = sysInfo.senarai_sesi || [];
  var items = [];

  var backupTrigCountBySesi = {};
  try {
    var bkTrigMap = typeof readBackupTriggerMap_ === 'function' ? readBackupTriggerMap_() : {};
    var bkHandlerName =
      typeof BACKUP_TRIGGER_HANDLER === 'string' ? BACKUP_TRIGGER_HANDLER : 'handleScheduledSessionBackupTrigger';
    var projTrigs = ScriptApp.getProjectTriggers();
    for (var ti = 0; ti < projTrigs.length; ti++) {
      var trItem = projTrigs[ti];
      if (trItem.getHandlerFunction() !== bkHandlerName) continue;
      var trUid = String(trItem.getUniqueId() || '');
      var trSesi = String(bkTrigMap[trUid] || '').trim();
      if (trSesi) {
        backupTrigCountBySesi[trSesi] = (backupTrigCountBySesi[trSesi] || 0) + 1;
      }
    }
  } catch (trigErr) {
    backupTrigCountBySesi = null;
  }

  sesiList.forEach(function (sesiKey) {
    var entry = reg[sesiKey] || {};
    var sInfo = {};
    try {
      sInfo = getSessionInfo(sesiKey, true) || {};
    } catch (e) {
      sInfo = {
        tahun_persekolahan: sesiKey,
        status_sesi: 'aktif',
        hari_cuti_minggu: '',
        tarikh_mula_persekolahan: '',
        tarikh_akhir_persekolahan: '',
        id_gsheet_sesi_rph: entry.s || '',
        id_gdrive_folder_sesi_rph: entry.f || '',
        id_gdrive_folder_sesi_salinan: '',
        id_gcalendar_rph: '',
      };
    }

    var gsMap = getSessionGsGuruMap_(sesiKey, true) || {};
    var teacherCount = Object.keys(gsMap).length;
    var folderId = sInfo.id_gdrive_folder_sesi_rph || entry.f || '';
    var emptyCheck = checkSessionEmptyForModify_(sesiKey, folderId, teacherCount);
    var liveTrigCount = backupTrigCountBySesi === null ? null : (backupTrigCountBySesi[sesiKey] || 0);

    items.push({
      sesi: sesiKey,
      isDefault: sesiKey === sysInfo.sesi_semasa,
      tahun_persekolahan: sInfo.tahun_persekolahan || sesiKey,
      status_sesi: sInfo.status_sesi || 'aktif',
      hari_cuti_minggu: sInfo.hari_cuti_minggu || '',
      tarikh_mula_persekolahan: sInfo.tarikh_mula_persekolahan || '',
      tarikh_akhir_persekolahan: sInfo.tarikh_akhir_persekolahan || '',
      id_gsheet_sesi_rph: sInfo.id_gsheet_sesi_rph || entry.s || '',
      id_gdrive_folder_sesi_rph: folderId,
      id_gdrive_folder_sesi_salinan: sInfo.id_gdrive_folder_sesi_salinan || '',
      id_gcalendar_rph: sInfo.id_gcalendar_rph || '',
      sandaran_summary: buildSessionBackupSummary_(sInfo, liveTrigCount),
      ketepatan_masa_rph: getSafeOnTimeConfig_(
        sInfo && sInfo.tetapan_tambahan ? sInfo.tetapan_tambahan.ketepatan_masa_rph : null,
      ),
      waktu_pdp: (sInfo && sInfo.tetapan_tambahan && Array.isArray(sInfo.tetapan_tambahan.waktu_pdp))
        ? sInfo.tetapan_tambahan.waktu_pdp
        : [],
      teacherInfraCount: teacherCount,
      canRenameOrDelete: emptyCheck.empty,
      blockReason: emptyCheck.reason,
    });
  });

  return {
    sesiSemasa: sysInfo.sesi_semasa || '',
    senaraiSesi: sesiList,
    sessions: items,
  };
}

function validateSessionNameFormat_(name) {
  var clean = String(name || '').trim();
  if (!/^[A-Za-z0-9_-]{2,20}$/.test(clean)) {
    throw new Error('Nama sesi mestilah 2 hingga 20 aksara (huruf, nombor, "-" atau "_" sahaja, tanpa ruang/simbol "|").');
  }
  return clean;
}

function parseYmdToDate_(ymdStr) {
  var parts = String(ymdStr || '').trim().split('-');
  if (parts.length !== 3) return null;
  var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0, 0);
  return isNaN(d.getTime()) ? null : d;
}

function createSessionAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');

  var createdFolder = null;
  var createdSheetFile = null;

  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var sesi = validateSessionNameFormat_(p.tahun_persekolahan || p.sesi);
    var hariCuti = String(p.hari_cuti_minggu || '').trim();
    var mulaStr = String(p.tarikh_mula_persekolahan || '').trim();
    var akhirStr = String(p.tarikh_akhir_persekolahan || '').trim();

    if (!hariCuti || !mulaStr || !akhirStr) {
      throw new Error('Sila lengkapkan hari cuti minggu, tarikh mula, dan tarikh akhir persekolahan.');
    }
    var mulaDate = parseYmdToDate_(mulaStr);
    var akhirDate = parseYmdToDate_(akhirStr);
    if (!mulaDate || !akhirDate || mulaDate > akhirDate) {
      throw new Error('Tarikh mula persekolahan mestilah sebelum atau sama dengan tarikh akhir.');
    }

    var sysInfo = loadSystemInfoFromSheet_();
    var existingLower = (sysInfo.senarai_sesi || []).map(function (s) {
      return String(s).toLowerCase();
    });
    if (existingLower.indexOf(sesi.toLowerCase()) !== -1) {
      throw new Error('Sesi "' + sesi + '" sudah wujud dalam senarai_sesi.');
    }

    var parentFolder = getSystemParentFolder_();
    var targetName = 'RPH-' + sesi;

    // Pastikan tiada fail/folder bernama RPH-<sesi> yang belum terbuang di folder induk
    var existingFolders = parentFolder.getFoldersByName(targetName);
    while (existingFolders.hasNext()) {
      if (!existingFolders.next().isTrashed()) {
        throw new Error('Folder Drive "' + targetName + '" sudah wujud di folder induk.');
      }
    }
    var existingFiles = parentFolder.getFilesByName(targetName);
    while (existingFiles.hasNext()) {
      if (!existingFiles.next().isTrashed()) {
        throw new Error('Fail Sheet "' + targetName + '" sudah wujud di folder induk.');
      }
    }

    // 1. Cipta Folder Sesi
    createdFolder = parentFolder.createFolder(targetName);
    var folderId = createdFolder.getId();

    // 2. Cipta Sheet Sesi dan pindah ke folder induk
    var ss = SpreadsheetApp.create(targetName);
    var sheetId = ss.getId();
    createdSheetFile = DriveApp.getFileById(sheetId);
    createdSheetFile.moveTo(parentFolder);

    // 3. Cipta 8 tab struktur rasmi
    var shTetapan = ss.insertSheet('TetapanSesi');
    shTetapan.getRange(1, 1, 10, 2).setValues([
      ['tahun_persekolahan', sesi],
      ['status_sesi', 'aktif'],
      ['hari_cuti_minggu', hariCuti],
      ['tarikh_mula_persekolahan', mulaDate],
      ['tarikh_akhir_persekolahan', akhirDate],
      ['id_gsheet_sesi_rph', sheetId],
      ['id_gdrive_folder_sesi_rph', folderId],
      ['id_gdrive_folder_sesi_salinan', String(p.id_gdrive_folder_sesi_salinan || '').trim()],
      ['id_gcalendar_rph', String(p.id_gcalendar_rph || '').trim()],
      ['tetapan_tambahan', '{}'],
    ]);

    var shGsGuru = ss.insertSheet('SenaraiGSGuru');
    shGsGuru.getRange(1, 1, 1, 5).setValues([
      ['emel_guru', 'id_gsheet_rph', 'id_gdrive_folder_rph', 'id_gcalendar_rph', 'tarikh_tamat_sesi'],
    ]);

    var shKalendar = ss.insertSheet('KalendarCuti');
    shKalendar.getRange(1, 1, 1, 5).setValues([
      ['kod_minggu', 'hari', 'tarikh', 'keterangan_cuti', 'tarikh_ganti_persekolahan'],
    ]);

    var shJadual = ss.insertSheet('JadualGuru');
    shJadual.appendRow([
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
      'id_set_waktu',
    ]);

    var shRph = ss.insertSheet('RPH');
    shRph.appendRow([
      'id',
      'id_jadual',
      'emel_guru',
      'tarikh',
      'mata_pelajaran',
      'kelas',
      'masa',
      'bahasa',
      'rph',
      'penangguhan',
      'catatan',
      'tarikh_hantar',
      'tarikh_pengesahan',
      'emel_pengesah',
      'pbd',
    ]);

    var shRpt = ss.insertSheet('RPT');
    shRpt.getRange(1, 1, 1, 8).setValues([
      ['id', 'id_mata_pelajaran', 'minggu', 'rpt', 'tarikh_suntingan', 'emel_penyunting', 'status_minggu', 'catatan_panitia'],
    ]);

    var shKelas = ss.insertSheet('KelasMurid');
    shKelas.appendRow(['id', 'nama_kelas', 'nama_guru_kelas', 'murid_murid']);

    var shMurid = ss.insertSheet('Murid');
    shMurid.appendRow(['tarikh_data', 'aktif', 'nama_murid', 'kelas', 'mykad', 'jantina']);

    var shPbd = ss.insertSheet('PBD');
    shPbd.getRange(1, 1, 1, 13).setValues([
      ['id', 'emel_guru', 'tarikh', 'mata_pelajaran', 'kelas', 'standard_prestasi', 'TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6', 'TD'],
    ]);

    var defSheet = ss.getSheetByName('Sheet1');
    if (defSheet) ss.deleteSheet(defSheet);
    SpreadsheetApp.flush();

    // 4. Kemas kini TetapanAsas (senarai_sesi, peta_sesi, sesi_semasa)
    var newList = (sysInfo.senarai_sesi || []).concat([sesi]);
    var reg = sysInfo.peta_sesi || {};
    reg[sesi] = { s: sheetId, f: folderId };
    var nextDefault = sysInfo.sesi_semasa || sesi;
    if (p.setAsDefault === true || !sysInfo.sesi_semasa) {
      nextDefault = sesi;
    }

    var sheetAsas = getTetapanAsasSheet_();
    writeKeyValueSheet_(sheetAsas, {
      senarai_sesi: newList.join('|'),
      sesi_semasa: nextDefault,
      peta_sesi: JSON.stringify(reg),
    });

    // 5. Segarkan cache sistem, sesi & KalendarCuti
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    var freshSys = loadSystemInfoFromSheet_();
    robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    saveSesiRegistryMap_(reg);
    var sesiInfo = loadSessionInfoFromSheet_(sesi);
    robustCacheSet(CACHE_KEY_SESI_INFO_PREFIX + sesi, sesiInfo, CACHE_TTL_SECONDS);
    saveSessionGsGuruMap_(sesi, {});

    ensureKalendarDates(sesi);
    var weeks = generateCalendarWeeks(true, sesi);
    syncKalendarCutiWeekCodes_(sesi, weeks);
    sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, sesi, weeks, CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, sesi, [], CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_CUTI_LIST, sesi, [], CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_CLASS_LIST, sesi, [], CACHE_TTL_SECONDS);

    return {
      message: 'Sesi "' + sesi + '" (RPH-' + sesi + ') berjaya diwujudkan.',
      sesi: sesi,
      id_gsheet_sesi_rph: sheetId,
      id_gdrive_folder_sesi_rph: folderId,
      sesiListData: getSesiListAsOwner_(),
    };
  } catch (err) {
    // Rollback Drive artifacts if created before error
    try {
      if (createdSheetFile) createdSheetFile.setTrashed(true);
    } catch (e1) {}
    try {
      if (createdFolder) createdFolder.setTrashed(true);
    } catch (e2) {}
    throw err;
  } finally {
    lock.releaseLock();
  }
}

function updateSessionAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var sesi = resolveValidSesi_(p.sesi || p.tahun_persekolahan);
    var hariCuti = String(p.hari_cuti_minggu || '').trim();
    var mulaStr = String(p.tarikh_mula_persekolahan || '').trim();
    var akhirStr = String(p.tarikh_akhir_persekolahan || '').trim();
    var statusSesi = String(p.status_sesi || 'aktif').trim().toLowerCase() === 'arkib' ? 'arkib' : 'aktif';

    if (!hariCuti || !mulaStr || !akhirStr) {
      throw new Error('Hari cuti minggu, tarikh mula, dan tarikh akhir wajib diisi.');
    }
    var mulaDate = parseYmdToDate_(mulaStr);
    var akhirDate = parseYmdToDate_(akhirStr);
    if (!mulaDate || !akhirDate || mulaDate > akhirDate) {
      throw new Error('Tarikh mula mestilah sebelum atau sama dengan tarikh akhir.');
    }

    var ss = getSessionSpreadsheet_(sesi);
    var sheetTetapan = ss.getSheetByName('TetapanSesi');
    if (!sheetTetapan) throw new Error('TetapanSesi tidak ditemui.');

    var currentKv = readKeyValueSheet_(sheetTetapan).map;
    var oldStatusSesi = String(currentKv.status_sesi || 'aktif').trim().toLowerCase();
    var oldMulaYmd = kalendarDateCellToYmd_(currentKv.tarikh_mula_persekolahan);
    var oldAkhirYmd = kalendarDateCellToYmd_(currentKv.tarikh_akhir_persekolahan);
    var normalizeWeekendSig_ = function (raw) {
      return String(raw || '')
        .split(',')
        .map(function (s) { return s.trim().toLowerCase(); })
        .filter(Boolean)
        .sort()
        .join(',');
    };
    var calendarChanged =
      oldMulaYmd !== formatDateYMD(mulaDate) ||
      oldAkhirYmd !== formatDateYMD(akhirDate) ||
      normalizeWeekendSig_(currentKv.hari_cuti_minggu) !== normalizeWeekendSig_(hariCuti);

    var updates = {
      status_sesi: statusSesi,
      hari_cuti_minggu: hariCuti,
      tarikh_mula_persekolahan: mulaDate,
      tarikh_akhir_persekolahan: akhirDate,
      id_gcalendar_rph: String(p.id_gcalendar_rph || '').trim(),
    };
    if (p.id_gdrive_folder_sesi_salinan !== undefined) {
      updates.id_gdrive_folder_sesi_salinan = String(p.id_gdrive_folder_sesi_salinan || '').trim();
    }

    var onTimeChanged = false;
    var extraObj = {};
    var hasExtraUpdates = false;
    var rawExtra = String(currentKv.tetapan_tambahan || '').trim();
    if (rawExtra && rawExtra.charAt(0) === '{') {
      try {
        var parsedExtra = JSON.parse(rawExtra);
        if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
          extraObj = parsedExtra;
        }
      } catch (parseErr) {}
    }

    if (p.ketepatan_masa_rph && typeof p.ketepatan_masa_rph === 'object') {
      var cleanCfg = getSafeOnTimeConfig_(p.ketepatan_masa_rph);
      var prevCfg = getSafeOnTimeConfig_(extraObj.ketepatan_masa_rph);
      onTimeChanged = prevCfg.kaedah !== cleanCfg.kaedah || prevCfg.hari_tambahan !== cleanCfg.hari_tambahan;
      extraObj.ketepatan_masa_rph = cleanCfg;
      hasExtraUpdates = true;
    }

    if (statusSesi === 'arkib') {
      if (typeof syncSessionBackupTriggerAsOwner_ === 'function') {
        try {
          syncSessionBackupTriggerAsOwner_(sesi, extraObj.sandaran || {}, { disableOnly: true });
        } catch (bkErr) {}
      }
      if (extraObj.sandaran && typeof extraObj.sandaran === 'object' && extraObj.sandaran.aktif) {
        extraObj.sandaran.aktif = false;
        extraObj.sandaran.id_trigger = '';
        hasExtraUpdates = true;
      }
    }

    if (hasExtraUpdates) {
      updates.tetapan_tambahan = JSON.stringify(extraObj);
    }

    writeKeyValueSheet_(sheetTetapan, updates);

    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    var freshSesiInfo = loadSessionInfoFromSheet_(sesi);
    robustCacheSet(CACHE_KEY_SESI_INFO_PREFIX + sesi, freshSesiInfo, CACHE_TTL_SECONDS);

    var kalRes = ensureKalendarDates(sesi) || { totalDays: 0, droppedHolidays: [] };
    var weeks = generateCalendarWeeks(true, sesi);
    syncKalendarCutiWeekCodes_(sesi, weeks);
    sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, sesi, weeks, CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, sesi, loadReplacementDaysFromSheet(sesi), CACHE_TTL_SECONDS);
    var freshCutiList = typeof getCutiListAsOwner_ === 'function' ? getCutiListAsOwner_(sesi) : [];
    sessionCacheSet_(CACHE_KEY_CUTI_LIST, sesi, freshCutiList, CACHE_TTL_SECONDS);

    if ((onTimeChanged || calendarChanged || oldStatusSesi !== statusSesi) && typeof invalidatePantauSessionCaches_ === 'function') {
      invalidatePantauSessionCaches_(sesi);
    }

    return {
      message: 'Tetapan sesi "' + sesi + '" berjaya dikemaskini.',
      sesiInfo: freshSesiInfo,
      sesiListData: getSesiListAsOwner_(),
      calendarChanged: calendarChanged,
      droppedHolidays: kalRes.droppedHolidays || [],
      droppedHolidayCount: (kalRes.droppedHolidays || []).length,
    };
  } finally {
    lock.releaseLock();
  }
}

function setSesiSemasaAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var targetSesi = String(p.sesi || '').trim();
    var sysInfo = loadSystemInfoFromSheet_();
    if (!targetSesi || (sysInfo.senarai_sesi || []).indexOf(targetSesi) === -1) {
      throw new Error('Sesi "' + targetSesi + '" tiada dalam senarai_sesi.');
    }
    var oldDefault = sysInfo.sesi_semasa;

    var sheetAsas = getTetapanAsasSheet_();
    writeKeyValueSheet_(sheetAsas, { sesi_semasa: targetSesi });

    // Bersihkan L2 ScriptProperties berat bagi sesi lama untuk jimat kuota 500KB
    if (oldDefault && oldDefault !== targetSesi) {
      var props = PropertiesService.getScriptProperties();
      [CACHE_KEY_CALENDAR_WEEKS, CACHE_KEY_REPLACEMENT_DAYS, CACHE_KEY_CLASS_LIST, CACHE_KEY_CUTI_LIST].forEach(
        function (baseKey) {
          try {
            props.deleteProperty('CACHE_' + getSessionCacheKey_(baseKey, oldDefault));
          } catch (e) {}
        },
      );
    }

    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    var freshSys = loadSystemInfoFromSheet_();
    robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    refreshAllCaches(targetSesi);

    return {
      message: 'Sesi semasa rasmi ditetapkan kepada "' + targetSesi + '".',
      sesiSemasa: targetSesi,
      sesiListData: getSesiListAsOwner_(),
    };
  } finally {
    lock.releaseLock();
  }
}

function purgeSessionCachesAndProps_(sesi) {
  sessionCacheInvalidate_(CACHE_KEY_CALENDAR_WEEKS, sesi);
  sessionCacheInvalidate_(CACHE_KEY_REPLACEMENT_DAYS, sesi);
  sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, sesi);
  sessionCacheInvalidate_(CACHE_KEY_CUTI_LIST, sesi);
  robustCacheInvalidate(CACHE_KEY_SESI_INFO_PREFIX + sesi);
  clearSessionGsGuruMap_(sesi);
  try {
    CacheService.getScriptCache().remove(getSessionCacheKey_('jadual_dropdown_options', sesi));
  } catch (e) {}
}

function renameSessionAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var oldSesi = String(p.oldSesi || '').trim();
    var newSesi = validateSessionNameFormat_(p.newSesi);
    if (!oldSesi) throw new Error('Nama sesi asal tidak sah.');
    if (oldSesi === newSesi) throw new Error('Nama sesi baharu sama dengan nama asal.');

    var sysInfo = loadSystemInfoFromSheet_();
    var list = sysInfo.senarai_sesi || [];
    if (list.indexOf(oldSesi) === -1) throw new Error('Sesi "' + oldSesi + '" tidak dijumpai.');
    var duplicate = list.some(function (item) {
      return item.toLowerCase() === newSesi.toLowerCase() && item !== oldSesi;
    });
    if (duplicate) throw new Error('Nama sesi "' + newSesi + '" sudah digunakan.');

    var reg = sysInfo.peta_sesi || {};
    var entry = reg[oldSesi] || {};
    var check = checkSessionEmptyForModify_(oldSesi, entry.f);
    if (!check.empty) {
      throw new Error('Tidak boleh ubah nama sesi "' + oldSesi + '": ' + check.reason);
    }

    var newTitle = 'RPH-' + newSesi;
    if (entry.f) {
      DriveApp.getFolderById(entry.f).setName(newTitle);
    }
    if (entry.s) {
      var ss = SpreadsheetApp.openById(entry.s);
      ss.rename(newTitle);
      var shTetapan = ss.getSheetByName('TetapanSesi');
      if (shTetapan) writeKeyValueSheet_(shTetapan, { tahun_persekolahan: newSesi });
    }

    var updatedList = list.map(function (s) {
      return s === oldSesi ? newSesi : s;
    });
    delete reg[oldSesi];
    reg[newSesi] = entry;
    var updatedDefault = sysInfo.sesi_semasa === oldSesi ? newSesi : sysInfo.sesi_semasa;

    writeKeyValueSheet_(getTetapanAsasSheet_(), {
      senarai_sesi: updatedList.join('|'),
      sesi_semasa: updatedDefault,
      peta_sesi: JSON.stringify(reg),
    });

    purgeSessionCachesAndProps_(oldSesi);
    if (typeof handleSessionRenamedForBackup_ === 'function') {
      handleSessionRenamedForBackup_(oldSesi, newSesi);
    }
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    var freshSys = loadSystemInfoFromSheet_();
    robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    saveSesiRegistryMap_(reg);
    refreshAllCaches(newSesi);

    return {
      message: 'Sesi "' + oldSesi + '" berjaya ditukar nama kepada "' + newSesi + '".',
      newSesi: newSesi,
      sesiListData: getSesiListAsOwner_(),
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteSessionAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var sesi = String(p.sesi || '').trim();
    var sysInfo = loadSystemInfoFromSheet_();
    var list = sysInfo.senarai_sesi || [];
    if (list.indexOf(sesi) === -1) throw new Error('Sesi "' + sesi + '" tidak dijumpai.');
    if (list.length <= 1) {
      throw new Error('Tidak boleh memadam satu-satunya sesi yang tinggal dalam sistem.');
    }

    var reg = sysInfo.peta_sesi || {};
    var entry = reg[sesi] || {};
    var check = checkSessionEmptyForModify_(sesi, entry.f);
    if (!check.empty) {
      throw new Error('Tidak boleh memadam sesi "' + sesi + '": ' + check.reason);
    }

    if (entry.s) {
      try {
        DriveApp.getFileById(entry.s).setTrashed(true);
      } catch (e1) {}
    }
    if (entry.f) {
      try {
        DriveApp.getFolderById(entry.f).setTrashed(true);
      } catch (e2) {}
    }

    var updatedList = list.filter(function (s) {
      return s !== sesi;
    });
    delete reg[sesi];
    var updatedDefault = sysInfo.sesi_semasa === sesi ? updatedList[updatedList.length - 1] : sysInfo.sesi_semasa;

    writeKeyValueSheet_(getTetapanAsasSheet_(), {
      senarai_sesi: updatedList.join('|'),
      sesi_semasa: updatedDefault,
      peta_sesi: JSON.stringify(reg),
    });

    purgeSessionCachesAndProps_(sesi);
    if (typeof handleSessionDeletedForBackup_ === 'function') {
      handleSessionDeletedForBackup_(sesi);
    }
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    var freshSys = loadSystemInfoFromSheet_();
    robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    saveSesiRegistryMap_(reg);
    refreshAllCaches(updatedDefault);

    return {
      message: 'Sesi "' + sesi + '" dipadam (dipindahkan ke Trash).',
      sesiListData: getSesiListAsOwner_(),
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Imbas folder sesi (id_gdrive_folder_sesi_rph) untuk mengesan folder & Sheet Persendirian guru,
 * kemas kini Tabsheet 'SenaraiGSGuru', dan simpan peta ke Properties/Cache.
 */
function scanAndSyncSenaraiGSGuruAsOwner_(sesi) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var ssSesi = getSessionSpreadsheet_(targetSesi);
    var sesiInfo = loadSessionInfoFromSheet_(targetSesi);
    var sessionFolderId = String(sesiInfo.id_gdrive_folder_sesi_rph || '').trim();
    if (!sessionFolderId) {
      throw new Error('ID folder sesi (id_gdrive_folder_sesi_rph) tidak ditemui untuk RPH-' + targetSesi);
    }

    var sessionFolder = DriveApp.getFolderById(sessionFolderId);
    var ssSys = getSystemSpreadsheet_();
    var shGuru = ssSys.getSheetByName('SenaraiGuru');
    var knownEmails = {};
    if (shGuru && shGuru.getLastRow() > 1) {
      shGuru
        .getRange(2, 1, shGuru.getLastRow() - 1, 1)
        .getValues()
        .forEach(function (r) {
          var em = String(r[0] || '').trim().toLowerCase();
          if (em) knownEmails[em] = true;
        });
    }

    var shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
    if (!shGsGuru) {
      shGsGuru = ssSesi.insertSheet('SenaraiGSGuru');
    }
    ensureSenaraiGsGuruHeader_(shGsGuru);

    // Kekalkan nilai sedia ada terutamanya id_gcalendar_rph (Lajur D) dan tarikh_tamat_sesi (Lajur E)
    var existingMap = {};
    if (shGsGuru.getLastRow() > 1) {
      var readCols = Math.min(Math.max(shGsGuru.getLastColumn(), 4), 5);
      shGsGuru
        .getRange(2, 1, shGsGuru.getLastRow() - 1, readCols)
        .getValues()
        .forEach(function (r) {
          var em = String(r[0] || '').trim().toLowerCase();
          if (em) {
            existingMap[em] = {
              s: String(r[1] || '').trim(),
              f: String(r[2] || '').trim(),
              c: String(r[3] || '').trim(),
              t: readCols >= 5 && typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[4]) : '',
            };
          }
        });
    }

    var warnings = [];
    var newMap = {};
    var matchedCount = 0;
    var missingSheetCount = 0;
    var totalFolders = 0;

    var subfolders = sessionFolder.getFolders();
    while (subfolders.hasNext()) {
      var sub = subfolders.next();
      if (sub.isTrashed && sub.isTrashed()) continue;
      totalFolders++;

      var folderNameLower = String(sub.getName() || '').trim().toLowerCase();
      if (!folderNameLower || folderNameLower.indexOf('@') === -1) {
        warnings.push('Folder diabaikan (nama bukan emel): "' + sub.getName() + '"');
        continue;
      }
      if (!knownEmails[folderNameLower]) {
        warnings.push('Folder "' + folderNameLower + '" tiada dalam SenaraiGuru sistem.');
      }
      if (newMap[folderNameLower]) {
        warnings.push('Folder pendua dikesan untuk "' + folderNameLower + '" — menggunakan folder pertama.');
        continue;
      }

      var fId = sub.getId();
      var prev = existingMap[folderNameLower] || {};
      var sheetCandidates = [];
      var filesIter = sub.getFilesByType(MimeType.GOOGLE_SHEETS);
      while (filesIter.hasNext()) {
        var f = filesIter.next();
        if (!f.isTrashed || !f.isTrashed()) {
          sheetCandidates.push({ id: f.getId(), name: String(f.getName() || '') });
        }
      }

      var detectedSheetId = '';
      // (a) ID sedia ada jika masih wujud dalam folder
      if (prev.s) {
        for (var i = 0; i < sheetCandidates.length; i++) {
          if (sheetCandidates[i].id === prev.s) {
            detectedSheetId = prev.s;
            break;
          }
        }
      }
      // (b) Nama fail bermula dengan emel guru (konvensyen '<emel>,<nama>')
      if (!detectedSheetId) {
        for (var j = 0; j < sheetCandidates.length; j++) {
          if (sheetCandidates[j].name.toLowerCase().indexOf(folderNameLower) === 0) {
            detectedSheetId = sheetCandidates[j].id;
            break;
          }
        }
      }
      // (c) Satu-satunya fail Google Sheet dalam folder
      if (!detectedSheetId && sheetCandidates.length === 1) {
        detectedSheetId = sheetCandidates[0].id;
      }
      // (d) Jika masih kabur (>1 fail), semak tab JadualGuru & RPH
      if (!detectedSheetId && sheetCandidates.length > 1) {
        for (var k = 0; k < sheetCandidates.length; k++) {
          try {
            var candidateSs = SpreadsheetApp.openById(sheetCandidates[k].id);
            if (candidateSs.getSheetByName('JadualGuru') && candidateSs.getSheetByName('RPH')) {
              detectedSheetId = sheetCandidates[k].id;
              break;
            }
          } catch (openErr) {}
        }
      }

      if (detectedSheetId) {
        matchedCount++;
      } else {
        missingSheetCount++;
        warnings.push('Tiada Sheet RPH peribadi ditemui dalam folder "' + folderNameLower + '".');
      }

      newMap[folderNameLower] = {
        s: detectedSheetId,
        f: fId,
        c: prev.c || '',
        t: prev.t || '',
      };
    }

    // Tulis semula rekod yang ditemui dari imbasan bersama Lajur E tarikh_tamat_sesi
    var sortedEmails = Object.keys(newMap).sort();
    var rowsToWrite = sortedEmails.map(function (em) {
      return [em, newMap[em].s, newMap[em].f, newMap[em].c, newMap[em].t];
    });

    var existingLastRow = shGsGuru.getLastRow();
    if (rowsToWrite.length > 0) {
      shGsGuru.getRange(2, 1, rowsToWrite.length, 5).setValues(rowsToWrite);
    }
    var targetLastRow = 1 + rowsToWrite.length;
    if (existingLastRow > targetLastRow) {
      shGsGuru.deleteRows(targetLastRow + 1, existingLastRow - targetLastRow);
    }
    SpreadsheetApp.flush();

    saveSessionGsGuruMap_(targetSesi, newMap);

    return {
      sesi: targetSesi,
      totalFoldersScanned: totalFolders,
      totalTeachersRecorded: sortedEmails.length,
      matchedWithSheet: matchedCount,
      missingSheetCount: missingSheetCount,
      warnings: warnings,
      message:
        'Imbasan SenaraiGSGuru (' +
        targetSesi +
        ') selesai: ' +
        sortedEmails.length +
        ' guru direkodkan (' +
        matchedCount +
        ' dengan Sheet RPH).',
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Imbas folder induk Google Drive bagi Sheet Sistem ('nizom RPH') untuk mengesan semua
 * Sheet Sesi ('RPH-<sesi>'), folder Sesi ('RPH-<sesi>/'), serta folder/fail teras
 * ('Templat Gabungan RPH', 'PerkaraRPH', 'FotoGuru', 'logo_sekolah*'), lalu memulihkan
 * 'peta_sesi', 'senarai_sesi', dan 'sesi_semasa' dalam TetapanAsas + ScriptProperties/Cache.
 */
function scanAndRepairPetaSesiAsOwner_(options) {
  var opts = options && typeof options === 'object' ? options : {};
  var lock = LockService.getScriptLock();
  var gotLock = false;
  try {
    gotLock = lock.tryLock(5000);
  } catch (lockErr) {}

  try {
    var ssSys = getSystemSpreadsheet_();
    var sheetTetapan = ssSys.getSheetByName('TetapanAsas');
    if (!sheetTetapan) {
      throw new Error('Tabsheet TetapanAsas tidak dijumpai dalam Sheet Sistem.');
    }

    var parents = DriveApp.getFileById(ssSys.getId()).getParents();
    if (!parents.hasNext()) {
      throw new Error('Sheet Sistem "' + ssSys.getName() + '" tidak mempunyai folder induk Google Drive.');
    }
    var parentFolder = parents.next();
    var kv = readKeyValueSheet_(sheetTetapan).map;

    var isValidFile = function (id, requiredMime) {
      var cleanId = String(id || '').trim();
      if (!cleanId) return false;
      try {
        var f = DriveApp.getFileById(cleanId);
        if (f.isTrashed && f.isTrashed()) return false;
        if (requiredMime && f.getMimeType() !== requiredMime) return false;
        return true;
      } catch (e) {
        return false;
      }
    };

    var isValidFolder = function (id) {
      var cleanId = String(id || '').trim();
      if (!cleanId) return false;
      try {
        var fld = DriveApp.getFolderById(cleanId);
        if (fld.isTrashed && fld.isTrashed()) return false;
        return true;
      } catch (e) {
        return false;
      }
    };

    // 1. Imbas semua fail dalam folder induk Sheet Sistem
    var scannedSheets = {};
    var scannedSheetsLower = {};
    var scannedTemplateId = '';
    var scannedTemplateExact = false;
    var scannedLogoId = '';
    var scannedLogoExact = false;

    var filesIter = parentFolder.getFiles();
    while (filesIter.hasNext()) {
      var file = filesIter.next();
      if (file.isTrashed && file.isTrashed()) continue;
      var fName = String(file.getName() || '').trim();
      var fNameLower = fName.toLowerCase();
      var mime = '';
      try {
        mime = file.getMimeType();
      } catch (mErr) {}

      if (mime === MimeType.GOOGLE_SHEETS) {
        var mSheet = fName.match(/^RPH-(.+)$/i);
        if (mSheet) {
          var sKey = String(mSheet[1] || '').trim();
          if (sKey) {
            if (!scannedSheets[sKey]) scannedSheets[sKey] = file.getId();
            if (!scannedSheetsLower[sKey.toLowerCase()]) {
              scannedSheetsLower[sKey.toLowerCase()] = { key: sKey, id: file.getId() };
            }
          }
        }
      } else if (mime === MimeType.GOOGLE_DOCS) {
        if (fNameLower === 'templat gabungan rph') {
          scannedTemplateId = file.getId();
          scannedTemplateExact = true;
        } else if (!scannedTemplateExact && fNameLower.indexOf('templat') !== -1 && fNameLower.indexOf('rph') !== -1) {
          scannedTemplateId = file.getId();
        }
      } else if (mime.indexOf('image/') === 0 || /\.(png|jpe?g|webp|svg)$/i.test(fNameLower)) {
        if (fNameLower.indexOf('logo_sekolah') === 0) {
          scannedLogoId = file.getId();
          scannedLogoExact = true;
        } else if (!scannedLogoExact && fNameLower.indexOf('logo') !== -1) {
          scannedLogoId = file.getId();
        }
      }
    }

    // 2. Imbas semua subfolder dalam folder induk Sheet Sistem
    var scannedFolders = {};
    var scannedFoldersLower = {};
    var scannedPerkaraFolderId = '';
    var scannedFotoFolderId = '';

    var foldersIter = parentFolder.getFolders();
    while (foldersIter.hasNext()) {
      var sub = foldersIter.next();
      if (sub.isTrashed && sub.isTrashed()) continue;
      var dName = String(sub.getName() || '').trim();
      var dNameLower = dName.toLowerCase();

      var mFld = dName.match(/^RPH-(.+)$/i);
      if (mFld) {
        var fSesi = String(mFld[1] || '').trim();
        if (fSesi) {
          if (!scannedFolders[fSesi]) scannedFolders[fSesi] = sub.getId();
          if (!scannedFoldersLower[fSesi.toLowerCase()]) {
            scannedFoldersLower[fSesi.toLowerCase()] = { key: fSesi, id: sub.getId() };
          }
        }
      } else if (dNameLower === 'perkararph') {
        scannedPerkaraFolderId = sub.getId();
      } else if (dNameLower === 'fotoguru') {
        scannedFotoFolderId = sub.getId();
      }
    }

    // 3. Gabungkan peta_sesi & senarai_sesi sedia ada dengan hasil imbasan
    var existingReg = {};
    if (kv.peta_sesi) {
      try {
        var parsed = typeof kv.peta_sesi === 'string' ? JSON.parse(kv.peta_sesi) : kv.peta_sesi;
        if (parsed && typeof parsed === 'object') existingReg = parsed;
      } catch (parseErr) {}
    }

    var orderedKeys = [];
    var seenLower = {};
    var pushUniqueKey = function (k) {
      var clean = String(k || '').trim();
      if (!clean) return;
      var low = clean.toLowerCase();
      if (seenLower[low]) return;
      seenLower[low] = clean;
      orderedKeys.push(clean);
    };

    parseSenaraiSesi_(kv.senarai_sesi).forEach(pushUniqueKey);
    Object.keys(existingReg).forEach(pushUniqueKey);

    var discoveredNewKeys = [];
    Object.keys(scannedSheets).forEach(function (k) {
      if (!seenLower[k.toLowerCase()]) discoveredNewKeys.push(k);
    });
    Object.keys(scannedFolders).forEach(function (k) {
      if (!seenLower[k.toLowerCase()] && discoveredNewKeys.indexOf(k) === -1) discoveredNewKeys.push(k);
    });
    discoveredNewKeys.sort();
    discoveredNewKeys.forEach(pushUniqueKey);

    var repairedReg = {};
    var repairedSessions = [];
    var missingSheets = [];
    var missingFolders = [];

    orderedKeys.forEach(function (sKey) {
      var existingEntry = existingReg[sKey] || {};
      var curS = String(existingEntry.s || '').trim();
      var curF = String(existingEntry.f || '').trim();
      var lowKey = sKey.toLowerCase();

      var validS = isValidFile(curS, MimeType.GOOGLE_SHEETS) ? curS : '';
      if (!validS) {
        validS = scannedSheets[sKey] || (scannedSheetsLower[lowKey] ? scannedSheetsLower[lowKey].id : '');
      }

      var validF = isValidFolder(curF) ? curF : '';
      if (!validF) {
        validF = scannedFolders[sKey] || (scannedFoldersLower[lowKey] ? scannedFoldersLower[lowKey].id : '');
      }

      if (validS || validF) {
        repairedReg[sKey] = { s: validS, f: validF };
        if (validS !== curS || validF !== curF) {
          repairedSessions.push(sKey);
        }
      }
      if (!validS) missingSheets.push(sKey);
      if (!validF) missingFolders.push(sKey);
    });

    // Pastikan senarai_sesi mengandungi semua sesi yang mempunyai aset atau telah didaftarkan
    var repairedSesiList = orderedKeys.filter(function (k) {
      return !!repairedReg[k] || parseSenaraiSesi_(kv.senarai_sesi).indexOf(k) !== -1;
    });

    var currentSemasa = String(kv.sesi_semasa || '').trim();
    var validSemasa = currentSemasa && repairedReg[currentSemasa] && repairedReg[currentSemasa].s ? currentSemasa : '';
    if (!validSemasa) {
      for (var rIdx = repairedSesiList.length - 1; rIdx >= 0; rIdx--) {
        var cand = repairedSesiList[rIdx];
        if (repairedReg[cand] && repairedReg[cand].s) {
          validSemasa = cand;
          break;
        }
      }
      if (!validSemasa && repairedSesiList.length > 0) {
        validSemasa = repairedSesiList[repairedSesiList.length - 1];
      }
    }

    var updates = {
      senarai_sesi: repairedSesiList.join('|'),
      sesi_semasa: validSemasa,
      peta_sesi: JSON.stringify(repairedReg),
    };

    var repairedGlobalKeys = [];
    if (!isValidFile(kv.id_gdoc_templat_rph, MimeType.GOOGLE_DOCS) && scannedTemplateId) {
      updates.id_gdoc_templat_rph = scannedTemplateId;
      repairedGlobalKeys.push('id_gdoc_templat_rph');
    }
    if (!isValidFolder(kv.id_folder_perkara_rph) && scannedPerkaraFolderId) {
      updates.id_folder_perkara_rph = scannedPerkaraFolderId;
      repairedGlobalKeys.push('id_folder_perkara_rph');
    }
    if (!isValidFolder(kv.id_folder_foto_guru) && scannedFotoFolderId) {
      updates.id_folder_foto_guru = scannedFotoFolderId;
      repairedGlobalKeys.push('id_folder_foto_guru');
    }
    if (!isValidFile(kv.id_logo_sekolah, null) && scannedLogoId) {
      updates.id_logo_sekolah = scannedLogoId;
      repairedGlobalKeys.push('id_logo_sekolah');
    }

    writeKeyValueSheet_(sheetTetapan, updates);

    // 4. Selaraskan TetapanSesi bagi setiap Sheet Sesi yang dijumpai (jika belum lengkap)
    if (!opts.skipTetapanSesiSync) {
      Object.keys(repairedReg).forEach(function (sKey) {
        var entry = repairedReg[sKey];
        if (!entry || !entry.s) return;
        try {
          var ssSesi = SpreadsheetApp.openById(entry.s);
          var shTetapanSesi = ssSesi.getSheetByName('TetapanSesi');
          if (!shTetapanSesi) return;
          var sKv = readKeyValueSheet_(shTetapanSesi).map;
          var sUpdates = {};
          if (!String(sKv.tahun_persekolahan || '').trim()) {
            sUpdates.tahun_persekolahan = sKey;
          }
          if (String(sKv.id_gsheet_sesi_rph || '').trim() !== entry.s) {
            sUpdates.id_gsheet_sesi_rph = entry.s;
          }
          if (entry.f && String(sKv.id_gdrive_folder_sesi_rph || '').trim() !== entry.f) {
            sUpdates.id_gdrive_folder_sesi_rph = entry.f;
          }
          if (!String(sKv.tetapan_tambahan || '').trim()) {
            sUpdates.tetapan_tambahan = '{}';
          }
          if (Object.keys(sUpdates).length > 0) {
            writeKeyValueSheet_(shTetapanSesi, sUpdates);
          }
        } catch (syncSesiErr) {
          Logger.log('WARNING: Gagal selaras TetapanSesi RPH-' + sKey + ': ' + syncSesiErr.toString());
        }
      });
    }

    // 5. Kemas kini Properties & ScriptCache sistem
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    saveSesiRegistryMap_(repairedReg);
    var freshSys = loadSystemInfoFromSheet_();
    robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);

    return {
      parentFolderName: parentFolder.getName(),
      parentFolderId: parentFolder.getId(),
      peta_sesi: repairedReg,
      senarai_sesi: repairedSesiList,
      sesi_semasa: validSemasa,
      repairedSessions: repairedSessions,
      missingSheets: missingSheets,
      missingFolders: missingFolders,
      repairedGlobalKeys: repairedGlobalKeys,
      message:
        'Imbasan & pemulihan struktur sistem selesai (' +
        Object.keys(repairedReg).length +
        ' sesi dipetakan: ' +
        (repairedSesiList.join(', ') || '-') +
        ').',
    };
  } finally {
    if (gotLock) {
      try {
        lock.releaseLock();
      } catch (e) {}
    }
  }
}

// ==========================================
// PENGURUSAN GURU
// ==========================================

function apiGetTeacherList(userInfoJsonOptional, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_TEACHER_LIST',
      payload: { sesi: sesi || '' },
    }),
    userInfoJsonOptional,
  );
}

function updateTeacherStatusBatchAsOwner_(payload) {
  var updates = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.updates) ? payload.updates : []);
  var colMap = {
    ia_pengesah_rph: 7,
    ia_pentadbir_sekolah: 8,
    ia_pengurus_nizom: 9,
    ia_pelawat: 10,
    aktif: 12,
  };

  var sheet = getSheetByNameSafe_('SenaraiGuru');
  var data = sheet.getDataRange().getValues();
  var emailRowMap = {};

  for (var i = 1; i < data.length; i++) {
    var rowEmail = String(data[i][0] || '').trim().toLowerCase();
    if (rowEmail) emailRowMap[rowEmail] = i + 1;
  }

  var updateCount = 0;
  var touchedEmails = {};

  updates.forEach(function (u) {
    if (!u || !u.email || !u.changes || typeof u.changes !== 'object') {
      return;
    }
    var cleanEmail = String(u.email || '').trim().toLowerCase();
    var rowIndex = emailRowMap[cleanEmail];
    if (rowIndex) {
      for (var key in u.changes) {
        if (colMap[key]) {
          var val = u.changes[key] ? 'ya' : '';
          sheet.getRange(rowIndex, colMap[key]).setValue(val);
          updateCount++;
          touchedEmails[cleanEmail] = true;
        }
      }
    }
  });

  Object.keys(touchedEmails).forEach(function (em) {
    try {
      refreshUserInfoCache(em);
    } catch (e) {}
  });

  return { message: updateCount + ' status berjaya dikemaskini.' };
}

function apiUpdateTeacherStatusBatch(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'UPDATE_TEACHER_STATUS_BATCH',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function generateInfrastructureBatchAsOwner_(payload) {
  var emails = payload && payload.emails;
  var targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());

  if (!emails || !Array.isArray(emails) || emails.length === 0) {
    throw new Error('Tiada senarai emel diberikan.');
  }

  var sheet = getSheetByNameSafe_('SenaraiGuru');
  var data = sheet.getDataRange().getValues();

  var emailMap = {};
  data.forEach(function (r, i) {
    if (i > 0) {
      var em = String(r[0] || '').trim().toLowerCase();
      if (em) emailMap[em] = { index: i + 1, name: r[1], row: r };
    }
  });

  var successCount = 0;
  var results = [];

  emails.forEach(function (email) {
    var cleanEmail = String(email || '').trim().toLowerCase();
    var teacherInfo = emailMap[cleanEmail];
    if (teacherInfo) {
      var result = ensureTeacherInfrastructure(cleanEmail, teacherInfo.name, targetSesi);
      if (result.folderId && result.sheetId) {
        successCount++;
        results.push({ email: cleanEmail, folderId: result.folderId, sheetId: result.sheetId });
      }
    }
  });

  return {
    sesi: targetSesi,
    message: successCount + ' infrastruktur (' + targetSesi + ') berjaya dijana/disahkan.',
    results: results,
  };
}

function apiGenerateInfrastructureBatch(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GENERATE_INFRASTRUCTURE_BATCH',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function registerTeacherAsOwner_(payload) {
  var newEmail = String((payload && payload.email) || '').trim().toLowerCase();
  var newName = String((payload && payload.name) || '').trim();

  if (!newEmail || !newName) throw new Error('Emel dan Nama wajib diisi.');

  var sheet = getSheetByNameSafe_('SenaraiGuru');
  ensureSenaraiGuruHeader_(sheet);
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim().toLowerCase() === newEmail) {
      throw new Error('Emel guru sudah wujud dalam sistem.');
    }
  }

  // 13 lajur rasmi (A-M: termasuk tarikh_akhir_aktif kosong)
  var newRow = [newEmail, newName, 'Cikgu', 'Guru', 'Hai', '', '', '', '', '', 'cerah', 'ya', ''];
  appendRowExplicitSafe_(sheet, newRow);
  try {
    refreshUserInfoCache(newEmail);
  } catch (cErr) {}

  var infraResult = null;
  var shouldIncludeInSession = !(payload && payload.includeInCurrentSession === false);
  var targetSesi = String((payload && payload.sesi) || '').trim();
  var reg = getSesiRegistryMap_(false);
  if (shouldIncludeInSession) {
    if (!targetSesi) {
      targetSesi = getDefaultSesi_();
    }
    if (targetSesi && reg[targetSesi]) {
      infraResult = ensureTeacherInfrastructure(newEmail, newName, targetSesi);
    }
  }

  return {
    message: shouldIncludeInSession && infraResult && infraResult.sheetId
      ? 'Guru berjaya didaftarkan dan dimasukkan ke sesi ' + targetSesi + '.'
      : 'Guru berjaya didaftarkan ke direktori induk guru.',
    sesi: shouldIncludeInSession ? targetSesi : '',
    includedInSession: Boolean(shouldIncludeInSession && infraResult && infraResult.sheetId),
    infra: infraResult,
  };
}

function apiRegisterTeacher(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'REGISTER_TEACHER',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function apiUpdateTeacher(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'UPDATE_TEACHER',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

function deleteTeacherAsOwner_(payload) {
  var targetEmail = String((payload && payload.email) || '').trim().toLowerCase();
  var force = !!(payload && payload.force);
  if (!targetEmail) throw new Error('Emel guru diperlukan.');

  var reg = getSesiRegistryMap_(false);
  var sessionsWithInfra = [];
  Object.keys(reg).forEach(function (sKey) {
    var gsMap = getSessionGsGuruMap_(sKey, false) || {};
    if (gsMap[targetEmail] && (gsMap[targetEmail].s || gsMap[targetEmail].f)) {
      sessionsWithInfra.push(sKey);
    }
  });

  if (sessionsWithInfra.length > 0 && !force) {
    throw new Error(
      'Guru ini mempunyai rekod infrastruktur dalam sesi (' +
        sessionsWithInfra.join(', ') +
        '). Disyorkan nyahaktifkan medan "aktif" sahaja bagi mengekalkan rekod sejarah. Sahkan pemadaman paksa jika masih mahu membuang dari SenaraiGuru.',
    );
  }

  var sheet = getSheetByNameSafe_('SenaraiGuru');
  var data = sheet.getDataRange().getValues();
  var pengurusCount = 0;
  var targetRowIndex = -1;

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][8] || '').trim().toLowerCase() === 'ya') {
      pengurusCount++;
    }
    if (String(data[i][0] || '').trim().toLowerCase() === targetEmail) {
      targetRowIndex = i;
    }
  }

  if (targetRowIndex === -1) {
    throw new Error('Guru tidak dijumpai.');
  }

  var isTargetPengurus = String(data[targetRowIndex][8] || '').trim().toLowerCase() === 'ya';
  if (isTargetPengurus && pengurusCount <= 1) {
    throw new Error('Guru ini ialah satu-satunya Pengurus Aplikasi dan tidak boleh dipadamkan.');
  }

  sheet.deleteRow(targetRowIndex + 1);
  try {
    robustCacheInvalidate(getUserInfoCacheKey(targetEmail));
  } catch (e) {}
  return { message: 'Guru dipadam dari senarai sistem.' };
}

function apiDeleteTeacher(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'DELETE_TEACHER',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

// ==========================================
// INFRASTRUKTUR GURU (MENGIKUT SESI)
// ==========================================

function ensureTeacherInfrastructure(email, name, sesi) {
  try {
    var cleanEmail = String(email || '').trim().toLowerCase();
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var mainFolder = ensureMainRphFolder(targetSesi);
    var ssSesi = getSessionSpreadsheet_(targetSesi);

    var shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
    if (!shGsGuru) {
      shGsGuru = ssSesi.insertSheet('SenaraiGSGuru');
    }
    ensureSenaraiGsGuruHeader_(shGsGuru);

    var gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    var existingEntry = gsMap[cleanEmail] || {};
    var teacherFolderId = existingEntry.f || '';
    var teacherSheetId = existingEntry.s || '';
    var calendarId = existingEntry.c || '';
    var tarikhTamat = existingEntry.t || '';
    var isNewlyAddedToSession = !teacherSheetId || !teacherFolderId;

    // A. Semak / Cipta Folder Guru
    var teacherFolder = null;
    if (teacherFolderId) {
      try {
        teacherFolder = DriveApp.getFolderById(teacherFolderId);
        if (teacherFolder.isTrashed && teacherFolder.isTrashed()) teacherFolder = null;
      } catch (e) {
        teacherFolder = null;
      }
    }
    if (!teacherFolder) {
      var existingSub = mainFolder.getFoldersByName(cleanEmail);
      while (existingSub.hasNext()) {
        var cand = existingSub.next();
        if (!cand.isTrashed || !cand.isTrashed()) {
          teacherFolder = cand;
          break;
        }
      }
    }
    if (!teacherFolder) {
      teacherFolder = mainFolder.createFolder(cleanEmail);
      teacherFolder.setDescription(String(name || cleanEmail));
    }
    try {
      teacherFolder.addEditor(cleanEmail);
    } catch (e) {}
    teacherFolderId = teacherFolder.getId();

    // B. Semak / Cipta Sheet Peribadi Guru
    var teacherSheetFile = null;
    if (teacherSheetId) {
      try {
        teacherSheetFile = DriveApp.getFileById(teacherSheetId);
        if (teacherSheetFile.isTrashed && teacherSheetFile.isTrashed()) teacherSheetFile = null;
      } catch (e) {
        teacherSheetFile = null;
      }
    }
    if (!teacherSheetFile) {
      var existingSheets = teacherFolder.getFilesByType(MimeType.GOOGLE_SHEETS);
      while (existingSheets.hasNext()) {
        var candSheet = existingSheets.next();
        if ((!candSheet.isTrashed || !candSheet.isTrashed()) && candSheet.getName().toLowerCase().indexOf(cleanEmail) === 0) {
          teacherSheetFile = candSheet;
          break;
        }
      }
    }
    if (!teacherSheetFile) {
      var sheetName = cleanEmail + ',' + (name || cleanEmail);
      var newSs = SpreadsheetApp.create(sheetName);
      teacherSheetFile = DriveApp.getFileById(newSs.getId());
      teacherSheetFile.moveTo(teacherFolder);

      try {
        teacherSheetFile.addEditor(cleanEmail);
      } catch (e) {}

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
        'id_set_waktu',
      ]);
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
        'penangguhan',
        'catatan',
        'tarikh_hantar',
        'tarikh_pengesahan',
        'emel_pengesah',
        'pbd',
      ]);

      var pbdSheet = newSs.insertSheet('PBD');
      pbdSheet.getRange(1, 1, 1, 13).setValues([
        ['id', 'emel_guru', 'tarikh', 'mata_pelajaran', 'kelas', 'standard_prestasi', 'TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6', 'TD'],
      ]);
    }
    teacherSheetId = teacherSheetFile.getId();

    // C. Upsert ke Tabsheet SenaraiGSGuru & Cache (5 lajur A-E)
    var gsValues = shGsGuru.getDataRange().getValues();
    var targetRow = -1;
    for (var i = 1; i < gsValues.length; i++) {
      if (String(gsValues[i][0] || '').trim().toLowerCase() === cleanEmail) {
        targetRow = i + 1;
        if (!calendarId) calendarId = String(gsValues[i][3] || '').trim();
        if (!tarikhTamat && gsValues[i].length >= 5 && typeof normalizeYmdValue_ === 'function') {
          tarikhTamat = normalizeYmdValue_(gsValues[i][4]);
        }
        break;
      }
    }
    var rowData = [cleanEmail, teacherSheetId, teacherFolderId, calendarId, tarikhTamat];
    if (targetRow !== -1) {
      shGsGuru.getRange(targetRow, 1, 1, 5).setValues([rowData]);
    } else {
      appendRowExplicitSafe_(shGsGuru, rowData);
    }

    gsMap[cleanEmail] = { s: teacherSheetId, f: teacherFolderId, c: calendarId, t: tarikhTamat };
    saveSessionGsGuruMap_(targetSesi, gsMap);
    if (isNewlyAddedToSession && typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (invErr) {}
    }

    return {
      folderId: teacherFolderId,
      sheetId: teacherSheetId,
      sesi: targetSesi,
    };
  } catch (e) {
    console.error('Error in ensureTeacherInfrastructure: ' + e.message);
    return { folderId: '', sheetId: '' };
  }
}

// ==========================================
// TAKWIM & CUTI (MENGIKUT SESI)
// ==========================================

function parseWeekendDayIndices_(hariCutiMingguStr) {
  var dayMap = { ahad: 0, isnin: 1, selasa: 2, rabu: 3, khamis: 4, jumaat: 5, sabtu: 6 };
  var indices = [];
  String(hariCutiMingguStr || '')
    .toLowerCase()
    .split(',')
    .forEach(function (d) {
      var trimmed = d.trim();
      if (dayMap[trimmed] !== undefined && indices.indexOf(dayMap[trimmed]) === -1) {
        indices.push(dayMap[trimmed]);
      }
    });
  return indices;
}

function ensureKalendarDates(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var info = getSessionInfo(targetSesi, true);
  if (!info || !info.tarikh_mula_persekolahan || !info.tarikh_akhir_persekolahan) {
    return { totalDays: 0, droppedHolidays: [] };
  }

  var start = parseKalendarDateCell_(info.tarikh_mula_persekolahan);
  var end = parseKalendarDateCell_(info.tarikh_akhir_persekolahan);
  if (!start || !end || start > end) {
    return { totalDays: 0, droppedHolidays: [] };
  }

  var startYmd = formatDateYMD(start);
  var endYmd = formatDateYMD(end);

  var sheet = getSheetByNameSafe_('KalendarCuti', targetSesi);
  try {
    var activeFilter = sheet.getFilter();
    if (activeFilter) activeFilter.remove();
  } catch (eFilter) {}

  sheet.getRange(1, 1, 1, 5).setValues([
    ['kod_minggu', 'hari', 'tarikh', 'keterangan_cuti', 'tarikh_ganti_persekolahan'],
  ]);

  var lastRow = sheet.getLastRow();
  var existingMap = {};
  var droppedHolidays = [];

  if (lastRow > 1) {
    var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
    data.forEach(function (r) {
      var ymd = kalendarDateCellToYmd_(r[2]);
      if (!ymd) return;
      var desc = String(r[3] || '').trim();
      var repDateObj = parseKalendarDateCell_(r[4]);
      var repYmd = repDateObj ? formatDateYMD(repDateObj) : '';
      if (repYmd && (repYmd < startYmd || repYmd > endYmd)) {
        repDateObj = '';
      }

      if (ymd < startYmd || ymd > endYmd) {
        if (desc || repYmd) {
          droppedHolidays.push({
            date: ymd,
            desc: desc,
            repDate: repYmd,
          });
        }
        return;
      }

      existingMap[ymd] = {
        kod: String(r[0] || '').trim(),
        desc: desc,
        replace: repDateObj || '',
      };
    });
  }

  var newRows = [];
  var curr = new Date(start);
  while (curr <= end) {
    var ymdCurr = formatDateYMD(curr);
    var existing = existingMap[ymdCurr] || { kod: '', desc: '', replace: '' };
    var dayName = getDayNameLocal(curr);

    newRows.push([
      existing.kod,
      dayName,
      new Date(curr),
      existing.desc,
      existing.replace,
    ]);

    curr.setDate(curr.getDate() + 1);
  }

  if (newRows.length > 0) {
    if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, 5).clearContent();
    var maxRows = sheet.getMaxRows();
    if (maxRows < 1 + newRows.length) {
      sheet.insertRowsAfter(maxRows, 1 + newRows.length - maxRows);
    }
    sheet.getRange(2, 1, newRows.length, 5).setValues(newRows);
    if (lastRow > 1 + newRows.length) {
      sheet.deleteRows(2 + newRows.length, lastRow - (1 + newRows.length));
    }
  } else if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, 5).clearContent();
  }

  return {
    totalDays: newRows.length,
    droppedHolidays: droppedHolidays,
  };
}

function syncKalendarCutiWeekCodes_(sesi, precomputedWeeks) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var weeks = Array.isArray(precomputedWeeks) ? precomputedWeeks : generateCalendarWeeks(true, targetSesi);
  var dayWeekCodeMap = {};

  (weeks || []).forEach(function (w) {
    if (!w) return;
    var weekCode = '';
    var mVal = String(w.value || '').match(/week-(\d+)/i);
    if (mVal) {
      weekCode = 'M' + mVal[1];
    } else {
      var mLbl = String(w.label || '').match(/^(M\d+)/i);
      if (mLbl) weekCode = mLbl[1].toUpperCase();
    }
    if (!weekCode) return;

    var weekDays = Array.isArray(w.days) ? w.days : (Array.isArray(w.daysInWeek) ? w.daysInWeek : []);
    weekDays.forEach(function (d) {
      if (d && d.date) {
        dayWeekCodeMap[String(d.date).trim()] = weekCode;
      }
    });
  });

  var sheet = getSheetByNameSafe_('KalendarCuti', targetSesi);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0;

  var dateCol = sheet.getRange(2, 3, lastRow - 1, 1).getValues();
  var mappedCount = 0;
  var abRows = dateCol.map(function (r) {
    var dObj = parseKalendarDateCell_(r[0]);
    if (!dObj) return ['', ''];
    var ymd = formatDateYMD(dObj);
    var kod = dayWeekCodeMap[ymd] || '';
    if (kod) mappedCount++;
    return [kod, getDayNameLocal(dObj)];
  });

  if (abRows.length > 0) {
    sheet.getRange(2, 1, abRows.length, 2).setValues(abRows);
  }
  return mappedCount;
}

function apiGetCutiList(userInfoJsonOptional, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_CUTI_LIST',
      payload: { sesi: sesi || '' },
    }),
    userInfoJsonOptional,
  );
}

function saveCutiAsOwner_(payload, sesiParam) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');

  try {
    var rawSets = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.sets) ? payload.sets : []);
    var targetSesi = resolveValidSesi_(sesiParam || (payload && payload.sesi) || getDefaultSesi_());
    assertSessionWritable_(targetSesi);

    var sessionInfo = getSessionInfo(targetSesi, true) || {};
    var startYmd = kalendarDateCellToYmd_(sessionInfo.tarikh_mula_persekolahan);
    var endYmd = kalendarDateCellToYmd_(sessionInfo.tarikh_akhir_persekolahan);
    var weekendIndices = parseWeekendDayIndices_(sessionInfo.hari_cuti_minggu);

    // Pengesahan ketat semua rekod cuti & tarikh ganti sebelum menulis ke KalendarCuti
    var normalizedSets = [];
    var holidayDateOwners = {};
    var seenRepDates = {};

    for (var i = 0; i < rawSets.length; i++) {
      var item = rawSets[i] || {};
      var rowLabel = 'Cuti #' + (i + 1);
      var sYmd = String(item.startDate || '').trim();
      var eYmd = String(item.endDate || '').trim() || sYmd;
      var desc = String(item.desc || '').trim();
      var rYmd = String(item.repDate || '').trim();

      if (!sYmd || !desc) {
        throw new Error(rowLabel + ': Tarikh Mula dan Keterangan Cuti wajib diisi.');
      }

      var sDate = parseYmdToDate_(sYmd);
      var eDate = parseYmdToDate_(eYmd);
      if (!sDate || !eDate) {
        throw new Error(rowLabel + ': Format tarikh cuti tidak sah (gunakan YYYY-MM-DD).');
      }
      if (eYmd < sYmd) {
        throw new Error(rowLabel + ' ("' + desc + '"): Tarikh Akhir (' + eYmd + ') tidak boleh sebelum Tarikh Mula (' + sYmd + ').');
      }
      if ((startYmd && sYmd < startYmd) || (endYmd && eYmd > endYmd)) {
        throw new Error(rowLabel + ' ("' + desc + '"): Tarikh cuti (' + sYmd + ' → ' + eYmd + ') mesti berada dalam julat sesi (' + startYmd + ' → ' + endYmd + ').');
      }

      if (rYmd) {
        if (eYmd !== sYmd) {
          throw new Error(rowLabel + ' ("' + desc + '"): Tarikh Ganti hanya dibenarkan untuk cuti 1 hari sahaja. Cuti berbilang hari mesti didaftarkan sebagai baris cuti 1 hari yang berasingan jika mempunyai hari ganti.');
        }
        var rDate = parseYmdToDate_(rYmd);
        if (!rDate) {
          throw new Error(rowLabel + ' ("' + desc + '"): Format Tarikh Ganti tidak sah.');
        }
        if ((startYmd && rYmd < startYmd) || (endYmd && rYmd > endYmd)) {
          throw new Error(rowLabel + ' ("' + desc + '"): Tarikh Ganti (' + rYmd + ') mesti berada dalam julat sesi (' + startYmd + ' → ' + endYmd + ').');
        }
        if (rYmd === sYmd) {
          throw new Error(rowLabel + ' ("' + desc + '"): Tarikh Ganti (' + rYmd + ') tidak boleh sama dengan Tarikh Cuti.');
        }
        if (weekendIndices.length > 0 && weekendIndices.indexOf(rDate.getDay()) === -1) {
          throw new Error(rowLabel + ' ("' + desc + '"): Tarikh Ganti (' + rYmd + ' - ' + getDayNameLocal(rDate) + ') mestilah jatuh pada hari cuti mingguan sekolah (' + (sessionInfo.hari_cuti_minggu || '-') + ').');
        }
        if (seenRepDates[rYmd]) {
          throw new Error(rowLabel + ' ("' + desc + '"): Tarikh Ganti (' + rYmd + ') bertindih dengan Tarikh Ganti bagi "' + seenRepDates[rYmd] + '".');
        }
        seenRepDates[rYmd] = desc;
      }

      var curCheck = new Date(sDate);
      while (curCheck <= eDate) {
        var curYmd = formatDateYMD(curCheck);
        if (holidayDateOwners[curYmd]) {
          throw new Error(rowLabel + ' ("' + desc + '"): Tarikh ' + curYmd + ' bertindih dengan cuti "' + holidayDateOwners[curYmd] + '".');
        }
        holidayDateOwners[curYmd] = desc;
        curCheck.setDate(curCheck.getDate() + 1);
      }

      normalizedSets.push({
        startDate: sYmd,
        endDate: eYmd,
        desc: desc,
        repDate: rYmd,
      });
    }

    // Pastikan tiada Tarikh Ganti yang jatuh di atas mana-mana tarikh cuti
    Object.keys(seenRepDates).forEach(function (repYmd) {
      if (holidayDateOwners[repYmd]) {
        throw new Error('Tarikh Ganti (' + repYmd + ') bagi "' + seenRepDates[repYmd] + '" bertindih dengan tarikh cuti "' + holidayDateOwners[repYmd] + '".');
      }
    });

    ensureKalendarDates(targetSesi);

    var sheet = getSheetByNameSafe_('KalendarCuti', targetSesi);
    if (sheet.getLastRow() <= 1) {
      return { message: 'Tiada julat tarikh persekolahan untuk sesi ' + targetSesi + '.', cutiList: [] };
    }

    var data = sheet.getRange(2, 3, sheet.getLastRow() - 1, 3).getValues();
    var updates = data.map(function () {
      return ['', ''];
    });

    var dateMap = {};
    data.forEach(function (r, idx) {
      var ymdCell = kalendarDateCellToYmd_(r[0]);
      if (ymdCell && dateMap[ymdCell] === undefined) {
        dateMap[ymdCell] = idx;
      }
    });

    normalizedSets.forEach(function (s) {
      var start = parseYmdToDate_(s.startDate);
      var end = parseYmdToDate_(s.endDate) || start;
      var repDateObj = s.repDate ? (parseYmdToDate_(s.repDate) || '') : '';

      var curr = new Date(start);
      while (curr <= end) {
        var ymd = formatDateYMD(curr);
        var idx = dateMap[ymd];
        if (idx !== undefined) {
          updates[idx][0] = s.desc;
          if (ymd === s.startDate && repDateObj) {
            updates[idx][1] = repDateObj;
          }
        }
        curr.setDate(curr.getDate() + 1);
      }
    });

    if (updates.length > 0) {
      sheet.getRange(2, 4, updates.length, 2).setValues(updates);
    }

    var weeks = generateCalendarWeeks(true, targetSesi);
    syncKalendarCutiWeekCodes_(targetSesi, weeks);
    sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, weeks, CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi, loadReplacementDaysFromSheet(targetSesi), CACHE_TTL_SECONDS);
    var savedCutiList = typeof getCutiListAsOwner_ === 'function' ? getCutiListAsOwner_(targetSesi) : normalizedSets;
    sessionCacheSet_(CACHE_KEY_CUTI_LIST, targetSesi, savedCutiList, CACHE_TTL_SECONDS);

    if (typeof invalidatePantauSessionCaches_ === 'function') {
      invalidatePantauSessionCaches_(targetSesi);
    }

    var triggers = ScriptApp.getProjectTriggers();
    var found = false;
    for (var t = 0; t < triggers.length; t++) {
      if (triggers[t].getHandlerFunction() === 'dailyCacheRefresh') {
        found = true;
        break;
      }
    }
    if (!found) {
      ScriptApp.newTrigger('dailyCacheRefresh').timeBased().everyDays(1).atHour(6).create();
    }

    return {
      sesi: targetSesi,
      message: normalizedSets.length === 0
        ? 'Semua tarikh cuti (' + targetSesi + ') telah dikosongkan & Takwim dikemaskini (' + weeks.length + ' minggu).'
        : 'Cuti (' + targetSesi + ') disimpan & Takwim dikemaskini (' + weeks.length + ' minggu).',
      cutiList: savedCutiList,
      totalWeeks: weeks.length,
    };
  } finally {
    lock.releaseLock();
  }
}

function apiSimpanCuti(payloadJson, sesi) {
  var parsed = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
  var reqPayload = Array.isArray(parsed) ? { sets: parsed, sesi: sesi || '' } : parsed;
  if (sesi && !reqPayload.sesi) reqPayload.sesi = sesi;
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'SAVE_CUTI',
      payload: reqPayload,
    }),
  );
}

// ==========================================
// TETAPAN AI (GEMINI & AIPrompt)
// ==========================================

function apiGetAISettings(userInfoJsonOptional) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_AI_SETTINGS',
      payload: {},
    }),
    userInfoJsonOptional,
  );
}

function apiFetchGeminiModels(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'FETCH_GEMINI_MODELS',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {}),
    }),
  );
}

function saveAISettingsAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var keysInput = p.apiKeys;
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
    throw new Error('Sila masukkan sekurang-kurangnya satu Kunci API Gemini.');
  }

  var modelsConfig = sanitizeGeminiModelsConfig_(p.modelsConfig || {});
  var props = PropertiesService.getScriptProperties();
  props.setProperty('GEMINI_API_KEYS', JSON.stringify(keys));
  props.setProperty('CURRENT_KEY_INDEX', '0');
  props.setProperty(AI_MODELS_CONFIG_PROP, JSON.stringify(modelsConfig));

  try {
    CacheService.getScriptCache().put(
      AI_MODELS_CFG_CACHE_KEY,
      JSON.stringify(modelsConfig),
      AI_CONFIG_CACHE_TTL_SECONDS,
    );
  } catch (mcErr) {}

  try {
    var sheetAsas = getTetapanAsasSheet_();
    writeKeyValueSheet_(sheetAsas, {
      tetapan_model_ai: JSON.stringify(modelsConfig),
    });
    if (typeof loadSystemInfoFromSheet_ === 'function') {
      var freshSys = loadSystemInfoFromSheet_();
      robustCacheSet(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    }
  } catch (sysSaveErr) {
    Logger.log('saveAISettingsAsOwner_ TetapanAsas warning: ' + sysSaveErr.toString());
  }

  if (p.modelsCatalog && typeof p.modelsCatalog === 'object' && typeof saveGeminiModelsCatalog_ === 'function') {
    saveGeminiModelsCatalog_(p.modelsCatalog);
  }

  // Bina peta lengkap 8 Gesaan AI (Gesaan Utama + Arahan Tambahan)
  var mergedMap = loadAllAiGesaanConfig_(true);
  if (Array.isArray(p.gesaanItems) && p.gesaanItems.length > 0) {
    var defMap = getDefaultGesaanDefMap_();
    for (var gi = 0; gi < p.gesaanItems.length; gi++) {
      var gItem = p.gesaanItems[gi];
      if (!gItem || !gItem.kod) continue;
      var kod = String(gItem.kod).trim();
      var defInfo = defMap[kod];
      var mainTxt = String(gItem.gesaanUtama !== undefined ? gItem.gesaanUtama : '');
      if (!mainTxt.trim() && defInfo) {
        mainTxt = defInfo.gesaanUtamaLalai;
      }
      mergedMap[kod] = {
        kod: kod,
        tajuk: (defInfo && defInfo.tajuk) || String(gItem.tajuk || kod),
        gesaanUtama: mainTxt,
        arahanTambahan: String(gItem.arahanTambahan !== undefined ? gItem.arahanTambahan : ''),
      };
    }
  } else {
    // Keserasian ke belakang jika hanya field lama dihantar
    if (p.promptGenerate !== undefined) mergedMap.handleGenerateAI.arahanTambahan = String(p.promptGenerate || '');
    if (p.promptTranslate !== undefined) mergedMap.handleTranslateDay.arahanTambahan = String(p.promptTranslate || '');
    if (p.promptMerge !== undefined) mergedMap.handleMergeProcess.arahanTambahan = String(p.promptMerge || '');
    if (p.promptPanitia !== undefined) {
      mergedMap.PANITIA_PROCESS_PERKARA_JSON.arahanTambahan = String(p.promptPanitia || '');
    }
  }

  syncGesaanMapToRuntimeStores_(mergedMap);

  try {
    var sheet = getSheetAIPrompt();
    var defs = AI_DEFAULT_GESAAN_DEFINITIONS_;
    var rowsToWrite = [['kod_fungsi', 'tajuk_gesaan', 'gesaan_utama', 'arahan_tambahan']];
    var handledCodes = {};

    for (var dIdx = 0; dIdx < defs.length; dIdx++) {
      var d = defs[dIdx];
      var entry = mergedMap[d.kod] || {};
      rowsToWrite.push([
        d.kod,
        d.tajuk,
        entry.gesaanUtama && String(entry.gesaanUtama).trim() ? entry.gesaanUtama : d.gesaanUtamaLalai,
        String(entry.arahanTambahan || ''),
      ]);
      handledCodes[d.kod] = true;
    }

    // Kekalkan baris tambahan lain jika wujud dalam sheet sedia ada
    var existingVals = sheet.getDataRange().getValues();
    for (var exIdx = 1; exIdx < existingVals.length; exIdx++) {
      var exKod = String(existingVals[exIdx][0] || '').trim();
      if (!exKod || handledCodes[exKod]) continue;
      rowsToWrite.push([
        exKod,
        String(existingVals[exIdx][1] || exKod),
        String(existingVals[exIdx][2] || ''),
        String(existingVals[exIdx][3] || ''),
      ]);
    }

    if (sheet.getMaxColumns() < 4) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), 4 - sheet.getMaxColumns());
    }
    if (sheet.getMaxRows() < rowsToWrite.length) {
      sheet.insertRowsAfter(sheet.getMaxRows(), rowsToWrite.length - sheet.getMaxRows());
    }
    sheet.clearContents();
    sheet.getRange(1, 1, rowsToWrite.length, 4).setValues(rowsToWrite);
    styleAIPromptSheet_(sheet, rowsToWrite.length);
  } catch (sheetWriteErr) {
    Logger.log('saveAISettingsAsOwner_ AIPrompt write warning: ' + sheetWriteErr.toString());
  }

  return {
    message: keys.length + ' Kunci API Gemini, 4 penetapan model, dan Gesaan AI berjaya disimpan.',
    modelsConfig: modelsConfig,
  };
}

function apiSaveAISettings(payloadJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'SAVE_AI_SETTINGS',
      payload: typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson,
    }),
  );
}

// ==========================================
// AUDIT & SYNC PERMISSIONS
// ==========================================

function auditAndSyncPermissionsAsOwner_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var sheet = getSheetByNameSafe_('SenaraiGuru');
  var data = sheet.getDataRange().getValues();

  var containerSheetJadual = getContainerSheetJadual(targetSesi);
  var containerSheetRPH = getContainerSheetRPH(targetSesi);

  if (!containerSheetJadual || !containerSheetRPH) {
    return {
      success: false,
      data: null,
      error: 'Sheet sesi tidak dijumpai untuk sesi ' + targetSesi + '.',
    };
  }

  var ssSesi = containerSheetJadual.getParent();
  var ssSys = getSystemSpreadsheet_();
  var ownerEmail = String(Session.getEffectiveUser().getEmail() || '')
    .trim()
    .toLowerCase();

  var buildEditorSet = function (ssObj) {
    var set = {};
    try {
      ssObj.getEditors().forEach(function (u) {
        var em = String(u.getEmail() || '').trim().toLowerCase();
        if (em) set[em] = true;
      });
    } catch (e) {}
    return set;
  };

  var sesiEditors = buildEditorSet(ssSesi);
  var sysEditors = buildEditorSet(ssSys);

  var removedCount = 0;
  var allEmails = [];

  for (var i = 1; i < data.length; i++) {
    var email = String(data[i][0] || '').trim().toLowerCase();
    if (!email) continue;
    allEmails.push(email);
    if (ownerEmail && email === ownerEmail) continue;

    if (sesiEditors[email]) {
      try {
        ssSesi.removeEditor(email);
        removedCount++;
      } catch (e) {}
    }
    if (sysEditors[email]) {
      try {
        ssSys.removeEditor(email);
      } catch (e2) {}
    }
  }

  return {
    message:
      'Audit selesai (' +
      targetSesi +
      '). Tiada guru diberi editor pada Sheet Sistem/Sesi; ' +
      removedCount +
      ' editor telah dinyahakses atau disahkan.',
    report: {
      sesi: targetSesi,
      totalTeachers: allEmails.length,
      removedCount: removedCount,
      errors: [],
    },
  };
}

function auditTeacherPrivateSheetSharingAsOwner_(sesi, options) {
  var opts = options && typeof options === 'object' ? options : {};
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  var emails = Object.keys(gsMap);
  var ownerEmail = String(Session.getEffectiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  var maxDurationMs = Number(opts.maxDurationMs) > 0 ? Number(opts.maxDurationMs) : 240000;
  var startMs = Date.now();

  var teacherActiveMap = {};
  try {
    var shGuru = getSheetByNameSafe_('SenaraiGuru');
    var gRows = shGuru.getDataRange().getValues();
    for (var gi = 1; gi < gRows.length; gi++) {
      var gEm = String(gRows[gi][0] || '').trim().toLowerCase();
      if (gEm) {
        teacherActiveMap[gEm] = String(gRows[gi][11] || '').trim().toLowerCase() === 'ya';
      }
    }
  } catch (gErr) {}

  var report = {
    sesi: targetSesi,
    totalTeachers: emails.length,
    processedSheets: 0,
    skippedNoSheetId: 0,
    skippedInactiveTeachers: 0,
    addedTeacherEditor: 0,
    removedOtherEditors: 0,
    partial: false,
    remainingCount: 0,
    errors: [],
  };

  for (var i = 0; i < emails.length; i++) {
    if (Date.now() - startMs >= maxDurationMs) {
      report.partial = true;
      report.remainingCount = emails.length - i;
      break;
    }

    var teacherEmail = emails[i];
    var gsEntry = gsMap[teacherEmail] || {};
    var privateSheetId = String(gsEntry.s || '').trim();
    var isTeacherActiveInSession = teacherActiveMap[teacherEmail] !== false && !String(gsEntry.t || '').trim();

    if (!privateSheetId) {
      report.skippedNoSheetId++;
      continue;
    }

    try {
      var teacherFile = DriveApp.getFileById(privateSheetId);
      var editorEmails = teacherFile.getEditors().map(function (user) {
        return String(user.getEmail() || '').trim().toLowerCase();
      });

      if (isTeacherActiveInSession) {
        if (editorEmails.indexOf(teacherEmail) === -1) {
          teacherFile.addEditor(teacherEmail);
          report.addedTeacherEditor++;
        }
      } else {
        report.skippedInactiveTeachers++;
      }

      for (var e = 0; e < editorEmails.length; e++) {
        var editorEmail = editorEmails[e];
        if (!editorEmail || editorEmail === teacherEmail || (ownerEmail && editorEmail === ownerEmail)) {
          continue;
        }
        try {
          teacherFile.removeEditor(editorEmail);
          report.removedOtherEditors++;
        } catch (removeErr) {
          report.errors.push({
            email: teacherEmail,
            sheetId: privateSheetId,
            action: 'removeEditor',
            target: editorEmail,
            error: removeErr.message,
          });
        }
      }

      report.processedSheets++;
    } catch (openErr) {
      report.errors.push({
        email: teacherEmail,
        sheetId: privateSheetId,
        action: 'getFileById',
        error: openErr.message,
      });
    }
  }

  return {
    message:
      'Audit share Sheet peribadi (' +
      targetSesi +
      ') ' +
      (report.partial ? 'berhenti awal mengikut had masa (' + report.remainingCount + ' guru berbaki). ' : 'selesai. ') +
      report.processedSheets +
      ' sheet diproses, ' +
      report.addedTeacherEditor +
      ' editor guru ditambah, ' +
      report.removedOtherEditors +
      ' editor lain dibuang.',
    report: report,
  };
}

function apiAuditAndSyncPermissions(sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'AUDIT_SYNC_PERMISSIONS',
      payload: { sesi: sesi || '' },
    }),
  );
}

function apiAuditTeacherPrivateSheetSharing(sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'AUDIT_PRIVATE_SHEETS_SHARING',
      payload: { sesi: sesi || '' },
    }),
  );
}

// ==========================================
// NYAHAKTIF / AKTIF SEMULA / KELUAR SESI GURU
// ==========================================

function truncateTeacherJadualAtDate_(sheet, teacherEmailLower, cutoffYmd, isPrivateSheet) {
  var res = { truncatedCount: 0, removedFutureCount: 0 };
  if (!sheet || !cutoffYmd) return res;
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return res;

  var numCols = Math.max(sheet.getLastColumn(), 10);
  var allValues = sheet.getRange(1, 1, lastRow, numCols).getValues();
  var header = allValues[0];
  var rows = allValues.slice(1);
  var cutoffDate = parseYmdToDate_(cutoffYmd);
  if (!cutoffDate) return res;

  var keptRows = [];
  var changed = false;

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i].slice();
    var rowEmail = String(r[1] || '').trim().toLowerCase();
    var isTarget = isPrivateSheet ? (!rowEmail || rowEmail === teacherEmailLower) : (rowEmail === teacherEmailLower);

    if (!isTarget) {
      keptRows.push(r);
      continue;
    }

    var startYmd = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[3]) : '';
    var endYmd = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[4]) : '';

    if (startYmd && startYmd > cutoffYmd) {
      res.removedFutureCount++;
      changed = true;
      continue;
    }

    if (!endYmd || endYmd > cutoffYmd) {
      r[4] = new Date(cutoffDate.getTime());
      res.truncatedCount++;
      changed = true;
    }

    keptRows.push(r);
  }

  if (!changed) return res;

  if (keptRows.length > 0) {
    sheet.getRange(2, 1, keptRows.length, numCols).setValues(keptRows);
  }
  var targetLastRow = 1 + keptRows.length;
  if (lastRow > targetLastRow) {
    sheet.deleteRows(targetLastRow + 1, lastRow - targetLastRow);
  }
  if (header && header.length >= 10) {
    SpreadsheetApp.flush();
  }
  return res;
}

function setTeacherDriveAccessPolicy_(gsEntry, teacherEmailLower, policy) {
  var warnings = [];
  var applied = [];
  if (!gsEntry || policy === 'keep') {
    return { applied: applied, warnings: warnings };
  }

  var applyToTarget = function (targetObj, label) {
    if (!targetObj) return;
    try {
      if (policy === 'viewer') {
        try {
          targetObj.removeEditor(teacherEmailLower);
        } catch (eRem) {}
        try {
          targetObj.addViewer(teacherEmailLower);
          applied.push(label + ': Viewer');
        } catch (eView) {
          warnings.push(label + ' addViewer: ' + eView.message);
        }
      } else if (policy === 'remove') {
        try {
          targetObj.removeEditor(teacherEmailLower);
        } catch (eRemEd) {}
        try {
          targetObj.removeViewer(teacherEmailLower);
        } catch (eRemVw) {}
        applied.push(label + ': Akses Dibuang');
      } else if (policy === 'editor') {
        try {
          targetObj.addEditor(teacherEmailLower);
          applied.push(label + ': Editor');
        } catch (eAddEd) {
          warnings.push(label + ' addEditor: ' + eAddEd.message);
        }
      }
    } catch (err) {
      warnings.push(label + ': ' + err.message);
    }
  };

  if (gsEntry.s) {
    try {
      applyToTarget(DriveApp.getFileById(gsEntry.s), 'Sheet Peribadi');
    } catch (eFile) {
      warnings.push('Sheet Peribadi tidak dapat dicapai: ' + eFile.message);
    }
  }
  if (gsEntry.f) {
    try {
      applyToTarget(DriveApp.getFolderById(gsEntry.f), 'Folder Peribadi');
    } catch (eFld) {
      warnings.push('Folder Peribadi tidak dapat dicapai: ' + eFld.message);
    }
  }

  return { applied: applied, warnings: warnings };
}

function updateSenaraiGsGuruTamatDate_(sesi, emailLower, tarikhTamatValue) {
  var ssSesi = getSessionSpreadsheet_(sesi);
  var shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
  if (shGsGuru) {
    ensureSenaraiGsGuruHeader_(shGsGuru);
    var lastRow = shGsGuru.getLastRow();
    if (lastRow > 1) {
      var emails = shGsGuru.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < emails.length; i++) {
        if (String(emails[i][0] || '').trim().toLowerCase() === emailLower) {
          shGsGuru.getRange(i + 2, 5).setValue(tarikhTamatValue || '');
          break;
        }
      }
    }
  }
  var gsMap = getSessionGsGuruMap_(sesi, true) || {};
  if (gsMap[emailLower]) {
    gsMap[emailLower].t = tarikhTamatValue || '';
    saveSessionGsGuruMap_(sesi, gsMap);
  }
}

function deactivateTeacherAsOwner_(payload) {
  var startedAt = Date.now();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var cleanEmail = String(p.email || '').trim().toLowerCase();
    var cutoffYmd = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(p.tarikh_akhir_aktif) : '';
    var drivePolicy = String(p.driveAccessPolicy || 'viewer').trim().toLowerCase();
    if (drivePolicy !== 'viewer' && drivePolicy !== 'keep' && drivePolicy !== 'remove') {
      drivePolicy = 'viewer';
    }

    if (!cleanEmail) throw new Error('Emel guru diperlukan.');
    if (!cutoffYmd) throw new Error('Tarikh akhir status aktif yang sah (YYYY-MM-DD) wajib diisi.');

    var shGuru = getSheetByNameSafe_('SenaraiGuru');
    ensureSenaraiGuruHeader_(shGuru);
    var guruRows = shGuru.getDataRange().getValues();
    var teacherRowIdx = -1;
    var teacherName = cleanEmail;
    for (var i = 1; i < guruRows.length; i++) {
      if (String(guruRows[i][0] || '').trim().toLowerCase() === cleanEmail) {
        teacherRowIdx = i + 1;
        teacherName = String(guruRows[i][1] || cleanEmail).trim();
        break;
      }
    }
    if (teacherRowIdx === -1) throw new Error('Guru "' + cleanEmail + '" tidak ditemui dalam SenaraiGuru.');

    var sysInfo = getSystemInfo(true);
    var allSessions = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
    var requestedSessions = Array.isArray(p.sessions) && p.sessions.length > 0 ? p.sessions : null;

    var targetSessions = [];
    allSessions.forEach(function (sKey) {
      if (requestedSessions && requestedSessions.indexOf(sKey) === -1) return;
      try {
        var sInfo = getSessionInfo(sKey, true) || {};
        if (String(sInfo.status_sesi || 'aktif').trim().toLowerCase() === 'arkib') return;
        var gsMap = getSessionGsGuruMap_(sKey, true) || {};
        if (gsMap[cleanEmail] && (gsMap[cleanEmail].s || gsMap[cleanEmail].f)) {
          targetSessions.push(sKey);
        }
      } catch (sErr) {}
    });

    var sessionReports = [];

    targetSessions.forEach(function (sKey) {
      var sRep = {
        sesi: sKey,
        jadualTruncated: 0,
        jadualFutureRemoved: 0,
        jadualSyncOk: false,
        rphSyncOk: false,
        pbdSyncOk: false,
        driveActions: [],
        warnings: [],
      };

      try {
        // 1. Pendekkan / buang jadual masa depan pada Sheet Peribadi & Sheet Sesi
        var privJadual = typeof getTeacherSheetJadual === 'function' ? getTeacherSheetJadual(cleanEmail, sKey) : null;
        if (privJadual) {
          var privTrunc = truncateTeacherJadualAtDate_(privJadual, cleanEmail, cutoffYmd, true);
          sRep.jadualTruncated += privTrunc.truncatedCount;
          sRep.jadualFutureRemoved += privTrunc.removedFutureCount;
        }
        var contJadual = typeof getContainerSheetJadual === 'function' ? getContainerSheetJadual(sKey) : null;
        if (contJadual) {
          var contTrunc = truncateTeacherJadualAtDate_(contJadual, cleanEmail, cutoffYmd, false);
          if (sRep.jadualTruncated === 0) sRep.jadualTruncated = contTrunc.truncatedCount;
          if (sRep.jadualFutureRemoved === 0) sRep.jadualFutureRemoved = contTrunc.removedFutureCount;
        }
      } catch (truncErr) {
        sRep.warnings.push('Penamatan jadual: ' + truncErr.message);
      }

      // 2. Sync Penuh (Jadual + RPH + PBD) dari Sheet Peribadi ke Sheet Sesi
      try {
        if (typeof syncTeacherJadualAsOwner_ === 'function') {
          var jRes = syncTeacherJadualAsOwner_({ teacherEmail: cleanEmail, sesi: sKey });
          sRep.jadualSyncOk = !!(jRes && jRes.success);
          if (!sRep.jadualSyncOk && jRes) {
            sRep.warnings.push('Sync Jadual: ' + (jRes.error || jRes.message || 'Gagal'));
          }
        }
      } catch (jErr) {
        sRep.warnings.push('Sync Jadual: ' + jErr.message);
      }

      try {
        if (typeof syncTeacherRphAsOwner_ === 'function') {
          var rRes = syncTeacherRphAsOwner_({ teacherEmail: cleanEmail, sesi: sKey });
          sRep.rphSyncOk = !!(rRes && rRes.success);
          if (!sRep.rphSyncOk && rRes) {
            sRep.warnings.push('Sync RPH: ' + (rRes.error || rRes.message || 'Gagal'));
          }
        }
      } catch (rErr) {
        sRep.warnings.push('Sync RPH: ' + rErr.message);
      }

      try {
        if (typeof syncTeacherPbdAsOwner_ === 'function') {
          var pRes = syncTeacherPbdAsOwner_({ teacherEmail: cleanEmail, sesi: sKey });
          sRep.pbdSyncOk = !!(pRes && pRes.success);
          if (!sRep.pbdSyncOk && pRes) {
            sRep.warnings.push('Sync PBD: ' + (pRes.error || pRes.message || 'Gagal'));
          }
        }
      } catch (pErr) {
        sRep.warnings.push('Sync PBD: ' + pErr.message);
      }

      // 3. Rekodkan tarikh_tamat_sesi dalam SenaraiGSGuru sesi tersebut
      try {
        updateSenaraiGsGuruTamatDate_(sKey, cleanEmail, cutoffYmd);
      } catch (gsErr) {
        sRep.warnings.push('Kemas kini SenaraiGSGuru: ' + gsErr.message);
      }

      // 4. Laras kebenaran Google Drive Sheet/Folder Peribadi
      var gsEntry = (getSessionGsGuruMap_(sKey, true) || {})[cleanEmail] || null;
      var drvRes = setTeacherDriveAccessPolicy_(gsEntry, cleanEmail, drivePolicy);
      sRep.driveActions = drvRes.applied;
      if (drvRes.warnings.length > 0) {
        sRep.warnings = sRep.warnings.concat(drvRes.warnings);
      }

      // 5. Batalkan cache pemantauan sesi
      if (typeof invalidatePantauSessionCaches_ === 'function') {
        try {
          invalidatePantauSessionCaches_(sKey);
        } catch (invErr) {}
      }

      sessionReports.push(sRep);
    });

    // Kemas kini SenaraiGuru: Lajur L (12) = '', Lajur M (13) = cutoffYmd
    shGuru.getRange(teacherRowIdx, 12, 1, 2).setValues([['', cutoffYmd]]);
    try {
      refreshUserInfoCache(cleanEmail);
    } catch (cErr) {}

    return {
      email: cleanEmail,
      name: teacherName,
      tarikh_akhir_aktif: cutoffYmd,
      driveAccessPolicy: drivePolicy,
      sessionsProcessed: targetSessions,
      sessionReports: sessionReports,
      durationMs: Date.now() - startedAt,
      message:
        teacherName +
        ' telah dinyahaktifkan berkuat kuasa selepas ' +
        cutoffYmd +
        ' (' +
        targetSessions.length +
        ' sesi aktif diselaraskan).',
    };
  } finally {
    lock.releaseLock();
  }
}

function reactivateTeacherAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var cleanEmail = String(p.email || '').trim().toLowerCase();
    if (!cleanEmail) throw new Error('Emel guru diperlukan.');

    var shGuru = getSheetByNameSafe_('SenaraiGuru');
    ensureSenaraiGuruHeader_(shGuru);
    var guruRows = shGuru.getDataRange().getValues();
    var teacherRowIdx = -1;
    var teacherName = cleanEmail;
    for (var i = 1; i < guruRows.length; i++) {
      if (String(guruRows[i][0] || '').trim().toLowerCase() === cleanEmail) {
        teacherRowIdx = i + 1;
        teacherName = String(guruRows[i][1] || cleanEmail).trim();
        break;
      }
    }
    if (teacherRowIdx === -1) throw new Error('Guru "' + cleanEmail + '" tidak ditemui dalam SenaraiGuru.');

    // Aktifkan semula & padam tarikh_akhir_aktif dalam SenaraiGuru
    shGuru.getRange(teacherRowIdx, 12, 1, 2).setValues([['ya', '']]);

    var sysInfo = getSystemInfo(true);
    var allSessions = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
    var currentSesi = String(sysInfo.sesi_semasa || '').trim();
    var restoredSessions = [];
    var warnings = [];

    allSessions.forEach(function (sKey) {
      try {
        var sInfo = getSessionInfo(sKey, true) || {};
        // Sesi arkib kekal memelihara tarikh_tamat_sesi sebagai rekod sejarah
        if (String(sInfo.status_sesi || 'aktif').trim().toLowerCase() === 'arkib') return;

        var gsMap = getSessionGsGuruMap_(sKey, true) || {};
        var gsEntry = gsMap[cleanEmail];
        if (!gsEntry || (!gsEntry.s && !gsEntry.f)) return;

        updateSenaraiGsGuruTamatDate_(sKey, cleanEmail, '');
        var drvRes = setTeacherDriveAccessPolicy_(gsEntry, cleanEmail, 'editor');
        if (drvRes.warnings.length > 0) {
          warnings = warnings.concat(drvRes.warnings);
        }
        if (typeof invalidatePantauSessionCaches_ === 'function') {
          invalidatePantauSessionCaches_(sKey);
        }
        restoredSessions.push(sKey);
      } catch (sErr) {
        warnings.push('Sesi ' + sKey + ': ' + sErr.message);
      }
    });

    try {
      refreshUserInfoCache(cleanEmail);
    } catch (cErr) {}

    var curGsMap = currentSesi ? getSessionGsGuruMap_(currentSesi, true) || {} : {};
    var inCurrentSession = !!(curGsMap[cleanEmail] && curGsMap[cleanEmail].s && curGsMap[cleanEmail].f);

    return {
      email: cleanEmail,
      name: teacherName,
      currentSesi: currentSesi,
      inCurrentSession: inCurrentSession,
      restoredSessions: restoredSessions,
      warnings: warnings,
      message:
        teacherName +
        ' telah diaktifkan semula dan tarikh akhir aktif dipadamkan.' +
        (!inCurrentSession && currentSesi
          ? ' Guru ini belum berada dalam sesi semasa (' + currentSesi + ') — anda boleh membawanya masuk melalui Guru Sesi.'
          : ''),
    };
  } finally {
    lock.releaseLock();
  }
}

function removeTeacherFromSessionAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var cleanEmail = String(p.email || '').trim().toLowerCase();
    var targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
    if (!cleanEmail) throw new Error('Emel guru diperlukan.');

    var ssSesi = getSessionSpreadsheet_(targetSesi);

    // 1. Semak Sheet Sesi (JadualGuru, RPH, PBD)
    var countRowsForEmail = function (sheet, emailColIdx) {
      if (!sheet || sheet.getLastRow() <= 1) return 0;
      var colVals = sheet.getRange(2, emailColIdx, sheet.getLastRow() - 1, 1).getValues();
      var cnt = 0;
      for (var r = 0; r < colVals.length; r++) {
        if (String(colVals[r][0] || '').trim().toLowerCase() === cleanEmail) cnt++;
      }
      return cnt;
    };

    var sesiJadualCount = countRowsForEmail(ssSesi.getSheetByName('JadualGuru'), 2);
    var sesiRphCount = countRowsForEmail(ssSesi.getSheetByName('RPH'), 3);
    var sesiPbdCount = countRowsForEmail(ssSesi.getSheetByName('PBD'), 2);

    if (sesiJadualCount + sesiRphCount + sesiPbdCount > 0) {
      throw new Error(
        'Tidak boleh mengeluarkan guru daripada sesi RPH-' +
          targetSesi +
          ' kerana terdapat rekod dalam Sheet Sesi (Jadual: ' +
          sesiJadualCount +
          ', RPH: ' +
          sesiRphCount +
          ', PBD: ' +
          sesiPbdCount +
          '). Sila gunakan fungsi Nyahaktifkan guru.',
      );
    }

    // 2. Semak Sheet Peribadi Guru (JadualGuru, RPH, PBD)
    var gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    var gsEntry = gsMap[cleanEmail] || {};
    if (gsEntry.s) {
      try {
        var privSs = SpreadsheetApp.openById(gsEntry.s);
        var checkPrivCount = function (tabName) {
          var sh = privSs.getSheetByName(tabName);
          return sh ? Math.max(0, sh.getLastRow() - 1) : 0;
        };
        var pJadual = checkPrivCount('JadualGuru');
        var pRph = checkPrivCount('RPH');
        var pPbd = checkPrivCount('PBD');
        if (pJadual + pRph + pPbd > 0) {
          throw new Error(
            'Tidak boleh mengeluarkan guru kerana Sheet Peribadi sesi RPH-' +
              targetSesi +
              ' sudah mempunyai data (Jadual: ' +
              pJadual +
              ', RPH: ' +
              pRph +
              ', PBD: ' +
              pPbd +
              ').',
          );
        }
      } catch (openErr) {
        if (String(openErr.message || '').indexOf('Tidak boleh mengeluarkan guru') !== -1) {
          throw openErr;
        }
      }
    }

    // 3. Pindahkan Sheet & Folder Peribadi sesi ini ke Trash
    if (gsEntry.s) {
      try {
        DriveApp.getFileById(gsEntry.s).setTrashed(true);
      } catch (eFile) {}
    }
    if (gsEntry.f) {
      try {
        DriveApp.getFolderById(gsEntry.f).setTrashed(true);
      } catch (eFld) {}
    }

    // 4. Padam baris daripada SenaraiGSGuru & kemas kini cache
    var shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
    if (shGsGuru && shGsGuru.getLastRow() > 1) {
      var gsEmails = shGsGuru.getRange(2, 1, shGsGuru.getLastRow() - 1, 1).getValues();
      for (var gi = gsEmails.length - 1; gi >= 0; gi--) {
        if (String(gsEmails[gi][0] || '').trim().toLowerCase() === cleanEmail) {
          shGsGuru.deleteRow(gi + 2);
        }
      }
    }

    delete gsMap[cleanEmail];
    saveSessionGsGuruMap_(targetSesi, gsMap);
    if (typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (invErr) {}
    }

    return {
      email: cleanEmail,
      sesi: targetSesi,
      message: 'Guru ' + cleanEmail + ' berjaya dikeluarkan daripada sesi RPH-' + targetSesi + '.',
    };
  } finally {
    lock.releaseLock();
  }
}

function getWaktuPdpSesiAsOwner_(payload) {
  var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
  var targetSesi = resolveValidSesi_((p && p.sesi) || getDefaultSesi_());
  var sInfo = getSessionInfo(targetSesi, true) || {};
  var extra = (sInfo && sInfo.tetapan_tambahan && typeof sInfo.tetapan_tambahan === 'object') ? sInfo.tetapan_tambahan : {};
  var waktuPdp = Array.isArray(extra.waktu_pdp) ? extra.waktu_pdp : [];

  var sysInfo = loadSystemInfoFromSheet_();
  var allSessions = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
  var importableSessions = [];

  allSessions.forEach(function (otherSesi) {
    if (otherSesi === targetSesi) return;
    try {
      var oInfo = getSessionInfo(otherSesi, false) || {};
      var oExtra = (oInfo && oInfo.tetapan_tambahan && typeof oInfo.tetapan_tambahan === 'object') ? oInfo.tetapan_tambahan : {};
      if (Array.isArray(oExtra.waktu_pdp) && oExtra.waktu_pdp.length > 0) {
        importableSessions.push({
          sesi: otherSesi,
          sets: oExtra.waktu_pdp,
        });
      }
    } catch (e) {}
  });

  return {
    sesi: targetSesi,
    isArchived: String(sInfo.status_sesi || 'aktif').trim().toLowerCase() === 'arkib',
    waktu_pdp: waktuPdp,
    importableSessions: importableSessions,
  };
}

function saveWaktuPdpSesiAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
    var targetSesi = resolveValidSesi_((p && p.sesi) || getDefaultSesi_());
    assertSessionWritable_(targetSesi);

    var ss = getSessionSpreadsheet_(targetSesi);
    var sheetTetapan = ss.getSheetByName('TetapanSesi');
    if (!sheetTetapan) throw new Error('TetapanSesi tidak ditemui bagi sesi ' + targetSesi + '.');

    var currentKv = readKeyValueSheet_(sheetTetapan).map;
    var extraObj = {};
    var rawExtra = String(currentKv.tetapan_tambahan || '').trim();
    if (rawExtra && rawExtra.charAt(0) === '{') {
      try {
        var parsedExtra = JSON.parse(rawExtra);
        if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
          extraObj = parsedExtra;
        }
      } catch (parseErr) {}
    }

    var existingSets = Array.isArray(extraObj.waktu_pdp) ? extraObj.waktu_pdp : [];
    var cleanSets = sanitizeWaktuPdpSets_(p.waktu_pdp || [], existingSets);
    extraObj.waktu_pdp = cleanSets;

    writeKeyValueSheet_(sheetTetapan, {
      tetapan_tambahan: JSON.stringify(extraObj),
    });

    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    var freshSesiInfo = loadSessionInfoFromSheet_(targetSesi);
    robustCacheSet(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, freshSesiInfo, CACHE_TTL_SECONDS);
    if (typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (invErr) {}
    }

    return {
      sesi: targetSesi,
      waktu_pdp: cleanSets,
      sesiInfo: freshSesiInfo,
      message: 'Tetapan Waktu PdP bagi sesi "' + targetSesi + '" berjaya disimpan (' + cleanSets.length + ' set).',
    };
  } finally {
    lock.releaseLock();
  }
}

function checkWaktuPdpUsageAsOwner_(payload) {
  var p = typeof payload === 'string' ? JSON.parse(payload || '{}') : (payload || {});
  var targetSesi = resolveValidSesi_((p && p.sesi) || getDefaultSesi_());
  var targetSetId = normalizeIdSetWaktu_(p && (p.id_set_waktu || p.id));

  if (!targetSetId) {
    return {
      sesi: targetSesi,
      id_set_waktu: '',
      totalSlots: 0,
      teacherCount: 0,
      scheduleCount: 0,
    };
  }

  var ssSesi = getSessionSpreadsheet_(targetSesi);
  var shJadual = ssSesi.getSheetByName('JadualGuru');
  if (!shJadual || shJadual.getLastRow() <= 1) {
    return {
      sesi: targetSesi,
      id_set_waktu: targetSetId,
      totalSlots: 0,
      teacherCount: 0,
      scheduleCount: 0,
    };
  }

  var rows = shJadual.getDataRange().getValues().slice(1);
  var totalSlots = 0;
  var teachersMap = {};
  var schedulesMap = {};

  rows.forEach(function (r) {
    var rowSetId = normalizeIdSetWaktu_(r[10]);
    if (rowSetId === targetSetId) {
      totalSlots++;
      var em = String(r[1] || '').trim().toLowerCase();
      var schName = String(r[2] || '').trim();
      if (em) teachersMap[em] = true;
      if (em || schName) schedulesMap[em + '|' + schName] = true;
    }
  });

  return {
    sesi: targetSesi,
    id_set_waktu: targetSetId,
    totalSlots: totalSlots,
    teacherCount: Object.keys(teachersMap).length,
    scheduleCount: Object.keys(schedulesMap).length,
  };
}
