// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk nRPH_Urusnizom.html
 * Menguruskan tetapan sekolah, pengurusan guru, infrastruktur,
 * takwim/cuti, dan tetapan AI.
 */

function parseRelayPayloadSafe_(payloadJson) {
  if (typeof payloadJson !== 'string') return payloadJson ?? {};
  const trimmed = payloadJson.trim();
  if (!trimmed) return {};
  return JSON.parse(trimmed);
}

function relayWithParsedPayload_(operation, payloadJson, userInfoJsonOptional) {
  let payload;
  try {
    payload = parseRelayPayloadSafe_(payloadJson);
  } catch (parseErr) {
    return {
      success: false,
      data: null,
      error: `Format payload JSON tidak sah: ${parseErr?.message || parseErr}`,
    };
  }
  return apiRelayOwnerOperation(JSON.stringify({ operation, payload }), userInfoJsonOptional);
}

function isPengurusNizomUser_(userInfo) {
  return Boolean(userInfo?.ia_pengurus_nizom);
}

// ==========================================
// TETAPAN SISTEM (TetapanAsas)
// ==========================================

function apiGetSchoolSettings(userInfoJsonOptional) {
  const res = apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_SYSTEM_SETTINGS',
      payload: {},
    }),
    userInfoJsonOptional,
  );
  try {
    if (res && res.success !== false && res.data && !res.data.sheet_sistem_url) {
      let masterId = '';
      try {
        masterId = String(PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID') || '').trim();
      } catch (pErr) {
        /* noop */
      }
      if (!masterId && typeof getMasterSheetIds_ === 'function') {
        const ids = getMasterSheetIds_();
        if (ids && ids.length > 0) masterId = String(ids[0] || '').trim();
      }
      if (masterId) {
        res.data.master_sheet_id = masterId;
        res.data.sheet_sistem_url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(masterId)}/edit`;
      }
    }
  } catch (enrichErr) {
    /* noop */
  }
  return res;
}

function getSystemParentFolder_() {
  const sysSs = getSystemSpreadsheet_();
  try {
    const parents = DriveApp.getFileById(sysSs.getId()).getParents();
    if (parents.hasNext()) return parents.next();
  } catch (e) {
    /* noop */
  }
  return DriveApp.getRootFolder();
}

function ensureSystemSubfolder_(folderId, folderName) {
  const cleanId = String(folderId || '').trim();
  if (cleanId) {
    try {
      const existing = DriveApp.getFolderById(cleanId);
      if (existing && !existing.isTrashed?.()) {
        return cleanId;
      }
    } catch (e) {
      /* noop */
    }
  }
  const parent = getSystemParentFolder_();
  const iter = parent.getFoldersByName(folderName);
  while (iter.hasNext()) {
    const f = iter.next();
    if (!f.isTrashed?.()) {
      return f.getId();
    }
  }
  const created = parent.createFolder(folderName);
  return created.getId();
}

function saveSchoolInfoAsOwner_(p) {
  const payload = typeof p === 'string' ? JSON.parse(p || '{}') : p || {};
  const sheet = getTetapanAsasSheet_();
  const currentKv = readKeyValueSheet_(sheet).map;

  let templateId = String(
    payload.id_gdoc_templat_rph !== undefined ? payload.id_gdoc_templat_rph : currentKv.id_gdoc_templat_rph || '',
  ).trim();
  const currentLogoId = String(
    payload.id_logo_sekolah !== undefined ? payload.id_logo_sekolah : currentKv.id_logo_sekolah || '',
  ).trim();

  if (templateId) {
    try {
      const templateFile = DriveApp.getFileById(templateId);
      if (templateFile.isTrashed() || templateFile.getMimeType() !== MimeType.GOOGLE_DOCS) {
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
      const errMsg = createTemplateErr?.message || createTemplateErr.toString();
      if (!errMsg.includes('permission')) {
        throw createTemplateErr;
      }
    }
  }

  let perkaraFolderId = String(
    payload.id_folder_perkara_rph !== undefined ? payload.id_folder_perkara_rph : currentKv.id_folder_perkara_rph || '',
  ).trim();
  if (!perkaraFolderId) {
    perkaraFolderId = ensureSystemSubfolder_('', 'PerkaraRPH');
  }

  let fotoFolderId = String(
    payload.id_folder_foto_guru !== undefined ? payload.id_folder_foto_guru : currentKv.id_folder_foto_guru || '',
  ).trim();
  if (!fotoFolderId) {
    fotoFolderId = ensureSystemSubfolder_('', 'FotoGuru');
  }

  let arasKelasVal = String(
    payload.aras_kelas !== undefined ? payload.aras_kelas : currentKv.aras_kelas || 'Tingkatan',
  ).trim();
  if (arasKelasVal !== 'Tingkatan' && arasKelasVal !== 'Tahun') {
    arasKelasVal = 'Tingkatan';
  }

  const currentExtra =
    typeof parseTetapanTambahanNizom_ === 'function' ?
      parseTetapanTambahanNizom_(currentKv.tetapan_tambahan_nizom)
    : {
        url_perakam_suara: 'https://zaimuddin.github.io/nizom-RPH/perakam/',
        semak_mikrofon_dalaman: false,
        url_webmcp_bridge: 'https://zaimuddin.github.io/nizom-RPH/webmcp/',
        aktifkan_webmcp: false,
      };

  let incomingExtra = {};
  if (payload.tetapan_tambahan_nizom && typeof payload.tetapan_tambahan_nizom === 'object') {
    incomingExtra = payload.tetapan_tambahan_nizom;
  } else if (typeof payload.tetapan_tambahan_nizom === 'string' && payload.tetapan_tambahan_nizom.trim()) {
    try {
      const parsedExtra = JSON.parse(payload.tetapan_tambahan_nizom.trim());
      if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
        incomingExtra = parsedExtra;
      }
    } catch (extraErr) {}
  }

  const rawUrlPerakam = String(
    incomingExtra.url_perakam_suara !== undefined ?
      incomingExtra.url_perakam_suara
    : currentExtra.url_perakam_suara || '',
  ).trim();
  const urlPerakamVal =
    rawUrlPerakam ||
    (typeof getDefaultUrlPerakamSuara_ === 'function' ? getDefaultUrlPerakamSuara_() : (
      'https://zaimuddin.github.io/nizom-RPH/perakam/'
    ));
  if (!/^https:\/\/[^\s]+$/i.test(urlPerakamVal)) {
    throw new Error('URL Perakam Suara mestilah URL HTTPS yang sah.');
  }

  const rawUrlWebMcp = String(
    incomingExtra.url_webmcp_bridge !== undefined ?
      incomingExtra.url_webmcp_bridge
    : currentExtra.url_webmcp_bridge || '',
  ).trim();
  const urlWebMcpVal = rawUrlWebMcp || 'https://zaimuddin.github.io/nizom-RPH/webmcp/';
  if (!/^https:\/\/[^\s]+$/i.test(urlWebMcpVal)) {
    throw new Error('URL WebMCP Bridge mestilah URL HTTPS yang sah.');
  }

  const semakMikrofonVal =
    incomingExtra.semak_mikrofon_dalaman !== undefined ?
      Boolean(incomingExtra.semak_mikrofon_dalaman)
    : currentExtra.semak_mikrofon_dalaman;

  const aktifkanWebMcpVal =
    incomingExtra.aktifkan_webmcp !== undefined ? Boolean(incomingExtra.aktifkan_webmcp) : currentExtra.aktifkan_webmcp;

  const tetapanTambahanObj = {
    url_perakam_suara: urlPerakamVal,
    semak_mikrofon_dalaman: semakMikrofonVal,
    url_webmcp_bridge: urlWebMcpVal,
    aktifkan_webmcp: aktifkanWebMcpVal,
  };
  const tetapanTambahanStr = JSON.stringify(tetapanTambahanObj);

  const updates = {
    nama_sekolah: String(payload.nama_sekolah || '').trim(),
    emel_sekolah: String(payload.emel_sekolah || '').trim(),
    aras_kelas: arasKelasVal,
    id_logo_sekolah: currentLogoId,
    id_gdoc_templat_rph: templateId,
    id_folder_perkara_rph: perkaraFolderId,
    id_folder_foto_guru: fotoFolderId,
    tetapan_tambahan_nizom: tetapanTambahanStr,
  };
  writeKeyValueSheet_(sheet, updates);
  try {
    PropertiesService.getScriptProperties().setProperty('TETAPAN_TAMBAHAN_NIZOM', tetapanTambahanStr);
  } catch (urlPropErr) {
    /* noop */
  }

  const freshSys = loadSystemInfoFromSheet_();
  robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);

  return {
    message: 'Maklumat asas sistem berjaya disimpan.',
    aras_kelas: arasKelasVal,
    id_gdoc_templat_rph: templateId,
    id_folder_perkara_rph: perkaraFolderId,
    id_folder_foto_guru: fotoFolderId,
    tetapan_tambahan_nizom: tetapanTambahanObj,
    systemInfo: freshSys,
  };
}

function apiSaveSchoolInfo(payloadJson) {
  return relayWithParsedPayload_('SAVE_SYSTEM_INFO', payloadJson);
}

function apiUploadSchoolLogo(payloadJson) {
  return relayWithParsedPayload_('UPLOAD_SCHOOL_LOGO', payloadJson);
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
  const newDocName = 'Templat Gabungan RPH';
  const props = PropertiesService.getScriptProperties();

  const applyTemplateSharing = templateId => {
    try {
      const templateFile = DriveApp.getFileById(templateId);
      templateFile.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      /* noop */
    }
  };

  const validateTemplateId = id => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return '';

    try {
      const file = DriveApp.getFileById(cleanId);
      if (file.isTrashed()) return '';
      if (file.getMimeType() !== MimeType.GOOGLE_DOCS) return '';
      return cleanId;
    } catch (e) {
      return '';
    }
  };

  const persistTemplateId = templateId => {
    props.setProperty('ID_DOC_TEMPLATE_RPH', templateId);
    try {
      const sheet = getTetapanAsasSheet_();
      if (sheet) {
        writeKeyValueSheet_(sheet, { id_gdoc_templat_rph: templateId });
      }
      robustCacheInvalidate_(CACHE_KEY_SYSTEM_INFO);
    } catch (e) {
      /* noop */
    }
  };

  const getLogoId = () => {
    if (logoIdParam && String(logoIdParam).trim()) {
      return String(logoIdParam).trim();
    }
    let id = String(props.getProperty('ID_LOGO_SEKOLAH') || '').trim();
    if (!id) {
      try {
        const sysInfo = loadSystemInfoFromSheet_();
        id = String(sysInfo.id_logo_sekolah || '').trim();
      } catch (e) {
        /* noop */
      }
    }
    return id;
  };

  const resizeInlineLogo = inlineImg => {
    const origW = inlineImg.getWidth();
    const origH = inlineImg.getHeight();
    if (origW > 0 && origH > 0) {
      let targetH = 65;
      let scale = targetH / origH;
      let newW = Math.round(origW * scale);
      if (newW > 180) {
        scale = 180 / origW;
        newW = 180;
        targetH = Math.round(origH * scale);
      }
      inlineImg.setWidth(newW);
      inlineImg.setHeight(targetH);
    }
  };

  const ensureLogoInDoc = (docId, logoId) => {
    if (!docId || !logoId) return;
    try {
      const logoFile = DriveApp.getFileById(logoId);
      const logoBlob = logoFile.getBlob();
      const doc = DocumentApp.openById(docId);
      const body = doc.getBody();
      const firstChild = body.getNumChildren() > 0 ? body.getChild(0) : null;

      let logoParagraph = null;
      if (firstChild && firstChild.getType() === DocumentApp.ElementType.PARAGRAPH) {
        const p = firstChild.asParagraph();
        for (let i = p.getNumChildren() - 1; i >= 0; i--) {
          if (p.getChild(i).getType() === DocumentApp.ElementType.INLINE_IMAGE) {
            p.removeChild(p.getChild(i));
            logoParagraph = p;
          }
        }
      }

      if (!logoParagraph) {
        logoParagraph = body.insertParagraph(0, '');
      }

      const inlineImg = logoParagraph.appendInlineImage(logoBlob);
      resizeInlineLogo(inlineImg);
      logoParagraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      logoParagraph.setSpacingBefore(0);
      logoParagraph.setSpacingAfter(6);
      doc.saveAndClose();
    } catch (err) {
      Logger.log(`ensureLogoInDoc ralat: ${err.toString()}`);
    }
  };

  const currentLogoId = getLogoId();

  // 1) Guna template sedia ada jika sah
  const existingTemplateId = validateTemplateId(props.getProperty('ID_DOC_TEMPLATE_RPH'));
  if (existingTemplateId) {
    ensureLogoInDoc(existingTemplateId, currentLogoId);
    applyTemplateSharing(existingTemplateId);
    persistTemplateId(existingTemplateId);
    return existingTemplateId;
  }

  // 2) Jika ada fail template dalam folder induk Sheet Sistem, guna semula
  const parentFolder = getSystemParentFolder_();
  if (parentFolder) {
    try {
      const files = parentFolder.getFilesByName(newDocName);
      while (files.hasNext()) {
        const candidate = files.next();
        if (!candidate.isTrashed() && candidate.getMimeType() === MimeType.GOOGLE_DOCS) {
          const reusedTemplateId = candidate.getId();
          ensureLogoInDoc(reusedTemplateId, currentLogoId);
          applyTemplateSharing(reusedTemplateId);
          persistTemplateId(reusedTemplateId);
          return reusedTemplateId;
        }
      }
    } catch (e) {
      /* noop */
    }
  }

  // 3) Cipta template baharu jika belum ada
  const LINES_DATA = [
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

  const newDoc = DocumentApp.create(newDocName);
  const newBody = newDoc.getBody();
  newBody.setMarginTop(21.6);
  newBody.setMarginBottom(21.6);
  newBody.setMarginLeft(43.2);
  newBody.setMarginRight(21.6);
  newBody.setPageWidth(595.275);
  newBody.setPageHeight(841.89);

  // Masukkan logo sekolah pada baris pertama sebelum 'Rancangan Pengajaran Harian' jika wujud
  let logoInserted = false;
  if (currentLogoId) {
    try {
      const logoFile = DriveApp.getFileById(currentLogoId);
      const logoBlob = logoFile.getBlob();
      const logoParagraph = newBody.getChild(0).asParagraph();
      const inlineImg = logoParagraph.appendInlineImage(logoBlob);
      resizeInlineLogo(inlineImg);
      logoParagraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      logoParagraph.setSpacingBefore(0);
      logoParagraph.setSpacingAfter(6);
      logoInserted = true;
    } catch (logoErr) {
      Logger.log(`Gagal memasukkan logo sekolah dalam templat baharu: ${logoErr.toString()}`);
      logoInserted = false;
    }
  }

  // Nota: appendPageNumber tidak tersedia pada sesetengah runtime DocumentApp.
  // Fallback tanpa nombor halaman untuk elak Ralat Simpan Sekolah.
  try {
    const footer = newDoc.addFooter();
    const footerParagraph = footer.appendParagraph('');
    footerParagraph.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
    if (typeof footerParagraph.appendPageNumber === 'function') {
      footerParagraph.appendPageNumber();
    }
  } catch (e) {
    /* noop */
  }

  LINES_DATA.forEach((lineData, index) => {
    let newParagraph;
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

    const attributes = {
      [DocumentApp.Attribute.FONT_FAMILY]: lineData.font,
      [DocumentApp.Attribute.BOLD]: lineData.weight === 'Semi Bold',
    };
    if (lineData.color) {
      attributes[DocumentApp.Attribute.FOREGROUND_COLOR] = lineData.color;
    }
    newParagraph.setAttributes(attributes);
  });

  newDoc.saveAndClose();

  const templateId = newDoc.getId();

  if (parentFolder) {
    try {
      const file = DriveApp.getFileById(templateId);
      file.moveTo(parentFolder);
    } catch (e) {
      /* noop */
    }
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
  return relayWithParsedPayload_('CREATE_SESI', payloadJson);
}

function apiUpdateSession(payloadJson) {
  return relayWithParsedPayload_('UPDATE_SESI', payloadJson);
}

function apiRenameSession(payloadJson) {
  return relayWithParsedPayload_('RENAME_SESI', payloadJson);
}

function apiDeleteSession(payloadJson) {
  return relayWithParsedPayload_('DELETE_SESI', payloadJson);
}

function apiSetSesiSemasa(payloadJson) {
  return relayWithParsedPayload_('SET_SESI_SEMASA', payloadJson);
}

function apiScanSenaraiGSGuru(sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'SCAN_SENARAI_GS_GURU',
      payload: { sesi },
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
    const folder = DriveApp.getFolderById(folderId);
    if (folder.isTrashed?.()) return true;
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
      reason: `Terdapat ${Number(knownTeacherCount)} guru berdaftar dalam SenaraiGSGuru.`,
    };
  }
  const cleanFolderId = String(folderId || '').trim();
  if (cleanFolderId && !isFolderCompletelyEmpty_(cleanFolderId)) {
    return {
      empty: false,
      reason: `Folder sesi (${cleanFolderId}) tidak kosong (mengandungi folder atau fail guru).`,
    };
  }
  try {
    const ss = getSessionSpreadsheet_(sesi);
    const tabsToCheck = ['SenaraiGSGuru', 'RPH', 'JadualGuru', 'RPT', 'PBD', 'KehadiranMurid', 'GoogleClassroom'];
    for (const tabName of tabsToCheck) {
      const sh = ss.getSheetByName(tabName);
      if (sh && sh.getLastRow() > 1) {
        return {
          empty: false,
          reason: `Tab "${tabName}" dalam RPH-${sesi} sudah mempunyai ${sh.getLastRow() - 1} rekod.`,
        };
      }
    }
  } catch (e) {
    /* noop */
  }
  return { empty: true, reason: '' };
}

function appendRowExplicitSafe_(sheet, rowValues) {
  if (!sheet || !Array.isArray(rowValues) || rowValues.length === 0) return;
  const targetRow = Math.max(sheet.getLastRow(), 0) + 1;
  const maxRows = sheet.getMaxRows();
  if (targetRow > maxRows) {
    sheet.insertRowsAfter(maxRows, targetRow - maxRows);
  }
  ensureSheetMinColumns_(sheet, rowValues.length);
  sheet.getRange(targetRow, 1, 1, rowValues.length).setValues([rowValues]);
}

function ensureSenaraiGsGuruHeader_(shGsGuru) {
  if (!shGsGuru) return;
  const headers = ['emel_guru', 'id_gsheet_rph', 'id_gdrive_folder_rph', 'id_gcalendar_rph', 'tarikh_tamat_sesi'];
  if (shGsGuru.getLastRow() === 0) {
    ensureSheetMinColumns_(shGsGuru, headers.length);
    shGsGuru.getRange(1, 1, 1, headers.length).setValues([headers]);
    return;
  }
  try {
    ensureSheetMinColumns_(shGsGuru, 5);
    if (shGsGuru.getLastColumn() < 5 || !String(shGsGuru.getRange(1, 5).getValue() || '').trim()) {
      shGsGuru.getRange(1, 5).setValue('tarikh_tamat_sesi');
    }
  } catch (e) {
    /* noop */
  }
}

function ensureSenaraiGuruHeader_(shGuru) {
  if (!shGuru) return;
  if (typeof ensureSenaraiGuruTarikhAkhirHeader_ === 'function') {
    ensureSenaraiGuruTarikhAkhirHeader_(shGuru);
    return;
  }
  try {
    ensureSheetMinColumns_(shGuru, 13);
    if (shGuru.getLastColumn() < 13 || !String(shGuru.getRange(1, 13).getValue() || '').trim()) {
      shGuru.getRange(1, 13).setValue('tarikh_akhir_aktif');
    }
  } catch (e) {
    /* noop */
  }
}

function getSafeOnTimeConfig_(rawCfg) {
  if (typeof sanitizePantauOnTimeConfig_ === 'function') {
    return sanitizePantauOnTimeConfig_(rawCfg);
  }
  const obj = rawCfg && typeof rawCfg === 'object' ? rawCfg : {};
  let kaedah = String(obj.kaedah || 'sebelum_minggu_berikutnya').trim();
  if (
    kaedah !== 'sebelum_minggu_berikutnya' &&
    kaedah !== 'hari_selepas_tarikh_rph' &&
    kaedah !== 'sebelum_minggu_semasa'
  ) {
    kaedah = 'sebelum_minggu_berikutnya';
  }
  const maxDays = kaedah === 'sebelum_minggu_semasa' ? 7 : 14;
  let hari = parseInt(obj.hari_tambahan, 10);
  if (Number.isNaN(hari) || hari < 0) hari = 0;
  if (hari > maxDays) hari = maxDays;
  return { kaedah, hari_tambahan: hari };
}

function buildSessionBackupSummary_(sInfo, liveTriggerCount) {
  const info = sInfo && typeof sInfo === 'object' ? sInfo : {};
  const rawFolders = String(info.id_gdrive_folder_sesi_salinan || '').trim();
  let folderCount = 0;
  if (typeof parseBackupFolderIds_ === 'function') {
    folderCount = parseBackupFolderIds_(rawFolders).length;
  } else if (rawFolders) {
    folderCount = rawFolders.split(/[|,\r\n]+/).filter(x => String(x || '').trim().length > 0).length;
  }

  const rawSandaran = info.tetapan_tambahan?.sandaran || {};
  const cfg =
    typeof sanitizeBackupConfig_ === 'function' ?
      sanitizeBackupConfig_(rawSandaran)
    : {
        aktif: rawSandaran.aktif === true,
        mod: String(rawSandaran.mod || 'harian').toLowerCase() === 'mingguan' ? 'mingguan' : 'harian',
        selang_hari: Math.max(1, parseInt(rawSandaran.selang_hari, 10) || 1),
        hari_minggu: String(rawSandaran.hari_minggu || 'FRIDAY').toUpperCase(),
        jam: Number.isNaN(parseInt(rawSandaran.jam, 10)) ? 2 : Math.max(0, Math.min(23, parseInt(rawSandaran.jam, 10))),
      };

  const dayMap = {
    MONDAY: 'Isnin',
    TUESDAY: 'Selasa',
    WEDNESDAY: 'Rabu',
    THURSDAY: 'Khamis',
    FRIDAY: 'Jumaat',
    SATURDAY: 'Sabtu',
    SUNDAY: 'Ahad',
  };
  const jamVal = Math.max(0, Math.min(23, parseInt(cfg.jam, 10) || 0));
  const jamStart = `${String(jamVal).padStart(2, '0')}:00`;
  const jamEnd = `${String((jamVal + 1) % 24).padStart(2, '0')}:00`;
  let scheduleLabel = 'Belum dijadualkan';
  if (cfg.aktif) {
    if (cfg.mod === 'mingguan') {
      scheduleLabel = `Setiap ${dayMap[cfg.hari_minggu] || 'Jumaat'} (${jamStart} – ${jamEnd})`;
    } else {
      scheduleLabel = `${cfg.selang_hari <= 1 ? 'Setiap hari' : `Setiap ${cfg.selang_hari} hari`} (${jamStart} – ${jamEnd})`;
    }
  }

  const trigCount =
    liveTriggerCount === null || liveTriggerCount === undefined ? null : Math.max(0, Number(liveTriggerCount) || 0);
  const isActive = trigCount === null ? Boolean(cfg.aktif) : Boolean(cfg.aktif && trigCount > 0);

  return {
    folderCount,
    aktif: isActive,
    configAktif: Boolean(cfg.aktif),
    triggerCount:
      trigCount === null ?
        cfg.aktif ?
          1
        : 0
      : trigCount,
    scheduleLabel,
  };
}

function getSesiListAsOwner_() {
  const sysInfo = getSystemInfo_(true);
  const reg = sysInfo.peta_sesi || {};
  const sesiList = sysInfo.senarai_sesi || [];
  const items = [];

  let backupTrigCountBySesi = {};
  try {
    const bkTrigMap = typeof readBackupTriggerMap_ === 'function' ? readBackupTriggerMap_() : {};
    const bkHandlerName =
      typeof BACKUP_TRIGGER_HANDLER === 'string' ? BACKUP_TRIGGER_HANDLER : 'handleScheduledSessionBackupTrigger';
    const projTrigs = ScriptApp.getProjectTriggers();
    for (const trItem of projTrigs) {
      if (trItem.getHandlerFunction() !== bkHandlerName) continue;
      const trUid = String(trItem.getUniqueId() || '');
      const trSesi = String(bkTrigMap[trUid] || '').trim();
      if (trSesi) {
        backupTrigCountBySesi[trSesi] = (backupTrigCountBySesi[trSesi] || 0) + 1;
      }
    }
  } catch (trigErr) {
    backupTrigCountBySesi = null;
  }

  sesiList.forEach(sesiKey => {
    const entry = reg[sesiKey] || {};
    let sInfo = {};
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
        id_gsheet_sesi_murid: '',
        id_gdrive_folder_sesi_rph: entry.f || '',
        id_gdrive_folder_sesi_salinan: '',
        id_gcalendar_rph: '',
      };
    }

    const gsMap = getSessionGsGuruMap_(sesiKey, true) || {};
    const teacherCount = Object.keys(gsMap).length;
    const folderId = sInfo.id_gdrive_folder_sesi_rph || entry.f || '';
    const emptyCheck = checkSessionEmptyForModify_(sesiKey, folderId, teacherCount);
    const liveTrigCount = backupTrigCountBySesi === null ? null : backupTrigCountBySesi[sesiKey] || 0;

    items.push({
      sesi: sesiKey,
      isDefault: sesiKey === sysInfo.sesi_semasa,
      tahun_persekolahan: sInfo.tahun_persekolahan || sesiKey,
      status_sesi: sInfo.status_sesi || 'aktif',
      hari_cuti_minggu: sInfo.hari_cuti_minggu || '',
      tarikh_mula_persekolahan: sInfo.tarikh_mula_persekolahan || '',
      tarikh_akhir_persekolahan: sInfo.tarikh_akhir_persekolahan || '',
      id_gsheet_sesi_rph: sInfo.id_gsheet_sesi_rph || entry.s || '',
      id_gsheet_sesi_murid: sInfo.id_gsheet_sesi_murid || '',
      id_gdrive_folder_sesi_rph: folderId,
      id_gdrive_folder_sesi_salinan: sInfo.id_gdrive_folder_sesi_salinan || '',
      id_gcalendar_rph: sInfo.id_gcalendar_rph || '',
      sandaran_summary: buildSessionBackupSummary_(sInfo, liveTrigCount),
      ketepatan_masa_rph: getSafeOnTimeConfig_(sInfo?.tetapan_tambahan?.ketepatan_masa_rph),
      waktu_pdp: Array.isArray(sInfo?.tetapan_tambahan?.waktu_pdp) ? sInfo.tetapan_tambahan.waktu_pdp : [],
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
  const clean = String(name || '').trim();
  if (!/^[A-Za-z0-9_-]{2,20}$/.test(clean)) {
    throw new Error(
      'Nama sesi mestilah 2 hingga 20 aksara (huruf, nombor, "-" atau "_" sahaja, tanpa ruang/simbol "|").',
    );
  }
  return clean;
}

function parseYmdToDate_(ymdStr) {
  const match = String(ymdStr || '')
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return d;
}

function createSessionAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');

  let createdFolder = null;
  let createdSheetFile = null;

  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const sesi = validateSessionNameFormat_(p.tahun_persekolahan || p.sesi);
    const hariCuti = String(p.hari_cuti_minggu || '').trim();
    const mulaStr = String(p.tarikh_mula_persekolahan || '').trim();
    const akhirStr = String(p.tarikh_akhir_persekolahan || '').trim();

    if (!hariCuti || !mulaStr || !akhirStr) {
      throw new Error('Sila lengkapkan hari cuti minggu, tarikh mula, dan tarikh akhir persekolahan.');
    }
    const mulaDate = parseYmdToDate_(mulaStr);
    const akhirDate = parseYmdToDate_(akhirStr);
    if (!mulaDate || !akhirDate || mulaDate > akhirDate) {
      throw new Error('Tarikh mula persekolahan mestilah sebelum atau sama dengan tarikh akhir.');
    }

    const sysInfo = loadSystemInfoFromSheet_();
    const existingLower = (sysInfo.senarai_sesi || []).map(s => String(s).toLowerCase());
    if (existingLower.includes(sesi.toLowerCase())) {
      throw new Error(`Sesi "${sesi}" sudah wujud dalam senarai_sesi.`);
    }

    const parentFolder = getSystemParentFolder_();
    const targetName = `RPH-${sesi}`;

    // Pastikan tiada fail/folder bernama RPH-<sesi> yang belum terbuang di folder induk
    const existingFolders = parentFolder.getFoldersByName(targetName);
    while (existingFolders.hasNext()) {
      if (!existingFolders.next().isTrashed()) {
        throw new Error(`Folder Drive "${targetName}" sudah wujud di folder induk.`);
      }
    }
    const existingFiles = parentFolder.getFilesByName(targetName);
    while (existingFiles.hasNext()) {
      if (!existingFiles.next().isTrashed()) {
        throw new Error(`Fail Sheet "${targetName}" sudah wujud di folder induk.`);
      }
    }

    // 1. Cipta Folder Sesi
    createdFolder = parentFolder.createFolder(targetName);
    const folderId = createdFolder.getId();

    // 2. Cipta Sheet Sesi dan pindah ke folder induk
    const ss = SpreadsheetApp.create(targetName);
    const sheetId = ss.getId();
    createdSheetFile = DriveApp.getFileById(sheetId);
    createdSheetFile.moveTo(parentFolder);

    // 3. Cipta tab struktur rasmi sesi
    const mulaYmd = formatDateYMD(mulaDate);
    const akhirYmd = formatDateYMD(akhirDate);
    const shTetapan = ss.insertSheet('TetapanSesi');
    shTetapan.getRange(1, 2, 11, 1).setNumberFormat('@');
    shTetapan.getRange(1, 1, 11, 2).setValues([
      ['tahun_persekolahan', sesi],
      ['status_sesi', 'aktif'],
      ['hari_cuti_minggu', hariCuti],
      ['tarikh_mula_persekolahan', mulaYmd],
      ['tarikh_akhir_persekolahan', akhirYmd],
      ['id_gsheet_sesi_rph', sheetId],
      ['id_gdrive_folder_sesi_rph', folderId],
      ['id_gdrive_folder_sesi_salinan', String(p.id_gdrive_folder_sesi_salinan || '').trim()],
      ['id_gcalendar_rph', String(p.id_gcalendar_rph || '').trim()],
      ['tetapan_tambahan', '{}'],
      ['id_gsheet_sesi_murid', ''],
    ]);

    const shGsGuru = ss.insertSheet('SenaraiGSGuru');
    shGsGuru
      .getRange(1, 1, 1, 5)
      .setValues([['emel_guru', 'id_gsheet_rph', 'id_gdrive_folder_rph', 'id_gcalendar_rph', 'tarikh_tamat_sesi']]);

    const shKalendar = ss.insertSheet('KalendarCuti');
    shKalendar
      .getRange(1, 1, 1, 5)
      .setValues([['kod_minggu', 'hari', 'tarikh', 'keterangan_cuti', 'tarikh_ganti_persekolahan']]);

    const jadualHeaders = [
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
    ];
    const shJadual = ss.insertSheet('JadualGuru');
    shJadual.getRange(1, 1, 1, jadualHeaders.length).setValues([jadualHeaders]);

    const rphHeaders = [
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
      'kehadiran',
    ];
    const shRph = ss.insertSheet('RPH');
    shRph.getRange(1, 1, 1, rphHeaders.length).setValues([rphHeaders]);

    const shRpt = ss.insertSheet('RPT');
    shRpt
      .getRange(1, 1, 1, 8)
      .setValues([
        [
          'id',
          'id_mata_pelajaran',
          'minggu',
          'rpt',
          'tarikh_suntingan',
          'emel_penyunting',
          'status_minggu',
          'catatan_panitia',
        ],
      ]);

    const shPbd = ss.insertSheet('PBD');
    shPbd.getRange(1, 1, 1, PBD_SHEET_HEADERS.length).setValues([PBD_SHEET_HEADERS]);

    const shKehadiran = ss.insertSheet('KehadiranMurid');
    shKehadiran.getRange(1, 1, 1, KEHADIRAN_SESSION_SHEET_HEADERS.length).setValues([KEHADIRAN_SESSION_SHEET_HEADERS]);

    if (typeof ensureGoogleClassroomSheet_ === 'function') {
      ensureGoogleClassroomSheet_(ss);
    } else {
      const shGc = ss.insertSheet('GoogleClassroom');
      shGc
        .getRange(1, 1, 1, 13)
        .setValues([
          [
            'id_rekod',
            'kunci_unik',
            'sesi',
            'emel_guru',
            'mata_pelajaran',
            'kelas',
            'id_kursus_gc',
            'kod_kelas',
            'pautan_kursus',
            'status_kursus',
            'co_teachers',
            'tarikh_cipta',
            'tarikh_kemaskini',
          ],
        ]);
    }

    const defSheet = ss.getSheetByName('Sheet1');
    if (defSheet) ss.deleteSheet(defSheet);
    if (typeof formatSemuaLembaranSheetSesi_ === 'function') {
      try {
        formatSemuaLembaranSheetSesi_(ss);
      } catch (fmtSesiErr) {
        Logger.log(`createSessionAsOwner_ amaran format Sheet Sesi (${sesi}): ${fmtSesiErr?.message || fmtSesiErr}`);
      }
    }
    SpreadsheetApp.flush();

    // 4. Kemas kini TetapanAsas (senarai_sesi, peta_sesi, sesi_semasa)
    const newList = [...(sysInfo.senarai_sesi || []), sesi];
    const reg = sysInfo.peta_sesi || {};
    reg[sesi] = { s: sheetId, f: folderId };
    let nextDefault = sysInfo.sesi_semasa || sesi;
    if (p.setAsDefault === true || !sysInfo.sesi_semasa) {
      nextDefault = sesi;
    }

    const sheetAsas = getTetapanAsasSheet_();
    writeKeyValueSheet_(sheetAsas, {
      senarai_sesi: newList.join('|'),
      sesi_semasa: nextDefault,
      peta_sesi: JSON.stringify(reg),
    });

    // 5. Segarkan cache sistem, sesi & KalendarCuti
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    const freshSys = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    saveSesiRegistryMap_(reg);
    const sesiInfo = loadSessionInfoFromSheet_(sesi);
    robustCacheSet_(CACHE_KEY_SESI_INFO_PREFIX + sesi, sesiInfo, CACHE_TTL_SECONDS);
    saveSessionGsGuruMap_(sesi, {});

    ensureKalendarDates(sesi);
    const weeks = generateCalendarWeeks(true, sesi);
    syncKalendarCutiWeekCodes_(sesi, weeks);
    sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, sesi, weeks, CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, sesi, [], CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_CUTI_LIST, sesi, [], CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_CLASS_LIST, sesi, [], CACHE_TTL_SECONDS);

    return {
      message: `Sesi "${sesi}" (RPH-${sesi}) berjaya diwujudkan.`,
      sesi,
      id_gsheet_sesi_rph: sheetId,
      id_gdrive_folder_sesi_rph: folderId,
      sesiListData: getSesiListAsOwner_(),
    };
  } catch (err) {
    // Rollback Drive artifacts if created before error
    try {
      if (createdSheetFile) createdSheetFile.setTrashed(true);
    } catch (e1) {
      /* noop */
    }
    try {
      if (createdFolder) createdFolder.setTrashed(true);
    } catch (e2) {
      /* noop */
    }
    throw err;
  } finally {
    lock.releaseLock();
  }
}

function updateSessionAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const sesi = resolveValidSesi_(p.sesi || p.tahun_persekolahan);
    const hariCuti = String(p.hari_cuti_minggu || '').trim();
    const mulaStr = String(p.tarikh_mula_persekolahan || '').trim();
    const akhirStr = String(p.tarikh_akhir_persekolahan || '').trim();
    const statusSesi =
      (
        String(p.status_sesi || 'aktif')
          .trim()
          .toLowerCase() === 'arkib'
      ) ?
        'arkib'
      : 'aktif';

    if (!hariCuti || !mulaStr || !akhirStr) {
      throw new Error('Hari cuti minggu, tarikh mula, dan tarikh akhir wajib diisi.');
    }
    const mulaDate = parseYmdToDate_(mulaStr);
    const akhirDate = parseYmdToDate_(akhirStr);
    if (!mulaDate || !akhirDate || mulaDate > akhirDate) {
      throw new Error('Tarikh mula mestilah sebelum atau sama dengan tarikh akhir.');
    }

    const ss = getSessionSpreadsheet_(sesi);
    const sheetTetapan = ss.getSheetByName('TetapanSesi');
    if (!sheetTetapan) throw new Error('TetapanSesi tidak ditemui.');

    const currentKv = readKeyValueSheet_(sheetTetapan).map;
    const oldStatusSesi = String(currentKv.status_sesi || 'aktif')
      .trim()
      .toLowerCase();
    const oldMulaYmd = kalendarDateCellToYmd_(currentKv.tarikh_mula_persekolahan);
    const oldAkhirYmd = kalendarDateCellToYmd_(currentKv.tarikh_akhir_persekolahan);
    const normalizeWeekendSig_ = raw =>
      String(raw || '')
        .split(',')
        .map(s => s.trim().toLowerCase())
        .filter(Boolean)
        .sort()
        .join(',');
    const calendarChanged =
      oldMulaYmd !== formatDateYMD(mulaDate) ||
      oldAkhirYmd !== formatDateYMD(akhirDate) ||
      normalizeWeekendSig_(currentKv.hari_cuti_minggu) !== normalizeWeekendSig_(hariCuti);

    const updates = {
      status_sesi: statusSesi,
      hari_cuti_minggu: hariCuti,
      tarikh_mula_persekolahan: formatDateYMD(mulaDate),
      tarikh_akhir_persekolahan: formatDateYMD(akhirDate),
      id_gcalendar_rph: String(p.id_gcalendar_rph || '').trim(),
    };
    if (p.id_gdrive_folder_sesi_salinan !== undefined) {
      updates.id_gdrive_folder_sesi_salinan = String(p.id_gdrive_folder_sesi_salinan || '').trim();
    }

    let onTimeChanged = false;
    let extraObj = {};
    let hasExtraUpdates = false;
    const rawExtra = String(currentKv.tetapan_tambahan || '').trim();
    if (rawExtra && rawExtra.charAt(0) === '{') {
      try {
        const parsedExtra = JSON.parse(rawExtra);
        if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
          extraObj = parsedExtra;
        }
      } catch (parseErr) {
        /* noop */
      }
    }

    if (p.ketepatan_masa_rph && typeof p.ketepatan_masa_rph === 'object') {
      const cleanCfg = getSafeOnTimeConfig_(p.ketepatan_masa_rph);
      const prevCfg = getSafeOnTimeConfig_(extraObj.ketepatan_masa_rph);
      onTimeChanged = prevCfg.kaedah !== cleanCfg.kaedah || prevCfg.hari_tambahan !== cleanCfg.hari_tambahan;
      extraObj.ketepatan_masa_rph = cleanCfg;
      hasExtraUpdates = true;
    }

    if (statusSesi === 'arkib') {
      if (typeof syncSessionBackupTriggerAsOwner_ === 'function') {
        try {
          syncSessionBackupTriggerAsOwner_(sesi, extraObj.sandaran || {}, { disableOnly: true });
        } catch (bkErr) {
          /* noop */
        }
      }
      if (extraObj.sandaran && typeof extraObj.sandaran === 'object' && extraObj.sandaran.aktif) {
        extraObj.sandaran.aktif = false;
        extraObj.sandaran.id_trigger = '';
        hasExtraUpdates = true;
      }
      if (typeof deleteCalendarTriggersForSessionAsOwner_ === 'function') {
        try {
          deleteCalendarTriggersForSessionAsOwner_(sesi);
        } catch (calDelErr) {
          /* noop */
        }
      }
      if (extraObj.kalendar_pdp && typeof extraObj.kalendar_pdp === 'object' && extraObj.kalendar_pdp.aktif) {
        extraObj.kalendar_pdp.aktif = false;
        extraObj.kalendar_pdp.id_trigger_mingguan = '';
        extraObj.kalendar_pdp.id_trigger_harian = '';
        hasExtraUpdates = true;
      }
    }

    let clampedHolidays = [];
    let removedHolidays = [];
    let hasClampedCutiSetsToProject = false;
    let effectiveCutiSets = null;
    if (Array.isArray(extraObj.cuti_sets) && (oldMulaYmd !== formatDateYMD(mulaDate) || oldAkhirYmd !== formatDateYMD(akhirDate))) {
      const clampRes = clampCutiSetsToSessionRange_(
        extraObj.cuti_sets,
        formatDateYMD(mulaDate),
        formatDateYMD(akhirDate),
      );
      extraObj.cuti_sets = clampRes.sets;
      effectiveCutiSets = clampRes.sets;
      clampedHolidays = clampRes.clamped;
      removedHolidays = clampRes.removed;
      hasExtraUpdates = true;
      hasClampedCutiSetsToProject = true;
    }

    if (hasExtraUpdates) {
      updates.tetapan_tambahan = JSON.stringify(extraObj);
    }

    try {
      const kvRows = readKeyValueSheet_(sheetTetapan).rowMap || {};
      ['tarikh_mula_persekolahan', 'tarikh_akhir_persekolahan'].forEach(key => {
        if (kvRows[key]) sheetTetapan.getRange(kvRows[key], 2).setNumberFormat('@');
      });
    } catch (fmtDateErr) {
      /* noop */
    }
    writeKeyValueSheet_(sheetTetapan, updates);

    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    const freshSesiInfo = loadSessionInfoFromSheet_(sesi);
    robustCacheSet_(CACHE_KEY_SESI_INFO_PREFIX + sesi, freshSesiInfo, CACHE_TTL_SECONDS);

    // Jika hari cuti minggu berubah pada sesi aktif yang trigger kalendarnya aktif, selaraskan semula hari trigger mingguan
    if (
      statusSesi !== 'arkib' &&
      normalizeWeekendSig_(currentKv.hari_cuti_minggu) !== normalizeWeekendSig_(hariCuti) &&
      typeof setupCalendarSyncTriggersAsOwner_ === 'function' &&
      extraObj.kalendar_pdp?.aktif === true
    ) {
      const hasDepthVar = typeof __CALENDAR_SCRIPT_LOCK_DEPTH__ !== 'undefined';
      if (hasDepthVar) __CALENDAR_SCRIPT_LOCK_DEPTH__++;
      try {
        setupCalendarSyncTriggersAsOwner_(sesi, true);
      } catch (calReErr) {
        /* noop */
      } finally {
        if (hasDepthVar) __CALENDAR_SCRIPT_LOCK_DEPTH__ = Math.max(0, __CALENDAR_SCRIPT_LOCK_DEPTH__ - 1);
      }
    }

    const kalRes = ensureKalendarDates(sesi) || { totalDays: 0, droppedHolidays: [] };
    if (hasClampedCutiSetsToProject && Array.isArray(effectiveCutiSets)) {
      projectCutiSetsToKalendarSheet_(sesi, effectiveCutiSets);
    }
    const weeks = generateCalendarWeeks(true, sesi);
    syncKalendarCutiWeekCodes_(sesi, weeks);
    sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, sesi, weeks, CACHE_TTL_SECONDS);
    sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, sesi, loadReplacementDaysFromSheet(sesi), CACHE_TTL_SECONDS);
    const freshCutiList = typeof getCutiListAsOwner_ === 'function' ? getCutiListAsOwner_(sesi) : [];
    sessionCacheSet_(CACHE_KEY_CUTI_LIST, sesi, freshCutiList, CACHE_TTL_SECONDS);

    if (
      (onTimeChanged || calendarChanged || oldStatusSesi !== statusSesi) &&
      typeof invalidatePantauSessionCaches_ === 'function'
    ) {
      invalidatePantauSessionCaches_(sesi);
    }

    return {
      message: `Tetapan sesi "${sesi}" berjaya dikemaskini.`,
      sesiInfo: freshSesiInfo,
      sesiListData: getSesiListAsOwner_(),
      calendarChanged,
      droppedHolidays: kalRes.droppedHolidays || [],
      droppedHolidayCount: (kalRes.droppedHolidays || []).length,
      clampedHolidays,
      removedHolidays,
    };
  } finally {
    lock.releaseLock();
  }
}

function setSesiSemasaAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const targetSesi = String(p.sesi || '').trim();
    const sysInfo = loadSystemInfoFromSheet_();
    if (!targetSesi || !(sysInfo.senarai_sesi || []).includes(targetSesi)) {
      throw new Error(`Sesi "${targetSesi}" tiada dalam senarai_sesi.`);
    }
    if (isSessionArchived_(targetSesi)) {
      throw new Error(`Sesi "${targetSesi}" berstatus arkib dan tidak boleh dijadikan sesi semasa.`);
    }
    const oldDefault = sysInfo.sesi_semasa;

    const sheetAsas = getTetapanAsasSheet_();
    writeKeyValueSheet_(sheetAsas, { sesi_semasa: targetSesi });

    // Bersihkan L2 ScriptProperties berat bagi sesi lama untuk jimat kuota 500KB
    if (oldDefault && oldDefault !== targetSesi) {
      const props = PropertiesService.getScriptProperties();
      [CACHE_KEY_CALENDAR_WEEKS, CACHE_KEY_REPLACEMENT_DAYS, CACHE_KEY_CLASS_LIST, CACHE_KEY_CUTI_LIST].forEach(
        baseKey => {
          try {
            props.deleteProperty(`CACHE_${getSessionCacheKey_(baseKey, oldDefault)}`);
          } catch (e) {
            /* noop */
          }
        },
      );
    }

    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    const freshSys = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    refreshAllCaches(targetSesi);

    return {
      message: `Sesi semasa rasmi ditetapkan kepada "${targetSesi}".`,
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
  robustCacheInvalidate_(CACHE_KEY_SESI_INFO_PREFIX + sesi);
  clearSessionGsGuruMap_(sesi);
  try {
    CacheService.getScriptCache().remove(getSessionCacheKey_('jadual_dropdown_options', sesi));
  } catch (e) {
    /* noop */
  }
}

function renameSessionAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const oldSesi = String(p.oldSesi || '').trim();
    const newSesi = validateSessionNameFormat_(p.newSesi);
    if (!oldSesi) throw new Error('Nama sesi asal tidak sah.');
    if (oldSesi === newSesi) throw new Error('Nama sesi baharu sama dengan nama asal.');

    const sysInfo = loadSystemInfoFromSheet_();
    const list = sysInfo.senarai_sesi || [];
    if (!list.includes(oldSesi)) throw new Error(`Sesi "${oldSesi}" tidak dijumpai.`);
    const duplicate = list.some(item => item.toLowerCase() === newSesi.toLowerCase() && item !== oldSesi);
    if (duplicate) throw new Error(`Nama sesi "${newSesi}" sudah digunakan.`);

    const reg = sysInfo.peta_sesi || {};
    const entry = reg[oldSesi] || {};
    const check = checkSessionEmptyForModify_(oldSesi, entry.f);
    if (!check.empty) {
      throw new Error(`Tidak boleh ubah nama sesi "${oldSesi}": ${check.reason}`);
    }

    const newTitle = `RPH-${newSesi}`;
    if (entry.f) {
      DriveApp.getFolderById(entry.f).setName(newTitle);
    }
    if (entry.s) {
      const ss = SpreadsheetApp.openById(entry.s);
      ss.rename(newTitle);
      const shTetapan = ss.getSheetByName('TetapanSesi');
      if (shTetapan) writeKeyValueSheet_(shTetapan, { tahun_persekolahan: newSesi });
    }

    const updatedList = list.map(s => (s === oldSesi ? newSesi : s));
    delete reg[oldSesi];
    reg[newSesi] = entry;
    const updatedDefault = sysInfo.sesi_semasa === oldSesi ? newSesi : sysInfo.sesi_semasa;

    writeKeyValueSheet_(getTetapanAsasSheet_(), {
      senarai_sesi: updatedList.join('|'),
      sesi_semasa: updatedDefault,
      peta_sesi: JSON.stringify(reg),
    });

    purgeSessionCachesAndProps_(oldSesi);
    if (typeof handleSessionRenamedForBackup_ === 'function') {
      handleSessionRenamedForBackup_(oldSesi, newSesi);
    }
    if (typeof handleSessionRenamedForCalendar_ === 'function') {
      handleSessionRenamedForCalendar_(oldSesi, newSesi);
    }
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    const freshSys = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    saveSesiRegistryMap_(reg);
    refreshAllCaches(newSesi);

    return {
      message: `Sesi "${oldSesi}" berjaya ditukar nama kepada "${newSesi}".`,
      newSesi,
      sesiListData: getSesiListAsOwner_(),
    };
  } finally {
    lock.releaseLock();
  }
}

function deleteSessionAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const sesi = String(p.sesi || '').trim();
    const sysInfo = loadSystemInfoFromSheet_();
    const list = sysInfo.senarai_sesi || [];
    if (!list.includes(sesi)) throw new Error(`Sesi "${sesi}" tidak dijumpai.`);
    if (list.length <= 1) {
      throw new Error('Tidak boleh memadam satu-satunya sesi yang tinggal dalam sistem.');
    }

    const reg = sysInfo.peta_sesi || {};
    const entry = reg[sesi] || {};
    const check = checkSessionEmptyForModify_(sesi, entry.f);
    if (!check.empty) {
      throw new Error(`Tidak boleh memadam sesi "${sesi}": ${check.reason}`);
    }

    if (entry.s) {
      try {
        DriveApp.getFileById(entry.s).setTrashed(true);
      } catch (e1) {
        /* noop */
      }
    }
    if (entry.f) {
      try {
        DriveApp.getFolderById(entry.f).setTrashed(true);
      } catch (e2) {
        /* noop */
      }
    }

    const updatedList = list.filter(s => s !== sesi);
    delete reg[sesi];
    const updatedDefault = sysInfo.sesi_semasa === sesi ? updatedList[updatedList.length - 1] : sysInfo.sesi_semasa;

    writeKeyValueSheet_(getTetapanAsasSheet_(), {
      senarai_sesi: updatedList.join('|'),
      sesi_semasa: updatedDefault,
      peta_sesi: JSON.stringify(reg),
    });

    purgeSessionCachesAndProps_(sesi);
    if (typeof handleSessionDeletedForBackup_ === 'function') {
      handleSessionDeletedForBackup_(sesi);
    }
    if (typeof handleSessionDeletedForCalendar_ === 'function') {
      handleSessionDeletedForCalendar_(sesi);
    }
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    const freshSys = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    saveSesiRegistryMap_(reg);
    refreshAllCaches(updatedDefault);

    return {
      message: `Sesi "${sesi}" dipadam (dipindahkan ke Tong Sampah).`,
      sesiListData: getSesiListAsOwner_(),
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Imbas folder sesi (id_gdrive_folder_sesi_rph) untuk mengesan folder & Sheet Persendirian guru,
 * kemas kini Lembaran 'SenaraiGSGuru', dan simpan peta ke Properties/Cache.
 */
function scanAndSyncSenaraiGSGuruAsOwner_(sesi) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');
  try {
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const ssSesi = getSessionSpreadsheet_(targetSesi);
    const sesiInfo = loadSessionInfoFromSheet_(targetSesi);
    const sessionFolderId = String(sesiInfo.id_gdrive_folder_sesi_rph || '').trim();
    if (!sessionFolderId) {
      throw new Error(`ID folder sesi (id_gdrive_folder_sesi_rph) tidak ditemui untuk RPH-${targetSesi}`);
    }

    const sessionFolder = DriveApp.getFolderById(sessionFolderId);
    const ssSys = getSystemSpreadsheet_();
    const shGuru = ssSys.getSheetByName('SenaraiGuru');
    const knownEmails = {};
    if (shGuru && shGuru.getLastRow() > 1) {
      shGuru
        .getRange(2, 1, shGuru.getLastRow() - 1, 1)
        .getValues()
        .forEach(r => {
          const em = String(r[0] || '')
            .trim()
            .toLowerCase();
          if (em) knownEmails[em] = true;
        });
    }

    let shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
    if (!shGsGuru) {
      shGsGuru = ssSesi.insertSheet('SenaraiGSGuru');
    }
    ensureSenaraiGsGuruHeader_(shGsGuru);

    // Kekalkan nilai sedia ada terutamanya id_gcalendar_rph (Lajur D) dan tarikh_tamat_sesi (Lajur E)
    const existingMap = {};
    if (shGsGuru.getLastRow() > 1) {
      const readCols = Math.min(Math.max(shGsGuru.getLastColumn(), 4), 5);
      shGsGuru
        .getRange(2, 1, shGsGuru.getLastRow() - 1, readCols)
        .getValues()
        .forEach(r => {
          const em = String(r[0] || '')
            .trim()
            .toLowerCase();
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

    const warnings = [];
    const newMap = {};
    let matchedCount = 0;
    let missingSheetCount = 0;
    let totalFolders = 0;

    const subfolders = sessionFolder.getFolders();
    while (subfolders.hasNext()) {
      const sub = subfolders.next();
      if (sub.isTrashed?.()) continue;
      totalFolders++;

      const folderNameLower = String(sub.getName() || '')
        .trim()
        .toLowerCase();
      if (!folderNameLower || !folderNameLower.includes('@')) {
        warnings.push(`Folder diabaikan (nama bukan emel): "${sub.getName()}"`);
        continue;
      }
      if (!knownEmails[folderNameLower]) {
        warnings.push(`Folder "${folderNameLower}" tiada dalam SenaraiGuru sistem.`);
      }
      if (newMap[folderNameLower]) {
        warnings.push(`Folder pendua dikesan untuk "${folderNameLower}" — menggunakan folder pertama.`);
        continue;
      }

      const fId = sub.getId();
      const prev = existingMap[folderNameLower] || {};
      const sheetCandidates = [];
      const filesIter = sub.getFilesByType(MimeType.GOOGLE_SHEETS);
      while (filesIter.hasNext()) {
        const f = filesIter.next();
        if (!f.isTrashed?.()) {
          sheetCandidates.push({ id: f.getId(), name: String(f.getName() || '') });
        }
      }

      let detectedSheetId = '';
      // (a) ID sedia ada jika masih wujud dalam folder
      if (prev.s && sheetCandidates.some(c => c.id === prev.s)) {
        detectedSheetId = prev.s;
      }
      // (b) Nama fail bermula dengan emel guru (konvensyen '<emel>,<nama>')
      if (!detectedSheetId) {
        const byPrefix = sheetCandidates.find(c => c.name.toLowerCase().startsWith(folderNameLower));
        if (byPrefix) detectedSheetId = byPrefix.id;
      }
      // (c) Satu-satunya fail Google Sheet dalam folder
      if (!detectedSheetId && sheetCandidates.length === 1) {
        detectedSheetId = sheetCandidates[0].id;
      }
      // (d) Jika masih kabur (>1 fail), semak tab JadualGuru & RPH
      if (!detectedSheetId && sheetCandidates.length > 1) {
        for (const cand of sheetCandidates) {
          try {
            const candidateSs = SpreadsheetApp.openById(cand.id);
            if (candidateSs.getSheetByName('JadualGuru') && candidateSs.getSheetByName('RPH')) {
              detectedSheetId = cand.id;
              break;
            }
          } catch (openErr) {
            /* noop */
          }
        }
      }

      if (detectedSheetId) {
        matchedCount++;
      } else {
        missingSheetCount++;
        warnings.push(`Tiada Sheet RPH peribadi ditemui dalam folder "${folderNameLower}".`);
      }

      newMap[folderNameLower] = {
        s: detectedSheetId,
        f: fId,
        c: prev.c || '',
        t: prev.t || '',
      };
    }

    // Tulis semula rekod yang ditemui dari imbasan bersama Lajur E tarikh_tamat_sesi
    const sortedEmails = Object.keys(newMap).sort();
    const rowsToWrite = sortedEmails.map(em => [em, newMap[em].s, newMap[em].f, newMap[em].c, newMap[em].t]);

    try {
      const activeFilter = shGsGuru.getFilter();
      if (activeFilter) activeFilter.remove();
    } catch (fErr) {
      /* noop */
    }

    ensureSheetMinColumns_(shGsGuru, 5);
    const targetLastRow = 1 + rowsToWrite.length;
    if (shGsGuru.getMaxRows() < targetLastRow) {
      shGsGuru.insertRowsAfter(shGsGuru.getMaxRows(), targetLastRow - shGsGuru.getMaxRows());
    }
    if (rowsToWrite.length > 0) {
      shGsGuru.getRange(2, 1, rowsToWrite.length, 5).setValues(rowsToWrite);
    }
    trimExtraRowsSafe_(shGsGuru, targetLastRow, 5);
    SpreadsheetApp.flush();

    saveSessionGsGuruMap_(targetSesi, newMap);

    return {
      sesi: targetSesi,
      totalFoldersScanned: totalFolders,
      totalTeachersRecorded: sortedEmails.length,
      matchedWithSheet: matchedCount,
      missingSheetCount,
      warnings,
      message: `Imbasan SenaraiGSGuru (${targetSesi}) selesai: ${sortedEmails.length} guru direkodkan (${matchedCount} dengan Sheet RPH).`,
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
  const opts = options && typeof options === 'object' ? options : {};
  const lock = LockService.getScriptLock();
  let gotLock = false;
  try {
    gotLock = lock.tryLock(5000);
  } catch (lockErr) {
    /* noop */
  }

  try {
    const ssSys = getSystemSpreadsheet_();
    const sheetTetapan = ssSys.getSheetByName('TetapanAsas');
    if (!sheetTetapan) {
      throw new Error('Lembaran TetapanAsas tidak dijumpai dalam Sheet Sistem.');
    }

    const parents = DriveApp.getFileById(ssSys.getId()).getParents();
    if (!parents.hasNext()) {
      throw new Error(`Sheet Sistem "${ssSys.getName()}" tidak mempunyai folder induk Google Drive.`);
    }
    const parentFolder = parents.next();
    const kv = readKeyValueSheet_(sheetTetapan).map;

    const isValidFile = (id, requiredMime) => {
      const cleanId = String(id || '').trim();
      if (!cleanId) return false;
      try {
        const f = DriveApp.getFileById(cleanId);
        if (f.isTrashed?.()) return false;
        if (requiredMime && f.getMimeType() !== requiredMime) return false;
        return true;
      } catch (e) {
        return false;
      }
    };

    const isValidFolder = id => {
      const cleanId = String(id || '').trim();
      if (!cleanId) return false;
      try {
        const fld = DriveApp.getFolderById(cleanId);
        if (fld.isTrashed?.()) return false;
        return true;
      } catch (e) {
        return false;
      }
    };

    // 1. Imbas semua fail dalam folder induk Sheet Sistem
    const scannedSheets = {};
    const scannedSheetsLower = {};
    let scannedTemplateId = '';
    let scannedTemplateExact = false;
    let scannedLogoId = '';
    let scannedLogoExact = false;

    const scannedMuridSheets = {};
    const scannedMuridSheetsLower = {};

    const filesIter = parentFolder.getFiles();
    while (filesIter.hasNext()) {
      const file = filesIter.next();
      if (file.isTrashed?.()) continue;
      const fName = String(file.getName() || '').trim();
      const fNameLower = fName.toLowerCase();
      let mime = '';
      try {
        mime = file.getMimeType();
      } catch (mErr) {
        /* noop */
      }

      if (mime === MimeType.GOOGLE_SHEETS) {
        const mSheet = fName.match(/^RPH-(.+)$/i);
        if (mSheet) {
          const sKey = String(mSheet[1] || '').trim();
          if (sKey) {
            if (!scannedSheets[sKey]) scannedSheets[sKey] = file.getId();
            if (!scannedSheetsLower[sKey.toLowerCase()]) {
              scannedSheetsLower[sKey.toLowerCase()] = { key: sKey, id: file.getId() };
            }
          }
        }
        const mMuridSheet = fName.match(/^MURID-(.+)$/i);
        if (mMuridSheet) {
          const mKey = String(mMuridSheet[1] || '').trim();
          if (mKey) {
            if (!scannedMuridSheets[mKey]) scannedMuridSheets[mKey] = file.getId();
            if (!scannedMuridSheetsLower[mKey.toLowerCase()]) {
              scannedMuridSheetsLower[mKey.toLowerCase()] = { key: mKey, id: file.getId() };
            }
          }
        }
      } else if (mime === MimeType.GOOGLE_DOCS) {
        if (fNameLower === 'templat gabungan rph') {
          scannedTemplateId = file.getId();
          scannedTemplateExact = true;
        } else if (!scannedTemplateExact && fNameLower.includes('templat') && fNameLower.includes('rph')) {
          scannedTemplateId = file.getId();
        }
      } else if (mime.startsWith('image/') || /\.(png|jpe?g|webp|svg)$/i.test(fNameLower)) {
        if (fNameLower.startsWith('logo_sekolah')) {
          scannedLogoId = file.getId();
          scannedLogoExact = true;
        } else if (!scannedLogoExact && fNameLower.includes('logo')) {
          scannedLogoId = file.getId();
        }
      }
    }

    // 2. Imbas semua subfolder dalam folder induk Sheet Sistem
    const scannedFolders = {};
    const scannedFoldersLower = {};
    let scannedPerkaraFolderId = '';
    let scannedFotoFolderId = '';

    const foldersIter = parentFolder.getFolders();
    while (foldersIter.hasNext()) {
      const sub = foldersIter.next();
      if (sub.isTrashed?.()) continue;
      const dName = String(sub.getName() || '').trim();
      const dNameLower = dName.toLowerCase();

      const mFld = dName.match(/^RPH-(.+)$/i);
      if (mFld) {
        const fSesi = String(mFld[1] || '').trim();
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
    let existingReg = {};
    if (kv.peta_sesi) {
      try {
        const parsed = typeof kv.peta_sesi === 'string' ? JSON.parse(kv.peta_sesi) : kv.peta_sesi;
        if (parsed && typeof parsed === 'object') existingReg = parsed;
      } catch (parseErr) {
        /* noop */
      }
    }

    const orderedKeys = [];
    const seenLower = {};
    const pushUniqueKey = k => {
      const clean = String(k || '').trim();
      if (!clean) return;
      const low = clean.toLowerCase();
      if (seenLower[low]) return;
      seenLower[low] = clean;
      orderedKeys.push(clean);
    };

    const existingList = parseSenaraiSesi_(kv.senarai_sesi);
    existingList.forEach(pushUniqueKey);
    Object.keys(existingReg).forEach(pushUniqueKey);

    const discoveredNewKeys = [];
    Object.keys(scannedSheets).forEach(k => {
      if (!seenLower[k.toLowerCase()]) discoveredNewKeys.push(k);
    });
    Object.keys(scannedFolders).forEach(k => {
      if (!seenLower[k.toLowerCase()] && !discoveredNewKeys.includes(k)) discoveredNewKeys.push(k);
    });
    discoveredNewKeys.sort();
    discoveredNewKeys.forEach(pushUniqueKey);

    const repairedReg = {};
    const repairedSessions = [];
    const missingSheets = [];
    const missingFolders = [];

    orderedKeys.forEach(sKey => {
      const existingEntry = existingReg[sKey] || {};
      const curS = String(existingEntry.s || '').trim();
      const curF = String(existingEntry.f || '').trim();
      const lowKey = sKey.toLowerCase();

      let validS = isValidFile(curS, MimeType.GOOGLE_SHEETS) ? curS : '';
      if (!validS) {
        validS = scannedSheets[sKey] || scannedSheetsLower[lowKey]?.id || '';
      }

      let validF = isValidFolder(curF) ? curF : '';
      if (!validF) {
        validF = scannedFolders[sKey] || scannedFoldersLower[lowKey]?.id || '';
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
    const repairedSesiList = orderedKeys.filter(k => Boolean(repairedReg[k]) || existingList.includes(k));

    const currentSemasa = String(kv.sesi_semasa || '').trim();
    let validSemasa = currentSemasa && repairedReg[currentSemasa]?.s ? currentSemasa : '';
    if (!validSemasa) {
      for (let rIdx = repairedSesiList.length - 1; rIdx >= 0; rIdx--) {
        const cand = repairedSesiList[rIdx];
        if (repairedReg[cand]?.s) {
          validSemasa = cand;
          break;
        }
      }
      if (!validSemasa && repairedSesiList.length > 0) {
        validSemasa = repairedSesiList[repairedSesiList.length - 1];
      }
    }

    const updates = {
      senarai_sesi: repairedSesiList.join('|'),
      sesi_semasa: validSemasa,
      peta_sesi: JSON.stringify(repairedReg),
    };

    const repairedGlobalKeys = [];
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
      Object.keys(repairedReg).forEach(sKey => {
        const entry = repairedReg[sKey];
        if (!entry?.s) return;
        try {
          const ssSesi = SpreadsheetApp.openById(entry.s);
          const shTetapanSesi = ssSesi.getSheetByName('TetapanSesi');
          if (!shTetapanSesi) return;
          const sKv = readKeyValueSheet_(shTetapanSesi).map;
          const sUpdates = {};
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
          const curMuridId = String(sKv.id_gsheet_sesi_murid || '').trim();
          if (!curMuridId || !isValidFile(curMuridId, MimeType.GOOGLE_SHEETS)) {
            const autoMuridId = scannedMuridSheets[sKey] || scannedMuridSheetsLower[sKey.toLowerCase()]?.id || '';
            if (autoMuridId) {
              sUpdates.id_gsheet_sesi_murid = autoMuridId;
            }
          }
          if (Object.keys(sUpdates).length > 0) {
            writeKeyValueSheet_(shTetapanSesi, sUpdates);
          }
        } catch (syncSesiErr) {
          Logger.log(`AMARAN: Gagal menyelaras TetapanSesi RPH-${sKey}: ${syncSesiErr.toString()}`);
        }
      });
    }

    // 5. Kemas kini Properties & ScriptCache sistem
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    saveSesiRegistryMap_(repairedReg);
    const freshSys = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);

    return {
      parentFolderName: parentFolder.getName(),
      parentFolderId: parentFolder.getId(),
      peta_sesi: repairedReg,
      senarai_sesi: repairedSesiList,
      sesi_semasa: validSemasa,
      repairedSessions,
      missingSheets,
      missingFolders,
      repairedGlobalKeys,
      message: `Imbasan & pemulihan struktur sistem selesai (${Object.keys(repairedReg).length} sesi dipetakan: ${repairedSesiList.join(', ') || '-'}).`,
    };
  } finally {
    if (gotLock) {
      try {
        lock.releaseLock();
      } catch (e) {
        /* noop */
      }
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
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sibuk mengemaskini peranan guru. Sila cuba sebentar lagi.');
  }
  try {
    const updates =
      Array.isArray(payload) ? payload
      : Array.isArray(payload?.updates) ? payload.updates
      : [];
    const colMap = {
      ia_pengesah_rph: 7,
      ia_pentadbir_sekolah: 8,
      ia_pengurus_nizom: 9,
      ia_pelawat: 10,
      aktif: 12,
    };

    const sheet = getSheetByNameSafe_('SenaraiGuru');
    const data = sheet.getDataRange().getValues();
    const emailRowMap = {};
    const finalPengurusByEmail = {};
    const finalAktifByEmail = {};
    let hadActivePengurusBefore = false;

    for (let i = 1; i < data.length; i++) {
      const rowEmail = String(data[i][0] || '')
        .trim()
        .toLowerCase();
      if (!rowEmail) continue;
      emailRowMap[rowEmail] = i + 1;
      const isPeng =
        String(data[i][8] || '')
          .trim()
          .toLowerCase() === 'ya';
      const isAktif =
        String(data[i][11] || '')
          .trim()
          .toLowerCase() === 'ya';
      finalPengurusByEmail[rowEmail] = isPeng;
      finalAktifByEmail[rowEmail] = isAktif;
      if (isPeng && isAktif) hadActivePengurusBefore = true;
    }

    // Normalisasi mutual exclusivity ia_pelawat dan sahkan sekurang-kurangnya seorang Pengurus aktif kekal wujud
    const normalizedUpdates = [];
    for (const u of updates) {
      if (!u?.email || !u.changes || typeof u.changes !== 'object') continue;
      const cleanEmail = String(u.email).trim().toLowerCase();
      if (!emailRowMap[cleanEmail]) continue;
      const nextChanges = { ...u.changes };

      if (nextChanges.ia_pelawat === true) {
        nextChanges.ia_pengesah_rph = false;
        nextChanges.ia_pentadbir_sekolah = false;
        nextChanges.ia_pengurus_nizom = false;
      } else if (
        nextChanges.ia_pengesah_rph === true ||
        nextChanges.ia_pentadbir_sekolah === true ||
        nextChanges.ia_pengurus_nizom === true
      ) {
        nextChanges.ia_pelawat = false;
      }

      if (Object.prototype.hasOwnProperty.call(nextChanges, 'ia_pengurus_nizom')) {
        finalPengurusByEmail[cleanEmail] = Boolean(nextChanges.ia_pengurus_nizom);
      }
      if (Object.prototype.hasOwnProperty.call(nextChanges, 'aktif')) {
        finalAktifByEmail[cleanEmail] = Boolean(nextChanges.aktif);
      }
      normalizedUpdates.push({ email: cleanEmail, rowIndex: emailRowMap[cleanEmail], changes: nextChanges });
    }

    if (hadActivePengurusBefore) {
      const remainingActivePengurus = Object.keys(finalPengurusByEmail).filter(
        em => finalPengurusByEmail[em] && finalAktifByEmail[em],
      ).length;
      if (remainingActivePengurus === 0) {
        throw new Error('Sekurang-kurangnya seorang Pengurus Aplikasi (ia_pengurus_nizom) aktif mesti kekal wujud.');
      }
    }

    let updateCount = 0;
    const touchedEmails = new Set();

    for (const item of normalizedUpdates) {
      for (const [key, rawVal] of Object.entries(item.changes)) {
        if (colMap[key]) {
          sheet.getRange(item.rowIndex, colMap[key]).setValue(rawVal ? 'ya' : '');
          updateCount++;
          touchedEmails.add(item.email);
        }
      }
    }

    touchedEmails.forEach(em => {
      try {
        refreshUserInfoCache(em);
      } catch (e) {
        /* noop */
      }
    });

    return { message: `${updateCount} status berjaya dikemaskini.` };
  } finally {
    lock.releaseLock();
  }
}

function apiUpdateTeacherStatusBatch(payloadJson) {
  return relayWithParsedPayload_('UPDATE_TEACHER_STATUS_BATCH', payloadJson);
}

function generateInfrastructureBatchAsOwner_(payload) {
  const rawEmails = payload?.emails;
  const targetSesi = resolveValidSesi_(payload?.sesi || getDefaultSesi_());
  assertSessionWritable_(targetSesi);

  if (!Array.isArray(rawEmails) || rawEmails.length === 0) {
    throw new Error('Tiada senarai emel diberikan.');
  }

  // Nyah-pendua sambil kekalkan susunan asal
  const seenEmails = {};
  const orderedEmails = [];
  rawEmails.forEach(em => {
    const clean = String(em || '')
      .trim()
      .toLowerCase();
    if (clean && !seenEmails[clean]) {
      seenEmails[clean] = true;
      orderedEmails.push(clean);
    }
  });
  if (orderedEmails.length === 0) {
    throw new Error('Tiada emel sah diberikan.');
  }

  const maxDurationMs = Math.min(
    Math.max(Number(payload?.maxDurationMs) || INFRA_BATCH_DEFAULT_MAX_DURATION_MS_, 10000),
    35000,
  );
  const microBatchSize = Math.min(
    Math.max(parseInt(payload?.concurrency, 10) || INFRA_DRIVE_FETCHALL_CONCURRENCY_, 1),
    5,
  );

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sedang menjana infrastruktur guru lain. Sila cuba sebentar lagi.');
  }

  const startedAt = Date.now();
  const results = [];
  const warnings = [];
  const errors = [];
  const remainingEmails = [];
  const pendingUpserts = {};
  let shGsGuru = null;
  let gsMap = {};
  let templateMeta = { id: '', created: false };

  try {
    // 1. Baca SenaraiGuru sekali untuk seluruh kelompok
    const sheetGuru = getSheetByNameSafe_('SenaraiGuru');
    const dataGuru = sheetGuru.getDataRange().getValues();
    const emailMap = {};
    for (let i = 1; i < dataGuru.length; i++) {
      const em = String(dataGuru[i][0] || '')
        .trim()
        .toLowerCase();
      if (em) {
        emailMap[em] = {
          index: i + 1,
          name: String(dataGuru[i][1] || em).trim() || em,
        };
      }
    }

    const validEmails = [];
    orderedEmails.forEach(em => {
      if (emailMap[em]) {
        validEmails.push(em);
      } else {
        errors.push({ email: em, error: 'Emel tidak dijumpai dalam SenaraiGuru sistem.' });
      }
    });

    if (validEmails.length === 0) {
      return {
        sesi: targetSesi,
        message: 'Tiada emel sah dalam SenaraiGuru untuk dijana.',
        results,
        warnings,
        errors,
        remainingEmails,
        processedCount: 0,
        templateId: '',
        templateCreated: false,
        durationMs: Date.now() - startedAt,
      };
    }

    // 2. Sediakan konteks sesi & Sheet Sesi sekali sahaja
    const mainFolder = ensureMainRphFolder(targetSesi);
    const mainFolderId = mainFolder.getId();
    const ssSesi = getSessionSpreadsheet_(targetSesi);
    shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
    if (!shGsGuru) {
      shGsGuru = ssSesi.insertSheet('SenaraiGSGuru');
    }
    ensureSenaraiGsGuruHeader_(shGsGuru);
    gsMap = getSessionGsGuruMap_(targetSesi, true) || {};

    // 3. Pastikan Templat Sheet Peribadi siap-format tersedia (auto-jana jika tiada/skema berubah)
    templateMeta = ensurePersonalSheetTemplate_(false);

    // 4. Senaraikan subfolder sedia ada dalam RPH-<sesi> sekali sahaja
    const existingSubfolderMap = driveV3ListSubfoldersMap_(mainFolderId);

    // 5. Proses mengikut kitaran mikro selari (4-5 guru serentak) dengan semakan bajet masa
    let templateRebuiltOnce = false;
    for (let offset = 0; offset < validEmails.length; offset += microBatchSize) {
      if (offset > 0 && Date.now() - startedAt >= maxDurationMs) {
        for (let r = offset; r < validEmails.length; r++) {
          remainingEmails.push(validEmails[r]);
        }
        break;
      }

      const chunkEmails = validEmails.slice(offset, offset + microBatchSize);

      // 5a. Sahkan ID folder/sheet sedia ada daripada gsMap secara serentak
      const idsToVerify = [];
      chunkEmails.forEach(em => {
        const ex = gsMap[em] || {};
        if (ex.f) idsToVerify.push({ id: ex.f, expectedMime: 'application/vnd.google-apps.folder' });
        if (ex.s) idsToVerify.push({ id: ex.s, expectedMime: 'application/vnd.google-apps.spreadsheet' });
      });
      const verifiedMap = idsToVerify.length > 0 ? driveV3VerifyIdsExistBatch_(idsToVerify) : {};

      // 5b. Tentukan folder sedia ada vs folder baharu perlu dicipta
      const folderByEmail = {};
      const freshFolderByEmail = {};
      const foldersToCreate = [];

      chunkEmails.forEach(em => {
        const ex = gsMap[em] || {};
        if (ex.f && verifiedMap[ex.f]) {
          folderByEmail[em] = ex.f;
        } else if (existingSubfolderMap[em]) {
          folderByEmail[em] = existingSubfolderMap[em];
        } else {
          foldersToCreate.push({
            key: em,
            url: 'https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',
            method: 'post',
            payload: {
              name: em,
              mimeType: 'application/vnd.google-apps.folder',
              parents: [mainFolderId],
              description: emailMap[em].name,
            },
            meta: { email: em },
          });
        }
      });

      if (foldersToCreate.length > 0) {
        const createdFolderRes = driveV3FetchAllWithRetry_(foldersToCreate, microBatchSize);
        foldersToCreate.forEach(task => {
          const em = task.key;
          const res = createdFolderRes[em];
          if (res?.ok && res.json?.id) {
            folderByEmail[em] = res.json.id;
            existingSubfolderMap[em] = res.json.id;
            freshFolderByEmail[em] = true;
          } else {
            // Fallback DriveApp bagi satu item yang gagal REST
            try {
              const fbFolder = mainFolder.createFolder(em);
              fbFolder.setDescription(emailMap[em].name);
              const fbId = fbFolder.getId();
              folderByEmail[em] = fbId;
              existingSubfolderMap[em] = fbId;
              freshFolderByEmail[em] = true;
            } catch (fbErr) {
              errors.push({
                email: em,
                error: `Gagal cipta folder guru: ${res?.error || fbErr?.message || fbErr}`,
              });
            }
          }
        });
      }

      // 5c. Tentukan sheet sedia ada — imbas folder lama sahaja (folder baharu sah kosong)
      const sheetByEmail = {};
      const foldersToScanForSheet = [];

      chunkEmails.forEach(em => {
        if (!folderByEmail[em]) return;
        const ex = gsMap[em] || {};
        if (ex.s && verifiedMap[ex.s]) {
          sheetByEmail[em] = ex.s;
          return;
        }
        if (!freshFolderByEmail[em]) {
          foldersToScanForSheet.push({ email: em, folderId: folderByEmail[em] });
        }
      });

      if (foldersToScanForSheet.length > 0) {
        const scannedSheets = driveV3ListSheetsInFoldersBatch_(foldersToScanForSheet, microBatchSize);
        foldersToScanForSheet.forEach(item => {
          const files = scannedSheets[item.email] || [];
          const matched = files.find(f => String(f.name || '').toLowerCase().startsWith(item.email));
          if (matched?.id) {
            sheetByEmail[item.email] = matched.id;
          }
        });
      }

      // 5d. Salin Templat Sheet Peribadi secara serentak terus ke dalam folder guru
      const buildCopyTasks = targetEmailList =>
        targetEmailList.map(em => ({
          key: em,
          url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(templateMeta.id)}/copy?fields=id&supportsAllDrives=true`,
          method: 'post',
          payload: {
            name: `${em},${emailMap[em].name}`,
            parents: [folderByEmail[em]],
          },
          meta: { email: em },
        }));

      const emailsNeedingSheet = chunkEmails.filter(em => folderByEmail[em] && !sheetByEmail[em]);
      if (emailsNeedingSheet.length > 0) {
        let copyResMap = driveV3FetchAllWithRetry_(buildCopyTasks(emailsNeedingSheet), microBatchSize);

        // Jika templat 404 (terpadam semasa proses), bina semula sekali & ulang emel berkenaan
        const templateMissingEmails = emailsNeedingSheet.filter(
          em => !copyResMap[em]?.ok && copyResMap[em]?.statusCode === 404,
        );
        if (templateMissingEmails.length > 0 && !templateRebuiltOnce) {
          templateRebuiltOnce = true;
          try {
            templateMeta = ensurePersonalSheetTemplate_(true);
            const retryCopyMap = driveV3FetchAllWithRetry_(buildCopyTasks(templateMissingEmails), microBatchSize);
            templateMissingEmails.forEach(em => {
              copyResMap[em] = retryCopyMap[em];
            });
          } catch (rebErr) {
            Logger.log(`generateInfrastructureBatchAsOwner_ gagal bina semula templat: ${rebErr?.message || rebErr}`);
          }
        }

        emailsNeedingSheet.forEach(em => {
          const res = copyResMap[em];
          if (res?.ok && res.json?.id) {
            sheetByEmail[em] = res.json.id;
          } else {
            // Fallback: makeCopy via DriveApp, kemudian buildFreshPersonalSpreadsheet_ jika perlu
            try {
              const targetFld = DriveApp.getFolderById(folderByEmail[em]);
              const sheetTitle = `${em},${emailMap[em].name}`;
              let copiedFile = null;
              try {
                copiedFile = DriveApp.getFileById(templateMeta.id).makeCopy(sheetTitle, targetFld);
              } catch (mkErr) {
                copiedFile = buildFreshPersonalSpreadsheet_(sheetTitle, targetFld);
              }
              sheetByEmail[em] = copiedFile.getId();
            } catch (fbSheetErr) {
              errors.push({
                email: em,
                error: `Gagal jana Sheet Peribadi: ${res?.error || fbSheetErr?.message || fbSheetErr}`,
              });
            }
          }
        });
      }

      // 5e. Kongsi akses Editor (folder + sheet) melalui Drive v3 sendNotificationEmail=false
      const readyEmails = chunkEmails.filter(em => folderByEmail[em] && sheetByEmail[em]);
      const shareTasks = [];
      readyEmails.forEach(em => {
        shareTasks.push({
          key: `folder:${em}`,
          email: em,
          targetId: folderByEmail[em],
          targetKind: 'folder',
        });
        shareTasks.push({
          key: `sheet:${em}`,
          email: em,
          targetId: sheetByEmail[em],
          targetKind: 'sheet',
        });
      });

      const shareWarningsByEmail =
        shareTasks.length > 0 ? driveV3ShareEditorWithFallback_(shareTasks, microBatchSize) : {};

      // 5f. Kumpul keputusan & senarai upsert ke SenaraiGSGuru
      readyEmails.forEach(em => {
        const ex = gsMap[em] || {};
        const isNewlyAdded = !ex.s || !ex.f;
        const emailShareWarnings = shareWarningsByEmail[em] || [];

        pendingUpserts[em] = {
          s: sheetByEmail[em],
          f: folderByEmail[em],
          c: ex.c || '',
          t: ex.t || '',
          isNew: isNewlyAdded,
        };

        results.push({
          email: em,
          folderId: folderByEmail[em],
          sheetId: sheetByEmail[em],
          shareWarnings: emailShareWarnings,
        });

        if (emailShareWarnings.length > 0) {
          warnings.push({
            email: em,
            folderId: folderByEmail[em],
            sheetId: sheetByEmail[em],
            warning: emailShareWarnings.join(' | '),
          });
        }
      });
    }
  } finally {
    // 6. Komit pukal sekali gus ke SenaraiGSGuru, ScriptProperties & Cache (walaupun ada ralat separa / bajet masa tamat)
    try {
      if (shGsGuru && Object.keys(pendingUpserts).length > 0) {
        commitSenaraiGsGuruUpserts_(targetSesi, shGsGuru, gsMap, pendingUpserts);
      }
    } catch (commitErr) {
      Logger.log(`generateInfrastructureBatchAsOwner_ ralat komit SenaraiGSGuru: ${commitErr?.message || commitErr}`);
      // Pastikan ralat komit tidak disembunyikan jika tiada ralat lain
      errors.push({
        email: '_SENARAI_GS_GURU_',
        error: `Gagal menyimpan rekod ke SenaraiGSGuru: ${commitErr?.message || commitErr}`,
      });
    } finally {
      lock.releaseLock();
    }
  }

  return {
    sesi: targetSesi,
    message:
      remainingEmails.length > 0 ?
        `${results.length} infrastruktur (${targetSesi}) siap dalam kelompok ini (${remainingEmails.length} berbaki).`
      : `${results.length} infrastruktur (${targetSesi}) berjaya dijana/disahkan.`,
    results,
    warnings,
    errors,
    remainingEmails,
    processedCount: results.length + errors.filter(e => e.email !== '_SENARAI_GS_GURU_').length,
    templateId: templateMeta.id || '',
    templateCreated: Boolean(templateMeta.created),
    durationMs: Date.now() - startedAt,
  };
}

function apiGenerateInfrastructureBatch(payloadJson) {
  return relayWithParsedPayload_('GENERATE_INFRASTRUCTURE_BATCH', payloadJson);
}

function registerTeacherAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sibuk mendaftarkan guru. Sila cuba sebentar lagi.');
  }
  try {
    const newEmail = String(payload?.email || '')
      .trim()
      .toLowerCase();
    const newName = String(payload?.name || '').trim();

    if (!newEmail || !newName) throw new Error('Emel dan Nama wajib diisi.');

    const shouldIncludeInSession = payload?.includeInCurrentSession !== false;
    let targetSesi = String(payload?.sesi || '').trim();
    const reg = getSesiRegistryMap_(false);
    if (shouldIncludeInSession) {
      if (!targetSesi) {
        targetSesi = getDefaultSesi_();
      }
      if (targetSesi && reg[targetSesi]) {
        assertSessionWritable_(targetSesi);
      }
    }

    const sheet = getSheetByNameSafe_('SenaraiGuru');
    ensureSenaraiGuruHeader_(sheet);
    const data = sheet.getDataRange().getValues();

    for (let i = 1; i < data.length; i++) {
      if (
        String(data[i][0] || '')
          .trim()
          .toLowerCase() === newEmail
      ) {
        throw new Error('Emel guru sudah wujud dalam sistem.');
      }
    }

    // 13 lajur rasmi (A-M: termasuk tarikh_akhir_aktif kosong)
    const newRow = [newEmail, newName, 'Cikgu', 'Guru', 'Hai', '', '', '', '', '', 'cerah', 'ya', ''];
    appendRowExplicitSafe_(sheet, newRow);
    try {
      refreshUserInfoCache(newEmail);
    } catch (cErr) {
      /* noop */
    }

    let infraResult = null;
    if (shouldIncludeInSession && targetSesi && reg[targetSesi]) {
      infraResult = ensureTeacherInfrastructure(newEmail, newName, targetSesi);
    }

    const included = Boolean(shouldIncludeInSession && infraResult?.sheetId);
    const teacherObj = {
      email: newEmail,
      name: newName,
      panggilan: 'Cikgu',
      jawatan: 'Guru',
      sapaan: 'Hai',
      id_foto: '',
      ia_pengesah_rph: false,
      ia_pentadbir_sekolah: false,
      ia_pengurus_nizom: false,
      ia_pelawat: false,
      tema_ui: 'cerah',
      aktif: true,
      tarikh_akhir_aktif: '',
      inSession: included,
      gsheet_id: (infraResult && infraResult.sheetId) || '',
      folder_id: (infraResult && infraResult.folderId) || '',
      tarikh_tamat_sesi: '',
      active_sessions: included
        ? [
            {
              sesi: targetSesi,
              complete: Boolean(infraResult?.sheetId && infraResult?.folderId),
              tarikh_tamat_sesi: '',
            },
          ]
        : [],
    };
    return {
      message:
        included ?
          `Guru berjaya didaftarkan dan dimasukkan ke sesi ${targetSesi}.`
        : 'Guru berjaya didaftarkan ke direktori induk guru.',
      sesi: shouldIncludeInSession ? targetSesi : '',
      includedInSession: included,
      infra: infraResult,
      teacher: teacherObj,
    };
  } finally {
    lock.releaseLock();
  }
}

function apiRegisterTeacher(payloadJson) {
  return relayWithParsedPayload_('REGISTER_TEACHER', payloadJson);
}

function apiUpdateTeacher(payloadJson) {
  return relayWithParsedPayload_('UPDATE_TEACHER', payloadJson);
}

function deleteTeacherAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sibuk memadamkan rekod guru. Sila cuba sebentar lagi.');
  }
  try {
    const targetEmail = String(payload?.email || '')
      .trim()
      .toLowerCase();
    const force = Boolean(payload?.force);
    if (!targetEmail) throw new Error('Emel guru diperlukan.');

    const reg = getSesiRegistryMap_(false);
    const sessionsWithInfra = [];
    Object.keys(reg).forEach(sKey => {
      const gsMap = getSessionGsGuruMap_(sKey, true) || {};
      if (gsMap[targetEmail] && (gsMap[targetEmail].s || gsMap[targetEmail].f)) {
        sessionsWithInfra.push(sKey);
      }
    });

    if (sessionsWithInfra.length > 0 && !force) {
      throw new Error(
        `Guru ini mempunyai rekod infrastruktur dalam sesi (${sessionsWithInfra.join(', ')}). Disyorkan nyahaktifkan medan "aktif" sahaja bagi mengekalkan rekod sejarah. Sahkan pemadaman paksa jika masih mahu membuang dari SenaraiGuru.`,
      );
    }

    const sheet = getSheetByNameSafe_('SenaraiGuru');
    const data = sheet.getDataRange().getValues();
    let activePengurusCount = 0;
    let targetRowIndex = -1;

    for (let i = 1; i < data.length; i++) {
      const rowIsPengurus =
        String(data[i][8] || '')
          .trim()
          .toLowerCase() === 'ya';
      const rowIsAktif =
        String(data[i][11] || '')
          .trim()
          .toLowerCase() === 'ya';
      if (rowIsPengurus && rowIsAktif) {
        activePengurusCount++;
      }
      if (
        String(data[i][0] || '')
          .trim()
          .toLowerCase() === targetEmail
      ) {
        targetRowIndex = i;
      }
    }

    if (targetRowIndex === -1) {
      throw new Error('Guru tidak dijumpai.');
    }

    const isTargetActivePengurus =
      String(data[targetRowIndex][8] || '')
        .trim()
        .toLowerCase() === 'ya' &&
      String(data[targetRowIndex][11] || '')
        .trim()
        .toLowerCase() === 'ya';
    if (isTargetActivePengurus && activePengurusCount <= 1) {
      throw new Error('Guru ini ialah satu-satunya Pengurus Aplikasi aktif dan tidak boleh dipadamkan.');
    }

    sheet.deleteRow(targetRowIndex + 1);
    try {
      if (typeof robustCacheInvalidate_ === 'function' && typeof getUserInfoCacheKey === 'function') {
        robustCacheInvalidate_(getUserInfoCacheKey(targetEmail));
      }
    } catch (e) {
      /* noop */
    }
    return { message: 'Guru dipadam dari senarai sistem.' };
  } finally {
    lock.releaseLock();
  }
}

function apiDeleteTeacher(payloadJson) {
  return relayWithParsedPayload_('DELETE_TEACHER', payloadJson);
}

// ==========================================
// INFRASTRUKTUR GURU (MENGIKUT SESI) — TEMPLAT + DRIVE V3
// ==========================================

const PERSONAL_SHEET_TEMPLATE_NAME_ = 'Templat Sheet Peribadi nizom RPH';
const PERSONAL_SHEET_TEMPLATE_PROP_KEY_ = 'PERSONAL_SHEET_TEMPLATE_META';
const PERSONAL_SHEET_TEMPLATE_FORMAT_REV_ = 'v1';
const INFRA_BATCH_DEFAULT_MAX_DURATION_MS_ = 25000;
const INFRA_DRIVE_FETCHALL_CONCURRENCY_ = 5;

function getPersonalSheetSchemaHeaders_() {
  const pbdHeaders =
    typeof PBD_SHEET_HEADERS !== 'undefined' && Array.isArray(PBD_SHEET_HEADERS) ?
      PBD_SHEET_HEADERS
    : [
        'id_pbd',
        'sesi',
        'emel_guru',
        'tarikh',
        'mata_pelajaran',
        'kelas',
        'topik_sp',
        'kaedah',
        'rekod_tp_json',
        'bil_ditaksir',
        'tarikh_cipta',
        'tarikh_kemaskini',
        'id_rph',
        'bil_td',
        'tidak_terlibat_json',
      ];
  const kehadHeaders =
    typeof KEHADIRAN_SHEET_HEADERS !== 'undefined' && Array.isArray(KEHADIRAN_SHEET_HEADERS) ?
      KEHADIRAN_SHEET_HEADERS
    : [
        'id_kehadiran',
        'sesi',
        'emel_guru',
        'tarikh',
        'mata_pelajaran',
        'kelas',
        'masa',
        'id_rph',
        'rekod_kehadiran_json',
        'bil_hadir',
        'bil_tidak_hadir',
        'bil_murid',
        'status',
        'tarikh_cipta',
        'tarikh_kemaskini',
      ];
  return {
    JadualGuru: [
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
    ],
    RPH: [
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
      'kehadiran',
    ],
    PBD: pbdHeaders,
    KehadiranMurid: kehadHeaders,
    GoogleClassroom: [
      'id_rekod',
      'kunci_unik',
      'sesi',
      'emel_guru',
      'mata_pelajaran',
      'kelas',
      'id_kursus_gc',
      'kod_kelas',
      'pautan_kursus',
      'status_kursus',
      'co_teachers',
      'tarikh_cipta',
      'tarikh_kemaskini',
    ],
  };
}

function computePersonalSheetTemplateHash_() {
  const schemaVer = typeof NIZOM_SCHEMA_VERSION !== 'undefined' ? String(NIZOM_SCHEMA_VERSION) : '3';
  const raw = JSON.stringify({
    schemaVer,
    formatRev: PERSONAL_SHEET_TEMPLATE_FORMAT_REV_,
    headers: getPersonalSheetSchemaHeaders_(),
  });
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return digest
    .map(b => ((b < 0 ? b + 256 : b) >>> 0).toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 20);
}

function buildFreshPersonalSpreadsheet_(sheetName, targetFolder) {
  const headersMap = getPersonalSheetSchemaHeaders_();
  const newSs = SpreadsheetApp.create(sheetName);
  const newFile = DriveApp.getFileById(newSs.getId());
  if (targetFolder) {
    newFile.moveTo(targetFolder);
  }

  const jSheet = newSs.insertSheet('JadualGuru');
  jSheet.getRange(1, 1, 1, headersMap.JadualGuru.length).setValues([headersMap.JadualGuru]);
  const defaultSheet = newSs.getSheetByName('Sheet1');
  if (defaultSheet) newSs.deleteSheet(defaultSheet);

  const rSheet = newSs.insertSheet('RPH');
  rSheet.getRange(1, 1, 1, headersMap.RPH.length).setValues([headersMap.RPH]);

  const pbdSheet = newSs.insertSheet('PBD');
  pbdSheet.getRange(1, 1, 1, headersMap.PBD.length).setValues([headersMap.PBD]);

  const kehadSheet = newSs.insertSheet('KehadiranMurid');
  kehadSheet.getRange(1, 1, 1, headersMap.KehadiranMurid.length).setValues([headersMap.KehadiranMurid]);

  if (typeof ensureGoogleClassroomSheet_ === 'function') {
    ensureGoogleClassroomSheet_(newSs);
  } else {
    const gcSheet = newSs.insertSheet('GoogleClassroom');
    gcSheet.getRange(1, 1, 1, headersMap.GoogleClassroom.length).setValues([headersMap.GoogleClassroom]);
  }

  if (typeof formatSemuaLembaranSheetPeribadiSs_ === 'function') {
    try {
      formatSemuaLembaranSheetPeribadiSs_(newSs);
    } catch (fmtPerErr) {
      Logger.log(
        `buildFreshPersonalSpreadsheet_ amaran format (${sheetName}): ${fmtPerErr?.message || fmtPerErr}`,
      );
    }
  }
  SpreadsheetApp.flush();
  return newFile;
}

function driveV3ParseError_(statusCode, bodyText) {
  let reason = '';
  let message = '';
  try {
    const parsed = JSON.parse(String(bodyText || '{}'));
    const errObj = parsed && parsed.error ? parsed.error : null;
    if (errObj) {
      message = String(errObj.message || '').trim();
      if (Array.isArray(errObj.errors) && errObj.errors[0]) {
        reason = String(errObj.errors[0].reason || '').trim();
      }
    }
  } catch (e) {
    /* noop */
  }
  if (!message) {
    message = `HTTP ${statusCode}${bodyText ? `: ${String(bodyText).slice(0, 160)}` : ''}`;
  }
  return { message, reason };
}

function driveV3IsRetryable_(statusCode, reason, bodyText) {
  if (statusCode === 429 || statusCode === 500 || statusCode === 502 || statusCode === 503 || statusCode === 504) {
    return true;
  }
  if (statusCode === 403) {
    const lowerReason = String(reason || '').toLowerCase();
    const lowerBody = String(bodyText || '').toLowerCase();
    return (
      lowerReason.includes('ratelimit') ||
      lowerReason.includes('backend') ||
      lowerReason.includes('internal') ||
      lowerBody.includes('ratelimitexceeded') ||
      lowerBody.includes('userratelimitexceeded') ||
      lowerBody.includes('sharingratelimitexceeded')
    );
  }
  return false;
}

function driveV3IsPermanentShareError_(res) {
  if (!res) return false;
  const code = Number(res.statusCode || 0);
  const reason = String(res.reason || '').toLowerCase();
  const msg = String(res.error || '').toLowerCase();
  if (code === 400 || code === 404) return true;
  if (
    reason.includes('invalidsharingrequest') ||
    reason.includes('domainpolicy') ||
    reason.includes('cannotsharewithuser') ||
    reason.includes('notfound') ||
    msg.includes('invalid') ||
    msg.includes('not found') ||
    msg.includes('domain')
  ) {
    return true;
  }
  return false;
}

function driveV3FetchAllWithRetry_(items, concurrencyOpt) {
  const resultsMap = {};
  if (!Array.isArray(items) || items.length === 0) return resultsMap;

  const token = ScriptApp.getOAuthToken();
  const concurrency = Math.min(Math.max(parseInt(concurrencyOpt, 10) || INFRA_DRIVE_FETCHALL_CONCURRENCY_, 1), 5);
  const maxAttempts = 3;

  for (let start = 0; start < items.length; start += concurrency) {
    let pending = items.slice(start, start + concurrency);
    for (let attempt = 0; attempt < maxAttempts && pending.length > 0; attempt++) {
      if (attempt > 0) {
        const baseDelay = attempt === 1 ? 500 : 1300;
        const jitter = Math.floor(Math.random() * 250);
        Utilities.sleep(baseDelay + jitter);
      }

      const requests = pending.map(item => {
        const req = {
          url: item.url,
          method: item.method || 'get',
          muteHttpExceptions: true,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        };
        if (item.payload !== undefined && item.payload !== null) {
          req.contentType = 'application/json';
          req.payload = typeof item.payload === 'string' ? item.payload : JSON.stringify(item.payload);
        }
        return req;
      });

      let responses = null;
      try {
        responses = UrlFetchApp.fetchAll(requests);
      } catch (fetchErr) {
        if (attempt + 1 < maxAttempts) {
          continue;
        }
        pending.forEach(item => {
          resultsMap[item.key] = {
            key: item.key,
            ok: false,
            statusCode: 0,
            json: null,
            error: String(fetchErr?.message || fetchErr),
            reason: 'networkError',
            meta: item.meta || null,
          };
        });
        pending = [];
        break;
      }

      const nextPending = [];
      for (let i = 0; i < pending.length; i++) {
        const item = pending[i];
        const resp = responses[i];
        const statusCode = resp ? resp.getResponseCode() : 0;
        const bodyText = resp ? resp.getContentText() : '';

        if (statusCode >= 200 && statusCode < 300) {
          let parsedJson = null;
          if (bodyText) {
            try {
              parsedJson = JSON.parse(bodyText);
            } catch (pErr) {
              parsedJson = null;
            }
          }
          resultsMap[item.key] = {
            key: item.key,
            ok: true,
            statusCode,
            json: parsedJson,
            error: '',
            reason: '',
            meta: item.meta || null,
          };
        } else {
          const errInfo = driveV3ParseError_(statusCode, bodyText);
          if (attempt + 1 < maxAttempts && driveV3IsRetryable_(statusCode, errInfo.reason, bodyText)) {
            nextPending.push(item);
          } else {
            resultsMap[item.key] = {
              key: item.key,
              ok: false,
              statusCode,
              json: null,
              error: errInfo.message,
              reason: errInfo.reason,
              meta: item.meta || null,
            };
          }
        }
      }
      pending = nextPending;
    }
  }

  return resultsMap;
}

function driveV3VerifySingleFile_(fileId, expectedMime) {
  const cleanId = String(fileId || '').trim();
  if (!cleanId) return false;
  try {
    const resMap = driveV3FetchAllWithRetry_(
      [
        {
          key: cleanId,
          url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cleanId)}?fields=id,trashed,mimeType&supportsAllDrives=true`,
          method: 'get',
        },
      ],
      1,
    );
    const r = resMap[cleanId];
    if (r?.ok && r.json?.id && !r.json.trashed) {
      if (!expectedMime || r.json.mimeType === expectedMime) {
        return true;
      }
      return false;
    }
    if (r && (r.statusCode === 404 || r.statusCode === 400)) {
      return false;
    }
  } catch (e) {
    /* fallback DriveApp di bawah */
  }
  try {
    const f = DriveApp.getFileById(cleanId);
    if (f.isTrashed?.()) return false;
    if (expectedMime && f.getMimeType() !== expectedMime) return false;
    return true;
  } catch (fbErr) {
    return false;
  }
}

function driveV3VerifyIdsExistBatch_(entries) {
  const validMap = {};
  if (!Array.isArray(entries) || entries.length === 0) return validMap;

  const dedup = {};
  const tasks = [];
  entries.forEach(entry => {
    const cleanId = String(entry?.id || '').trim();
    if (!cleanId || dedup[cleanId]) return;
    dedup[cleanId] = true;
    tasks.push({
      key: cleanId,
      url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cleanId)}?fields=id,trashed,mimeType&supportsAllDrives=true`,
      method: 'get',
      meta: { expectedMime: entry.expectedMime || '' },
    });
  });

  const resMap = driveV3FetchAllWithRetry_(tasks, INFRA_DRIVE_FETCHALL_CONCURRENCY_);
  tasks.forEach(t => {
    const r = resMap[t.key];
    if (r?.ok && r.json?.id && !r.json.trashed) {
      if (!t.meta.expectedMime || r.json.mimeType === t.meta.expectedMime) {
        validMap[t.key] = true;
      }
    }
  });
  return validMap;
}

function driveV3ListSubfoldersMap_(parentFolderId) {
  const map = {};
  const cleanParentId = String(parentFolderId || '').trim();
  if (!cleanParentId) return map;

  try {
    const token = ScriptApp.getOAuthToken();
    const q = `'${cleanParentId.replace(/'/g, "\\'")}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    let pageToken = '';
    for (let page = 0; page < 10; page++) {
      let url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=nextPageToken,files(id,name)&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true`;
      if (pageToken) {
        url += `&pageToken=${encodeURIComponent(pageToken)}`;
      }
      const resp = UrlFetchApp.fetch(url, {
        method: 'get',
        muteHttpExceptions: true,
        headers: { Authorization: `Bearer ${token}` },
      });
      const code = resp.getResponseCode();
      if (code < 200 || code >= 300) {
        throw new Error(`HTTP ${code}`);
      }
      const parsed = JSON.parse(resp.getContentText() || '{}');
      const files = Array.isArray(parsed.files) ? parsed.files : [];
      files.forEach(f => {
        const key = String(f.name || '')
          .trim()
          .toLowerCase();
        if (key && f.id && !map[key]) {
          map[key] = f.id;
        }
      });
      if (!parsed.nextPageToken) break;
      pageToken = parsed.nextPageToken;
    }
    return map;
  } catch (restErr) {
    Logger.log(`driveV3ListSubfoldersMap_ fallback DriveApp: ${restErr?.message || restErr}`);
    try {
      const iter = DriveApp.getFolderById(cleanParentId).getFolders();
      while (iter.hasNext()) {
        const sub = iter.next();
        if (sub.isTrashed?.()) continue;
        const key = String(sub.getName() || '')
          .trim()
          .toLowerCase();
        if (key && !map[key]) {
          map[key] = sub.getId();
        }
      }
    } catch (fbErr) {
      /* noop */
    }
    return map;
  }
}

function driveV3ListSheetsInFoldersBatch_(folderItems, concurrencyOpt) {
  const out = {};
  if (!Array.isArray(folderItems) || folderItems.length === 0) return out;

  const tasks = folderItems.map(item => {
    const safeId = String(item.folderId || '').replace(/'/g, "\\'");
    const q = `'${safeId}' in parents and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
    return {
      key: item.email,
      url: `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=50&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      method: 'get',
      meta: item,
    };
  });

  const resMap = driveV3FetchAllWithRetry_(tasks, concurrencyOpt);
  folderItems.forEach(item => {
    const r = resMap[item.email];
    if (r?.ok && Array.isArray(r.json?.files)) {
      out[item.email] = r.json.files;
    } else {
      // Fallback DriveApp bagi folder tersebut sahaja
      const fallbackFiles = [];
      try {
        const iter = DriveApp.getFolderById(item.folderId).getFilesByType(MimeType.GOOGLE_SHEETS);
        while (iter.hasNext()) {
          const f = iter.next();
          if (!f.isTrashed?.()) {
            fallbackFiles.push({ id: f.getId(), name: f.getName() });
          }
        }
      } catch (fbErr) {
        /* noop */
      }
      out[item.email] = fallbackFiles;
    }
  });
  return out;
}

function driveV3ShareEditorWithFallback_(shareTasks, concurrencyOpt) {
  const warningsByEmail = {};
  if (!Array.isArray(shareTasks) || shareTasks.length === 0) return warningsByEmail;

  const restTasks = shareTasks.map(t => ({
    key: t.key,
    url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(t.targetId)}/permissions?sendNotificationEmail=false&fields=id&supportsAllDrives=true`,
    method: 'post',
    payload: {
      role: 'writer',
      type: 'user',
      emailAddress: t.email,
    },
    meta: t,
  }));

  const resMap = driveV3FetchAllWithRetry_(restTasks, concurrencyOpt);
  shareTasks.forEach(t => {
    const r = resMap[t.key];
    if (r?.ok) return;

    const label = t.targetKind === 'folder' ? 'Folder' : 'Sheet';
    // Jangan ulang DriveApp jika Drive v3 telah sahkan ralat kekal emel/polisi domain
    if (driveV3IsPermanentShareError_(r)) {
      if (!warningsByEmail[t.email]) warningsByEmail[t.email] = [];
      warningsByEmail[t.email].push(`${label} gagal dikongsi: ${r?.error || 'Emel/keizinan ditolak Drive'}`);
      return;
    }

    // Fallback DriveApp bagi ralat bukan-kekal (cth. ralat rangkaian REST)
    try {
      if (t.targetKind === 'folder') {
        DriveApp.getFolderById(t.targetId).addEditor(t.email);
      } else {
        DriveApp.getFileById(t.targetId).addEditor(t.email);
      }
    } catch (fbErr) {
      if (!warningsByEmail[t.email]) warningsByEmail[t.email] = [];
      warningsByEmail[t.email].push(
        `${label} gagal dikongsi: ${fbErr?.message || r?.error || 'Ralat perkongsian Drive'}`,
      );
    }
  });

  return warningsByEmail;
}

function ensurePersonalSheetTemplate_(forceRebuild) {
  const expectedHash = computePersonalSheetTemplateHash_();
  const props = PropertiesService.getScriptProperties();
  let savedMeta = null;
  try {
    const raw = props.getProperty(PERSONAL_SHEET_TEMPLATE_PROP_KEY_);
    if (raw) savedMeta = JSON.parse(raw);
  } catch (e) {
    savedMeta = null;
  }

  if (
    !forceRebuild &&
    savedMeta &&
    savedMeta.id &&
    savedMeta.schemaHash === expectedHash &&
    driveV3VerifySingleFile_(savedMeta.id, 'application/vnd.google-apps.spreadsheet')
  ) {
    return { id: savedMeta.id, schemaHash: expectedHash, created: false };
  }

  // Buang fail templat lama ke Trash supaya tidak bertimbun
  const oldId = savedMeta && savedMeta.id ? String(savedMeta.id).trim() : '';
  if (oldId) {
    try {
      const oldFile = DriveApp.getFileById(oldId);
      if (!oldFile.isTrashed?.()) oldFile.setTrashed(true);
    } catch (e) {
      /* noop */
    }
  }

  const parentFolder = getSystemParentFolder_();
  try {
    const dupIter = parentFolder.getFilesByName(PERSONAL_SHEET_TEMPLATE_NAME_);
    while (dupIter.hasNext()) {
      const dupFile = dupIter.next();
      if (!dupFile.isTrashed?.() && dupFile.getMimeType() === MimeType.GOOGLE_SHEETS) {
        try {
          dupFile.setTrashed(true);
        } catch (trErr) {
          /* noop */
        }
      }
    }
  } catch (scanErr) {
    /* noop */
  }

  const templateFile = buildFreshPersonalSpreadsheet_(PERSONAL_SHEET_TEMPLATE_NAME_, parentFolder);
  const newId = templateFile.getId();
  props.setProperty(
    PERSONAL_SHEET_TEMPLATE_PROP_KEY_,
    JSON.stringify({
      id: newId,
      schemaHash: expectedHash,
      updatedAt: new Date().toISOString(),
    }),
  );
  return { id: newId, schemaHash: expectedHash, created: true };
}

function commitSenaraiGsGuruUpserts_(targetSesi, shGsGuru, gsMap, upsertsMap) {
  const keys = Object.keys(upsertsMap || {});
  if (keys.length === 0) return { writtenCount: 0, anyNewlyAdded: false };

  ensureSheetMinColumns_(shGsGuru, 5);
  const lastRow = shGsGuru.getLastRow();
  const existingRows = lastRow > 1 ? shGsGuru.getRange(2, 1, lastRow - 1, 5).getValues() : [];
  const rowIndexByEmail = {};
  for (let i = 0; i < existingRows.length; i++) {
    const em = String(existingRows[i][0] || '')
      .trim()
      .toLowerCase();
    if (em && rowIndexByEmail[em] === undefined) {
      rowIndexByEmail[em] = i;
    }
  }

  let updatedExisting = false;
  let anyNewlyAdded = false;
  const newRows = [];

  keys.forEach(em => {
    const item = upsertsMap[em];
    if (!item || !item.s || !item.f) return;
    if (item.isNew) anyNewlyAdded = true;

    const existingIdx = rowIndexByEmail[em];
    let calId = String(item.c || '').trim();
    let tTamat = String(item.t || '').trim();

    if (existingIdx !== undefined) {
      const currRow = existingRows[existingIdx];
      if (!calId) calId = String(currRow[3] || '').trim();
      if (!tTamat && typeof normalizeYmdValue_ === 'function') {
        tTamat = normalizeYmdValue_(currRow[4]);
      }
      existingRows[existingIdx] = [em, item.s, item.f, calId, tTamat];
      updatedExisting = true;
    } else {
      newRows.push([em, item.s, item.f, calId, tTamat]);
    }

    gsMap[em] = { s: item.s, f: item.f, c: calId, t: tTamat };
  });

  if (updatedExisting && existingRows.length > 0) {
    shGsGuru.getRange(2, 1, existingRows.length, 5).setValues(existingRows);
  }
  if (newRows.length > 0) {
    const startAppendRow = existingRows.length + 2;
    const neededRows = startAppendRow + newRows.length - 1;
    if (shGsGuru.getMaxRows() < neededRows) {
      shGsGuru.insertRowsAfter(shGsGuru.getMaxRows(), neededRows - shGsGuru.getMaxRows());
    }
    shGsGuru.getRange(startAppendRow, 1, newRows.length, 5).setValues(newRows);
  }

  saveSessionGsGuruMap_(targetSesi, gsMap);
  if (anyNewlyAdded && typeof invalidatePantauSessionCaches_ === 'function') {
    try {
      invalidatePantauSessionCaches_(targetSesi);
    } catch (invErr) {
      /* noop */
    }
  }

  return { writtenCount: keys.length, anyNewlyAdded };
}

function ensureTeacherInfrastructure(email, name, sesi) {
  try {
    const cleanEmail = String(email || '')
      .trim()
      .toLowerCase();
    const displayName = String(name || cleanEmail).trim() || cleanEmail;
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const mainFolder = ensureMainRphFolder(targetSesi);
    const ssSesi = getSessionSpreadsheet_(targetSesi);

    let shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
    if (!shGsGuru) {
      shGsGuru = ssSesi.insertSheet('SenaraiGSGuru');
    }
    ensureSenaraiGsGuruHeader_(shGsGuru);

    const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    const existingEntry = gsMap[cleanEmail] || {};
    let teacherFolderId = existingEntry.f || '';
    let teacherSheetId = existingEntry.s || '';
    const calendarId = existingEntry.c || '';
    const tarikhTamat = existingEntry.t || '';
    const isNewlyAddedToSession = !teacherSheetId || !teacherFolderId;

    // A. Semak / Cipta Folder Guru
    let isFreshFolder = false;
    if (teacherFolderId && !driveV3VerifySingleFile_(teacherFolderId, 'application/vnd.google-apps.folder')) {
      teacherFolderId = '';
    }
    if (!teacherFolderId) {
      const existingSub = mainFolder.getFoldersByName(cleanEmail);
      while (existingSub.hasNext()) {
        const cand = existingSub.next();
        if (!cand.isTrashed?.()) {
          teacherFolderId = cand.getId();
          break;
        }
      }
    }
    if (!teacherFolderId) {
      const createdFolder = mainFolder.createFolder(cleanEmail);
      createdFolder.setDescription(displayName);
      teacherFolderId = createdFolder.getId();
      isFreshFolder = true;
    }

    // B. Semak / Salin Templat Sheet Peribadi Guru
    if (teacherSheetId && !driveV3VerifySingleFile_(teacherSheetId, 'application/vnd.google-apps.spreadsheet')) {
      teacherSheetId = '';
    }
    if (!teacherSheetId && !isFreshFolder) {
      const existingSheets = DriveApp.getFolderById(teacherFolderId).getFilesByType(MimeType.GOOGLE_SHEETS);
      while (existingSheets.hasNext()) {
        const candSheet = existingSheets.next();
        if (!candSheet.isTrashed?.() && candSheet.getName().toLowerCase().startsWith(cleanEmail)) {
          teacherSheetId = candSheet.getId();
          break;
        }
      }
    }
    if (!teacherSheetId) {
      const sheetName = `${cleanEmail},${displayName}`;
      const templateMeta = ensurePersonalSheetTemplate_(false);
      const copyResMap = driveV3FetchAllWithRetry_(
        [
          {
            key: cleanEmail,
            url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(templateMeta.id)}/copy?fields=id&supportsAllDrives=true`,
            method: 'post',
            payload: {
              name: sheetName,
              parents: [teacherFolderId],
            },
          },
        ],
        1,
      );
      const copyRes = copyResMap[cleanEmail];
      if (copyRes?.ok && copyRes.json?.id) {
        teacherSheetId = copyRes.json.id;
      } else {
        const targetFolderObj = DriveApp.getFolderById(teacherFolderId);
        let sheetFile = null;
        try {
          const tplId = copyRes?.statusCode === 404 ? ensurePersonalSheetTemplate_(true).id : templateMeta.id;
          sheetFile = DriveApp.getFileById(tplId).makeCopy(sheetName, targetFolderObj);
        } catch (mkErr) {
          sheetFile = buildFreshPersonalSpreadsheet_(sheetName, targetFolderObj);
        }
        teacherSheetId = sheetFile.getId();
      }
    }

    // C. Kongsi Akses Editor tanpa spam emel notifikasi Drive
    const shareWarningsMap = driveV3ShareEditorWithFallback_(
      [
        { key: `folder:${cleanEmail}`, email: cleanEmail, targetId: teacherFolderId, targetKind: 'folder' },
        { key: `sheet:${cleanEmail}`, email: cleanEmail, targetId: teacherSheetId, targetKind: 'sheet' },
      ],
      2,
    );
    const shareWarnings = shareWarningsMap[cleanEmail] || [];

    // D. Upsert ke Lembaran SenaraiGSGuru & Cache (5 lajur A-E)
    const upserts = {};
    upserts[cleanEmail] = {
      s: teacherSheetId,
      f: teacherFolderId,
      c: calendarId,
      t: tarikhTamat,
      isNew: isNewlyAddedToSession,
    };
    commitSenaraiGsGuruUpserts_(targetSesi, shGsGuru, gsMap, upserts);

    return {
      folderId: teacherFolderId,
      sheetId: teacherSheetId,
      sesi: targetSesi,
      shareWarnings,
    };
  } catch (e) {
    console.error(`Ralat dalam ensureTeacherInfrastructure: ${e.message}`);
    return { folderId: '', sheetId: '', error: e?.message || String(e) };
  }
}

// ==========================================
// TAKWIM & CUTI (MENGIKUT SESI)
// ==========================================

function parseWeekendDayIndices_(hariCutiMingguStr) {
  const dayMap = { ahad: 0, isnin: 1, selasa: 2, rabu: 3, khamis: 4, jumaat: 5, sabtu: 6 };
  const indices = [];
  String(hariCutiMingguStr || '')
    .toLowerCase()
    .split(',')
    .forEach(d => {
      const trimmed = d.trim();
      if (dayMap[trimmed] !== undefined && !indices.includes(dayMap[trimmed])) {
        indices.push(dayMap[trimmed]);
      }
    });
  return indices;
}

function ensureKalendarDates(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const info = getSessionInfo(targetSesi, true);
  if (!info?.tarikh_mula_persekolahan || !info.tarikh_akhir_persekolahan) {
    return { totalDays: 0, droppedHolidays: [] };
  }

  const start = parseKalendarDateCell_(info.tarikh_mula_persekolahan);
  const end = parseKalendarDateCell_(info.tarikh_akhir_persekolahan);
  if (!start || !end || start > end) {
    return { totalDays: 0, droppedHolidays: [] };
  }

  const startYmd = formatDateYMD(start);
  const endYmd = formatDateYMD(end);

  const sheet = getSheetByNameSafe_('KalendarCuti', targetSesi);
  try {
    const activeFilter = sheet.getFilter();
    if (activeFilter) activeFilter.remove();
  } catch (eFilter) {
    /* noop */
  }

  ensureSheetMinColumns_(sheet, 5);
  sheet
    .getRange(1, 1, 1, 5)
    .setValues([['kod_minggu', 'hari', 'tarikh', 'keterangan_cuti', 'tarikh_ganti_persekolahan']]);

  const lastRow = sheet.getLastRow();
  const existingMap = {};
  const droppedHolidays = [];

  if (lastRow > 1) {
    const data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
    data.forEach(r => {
      const ymd = kalendarDateCellToYmd_(r[2]);
      if (!ymd) return;
      const desc = String(r[3] || '').trim();
      let repDateObj = parseKalendarDateCell_(r[4]);
      const repYmd = repDateObj ? formatDateYMD(repDateObj) : '';
      if (repYmd && (repYmd < startYmd || repYmd > endYmd)) {
        repDateObj = '';
      }

      if (ymd < startYmd || ymd > endYmd) {
        if (desc || repYmd) {
          droppedHolidays.push({
            date: ymd,
            desc,
            repDate: repYmd,
          });
        }
        return;
      }

      existingMap[ymd] = {
        kod: String(r[0] || '').trim(),
        desc,
        replace: repDateObj || '',
      };
    });
  }

  const newRows = [];
  const curr = new Date(start);
  while (curr <= end) {
    const ymdCurr = formatDateYMD(curr);
    const existing = existingMap[ymdCurr] || { kod: '', desc: '', replace: '' };
    const dayName = getDayNameLocal(curr);

    newRows.push([existing.kod, dayName, new Date(curr), existing.desc, existing.replace]);

    curr.setDate(curr.getDate() + 1);
  }

  if (newRows.length > 0) {
    if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, 5).clearContent();
    const maxRows = sheet.getMaxRows();
    if (maxRows < 1 + newRows.length) {
      sheet.insertRowsAfter(maxRows, 1 + newRows.length - maxRows);
    }
    sheet.getRange(2, 1, newRows.length, 5).setValues(newRows);
    trimExtraRowsSafe_(sheet, 1 + newRows.length, 5);
  } else if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, 5).clearContent();
  }

  return {
    totalDays: newRows.length,
    droppedHolidays,
  };
}

function syncKalendarCutiWeekCodes_(sesi, precomputedWeeks) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const weeks = Array.isArray(precomputedWeeks) ? precomputedWeeks : generateCalendarWeeks(true, targetSesi);
  const dayWeekCodeMap = {};

  (weeks || []).forEach(w => {
    if (!w) return;
    let weekCode = '';
    const mVal = String(w.value || '').match(/week-(\d+)/i);
    if (mVal) {
      weekCode = `M${mVal[1]}`;
    } else {
      const mLbl = String(w.label || '').match(/^(M\d+)/i);
      if (mLbl) weekCode = mLbl[1].toUpperCase();
    }
    if (!weekCode) return;

    const weekDays =
      Array.isArray(w.days) ? w.days
      : Array.isArray(w.daysInWeek) ? w.daysInWeek
      : [];
    weekDays.forEach(d => {
      if (d?.date) {
        dayWeekCodeMap[String(d.date).trim()] = weekCode;
      }
    });
  });

  const sheet = getSheetByNameSafe_('KalendarCuti', targetSesi);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0;

  const dateCol = sheet.getRange(2, 3, lastRow - 1, 1).getValues();
  let mappedCount = 0;
  const abRows = dateCol.map(r => {
    const dObj = parseKalendarDateCell_(r[0]);
    if (!dObj) return ['', ''];
    const ymd = formatDateYMD(dObj);
    const kod = dayWeekCodeMap[ymd] || '';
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

function clampCutiSetsToSessionRange_(rawSets, startYmd, endYmd) {
  const normalized =
    typeof normalizeStoredCutiSets_ === 'function' ? normalizeStoredCutiSets_(rawSets) : Array.isArray(rawSets) ? rawSets : [];
  const sets = [];
  const clamped = [];
  const removed = [];
  const holidayDates = new Set();
  const holidayDateRowCount = {};

  normalized.forEach(item => {
    const s = String(item.startDate || '').trim();
    const e = String(item.endDate || s).trim();
    const desc = String(item.desc || '').trim();
    const rep = String(item.repDate || '').trim();
    if (!s || !desc) return;

    if ((endYmd && s > endYmd) || (startYmd && e < startYmd)) {
      removed.push({ startDate: s, endDate: e, desc, repDate: rep });
      return;
    }

    const nextS = startYmd && s < startYmd ? startYmd : s;
    const nextE = endYmd && e > endYmd ? endYmd : e;
    let nextRep = rep;
    let repCleared = false;
    if (
      nextRep &&
      ((startYmd && nextRep < startYmd) ||
        (endYmd && nextRep > endYmd) ||
        nextE !== nextS ||
        nextRep === nextS)
    ) {
      nextRep = '';
      repCleared = true;
    }

    if (nextS !== s || nextE !== e || repCleared) {
      clamped.push({
        desc,
        oldStartDate: s,
        oldEndDate: e,
        startDate: nextS,
        endDate: nextE,
        repCleared,
        oldRepDate: rep,
      });
    }

    const sDate = parseYmdToDate_(nextS);
    const eDate = parseYmdToDate_(nextE);
    if (sDate && eDate) {
      const cur = new Date(sDate);
      while (cur <= eDate) {
        const ymdCur = formatDateYMD(cur);
        holidayDates.add(ymdCur);
        holidayDateRowCount[ymdCur] = (holidayDateRowCount[ymdCur] || 0) + 1;
        cur.setDate(cur.getDate() + 1);
      }
    }

    sets.push({ startDate: nextS, endDate: nextE, desc, repDate: nextRep });
  });

  // Pastikan tiada repDate yang jatuh di atas mana-mana tarikh cuti atau berada pada cuti 1 hari yang bertindih selepas pemangkasan
  sets.forEach(item => {
    if (!item.repDate) return;
    const repOnHoliday = holidayDates.has(item.repDate);
    const startOverlapsOther = item.startDate === item.endDate && (holidayDateRowCount[item.startDate] || 0) > 1;
    if (repOnHoliday || startOverlapsOther) {
      const oldRep = item.repDate;
      item.repDate = '';
      const existingClamp = clamped.find(
        c => c.desc === item.desc && c.startDate === item.startDate && c.endDate === item.endDate,
      );
      if (existingClamp) {
        existingClamp.repCleared = true;
        existingClamp.oldRepDate = oldRep;
      } else {
        clamped.push({
          desc: item.desc,
          oldStartDate: item.startDate,
          oldEndDate: item.endDate,
          startDate: item.startDate,
          endDate: item.endDate,
          repCleared: true,
          oldRepDate: oldRep,
        });
      }
    }
  });

  const sortedSets = typeof sortCutiSets_ === 'function' ? sortCutiSets_(sets) : sets;
  return { sets: sortedSets, clamped, removed };
}

function projectCutiSetsToKalendarSheet_(targetSesi, cutiSets) {
  const sheet = getSheetByNameSafe_('KalendarCuti', targetSesi);
  if (!sheet || sheet.getLastRow() <= 1) return 0;

  const sortedSets = typeof sortCutiSets_ === 'function' ? sortCutiSets_(cutiSets) : Array.isArray(cutiSets) ? cutiSets : [];
  const data = sheet.getRange(2, 3, sheet.getLastRow() - 1, 3).getValues();
  const descsByIdx = data.map(() => []);
  const descSeenByIdx = data.map(() => new Set());
  const repByIdx = data.map(() => '');

  const dateMap = {};
  data.forEach((r, idx) => {
    const ymdCell = kalendarDateCellToYmd_(r[0]);
    if (ymdCell && dateMap[ymdCell] === undefined) {
      dateMap[ymdCell] = idx;
    }
  });

  let overlapDaysCount = 0;
  sortedSets.forEach(s => {
    const start = parseYmdToDate_(s.startDate);
    const end = parseYmdToDate_(s.endDate) || start;
    if (!start || !end) return;
    const repDateObj = s.repDate ? parseYmdToDate_(s.repDate) || '' : '';
    const desc = String(s.desc || '').trim();
    const descLower = desc.toLowerCase();

    const curr = new Date(start);
    while (curr <= end) {
      const ymd = formatDateYMD(curr);
      const idx = dateMap[ymd];
      if (idx !== undefined) {
        if (desc && !descSeenByIdx[idx].has(descLower)) {
          descSeenByIdx[idx].add(descLower);
          descsByIdx[idx].push(desc);
        }
        if (ymd === s.startDate && repDateObj) {
          repByIdx[idx] = repDateObj;
        }
      }
      curr.setDate(curr.getDate() + 1);
    }
  });

  const updates = data.map((_, idx) => {
    if (descsByIdx[idx].length > 1) overlapDaysCount++;
    return [descsByIdx[idx].join(' | '), repByIdx[idx]];
  });

  if (updates.length > 0) {
    sheet.getRange(2, 4, updates.length, 2).setValues(updates);
  }
  return overlapDaysCount;
}

function saveCutiAsOwner_(payload, sesiParam) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk.');

  try {
    const rawSets =
      Array.isArray(payload) ? payload
      : Array.isArray(payload?.sets) ? payload.sets
      : [];
    const targetSesi = resolveValidSesi_(sesiParam || payload?.sesi || getDefaultSesi_());
    assertSessionWritable_(targetSesi);

    const sessionInfo = getSessionInfo(targetSesi, true) || {};
    const startYmd = kalendarDateCellToYmd_(sessionInfo.tarikh_mula_persekolahan);
    const endYmd = kalendarDateCellToYmd_(sessionInfo.tarikh_akhir_persekolahan);
    const weekendIndices = parseWeekendDayIndices_(sessionInfo.hari_cuti_minggu);

    // Pengesahan rekod cuti: benarkan pertindihan julat cuti, sekat duplikat tepat & kekalkan sekatan Tarikh Ganti
    const normalizedSets = [];
    const holidayDateOwners = {};
    const holidayDateOwnerKeys = {};
    const seenExactKeys = {};
    const seenRepDates = {};

    for (let i = 0; i < rawSets.length; i++) {
      const item = rawSets[i] || {};
      const rowLabel = `Cuti #${i + 1}`;
      const sYmd = String(item.startDate || '').trim();
      const eYmd = String(item.endDate || '').trim() || sYmd;
      const desc = String(item.desc || '').trim();
      const rYmd = String(item.repDate || '').trim();

      if (!sYmd || !desc) {
        throw new Error(`${rowLabel}: Tarikh Mula dan Keterangan Cuti wajib diisi.`);
      }

      const sDate = parseYmdToDate_(sYmd);
      const eDate = parseYmdToDate_(eYmd);
      if (!sDate || !eDate) {
        throw new Error(`${rowLabel}: Format tarikh cuti tidak sah (gunakan YYYY-MM-DD).`);
      }
      if (eYmd < sYmd) {
        throw new Error(`${rowLabel} ("${desc}"): Tarikh Akhir (${eYmd}) tidak boleh sebelum Tarikh Mula (${sYmd}).`);
      }
      if ((startYmd && sYmd < startYmd) || (endYmd && eYmd > endYmd)) {
        throw new Error(
          `${rowLabel} ("${desc}"): Tarikh cuti (${sYmd} → ${eYmd}) mesti berada dalam julat sesi (${startYmd} → ${endYmd}).`,
        );
      }

      const exactKey = `${sYmd}|${eYmd}|${desc.toLowerCase()}`;
      if (seenExactKeys[exactKey]) {
        throw new Error(
          `${rowLabel} ("${desc}"): Rekod duplikat tepat (${sYmd} → ${eYmd}) telah wujud pada ${seenExactKeys[exactKey]}.`,
        );
      }
      seenExactKeys[exactKey] = rowLabel;

      if (rYmd) {
        if (eYmd !== sYmd) {
          throw new Error(
            `${rowLabel} ("${desc}"): Tarikh Ganti hanya dibenarkan untuk cuti 1 hari sahaja. Cuti berbilang hari mesti didaftarkan sebagai baris cuti 1 hari yang berasingan jika mempunyai hari ganti.`,
          );
        }
        const rDate = parseYmdToDate_(rYmd);
        if (!rDate) {
          throw new Error(`${rowLabel} ("${desc}"): Format Tarikh Ganti tidak sah.`);
        }
        if ((startYmd && rYmd < startYmd) || (endYmd && rYmd > endYmd)) {
          throw new Error(
            `${rowLabel} ("${desc}"): Tarikh Ganti (${rYmd}) mesti berada dalam julat sesi (${startYmd} → ${endYmd}).`,
          );
        }
        if (rYmd === sYmd) {
          throw new Error(`${rowLabel} ("${desc}"): Tarikh Ganti (${rYmd}) tidak boleh sama dengan Tarikh Cuti.`);
        }
        if (weekendIndices.length > 0 && !weekendIndices.includes(rDate.getDay())) {
          throw new Error(
            `${rowLabel} ("${desc}"): Tarikh Ganti (${rYmd} - ${getDayNameLocal(rDate)}) mestilah jatuh pada hari cuti mingguan sekolah (${sessionInfo.hari_cuti_minggu || '-'}).`,
          );
        }
        if (seenRepDates[rYmd]) {
          throw new Error(
            `${rowLabel} ("${desc}"): Tarikh Ganti (${rYmd}) bertindih dengan Tarikh Ganti bagi "${seenRepDates[rYmd]}".`,
          );
        }
        seenRepDates[rYmd] = desc;
      }

      const curCheck = new Date(sDate);
      const descLower = desc.toLowerCase();
      while (curCheck <= eDate) {
        const curYmd = formatDateYMD(curCheck);
        if (!holidayDateOwners[curYmd]) {
          holidayDateOwners[curYmd] = [];
          holidayDateOwnerKeys[curYmd] = new Set();
        }
        if (!holidayDateOwnerKeys[curYmd].has(descLower)) {
          holidayDateOwnerKeys[curYmd].add(descLower);
          holidayDateOwners[curYmd].push(desc);
        }
        curCheck.setDate(curCheck.getDate() + 1);
      }

      normalizedSets.push({ startDate: sYmd, endDate: eYmd, desc, repDate: rYmd });
    }

    // Keputusan A3: Cuti 1 hari dengan Tarikh Ganti tidak dibenarkan bertindih di dalam julat cuti lain
    for (let i = 0; i < normalizedSets.length; i++) {
      const item = normalizedSets[i];
      if (!item.repDate) continue;
      const owners = holidayDateOwners[item.startDate] || [];
      const otherOwners = owners.filter(name => name.toLowerCase() !== item.desc.toLowerCase());
      if (otherOwners.length > 0) {
        throw new Error(
          `Cuti #${i + 1} ("${item.desc}" pada ${item.startDate}) mempunyai Tarikh Ganti (${item.repDate}) dan tidak boleh bertindih dengan cuti "${otherOwners.join(' | ')}".`,
        );
      }
    }

    // Pastikan tiada Tarikh Ganti yang jatuh di atas mana-mana tarikh cuti
    Object.keys(seenRepDates).forEach(repYmd => {
      if (holidayDateOwners[repYmd] && holidayDateOwners[repYmd].length > 0) {
        throw new Error(
          `Tarikh Ganti (${repYmd}) bagi "${seenRepDates[repYmd]}" bertindih dengan tarikh cuti "${holidayDateOwners[repYmd].join(' | ')}".`,
        );
      }
    });

    const sortedSets = typeof sortCutiSets_ === 'function' ? sortCutiSets_(normalizedSets) : normalizedSets;

    // 1. Simpan sumber kebenaran utama dalam TetapanSesi.tetapan_tambahan.cuti_sets
    const ssSesi = getSessionSpreadsheet_(targetSesi);
    const shTetapan = ssSesi.getSheetByName('TetapanSesi');
    if (!shTetapan) {
      throw new Error(`Lembaran TetapanSesi tidak ditemui dalam RPH-${targetSesi}.`);
    }
    const currentKv = readKeyValueSheet_(shTetapan).map || {};
    let extraObj = {};
    const rawExtra = String(currentKv.tetapan_tambahan || '').trim();
    if (rawExtra) {
      let parsedExtra;
      try {
        parsedExtra = JSON.parse(rawExtra);
      } catch (parseErr) {
        throw new Error(
          `Medan tetapan_tambahan dalam TetapanSesi (${targetSesi}) rosak/bukan JSON sah. Penyimpanan dibatalkan bagi mengelakkan kehilangan tetapan sesi lain.`,
        );
      }
      if (!parsedExtra || typeof parsedExtra !== 'object' || Array.isArray(parsedExtra)) {
        throw new Error(
          `Medan tetapan_tambahan dalam TetapanSesi (${targetSesi}) mesti berupa objek JSON. Penyimpanan dibatalkan.`,
        );
      }
      extraObj = parsedExtra;
    }
    extraObj.cuti_sets = sortedSets;
    writeKeyValueSheet_(shTetapan, { tetapan_tambahan: JSON.stringify(extraObj) });
    try {
      const freshSesiInfo = loadSessionInfoFromSheet_(targetSesi);
      robustCacheSet_(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, freshSesiInfo, CACHE_TTL_SECONDS);
    } catch (cacheInfoErr) {
      /* noop */
    }

    // 2. Pastikan julat baris KalendarCuti lengkap & jana unjuran harian (digabung dengan " | ")
    ensureKalendarDates(targetSesi);

    const sheet = getSheetByNameSafe_('KalendarCuti', targetSesi);
    if (sheet.getLastRow() <= 1) {
      sessionCacheSet_(CACHE_KEY_CUTI_LIST, targetSesi, sortedSets, CACHE_TTL_SECONDS);
      return { message: `Tiada julat tarikh persekolahan untuk sesi ${targetSesi}.`, cutiList: sortedSets, overlapDaysCount: 0 };
    }

    const overlapDaysCount = projectCutiSetsToKalendarSheet_(targetSesi, sortedSets);

    const weeks = generateCalendarWeeks(true, targetSesi);
    syncKalendarCutiWeekCodes_(targetSesi, weeks);
    sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, weeks, CACHE_TTL_SECONDS);
    sessionCacheSet_(
      CACHE_KEY_REPLACEMENT_DAYS,
      targetSesi,
      loadReplacementDaysFromSheet(targetSesi),
      CACHE_TTL_SECONDS,
    );
    sessionCacheSet_(CACHE_KEY_CUTI_LIST, targetSesi, sortedSets, CACHE_TTL_SECONDS);

    if (typeof invalidatePantauSessionCaches_ === 'function') {
      invalidatePantauSessionCaches_(targetSesi);
    }

    try {
      const triggers = ScriptApp.getProjectTriggers();
      const found = triggers.some(t => t.getHandlerFunction() === 'dailyCacheRefresh');
      if (!found) {
        ScriptApp.newTrigger('dailyCacheRefresh').timeBased().everyDays(1).atHour(6).create();
      }
    } catch (trigErr) {
      Logger.log(`AMARAN: Gagal memasang pencetus dailyCacheRefresh selepas menyimpan cuti: ${trigErr.message}`);
    }

    return {
      sesi: targetSesi,
      message:
        sortedSets.length === 0 ?
          `Semua tarikh cuti (${targetSesi}) telah dikosongkan & Takwim dikemaskini (${weeks.length} minggu).`
        : `Cuti (${targetSesi}) disimpan & Takwim dikemaskini (${weeks.length} minggu${overlapDaysCount > 0 ? `, ${overlapDaysCount} hari bertindih digabung` : ''}).`,
      cutiList: sortedSets,
      totalWeeks: weeks.length,
      overlapDaysCount,
    };
  } finally {
    lock.releaseLock();
  }
}

function apiSimpanCuti(payloadJson, sesi) {
  let parsed;
  try {
    parsed = parseRelayPayloadSafe_(payloadJson);
  } catch (parseErr) {
    return {
      success: false,
      data: null,
      error: `Format payload JSON tidak sah: ${parseErr?.message || parseErr}`,
    };
  }
  const reqPayload = Array.isArray(parsed) ? { sets: parsed, sesi: sesi || '' } : { ...(parsed || {}) };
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
  return relayWithParsedPayload_('FETCH_GEMINI_MODELS', payloadJson);
}

function saveAISettingsAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const keysInput = p.apiKeys;
  let keys = [];

  if (Array.isArray(keysInput)) {
    keys = keysInput.filter(k => k && String(k).trim().length > 0).map(k => String(k).trim());
  } else if (typeof keysInput === 'string') {
    keys = keysInput
      .split('\n')
      .filter(k => k && k.trim().length > 0)
      .map(k => k.trim());
  }

  if (keys.length === 0) {
    throw new Error('Sila masukkan sekurang-kurangnya satu Kunci API Gemini.');
  }

  const modelsConfig = sanitizeGeminiModelsConfig_(p.modelsConfig || {});
  const props = PropertiesService.getScriptProperties();
  props.setProperty('GEMINI_API_KEYS', JSON.stringify(keys));
  props.setProperty('CURRENT_KEY_INDEX', '0');
  props.setProperty(AI_MODELS_CONFIG_PROP, JSON.stringify(modelsConfig));

  try {
    CacheService.getScriptCache().put(
      AI_MODELS_CFG_CACHE_KEY,
      JSON.stringify(modelsConfig),
      AI_CONFIG_CACHE_TTL_SECONDS,
    );
  } catch (mcErr) {
    /* noop */
  }

  try {
    const sheetAsas = getTetapanAsasSheet_();
    writeKeyValueSheet_(sheetAsas, {
      tetapan_model_ai: JSON.stringify(modelsConfig),
    });
    if (typeof loadSystemInfoFromSheet_ === 'function') {
      const freshSys = loadSystemInfoFromSheet_();
      robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    }
  } catch (sysSaveErr) {
    Logger.log(`saveAISettingsAsOwner_ amaran TetapanAsas: ${sysSaveErr.toString()}`);
  }

  if (p.modelsCatalog && typeof p.modelsCatalog === 'object' && typeof saveGeminiModelsCatalog_ === 'function') {
    saveGeminiModelsCatalog_(p.modelsCatalog);
  }

  // Bina peta lengkap 8 Gesaan AI (Gesaan Utama + Arahan Tambahan)
  const mergedMap = loadAllAiGesaanConfig_(true);
  if (Array.isArray(p.gesaanItems) && p.gesaanItems.length > 0) {
    const defMap = getDefaultGesaanDefMap_();
    for (const gItem of p.gesaanItems) {
      if (!gItem?.kod) continue;
      const kod = String(gItem.kod).trim();
      const defInfo = defMap[kod];
      let mainTxt = String(gItem.gesaanUtama !== undefined ? gItem.gesaanUtama : '');
      let byLangObj = null;
      if (defInfo?.isMultilingualByLang && defInfo.gesaanUtamaLalaiByLang) {
        if (gItem.gesaanUtamaByLang && typeof gItem.gesaanUtamaByLang === 'object') {
          const parsedObj =
            typeof normalizeMultilingualGesaanValue_ === 'function' ?
              normalizeMultilingualGesaanValue_(gItem.gesaanUtamaByLang, defInfo.gesaanUtamaLalaiByLang)
            : { byLang: { ...defInfo.gesaanUtamaLalaiByLang }, rawSerialized: defInfo.gesaanUtamaLalai };
          byLangObj = parsedObj.byLang;
          mainTxt = parsedObj.rawSerialized;
        } else if (typeof normalizeMultilingualGesaanValue_ === 'function') {
          const parsedTxt = normalizeMultilingualGesaanValue_(mainTxt, defInfo.gesaanUtamaLalaiByLang);
          byLangObj = parsedTxt.byLang;
          mainTxt = parsedTxt.isSingleCustomText ? parsedTxt.singleCustomText : parsedTxt.rawSerialized;
        } else if (!mainTxt.trim()) {
          mainTxt = defInfo.gesaanUtamaLalai;
        }
      } else if (!mainTxt.trim() && defInfo) {
        mainTxt = defInfo.gesaanUtamaLalai;
      }
      mergedMap[kod] = {
        kod,
        tajuk: defInfo?.tajuk || String(gItem.tajuk || kod),
        gesaanUtama: mainTxt,
        ...(byLangObj ? { gesaanUtamaByLang: byLangObj } : {}),
        arahanTambahan: String(gItem.arahanTambahan !== undefined ? gItem.arahanTambahan : ''),
      };
    }
  } else {
    // Keserasian ke belakang jika hanya field lama dihantar
    if (p.promptGenerate !== undefined) mergedMap.handleGenerateAI.arahanTambahan = String(p.promptGenerate || '');
    if (p.promptTranslate !== undefined) mergedMap.handleTranslateDay.arahanTambahan = String(p.promptTranslate || '');
    if (p.promptMerge !== undefined) mergedMap.handleMergeProcess.arahanTambahan = String(p.promptMerge || '');
    if (p.promptPanitia !== undefined) {
      mergedMap.panitiaProsesPerkaraJson.arahanTambahan = String(p.promptPanitia || '');
    }
  }

  syncGesaanMapToRuntimeStores_(mergedMap);

  try {
    const sheet = getSheetAIPrompt();
    const defs = AI_DEFAULT_GESAAN_DEFINITIONS_;
    const rowsToWrite = [['kod_fungsi', 'tajuk_gesaan', 'gesaan_utama', 'arahan_tambahan']];
    const handledCodes = {};

    for (const d of defs) {
      const entry = mergedMap[d.kod] || {};
      rowsToWrite.push([
        d.kod,
        d.tajuk,
        entry.gesaanUtama && String(entry.gesaanUtama).trim() ? entry.gesaanUtama : d.gesaanUtamaLalai,
        String(entry.arahanTambahan || ''),
      ]);
      handledCodes[d.kod] = true;
    }

    // Kekalkan baris tambahan lain jika wujud dalam sheet sedia ada
    const existingVals = sheet.getDataRange().getValues();
    for (let exIdx = 1; exIdx < existingVals.length; exIdx++) {
      const exKod = String(existingVals[exIdx][0] || '').trim();
      if (!exKod || handledCodes[exKod]) continue;
      rowsToWrite.push([
        exKod,
        String(existingVals[exIdx][1] || exKod),
        String(existingVals[exIdx][2] || ''),
        String(existingVals[exIdx][3] || ''),
      ]);
    }

    try {
      const activeFilter = sheet.getFilter();
      if (activeFilter) activeFilter.remove();
    } catch (fErr) {
      /* noop */
    }

    ensureSheetMinColumns_(sheet, 4);
    if (sheet.getMaxRows() < rowsToWrite.length) {
      sheet.insertRowsAfter(sheet.getMaxRows(), rowsToWrite.length - sheet.getMaxRows());
    }
    sheet.clearContents();
    sheet.getRange(1, 1, rowsToWrite.length, 4).setValues(rowsToWrite);
    styleAIPromptSheet_(sheet, rowsToWrite.length);
  } catch (sheetWriteErr) {
    Logger.log(`saveAISettingsAsOwner_ amaran menulis AIPrompt: ${sheetWriteErr.toString()}`);
  }

  return {
    message: `${keys.length} Kunci API Gemini, 4 penetapan model, dan Gesaan AI berjaya disimpan.`,
    modelsConfig,
  };
}

function apiSaveAISettings(payloadJson) {
  return relayWithParsedPayload_('SAVE_AI_SETTINGS', payloadJson);
}

// ==========================================
// AUDIT & SYNC PERMISSIONS
// ==========================================

function auditAndSyncPermissionsAsOwner_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sheet = getSheetByNameSafe_('SenaraiGuru');
  const data = sheet.getDataRange().getValues();

  const containerSheetJadual = getContainerSheetJadual(targetSesi);
  const containerSheetRPH = getContainerSheetRPH(targetSesi);

  if (!containerSheetJadual || !containerSheetRPH) {
    return {
      success: false,
      data: null,
      error: `Sheet sesi tidak dijumpai untuk sesi ${targetSesi}.`,
    };
  }

  const ssSesi = containerSheetJadual.getParent();
  const ssSys = getSystemSpreadsheet_();
  const ownerEmail = String(Session.getEffectiveUser().getEmail() || '')
    .trim()
    .toLowerCase();

  const buildEditorSet = ssObj => {
    const set = new Set();
    try {
      ssObj.getEditors().forEach(u => {
        const em = String(u.getEmail() || '')
          .trim()
          .toLowerCase();
        if (em) set.add(em);
      });
    } catch (e) {
      /* noop */
    }
    return set;
  };

  const sesiEditors = buildEditorSet(ssSesi);
  const sysEditors = buildEditorSet(ssSys);

  let removedCount = 0;
  const allEmails = [];

  for (let i = 1; i < data.length; i++) {
    const email = String(data[i][0] || '')
      .trim()
      .toLowerCase();
    if (!email) continue;
    allEmails.push(email);
    if (ownerEmail && email === ownerEmail) continue;

    if (sesiEditors.has(email)) {
      try {
        ssSesi.removeEditor(email);
        removedCount++;
      } catch (e) {
        /* noop */
      }
    }
    if (sysEditors.has(email)) {
      try {
        ssSys.removeEditor(email);
      } catch (e2) {
        /* noop */
      }
    }
  }

  // Semakan kesihatan baca-sahaja ke atas Sheet Murid berkongsi (TIDAK membuang mana-mana editor!)
  let muridSheetAudit = {
    configured: false,
    id: '',
    name: '',
    status: 'NOT_CONFIGURED',
    accessLevel: '',
    isExternalOwner: false,
    error: '',
  };
  try {
    const sInfoAudit = loadSessionInfoFromSheet_(targetSesi);
    const auditMuridId = String(sInfoAudit?.id_gsheet_sesi_murid || '').trim();
    if (auditMuridId) {
      muridSheetAudit.configured = true;
      muridSheetAudit.id = auditMuridId;
      try {
        const mFile = DriveApp.getFileById(auditMuridId);
        muridSheetAudit.name = String(mFile.getName() || '').trim();
        if (typeof inspectDriveSheetAccess_ === 'function') {
          const mAccess = inspectDriveSheetAccess_(mFile, ownerEmail);
          muridSheetAudit.accessLevel = mAccess.accessLevel;
          muridSheetAudit.isExternalOwner = mAccess.isExternalOwner;
          muridSheetAudit.status = mAccess.canEdit ? 'OK' : 'READ_ONLY_ACCESS';
          if (!mAccess.canEdit) {
            muridSheetAudit.error = `Akaun pemilik sistem (${ownerEmail}) tidak mempunyai akses Editor (status: ${mAccess.accessLevel}).`;
          }
        } else {
          muridSheetAudit.status = 'OK';
        }
      } catch (mErr) {
        muridSheetAudit.status = 'INACCESSIBLE';
        muridSheetAudit.error = mErr?.message || String(mErr);
      }
    }
  } catch (sAuditErr) {
    muridSheetAudit.status = 'ERROR';
    muridSheetAudit.error = sAuditErr?.message || String(sAuditErr);
  }

  const muridAuditNote =
    !muridSheetAudit.configured ? ' Sheet Murid belum ditetapkan.'
    : muridSheetAudit.status === 'OK' ?
      ` Sheet Murid "${muridSheetAudit.name}" sihat (${muridSheetAudit.isExternalOwner ? 'Dikongsi Luaran' : 'Milik Pemilik'} • ${muridSheetAudit.accessLevel}; tiada editor diubah).`
    : ` Amaran Sheet Murid: ${muridSheetAudit.error || muridSheetAudit.status}.`;

  return {
    message: `Audit selesai (${targetSesi}). Tiada guru diberi editor pada Sheet Sistem/Sesi; ${removedCount} editor telah dinyahakses atau disahkan.${muridAuditNote}`,
    report: {
      sesi: targetSesi,
      totalTeachers: allEmails.length,
      removedCount,
      muridSheetAudit,
      errors: [],
    },
  };
}

function auditTeacherPrivateSheetSharingAsOwner_(sesi, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  const emails = Object.keys(gsMap);
  const ownerEmail = String(Session.getEffectiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  const maxDurationMs = Number(opts.maxDurationMs) > 0 ? Number(opts.maxDurationMs) : 240000;
  const startMs = Date.now();

  const teacherActiveMap = {};
  try {
    const shGuru = getSheetByNameSafe_('SenaraiGuru');
    const gRows = shGuru.getDataRange().getValues();
    for (let gi = 1; gi < gRows.length; gi++) {
      const gEm = String(gRows[gi][0] || '')
        .trim()
        .toLowerCase();
      if (gEm) {
        teacherActiveMap[gEm] =
          String(gRows[gi][11] || '')
            .trim()
            .toLowerCase() === 'ya';
      }
    }
  } catch (gErr) {
    /* noop */
  }

  const report = {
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

  for (let i = 0; i < emails.length; i++) {
    if (Date.now() - startMs >= maxDurationMs) {
      report.partial = true;
      report.remainingCount = emails.length - i;
      break;
    }

    const teacherEmail = emails[i];
    const gsEntry = gsMap[teacherEmail] || {};
    const privateSheetId = String(gsEntry.s || '').trim();
    const isTeacherActiveInSession = teacherActiveMap[teacherEmail] !== false && !String(gsEntry.t || '').trim();

    if (!privateSheetId) {
      report.skippedNoSheetId++;
      continue;
    }

    try {
      const teacherFile = DriveApp.getFileById(privateSheetId);
      const editorEmails = teacherFile.getEditors().map(user =>
        String(user.getEmail() || '')
          .trim()
          .toLowerCase(),
      );

      if (isTeacherActiveInSession) {
        if (!editorEmails.includes(teacherEmail)) {
          teacherFile.addEditor(teacherEmail);
          report.addedTeacherEditor++;
        }
      } else {
        report.skippedInactiveTeachers++;
      }

      for (const editorEmail of editorEmails) {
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
    message: `Audit perkongsian Sheet peribadi (${targetSesi}) ${
      report.partial ? `berhenti awal mengikut had masa (${report.remainingCount} guru berbaki). ` : 'selesai. '
    }${report.processedSheets} sheet diproses, ${report.addedTeacherEditor} editor guru ditambah, ${report.removedOtherEditors} editor lain dibuang.`,
    report,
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
  const res = { truncatedCount: 0, removedFutureCount: 0 };
  if (!sheet || !cutoffYmd) return res;
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return res;

  const numCols = Math.max(sheet.getLastColumn(), 11);
  ensureSheetMinColumns_(sheet, numCols);
  const allValues = sheet.getRange(1, 1, lastRow, numCols).getValues();
  const header = allValues[0];
  const rows = allValues.slice(1);
  const cutoffDate = parseYmdToDate_(cutoffYmd);
  if (!cutoffDate) return res;

  const keptRows = [];
  let changed = false;

  for (const rawRow of rows) {
    const r = rawRow.slice();
    const rowEmail = String(r[1] || '')
      .trim()
      .toLowerCase();
    const isTarget = isPrivateSheet ? !rowEmail || rowEmail === teacherEmailLower : rowEmail === teacherEmailLower;

    if (!isTarget) {
      keptRows.push(r);
      continue;
    }

    const startYmd = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[3]) : '';
    const endYmd = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[4]) : '';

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

  try {
    const activeFilter = sheet.getFilter();
    if (activeFilter) activeFilter.remove();
  } catch (fErr) {
    /* noop */
  }

  const targetLastRow = 1 + keptRows.length;
  if (sheet.getMaxRows() < targetLastRow) {
    sheet.insertRowsAfter(sheet.getMaxRows(), targetLastRow - sheet.getMaxRows());
  }
  if (keptRows.length > 0) {
    sheet.getRange(2, 1, keptRows.length, numCols).setValues(keptRows);
  }
  trimExtraRowsSafe_(sheet, targetLastRow, numCols);
  if (header?.length >= 10) {
    SpreadsheetApp.flush();
  }
  return res;
}

function setTeacherDriveAccessPolicy_(gsEntry, teacherEmailLower, policy) {
  const warnings = [];
  const applied = [];
  if (!gsEntry || policy === 'keep') {
    return { applied, warnings };
  }

  const applyToTarget = (targetObj, label) => {
    if (!targetObj) return;
    try {
      if (policy === 'viewer') {
        try {
          targetObj.removeEditor(teacherEmailLower);
        } catch (eRem) {
          /* noop */
        }
        try {
          targetObj.addViewer(teacherEmailLower);
          applied.push(`${label}: Viewer`);
        } catch (eView) {
          warnings.push(`${label} tambah pembaca: ${eView.message}`);
        }
      } else if (policy === 'remove') {
        try {
          targetObj.removeEditor(teacherEmailLower);
        } catch (eRemEd) {
          /* noop */
        }
        try {
          targetObj.removeViewer(teacherEmailLower);
        } catch (eRemVw) {
          /* noop */
        }
        applied.push(`${label}: Akses Dibuang`);
      } else if (policy === 'editor') {
        try {
          targetObj.addEditor(teacherEmailLower);
          applied.push(`${label}: Editor`);
        } catch (eAddEd) {
          warnings.push(`${label} tambah editor: ${eAddEd.message}`);
        }
      }
    } catch (err) {
      warnings.push(`${label}: ${err.message}`);
    }
  };

  if (gsEntry.s) {
    try {
      applyToTarget(DriveApp.getFileById(gsEntry.s), 'Sheet Peribadi');
    } catch (eFile) {
      warnings.push(`Sheet Peribadi tidak dapat dicapai: ${eFile.message}`);
    }
  }
  if (gsEntry.f) {
    try {
      applyToTarget(DriveApp.getFolderById(gsEntry.f), 'Folder Peribadi');
    } catch (eFld) {
      warnings.push(`Folder Peribadi tidak dapat dicapai: ${eFld.message}`);
    }
  }

  return { applied, warnings };
}

function updateSenaraiGsGuruTamatDate_(sesi, emailLower, tarikhTamatValue) {
  const ssSesi = getSessionSpreadsheet_(sesi);
  const shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
  if (shGsGuru) {
    ensureSenaraiGsGuruHeader_(shGsGuru);
    const lastRow = shGsGuru.getLastRow();
    if (lastRow > 1) {
      const emails = shGsGuru.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < emails.length; i++) {
        if (
          String(emails[i][0] || '')
            .trim()
            .toLowerCase() === emailLower
        ) {
          shGsGuru.getRange(i + 2, 5).setValue(tarikhTamatValue || '');
          break;
        }
      }
    }
  }
  const gsMap = getSessionGsGuruMap_(sesi, true) || {};
  if (gsMap[emailLower]) {
    gsMap[emailLower].t = tarikhTamatValue || '';
    saveSessionGsGuruMap_(sesi, gsMap);
  }
}

function deactivateTeacherAsOwner_(payload) {
  const startedAt = Date.now();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const cleanEmail = String(p.email || '')
      .trim()
      .toLowerCase();
    const cutoffYmd = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(p.tarikh_akhir_aktif) : '';
    let drivePolicy = String(p.driveAccessPolicy || 'viewer')
      .trim()
      .toLowerCase();
    if (drivePolicy !== 'viewer' && drivePolicy !== 'keep' && drivePolicy !== 'remove') {
      drivePolicy = 'viewer';
    }

    if (!cleanEmail) throw new Error('Emel guru diperlukan.');
    if (!cutoffYmd) throw new Error('Tarikh akhir status aktif yang sah (YYYY-MM-DD) wajib diisi.');

    const shGuru = getSheetByNameSafe_('SenaraiGuru');
    ensureSenaraiGuruHeader_(shGuru);
    const guruRows = shGuru.getDataRange().getValues();
    let teacherRowIdx = -1;
    let teacherName = cleanEmail;
    for (let i = 1; i < guruRows.length; i++) {
      if (
        String(guruRows[i][0] || '')
          .trim()
          .toLowerCase() === cleanEmail
      ) {
        teacherRowIdx = i + 1;
        teacherName = String(guruRows[i][1] || cleanEmail).trim();
        break;
      }
    }
    if (teacherRowIdx === -1) throw new Error(`Guru "${cleanEmail}" tidak ditemui dalam SenaraiGuru.`);

    // Halang menyahaktifkan satu-satunya Pengurus Aplikasi aktif
    const targetRow = guruRows[teacherRowIdx - 1];
    const isTargetPengurus =
      String(targetRow[8] || '')
        .trim()
        .toLowerCase() === 'ya';
    if (isTargetPengurus) {
      let otherActivePengurus = 0;
      for (let i = 1; i < guruRows.length; i++) {
        if (i === teacherRowIdx - 1) continue;
        const pFlag =
          String(guruRows[i][8] || '')
            .trim()
            .toLowerCase() === 'ya';
        const aFlag =
          String(guruRows[i][11] || '')
            .trim()
            .toLowerCase() === 'ya';
        if (pFlag && aFlag) otherActivePengurus++;
      }
      if (otherActivePengurus === 0) {
        throw new Error('Guru ini ialah satu-satunya Pengurus Aplikasi aktif dan tidak boleh dinyahaktifkan.');
      }
    }

    const sysInfo = getSystemInfo_(true);
    const allSessions = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
    const requestedSessions = Array.isArray(p.sessions) && p.sessions.length > 0 ? p.sessions : null;

    const targetSessions = [];
    allSessions.forEach(sKey => {
      if (requestedSessions && !requestedSessions.includes(sKey)) return;
      try {
        const sInfo = getSessionInfo(sKey, true) || {};
        if (
          String(sInfo.status_sesi || 'aktif')
            .trim()
            .toLowerCase() === 'arkib'
        )
          return;
        const gsMap = getSessionGsGuruMap_(sKey, true) || {};
        if (gsMap[cleanEmail] && (gsMap[cleanEmail].s || gsMap[cleanEmail].f)) {
          targetSessions.push(sKey);
        }
      } catch (sErr) {
        /* noop */
      }
    });

    const sessionReports = [];

    targetSessions.forEach(sKey => {
      const sRep = {
        sesi: sKey,
        jadualTruncated: 0,
        jadualFutureRemoved: 0,
        jadualSyncOk: false,
        rphSyncOk: false,
        pbdSyncOk: false,
        kehadiranSyncOk: false,
        driveActions: [],
        warnings: [],
      };

      try {
        // 1. Pendekkan / buang jadual masa depan pada Sheet Peribadi & Sheet Sesi
        const privJadual = typeof getTeacherSheetJadual === 'function' ? getTeacherSheetJadual(cleanEmail, sKey) : null;
        if (privJadual) {
          const privTrunc = truncateTeacherJadualAtDate_(privJadual, cleanEmail, cutoffYmd, true);
          sRep.jadualTruncated += privTrunc.truncatedCount;
          sRep.jadualFutureRemoved += privTrunc.removedFutureCount;
        }
        const contJadual = typeof getContainerSheetJadual === 'function' ? getContainerSheetJadual(sKey) : null;
        if (contJadual) {
          const contTrunc = truncateTeacherJadualAtDate_(contJadual, cleanEmail, cutoffYmd, false);
          if (sRep.jadualTruncated === 0) sRep.jadualTruncated = contTrunc.truncatedCount;
          if (sRep.jadualFutureRemoved === 0) sRep.jadualFutureRemoved = contTrunc.removedFutureCount;
        }
      } catch (truncErr) {
        sRep.warnings.push(`Penamatan jadual: ${truncErr.message}`);
      }

      // 2. Segerak Penuh (Jadual + RPH + PBD + Kehadiran) dari Sheet Peribadi ke Sheet Sesi
      try {
        if (typeof syncTeacherJadualAsOwner_ === 'function') {
          const jRes = syncTeacherJadualAsOwner_({ teacherEmail: cleanEmail, sesi: sKey, skipLock: true });
          sRep.jadualSyncOk = Boolean(jRes?.success);
          if (!sRep.jadualSyncOk && jRes) {
            sRep.warnings.push(`Segerak Jadual: ${jRes.error || jRes.message || 'Gagal'}`);
          }
        }
      } catch (jErr) {
        sRep.warnings.push(`Segerak Jadual: ${jErr.message}`);
      }

      try {
        if (typeof syncTeacherRphAsOwner_ === 'function') {
          const rRes = syncTeacherRphAsOwner_({ teacherEmail: cleanEmail, sesi: sKey, skipLock: true });
          sRep.rphSyncOk = Boolean(rRes?.success);
          if (!sRep.rphSyncOk && rRes) {
            sRep.warnings.push(`Segerak RPH: ${rRes.error || rRes.message || 'Gagal'}`);
          }
        }
      } catch (rErr) {
        sRep.warnings.push(`Segerak RPH: ${rErr.message}`);
      }

      try {
        if (typeof syncTeacherPbdAsOwner_ === 'function') {
          const pRes = syncTeacherPbdAsOwner_({ teacherEmail: cleanEmail, sesi: sKey });
          sRep.pbdSyncOk = Boolean(pRes?.success);
          if (!sRep.pbdSyncOk && pRes) {
            sRep.warnings.push(`Segerak PBD: ${pRes.error || pRes.message || 'Gagal'}`);
          }
        }
      } catch (pErr) {
        sRep.warnings.push(`Segerak PBD: ${pErr.message}`);
      }

      try {
        if (typeof syncTeacherKehadiranAsOwner_ === 'function') {
          const kRes = syncTeacherKehadiranAsOwner_({ teacherEmail: cleanEmail, sesi: sKey });
          sRep.kehadiranSyncOk = Boolean(kRes?.success);
          if (!sRep.kehadiranSyncOk && kRes) {
            sRep.warnings.push(`Segerak Kehadiran: ${kRes.error || kRes.message || 'Gagal'}`);
          }
        }
      } catch (kErr) {
        sRep.warnings.push(`Segerak Kehadiran: ${kErr.message}`);
      }

      // 3. Rekodkan tarikh_tamat_sesi dalam SenaraiGSGuru sesi tersebut
      try {
        updateSenaraiGsGuruTamatDate_(sKey, cleanEmail, cutoffYmd);
      } catch (gsErr) {
        sRep.warnings.push(`Kemas kini SenaraiGSGuru: ${gsErr.message}`);
      }

      // 4. Laras kebenaran Google Drive Sheet/Folder Peribadi
      const gsEntry = (getSessionGsGuruMap_(sKey, true) || {})[cleanEmail] || null;
      const drvRes = setTeacherDriveAccessPolicy_(gsEntry, cleanEmail, drivePolicy);
      sRep.driveActions = drvRes.applied;
      if (drvRes.warnings.length > 0) {
        sRep.warnings = sRep.warnings.concat(drvRes.warnings);
      }

      // 5. Batalkan cache pemantauan sesi
      if (typeof invalidatePantauSessionCaches_ === 'function') {
        try {
          invalidatePantauSessionCaches_(sKey);
        } catch (invErr) {
          /* noop */
        }
      }

      sessionReports.push(sRep);
    });

    // Kemas kini SenaraiGuru: Lajur L (12) = '', Lajur M (13) = cutoffYmd
    shGuru.getRange(teacherRowIdx, 12, 1, 2).setValues([['', cutoffYmd]]);
    try {
      refreshUserInfoCache(cleanEmail);
    } catch (cErr) {
      /* noop */
    }

    return {
      email: cleanEmail,
      name: teacherName,
      tarikh_akhir_aktif: cutoffYmd,
      driveAccessPolicy: drivePolicy,
      sessionsProcessed: targetSessions,
      sessionReports,
      durationMs: Date.now() - startedAt,
      message: `${teacherName} telah dinyahaktifkan berkuat kuasa selepas ${cutoffYmd} (${targetSessions.length} sesi aktif diselaraskan).`,
    };
  } finally {
    lock.releaseLock();
  }
}

function reactivateTeacherAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const cleanEmail = String(p.email || '')
      .trim()
      .toLowerCase();
    if (!cleanEmail) throw new Error('Emel guru diperlukan.');

    const shGuru = getSheetByNameSafe_('SenaraiGuru');
    ensureSenaraiGuruHeader_(shGuru);
    const guruRows = shGuru.getDataRange().getValues();
    let teacherRowIdx = -1;
    let teacherName = cleanEmail;
    for (let i = 1; i < guruRows.length; i++) {
      if (
        String(guruRows[i][0] || '')
          .trim()
          .toLowerCase() === cleanEmail
      ) {
        teacherRowIdx = i + 1;
        teacherName = String(guruRows[i][1] || cleanEmail).trim();
        break;
      }
    }
    if (teacherRowIdx === -1) throw new Error(`Guru "${cleanEmail}" tidak ditemui dalam SenaraiGuru.`);

    // Halang menyahaktifkan satu-satunya Pengurus Aplikasi aktif
    const targetRow = guruRows[teacherRowIdx - 1];
    const isTargetPengurus =
      String(targetRow[8] || '')
        .trim()
        .toLowerCase() === 'ya';
    if (isTargetPengurus) {
      let otherActivePengurus = 0;
      for (let i = 1; i < guruRows.length; i++) {
        if (i === teacherRowIdx - 1) continue;
        const pFlag =
          String(guruRows[i][8] || '')
            .trim()
            .toLowerCase() === 'ya';
        const aFlag =
          String(guruRows[i][11] || '')
            .trim()
            .toLowerCase() === 'ya';
        if (pFlag && aFlag) otherActivePengurus++;
      }
      if (otherActivePengurus === 0) {
        throw new Error('Guru ini ialah satu-satunya Pengurus Aplikasi aktif dan tidak boleh dinyahaktifkan.');
      }
    }

    // Aktifkan semula & padam tarikh_akhir_aktif dalam SenaraiGuru
    shGuru.getRange(teacherRowIdx, 12, 1, 2).setValues([['ya', '']]);

    const sysInfo = getSystemInfo_(true);
    const allSessions = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
    const currentSesi = String(sysInfo.sesi_semasa || '').trim();
    const restoredSessions = [];
    let warnings = [];

    allSessions.forEach(sKey => {
      try {
        const sInfo = getSessionInfo(sKey, true) || {};
        // Sesi arkib kekal memelihara tarikh_tamat_sesi sebagai rekod sejarah
        if (
          String(sInfo.status_sesi || 'aktif')
            .trim()
            .toLowerCase() === 'arkib'
        )
          return;

        const gsMap = getSessionGsGuruMap_(sKey, true) || {};
        const gsEntry = gsMap[cleanEmail];
        if (!gsEntry || (!gsEntry.s && !gsEntry.f)) return;

        updateSenaraiGsGuruTamatDate_(sKey, cleanEmail, '');
        const drvRes = setTeacherDriveAccessPolicy_(gsEntry, cleanEmail, 'editor');
        if (drvRes.warnings.length > 0) {
          warnings = warnings.concat(drvRes.warnings);
        }
        if (typeof invalidatePantauSessionCaches_ === 'function') {
          invalidatePantauSessionCaches_(sKey);
        }
        restoredSessions.push(sKey);
      } catch (sErr) {
        warnings.push(`Sesi ${sKey}: ${sErr.message}`);
      }
    });

    try {
      refreshUserInfoCache(cleanEmail);
    } catch (cErr) {
      /* noop */
    }

    const curGsMap = currentSesi ? getSessionGsGuruMap_(currentSesi, true) || {} : {};
    const inCurrentSession = Boolean(curGsMap[cleanEmail]?.s && curGsMap[cleanEmail]?.f);

    return {
      email: cleanEmail,
      name: teacherName,
      currentSesi,
      inCurrentSession,
      restoredSessions,
      warnings,
      message: `${teacherName} telah diaktifkan semula dan tarikh akhir aktif dipadamkan.${
        !inCurrentSession && currentSesi ?
          ` Guru ini belum berada dalam sesi semasa (${currentSesi}) — anda boleh membawanya masuk melalui Guru Sesi.`
        : ''
      }`,
    };
  } finally {
    lock.releaseLock();
  }
}

function removeTeacherFromSessionAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const cleanEmail = String(p.email || '')
      .trim()
      .toLowerCase();
    const targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
    if (!cleanEmail) throw new Error('Emel guru diperlukan.');

    const ssSesi = getSessionSpreadsheet_(targetSesi);

    // 1. Semak Sheet Sesi (JadualGuru, RPH, PBD, KehadiranMurid)
    const countRowsForEmail = (sheet, emailColIdx) => {
      if (!sheet || sheet.getLastRow() <= 1) return 0;
      const colVals = sheet.getRange(2, emailColIdx, sheet.getLastRow() - 1, 1).getValues();
      let cnt = 0;
      for (const row of colVals) {
        if (
          String(row[0] || '')
            .trim()
            .toLowerCase() === cleanEmail
        )
          cnt++;
      }
      return cnt;
    };

    const sesiJadualCount = countRowsForEmail(ssSesi.getSheetByName('JadualGuru'), 2);
    const sesiRphCount = countRowsForEmail(ssSesi.getSheetByName('RPH'), 3);
    const sesiPbdCount = countRowsForEmail(ssSesi.getSheetByName('PBD'), 2);
    const sesiKehadCount = countRowsForEmail(ssSesi.getSheetByName('KehadiranMurid'), 3);

    if (sesiJadualCount + sesiRphCount + sesiPbdCount + sesiKehadCount > 0) {
      throw new Error(
        `Tidak boleh mengeluarkan guru daripada sesi RPH-${targetSesi} kerana terdapat rekod dalam Sheet Sesi (Jadual: ${sesiJadualCount}, RPH: ${sesiRphCount}, PBD: ${sesiPbdCount}, Kehadiran: ${sesiKehadCount}). Sila gunakan fungsi Nyahaktifkan guru.`,
      );
    }

    // 2. Semak Sheet Peribadi Guru (JadualGuru, RPH, PBD, KehadiranMurid)
    const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    const gsEntry = gsMap[cleanEmail] || {};
    if (gsEntry.s) {
      let privFileTrashedOrMissing = false;
      try {
        const privFile = DriveApp.getFileById(gsEntry.s);
        if (privFile.isTrashed?.()) {
          privFileTrashedOrMissing = true;
        }
      } catch (metaErr) {
        const metaMsg = String(metaErr?.message || metaErr || '').toLowerCase();
        if (metaMsg.includes('not found') || metaMsg.includes('no item with the given id')) {
          privFileTrashedOrMissing = true;
        } else {
          throw new Error(
            `Tidak dapat menyemak fail Sheet Peribadi guru (${gsEntry.s}) kerana ralat akses/Drive: ${metaErr?.message || metaErr}. Pengeluaran dibatalkan demi keselamatan data.`,
          );
        }
      }

      if (!privFileTrashedOrMissing) {
        const privSs = SpreadsheetApp.openById(gsEntry.s);
        const checkPrivCount = tabName => {
          const sh = privSs.getSheetByName(tabName);
          return sh ? Math.max(0, sh.getLastRow() - 1) : 0;
        };
        const pJadual = checkPrivCount('JadualGuru');
        const pRph = checkPrivCount('RPH');
        const pPbd = checkPrivCount('PBD');
        const pKehad = checkPrivCount('KehadiranMurid');
        if (pJadual + pRph + pPbd + pKehad > 0) {
          throw new Error(
            `Tidak boleh mengeluarkan guru kerana Sheet Peribadi sesi RPH-${targetSesi} sudah mempunyai data (Jadual: ${pJadual}, RPH: ${pRph}, PBD: ${pPbd}, Kehadiran: ${pKehad}).`,
          );
        }
      }
    }

    // 3. Pindahkan Sheet & Folder Peribadi sesi ini ke Trash
    if (gsEntry.s) {
      try {
        DriveApp.getFileById(gsEntry.s).setTrashed(true);
      } catch (eFile) {
        /* noop */
      }
    }
    if (gsEntry.f) {
      try {
        DriveApp.getFolderById(gsEntry.f).setTrashed(true);
      } catch (eFld) {
        /* noop */
      }
    }

    // 4. Padam baris daripada SenaraiGSGuru & kemas kini cache (selamat terhadap baris beku & penapis)
    const shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
    if (shGsGuru && shGsGuru.getLastRow() > 1) {
      try {
        const activeFilter = shGsGuru.getFilter();
        if (activeFilter) activeFilter.remove();
      } catch (fErr) {
        /* noop */
      }

      const readCols = Math.max(shGsGuru.getLastColumn(), 5);
      const gsRows = shGsGuru.getRange(2, 1, shGsGuru.getLastRow() - 1, readCols).getValues();
      const remainingRows = gsRows.filter(
        r =>
          String(r[0] || '')
            .trim()
            .toLowerCase() !== cleanEmail,
      );
      if (remainingRows.length !== gsRows.length) {
        const targetLastRow = 1 + remainingRows.length;
        if (remainingRows.length > 0) {
          shGsGuru.getRange(2, 1, remainingRows.length, readCols).setValues(remainingRows);
        }
        trimExtraRowsSafe_(shGsGuru, targetLastRow, readCols);
      }
    }

    delete gsMap[cleanEmail];
    saveSessionGsGuruMap_(targetSesi, gsMap);
    if (typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (invErr) {
        /* noop */
      }
    }

    return {
      email: cleanEmail,
      sesi: targetSesi,
      message: `Guru ${cleanEmail} berjaya dikeluarkan daripada sesi RPH-${targetSesi}.`,
    };
  } finally {
    lock.releaseLock();
  }
}

function getWaktuPdpSesiAsOwner_(payload) {
  const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
  const targetSesi = resolveValidSesi_(p?.sesi || getDefaultSesi_());
  const sInfo = getSessionInfo(targetSesi, true) || {};
  const extra = sInfo?.tetapan_tambahan && typeof sInfo.tetapan_tambahan === 'object' ? sInfo.tetapan_tambahan : {};
  const waktuPdp = Array.isArray(extra.waktu_pdp) ? extra.waktu_pdp : [];

  const sysInfo = loadSystemInfoFromSheet_();
  const allSessions = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
  const importableSessions = [];

  allSessions.forEach(otherSesi => {
    if (otherSesi === targetSesi) return;
    try {
      const oInfo = getSessionInfo(otherSesi, false) || {};
      const oExtra =
        oInfo?.tetapan_tambahan && typeof oInfo.tetapan_tambahan === 'object' ? oInfo.tetapan_tambahan : {};
      if (Array.isArray(oExtra.waktu_pdp) && oExtra.waktu_pdp.length > 0) {
        importableSessions.push({
          sesi: otherSesi,
          sets: oExtra.waktu_pdp,
        });
      }
    } catch (e) {
      /* noop */
    }
  });

  return {
    sesi: targetSesi,
    isArchived:
      String(sInfo.status_sesi || 'aktif')
        .trim()
        .toLowerCase() === 'arkib',
    waktu_pdp: waktuPdp,
    importableSessions,
  };
}

function saveWaktuPdpSesiAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
    const targetSesi = resolveValidSesi_(p?.sesi || getDefaultSesi_());
    assertSessionWritable_(targetSesi);

    const ss = getSessionSpreadsheet_(targetSesi);
    const sheetTetapan = ss.getSheetByName('TetapanSesi');
    if (!sheetTetapan) throw new Error(`TetapanSesi tidak ditemui bagi sesi ${targetSesi}.`);

    const currentKv = readKeyValueSheet_(sheetTetapan).map;
    let extraObj = {};
    const rawExtra = String(currentKv.tetapan_tambahan || '').trim();
    if (rawExtra && rawExtra.charAt(0) === '{') {
      try {
        const parsedExtra = JSON.parse(rawExtra);
        if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
          extraObj = parsedExtra;
        }
      } catch (parseErr) {
        /* noop */
      }
    }

    const existingSets = Array.isArray(extraObj.waktu_pdp) ? extraObj.waktu_pdp : [];
    const cleanSets = sanitizeWaktuPdpSets_(p.waktu_pdp || [], existingSets);
    extraObj.waktu_pdp = cleanSets;

    writeKeyValueSheet_(sheetTetapan, {
      tetapan_tambahan: JSON.stringify(extraObj),
    });

    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    const freshSesiInfo = loadSessionInfoFromSheet_(targetSesi);
    robustCacheSet_(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, freshSesiInfo, CACHE_TTL_SECONDS);
    if (typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (invErr) {
        /* noop */
      }
    }

    return {
      sesi: targetSesi,
      waktu_pdp: cleanSets,
      sesiInfo: freshSesiInfo,
      message: `Tetapan Waktu PdP bagi sesi "${targetSesi}" berjaya disimpan (${cleanSets.length} set).`,
    };
  } finally {
    lock.releaseLock();
  }
}

function checkWaktuPdpUsageAsOwner_(payload) {
  const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
  const targetSesi = resolveValidSesi_(p?.sesi || getDefaultSesi_());
  const targetSetId = normalizeIdSetWaktu_(p?.id_set_waktu || p?.id);

  if (!targetSetId) {
    return {
      sesi: targetSesi,
      id_set_waktu: '',
      totalSlots: 0,
      teacherCount: 0,
      scheduleCount: 0,
    };
  }

  const ssSesi = getSessionSpreadsheet_(targetSesi);
  const shJadual = ssSesi.getSheetByName('JadualGuru');
  if (!shJadual || shJadual.getLastRow() <= 1) {
    return {
      sesi: targetSesi,
      id_set_waktu: targetSetId,
      totalSlots: 0,
      teacherCount: 0,
      scheduleCount: 0,
    };
  }

  const rows = shJadual.getDataRange().getValues().slice(1);
  let totalSlots = 0;
  const teachersSet = new Set();
  const schedulesSet = new Set();

  rows.forEach(r => {
    const rowSetId = normalizeIdSetWaktu_(r[10]);
    if (rowSetId === targetSetId) {
      totalSlots++;
      const em = String(r[1] || '')
        .trim()
        .toLowerCase();
      const schName = String(r[2] || '').trim();
      if (em) teachersSet.add(em);
      if (em || schName) schedulesSet.add(`${em}|${schName}`);
    }
  });

  return {
    sesi: targetSesi,
    id_set_waktu: targetSetId,
    totalSlots,
    teacherCount: teachersSet.size,
    scheduleCount: schedulesSet.size,
  };
}

// ==========================================
// PENGURUSAN BAHASA & PERKARA RPH (BahasaPerkara)
// ==========================================

const BAHASA_PERKARA_HEADERS_ = [
  'kod_konsep',
  'susunan',
  'aktif',
  'BM',
  'Jawi',
  'BA',
  'BI',
  'BC',
  'BT',
  'IBN',
  'KDZ',
  'SEM',
  'FR',
  'JP',
  'DE',
  'KR',
  'alias_tambahan',
];

function getDefaultBahasaPerkaraConcepts_() {
  return [
    {
      kod_konsep: 'TEMA',
      susunan: 1,
      aktif: true,
      labels: {
        BM: 'Tema',
        Jawi: 'تيما',
        BA: 'المِحْور',
        BI: 'Theme',
        BC: '主题',
        BT: 'கருத்து',
        IBN: 'Tema',
        KDZ: 'Tema',
        SEM: 'Tema',
        FR: 'Thème',
        JP: 'テーマ',
        DE: 'Thema',
        KR: '주제',
      },
      aliases: [
        'Tema / Tajuk',
        'Tema & Tajuk',
        'Theme & Topic',
        'Tema / Tajok',
        'Thème & Leçon',
        'Thema & Lektion',
        'المحور / الوحدة',
      ],
    },
    {
      kod_konsep: 'BIDANG',
      susunan: 2,
      aktif: true,
      labels: {
        BM: 'Bidang',
        Jawi: 'بيدڠ',
        BA: 'المَجال',
        BI: 'Domain',
        BC: '领域',
        BT: 'துறை',
        IBN: 'Bidang',
        KDZ: 'Boogian',
        SEM: 'Bidang',
        FR: 'Domaine',
        JP: '領域',
        DE: 'Bereich',
        KR: '영역',
      },
      aliases: ['교과목 및 영역'],
    },
    {
      kod_konsep: 'TAJUK',
      susunan: 3,
      aktif: true,
      labels: {
        BM: 'Tajuk',
        Jawi: 'تاجوق',
        BA: 'العُنْوان',
        BI: 'Title',
        BC: '题目',
        BT: 'தலைப்பு',
        IBN: 'Tajuk',
        KDZ: 'Uhu',
        SEM: 'Tajok',
        FR: 'Titre',
        JP: '題目',
        DE: 'Titel',
        KR: '제목',
      },
      aliases: ['பாடம் / தொகுதி / தலைப்பு'],
    },
    {
      kod_konsep: 'TOPIK',
      susunan: 4,
      aktif: true,
      labels: {
        BM: 'Topik',
        Jawi: 'توڤيک',
        BA: 'المَوضوع',
        BI: 'Topic',
        BC: '课题',
        BT: 'பாடப்பகுப்பு',
        IBN: 'Topik',
        KDZ: 'Topik',
        SEM: 'Topik',
        FR: 'Leçon',
        JP: '課題',
        DE: 'Lektion',
        KR: '단원 및 제재',
      },
      aliases: ['单元 / 课题', 'الموضوع'],
    },
    {
      kod_konsep: 'KEMAHIRAN',
      susunan: 5,
      aktif: true,
      labels: {
        BM: 'Kemahiran',
        Jawi: 'كماهيرن',
        BA: 'المهارات اللغوية',
        BI: 'Skill',
        BC: '技能',
        BT: 'திறன்',
        IBN: 'Fokus Pengelandik',
        KDZ: 'Kabaalan',
        SEM: 'Cenempet',
        FR: 'Compétences ciblées',
        JP: '重点技能',
        DE: 'Fertigkeitsschwerpunkt',
        KR: '중점 기능',
      },
      aliases: ['Kemahiran Fokus', 'Skill Focus', '技能焦点', 'المهارة المركزة', 'الوحدات اللغوية'],
    },
    {
      kod_konsep: 'SK',
      susunan: 6,
      aktif: true,
      labels: {
        BM: 'Standard Kandungan',
        Jawi: 'ستندرد کاندوڠن',
        BA: 'مِعيار المُحتَوى',
        BI: 'Content Standard',
        BC: '内容标准',
        BT: 'உள்ளடக்கத் தரநிலை',
        IBN: 'Standard Isi',
        KDZ: 'Standard Ponuangan',
        SEM: 'Standard Kenandung',
        FR: 'Standards de Contenu',
        JP: '内容基準',
        DE: 'DSKP Inhaltsstandard',
        KR: '성취 내용 기준',
      },
      aliases: [
        'Standard Kandungan (SK)',
        'Content Standards',
        '内容标准（SK）',
        'உள்ளடக்கத் தரம் (SK)',
        'உள்ளடக்கத் தரம்',
        'معيار المحتوى',
        'معيار المحتوى (SK)',
        'Standard Isi (SK)',
        'Standard Ponuangan (SK)',
        'Standards de Contenu (SK)',
        '内容基準（SK）',
        'DSKP Inhaltsstandard (SK)',
        '성취 내용 기준 (SK)',
        'ستندرد كاندوڠن',
      ],
    },
    {
      kod_konsep: 'SP',
      susunan: 7,
      aktif: true,
      labels: {
        BM: 'Standard Pembelajaran',
        Jawi: 'ستندرد ڤمبلاجرن',
        BA: 'مِعيار التعلّم',
        BI: 'Learning Standard',
        BC: '学习标准',
        BT: 'கற்றல் தரநிலை',
        IBN: 'Standard Pelajar',
        KDZ: 'Standard Pambalajalan',
        SEM: 'Standard Pembelajaran',
        FR: "Standards d'Apprentissage",
        JP: '学習基準',
        DE: 'DSKP Lernstandard',
        KR: '학습 기준',
      },
      aliases: [
        'Standard Pembelajaran (SP)',
        'Learning Standards',
        '学习标准（SP）',
        'கற்றல் தரம் (SP)',
        'கற்றல் தரம்',
        'معيار التعلم',
        'معيار التعلم (SP)',
        'Standard Pelajar (SP)',
        'Standard Pambalajalan (SP)',
        "Standards d'Apprentissage (SP)",
        '学習基準（SP）',
        'DSKP Lernstandard (SP)',
        '학습 기준 (SP)',
      ],
    },
    {
      kod_konsep: 'CATATAN_SP',
      susunan: 8,
      aktif: true,
      labels: {
        BM: 'Catatan Standard Pembelajaran',
        Jawi: 'چاتتن ستندرد ڤمبلاجرن',
        BA: 'مُلاحَظات مِعيار التعلّم',
        BI: 'Learning Standard Notes',
        BC: '学习标准备注',
        BT: 'கற்றல் தரநிலைக் குறிப்புகள்',
        IBN: 'Nota Standard Pelajar',
        KDZ: 'Nuut Standard Pambalajalan',
        SEM: 'Catatan Standard Pembelajaran',
        FR: "Notes sur les Standards d'Apprentissage",
        JP: '学習基準備考',
        DE: 'Hinweise zum Lernstandard',
        KR: '학습 기준 비고',
      },
      aliases: [],
    },
    {
      kod_konsep: 'STANDARD_PRESTASI',
      susunan: 9,
      aktif: true,
      labels: {
        BM: 'Standard Prestasi',
        Jawi: 'ستندرد ڤريستاسي',
        BA: 'مِعيار الانجازات',
        BI: 'Performance Standard',
        BC: '表现标准',
        BT: 'செயல்திறன் தரநிலை',
        IBN: 'Standard Prestasi',
        KDZ: 'Standard Prestasi',
        SEM: 'Standard Prestasi',
        FR: 'Standards de Performance',
        JP: '到達基準',
        DE: 'Leistungsstandard',
        KR: '수행 기준',
      },
      aliases: [
        'مِعيار الأداء',
        'معيار الأداء',
        'مِعيار التقويم',
        'معيار التقويم',
        'معيار الإنجازات',
        'معيار الانجازات',
      ],
    },
    {
      kod_konsep: 'OBJEKTIF',
      susunan: 10,
      aktif: true,
      labels: {
        BM: 'Objektif',
        Jawi: 'اوبجيکتيف',
        BA: 'الأهداف',
        BI: 'Objectives',
        BC: '目标',
        BT: 'நோக்கங்கள்',
        IBN: 'Objektif Pelajar',
        KDZ: 'Objektif Pambalajalan',
        SEM: 'Objektif Pembelajaran',
        FR: "Objectifs d'apprentissage",
        JP: '学習目標',
        DE: 'Lernziele',
        KR: '학습 목표',
      },
      aliases: [
        'Objektif Pembelajaran',
        'Objektif Pembelajaran (OP)',
        'Learning Objectives',
        'Learning Objective',
        '学习目标',
        'பாட நோக்கம்',
        'الأهداف التعليمية',
        'نتاج التعلم / الأهداف',
        'أهداف التعلم',
        '학습 목표 (Objektif)',
      ],
    },
    {
      kod_konsep: 'KBAT',
      susunan: 11,
      aktif: true,
      labels: {
        BM: 'Kemahiran Berfikir Aras Tinggi',
        Jawi: 'كماهيرن برفيکير ارس تيڠݢي',
        BA: 'مهارات التفكير العُليا',
        BI: 'Higher Order Thinking Skills',
        BC: '高层次思维技能',
        BT: 'உயர் நிலை சிந்தனை திறன்கள்',
        IBN: 'Pengelandik Bepikir',
        KDZ: 'Kabaalan Mamarati Aras Takawas (KBAT)',
        SEM: 'Kemahiran Berfikir Aras Tinggi',
        FR: "Compétences de pensée d'ordre supérieur",
        JP: '高次思考スキル',
        DE: 'Höhere Denkfähigkeiten',
        KR: '고차원적 사고 기능',
      },
      aliases: [
        'KBAT',
        'HOTS',
        'உயர்நிலைச் சிந்தனை (KBAT)',
        'مهارات التفكير العليا (KBAT)',
        'Pengelandik Bepikir (PBTT)',
      ],
    },
    {
      kod_konsep: 'PAK21',
      susunan: 12,
      aktif: true,
      labels: {
        BM: 'Pembelajaran Abad Ke-21',
        Jawi: 'ڤمبلاجرن ابد ک-٢١',
        BA: 'التعلّم لِلقَرن الحادي والعِشرين',
        BI: '21st Century Learning',
        BC: '21世纪学习',
        BT: '21ஆம் நூற்றாண்டு கற்றல்',
        IBN: 'Pelajar Abad Ke-21',
        KDZ: 'Pambalajalan Abad Ko-21 (PAK-21)',
        SEM: 'Pembelajaran Abad Ke-21',
        FR: 'Apprentissage du XXIe siècle',
        JP: '21世紀型学習',
        DE: 'Lernen im 21. Jahrhundert',
        KR: '21세기 학습',
      },
      aliases: [
        'PAK-21',
        '21世纪教学法（PAK-21）',
        '21-ஆம் நூற்றாண்டுக் கற்றல்',
        'مهارات القرن الـ21 والوسائل',
        'PAK-21 / BBM',
      ],
    },
    {
      kod_konsep: 'STRATEGI_PDP',
      susunan: 13,
      aktif: true,
      labels: {
        BM: 'Strategi Pengajaran dan Pembelajaran',
        Jawi: 'ستراتيݢي ڤڠاجرن دان ڤمبلاجرن',
        BA: 'استراتيجيّات التدريس والتعلّم',
        BI: 'Teaching and Learning Strategies',
        BC: '教学与学习策略',
        BT: 'கற்பித்தல் மற்றும் கற்றல் முறைகள்',
        IBN: 'Strategi Ngajar enggau Belajar',
        KDZ: "Strategi Pongia'an om Pambalajalan",
        SEM: 'Strategi Pengajaran ru Pembelajaran',
        FR: 'Approches Pédagogiques',
        JP: '指導・学習方略',
        DE: 'Lehr- und Lernstrategien',
        KR: '교수·학습 전략',
      },
      aliases: ['Strategi PdP', 'Strategi PdPc'],
    },
    {
      kod_konsep: 'EMK',
      susunan: 14,
      aktif: true,
      labels: {
        BM: 'Elemen Merentas Kurikulum',
        Jawi: 'ايليمن مرنتس کوريکولوم',
        BA: 'العناصِر عِبْر المناهج',
        BI: 'Cross-Curricular Elements',
        BC: '跨课程元素',
        BT: 'பாடத்தடை தாண்டிய கூறுகள்',
        IBN: 'Elemen Ngerentas Kurikulum',
        KDZ: 'Elemen Merentas Kurikulum (EMK)',
        SEM: 'Elemen Merentas Kurikulum',
        FR: 'Éléments Transversaux',
        JP: 'カリキュラム横断要素',
        DE: 'Fächerübergreifende Elemente',
        KR: '교육과정 횡단 요소',
      },
      aliases: [
        'EMK',
        'CCE & Values',
        '跨课程元素（EMK）',
        '跨课程元素 / 教学技能',
        'விரவிவரும் கூறுகள் (EMK)',
        'عناصر عبر المنهج (EMK)',
        'Elemen Ngerentas Kurikulum (ENK)',
        'EMK / PAK-21 / KBAT',
        'EMK / Nilai Manah',
        'Éléments Transversaux (EMK)',
        'ايليمن مرنتسکوريکولوم',
      ],
    },
    {
      kod_konsep: 'AKTIVITI',
      susunan: 15,
      aktif: true,
      labels: {
        BM: 'Aktiviti',
        Jawi: 'اکتيۏيتي',
        BA: 'الأنشطة',
        BI: 'Activities',
        BC: '活动',
        BT: 'செயற்பாடுகள்',
        IBN: 'Aktiviti PdPc',
        KDZ: "Aktiviti Pongia'an om Pambalajalan",
        SEM: 'Ektiviti Pembelajaran',
        FR: 'Déroulement de la leçon',
        JP: '学習活動の流れ',
        DE: 'Unterrichtsverlauf',
        KR: '교수·학습 활동',
      },
      aliases: [
        'Aktiviti PdPc',
        'Aktiviti PdP',
        'Lesson Delivery Outline',
        '教学步骤',
        '教学步骤（续）',
        'கற்றல் கற்பித்தல் நடவடிக்கைகள்',
        'خطوات التدريس',
        'الأنشطة التعليمية والتعلمية (PdPc)',
        'أنشطة التعلم',
        '교수·학습 활동 (Aktiviti)',
        'اكتيۏيتي',
      ],
    },
    {
      kod_konsep: 'REFLEKSI',
      susunan: 16,
      aktif: true,
      labels: {
        BM: 'Refleksi',
        Jawi: 'ريفليکسي',
        BA: 'المُلاحَظَة الذَاتِيّة',
        BI: 'Reflection',
        BC: '反思',
        BT: 'பரிசீலனை',
        IBN: 'Refleksyen',
        KDZ: 'Refleksi',
        SEM: 'Refleksi',
        FR: "Réflexion de l'enseignant",
        JP: '授業の振り返り・省察',
        DE: 'Reflexion der Lehrkraft',
        KR: '교사 성찰',
      },
      aliases: [
        'Refleksi / Impak',
        'Teacher Reflection',
        '教学反思',
        'சிந்தனை மீட்சி (Refleksi)',
        'التأمّل',
        'التأمل',
        'الملاحظة الذاتية',
        'الملاحظة الذاتية / الانعكاس',
        '교사 성찰 (Refleksi)',
      ],
    },
    {
      kod_konsep: 'INTERVENSI',
      susunan: 17,
      aktif: true,
      labels: {
        BM: 'Intervensi',
        Jawi: 'اينترۏينسي',
        BA: 'التدخل',
        BI: 'Intervention',
        BC: '干预',
        BT: 'இடையூறு நடவடிக்கை',
        IBN: 'Intervensyen',
        KDZ: 'Intervensi',
        SEM: 'Intervensi',
        FR: 'Intervention',
        JP: '支援・介入',
        DE: 'Intervention',
        KR: '보충·중재 지도',
      },
      aliases: [],
    },
    {
      kod_konsep: 'BBM',
      susunan: 18,
      aktif: true,
      labels: {
        BM: 'Bahan Bantu Mengajar',
        Jawi: 'باهن بنتو مڠاجر',
        BA: 'مَوادّ المُساعدة التعليميّة',
        BI: 'Teaching Aids',
        BC: '教学辅助材料',
        BT: 'கற்பித்தல் உதவி பொருட்கள்',
        IBN: 'Perengka Bantu Belajar',
        KDZ: "Kakamot Mongingia'",
        SEM: 'Bahan Bantu Mengajar',
        FR: 'Supports pédagogiques',
        JP: '教材・教具',
        DE: 'Lehrmittel',
        KR: '교수·학습 자료',
      },
      aliases: [
        'BBM',
        'Teaching Aids & PAK-21',
        '教具（BBM）',
        'பயிற்றுத் துணைப்பொருள்கள்',
        'وسائل معينة',
        'Perengka Bantu Belajar (BBM)',
        "Kakamot Mongingia' (BBM)",
      ],
    },
    {
      kod_konsep: 'PBD',
      susunan: 19,
      aktif: true,
      labels: {
        BM: 'Pentaksiran Bilik Darjah',
        Jawi: 'ڤنتکسيرن بيليق درجه',
        BA: 'التقييم في الصفّ',
        BI: 'Classroom Assessment',
        BC: '课堂评估',
        BT: 'வகுப்பு மதிப்பீடு',
        IBN: 'Tisih Bilik Darjah',
        KDZ: 'Ponipangan',
        SEM: 'Pentaksiran (PBD)',
        FR: 'Évaluation en classe',
        JP: '教室内評価',
        DE: 'Klassenraumbewertung',
        KR: '교실 내 평가',
      },
      aliases: [
        'Pentaksiran Bilik Darjah (PBD)',
        'Assessment & PBD Level',
        '课堂评估（PBD）',
        'மதிப்பீடு (PBD)',
        'التقييم الصفي',
        'التقييم الصفي (PBD)',
        'Tisih Bilik Darjah (PBD)',
        'Ponipangan (PBD)',
        'Évaluation en classe (PBD)',
        '教室内評価（PBD）',
        'Klassenraumbewertung (PBD)',
        '교실 내 평가 (PBD)',
      ],
    },
    {
      kod_konsep: 'MUKA_SURAT',
      susunan: 20,
      aktif: true,
      labels: {
        BM: 'Muka Surat Buku Teks',
        Jawi: 'موک سورت بوكو تيکس',
        BA: 'رقم صَفْحَة الكِتاب المَدرسيّ',
        BI: 'Textbook Page Number',
        BC: '课本页码',
        BT: 'பாடநூல் பக்க எண்',
        IBN: 'Lambar Bup Teks',
        KDZ: 'Bolikan Buuk Teks',
        SEM: 'Muka Surat Buku Teks',
        FR: 'Page du manuel',
        JP: '教科書ページ',
        DE: 'Lehrbuchseite',
        KR: '교과서 쪽수',
      },
      aliases: ['موک سورت بوكو تيک س'],
    },
    {
      kod_konsep: 'UNIT',
      susunan: 21,
      aktif: true,
      labels: {
        BM: 'Unit',
        Jawi: 'اونيت',
        BA: 'الوحدة',
        BI: 'Unit',
        BC: '单元',
        BT: 'தொகுதி',
        IBN: 'Unit',
        KDZ: 'Unit',
        SEM: 'Unit',
        FR: 'Unité',
        JP: '単元',
        DE: 'Einheit',
        KR: '단원',
      },
      aliases: ['يونيت', '科目・単元'],
    },
    {
      kod_konsep: 'KRITERIA_KEJAYAAN',
      susunan: 22,
      aktif: true,
      labels: {
        BM: 'Kriteria Kejayaan',
        Jawi: 'کريتيريا کجاياءن',
        BA: 'معايير النجاح',
        BI: 'Success Criteria',
        BC: '成功标准',
        BT: 'வெற்றிக் கூறுகள்',
        IBN: 'Kriteria Pemujur',
        KDZ: 'Kriteria Kalantayan',
        SEM: 'Kriteria Kejayaan',
        FR: 'Critères de réussite',
        JP: '達成基準（成功基準）',
        DE: 'Erfolgskriterien',
        KR: '성취 기준',
      },
      aliases: ['Kriteria Kejayaan (KK)', '성취 기준 (Kriteria Kejayaan)', 'کريتيريا kejayaan'],
    },
    {
      kod_konsep: 'NILAI_MURNI',
      susunan: 23,
      aktif: true,
      labels: {
        BM: 'Nilai Murni',
        Jawi: 'نيلاي مورني',
        BA: 'القيم النبيلة',
        BI: 'Moral Values',
        BC: '道德价值',
        BT: 'பண்புக்கூறுகள்',
        IBN: 'Ukur Pemanah',
        KDZ: 'Woyo Toluud',
        SEM: 'Nilai Manah',
        FR: 'Valeurs morales',
        JP: '道徳的価値',
        DE: 'Moralische Werte',
        KR: '도덕적 가치',
      },
      aliases: ['Nilai'],
    },
    {
      kod_konsep: 'FOKUS_BAHASA',
      susunan: 24,
      aktif: true,
      labels: {
        BM: 'Fokus Bahasa / Tatabahasa',
        Jawi: 'فوکوس بهاس / تاتابهاس',
        BA: 'التركيز اللغوي والنحوي',
        BI: 'Language / Grammar Focus',
        BC: '核心字词与句型',
        BT: 'மொழி / இலக்கணக் கவனம்',
        IBN: 'Fokus Jaku / Jalai Jaku',
        KDZ: 'Fokus Boros / Tataboros',
        SEM: 'Fokus Engrok / Tatabahase',
        FR: 'Focus linguistique et grammatical',
        JP: '言語・文法フォーカス',
        DE: 'Sprach- und Grammatikfokus',
        KR: '언어 및 문법 초점',
      },
      aliases: ['Tatabahasa', 'Grammar Focus'],
    },
    {
      kod_konsep: 'PENGETAHUAN_SEDIA_ADA',
      susunan: 25,
      aktif: true,
      labels: {
        BM: 'Pengetahuan Sedia Ada',
        Jawi: 'ڤڠتاهوان سديا اد',
        BA: 'المعرفة السابقة',
        BI: 'Prior Knowledge',
        BC: '已有知识',
        BT: 'முன்னறிவு',
        IBN: 'Penemu Sedia Bisi',
        KDZ: 'Toilaan Di Pogulu',
        SEM: 'Penanei de Mong',
        FR: 'Prérequis',
        JP: '既習知識',
        DE: 'Vorwissen',
        KR: '선수 지식',
      },
      aliases: [],
    },
    {
      kod_konsep: 'STRATEGI_PEMBEZAAN',
      susunan: 26,
      aktif: true,
      labels: {
        BM: 'Strategi Pembezaan',
        Jawi: 'ستراتيݢي ڤمبيذاءن',
        BA: 'استراتيجية التمايز',
        BI: 'Differentiation Strategy',
        BC: '差异化教学策略',
        BT: 'வேறுபட்ட கற்பித்தல் உத்தி',
        IBN: 'Strategi Pemedaan',
        KDZ: 'Strategi Pisuaian',
        SEM: 'Strategi Pembezaan',
        FR: 'Stratégie de différenciation',
        JP: '個別最適化・差別化方略',
        DE: 'Differenzierungsstrategie',
        KR: '수준별 차별화 전략',
      },
      aliases: [],
    },
    {
      kod_konsep: 'PENGISIAN_KURIKULUM',
      susunan: 27,
      aktif: true,
      labels: {
        BM: 'Pengisian Kurikulum',
        Jawi: 'ڤڠيسين کوريکولوم',
        BA: 'العناصر التكميلية',
        BI: 'Curriculum Content Elements',
        BC: '课程充实元素',
        BT: 'பாடத்திட்ட உள்ளடக்கக் கூறுகள்',
        IBN: 'Pengisi Kurikulum',
        KDZ: 'Ponuangan Kurikulum',
        SEM: 'Pengisian Kurikulum',
        FR: 'Contenu curriculaire complémentaire',
        JP: '教育的付加価値',
        DE: 'Pädagogische Elemente',
        KR: '교육과정 연계 요소',
      },
      aliases: [],
    },
    {
      kod_konsep: 'NOTA_PENJAJARAN',
      susunan: 28,
      aktif: true,
      labels: {
        BM: 'Nota Penjajaran / Konteks',
        Jawi: 'نوتا ڤنجاجرن / کونتکس',
        BA: 'ملاحظة المواءمة والسياق',
        BI: 'Pacing / Context Note',
        BC: '教学进度与背景备注',
        BT: 'கற்றல் சூழல் குறிப்பு',
        IBN: 'Nota Penyelaras / Konteks',
        KDZ: 'Nuut Ponulidan / Konteks',
        SEM: 'Nota Penjajaran / Konteks',
        FR: 'Note de rythme / contexte',
        JP: '進度・文脈メモ',
        DE: 'Kontext- und Fortschrittshinweis',
        KR: '진도 및 맥락 비고',
      },
      aliases: ['Nota Penjajaran SK', 'Nota Penjajaran SJK'],
    },
    {
      kod_konsep: 'TINDAKAN_SUSULAN',
      susunan: 29,
      aktif: true,
      labels: {
        BM: 'Tindakan Susulan',
        Jawi: 'تيندقن سوسولن',
        BA: 'الإجراءات اللاحقة',
        BI: 'Follow-up Action',
        BC: '跟进措施',
        BT: 'தொடர் நடவடிக்கை',
        IBN: 'Pengawa Nitihka',
        KDZ: 'Laang Koponusulan',
        SEM: 'Tindakan Senusol',
        FR: 'Suivi pédagogique',
        JP: 'フォローアップ措置',
        DE: 'Folgemaßnahmen',
        KR: '후속 조치',
      },
      aliases: [],
    },
  ];
}

function sanitizeLanguageConceptCellText_(val) {
  const s = String(val ?? '').trim();
  if (!s) return '';
  if (typeof escapeSheetValue === 'function') {
    return escapeSheetValue(s);
  }
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

function ensureBahasaPerkaraSheetAsOwner_(sysSs, seedDefaultsIfCreated) {
  const ss = sysSs || getSystemSpreadsheet_();
  let sheet = ss.getSheetByName(BAHASA_PERKARA_SHEET_NAME);
  let created = false;
  if (!sheet) {
    sheet = ss.insertSheet(BAHASA_PERKARA_SHEET_NAME);
    created = true;
  }

  ensureSheetMinColumns_(sheet, BAHASA_PERKARA_HEADERS_.length);
  const headerRange = sheet.getRange(1, 1, 1, BAHASA_PERKARA_HEADERS_.length);
  headerRange.setValues([BAHASA_PERKARA_HEADERS_]);
  headerRange
    .setBackground('#1e293b')
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  try {
    sheet.setFrozenRows(1);
    sheet.setFrozenColumns(4);
  } catch (frErr) {
    /* noop */
  }

  if (created && seedDefaultsIfCreated) {
    const defaults = getDefaultBahasaPerkaraConcepts_();
    const seedRows = defaults.map((c, idx) => {
      const row = [c.kod_konsep, idx + 1, c.aktif !== false];
      ALL_SUPPORTED_LANGUAGE_CODES_.forEach(code => {
        row.push(sanitizeLanguageConceptCellText_(c.labels?.[code] || ''));
      });
      row.push(sanitizeLanguageConceptCellText_((c.aliases || []).join('|')));
      return row;
    });
    if (seedRows.length > 0) {
      const neededRows = seedRows.length + 1;
      if (sheet.getMaxRows() < neededRows) {
        sheet.insertRowsAfter(sheet.getMaxRows(), neededRows - sheet.getMaxRows());
      }
      sheet.getRange(2, 1, seedRows.length, BAHASA_PERKARA_HEADERS_.length).setValues(seedRows);
    }
  }

  return { sheet, created };
}

function getLanguagePerkaraAdminConfigAsOwner_() {
  const sysSs = getSystemSpreadsheet_();
  const masterId = sysSs.getId();
  const cfg = getLanguagePerkaraConfig_(true) || {
    hasSheet: false,
    activeLanguages: ALL_SUPPORTED_LANGUAGE_CODES_.slice(),
    concepts: [],
  };
  const bpSheet = sysSs.getSheetByName(BAHASA_PERKARA_SHEET_NAME);
  const sheetExists = Boolean(bpSheet);
  const sheetGid = bpSheet ? bpSheet.getSheetId() : '';
  const concepts =
    Array.isArray(cfg.concepts) && cfg.concepts.length > 0 ? cfg.concepts : getDefaultBahasaPerkaraConcepts_();

  return {
    sheetExists,
    masterSheetId: masterId,
    sheetSistemUrl: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(masterId)}/edit${sheetGid !== '' ? `#gid=${sheetGid}` : ''}`,
    activeLanguages: parseActiveLanguagesList_(cfg.activeLanguages),
    concepts,
  };
}

function saveLanguagePerkaraConfigAsOwner_(payload) {
  const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sibuk mengemaskini konfigurasi bahasa. Sila cuba sebentar lagi.');
  }

  try {
    const sysSs = getSystemSpreadsheet_();
    const sheetAsas = getTetapanAsasSheet_();

    const activeLanguages = parseActiveLanguagesList_(p.activeLanguages);
    writeKeyValueSheet_(sheetAsas, {
      bahasa_rph_aktif: activeLanguages.join('|'),
    });

    const rawConcepts = Array.isArray(p.concepts) ? p.concepts : [];
    if (rawConcepts.length === 0) {
      throw new Error('Sekurang-kurangnya satu konsep Perkara RPH diperlukan.');
    }

    const seenCodes = new Set();
    const cleanConcepts = [];
    for (let i = 0; i < rawConcepts.length; i++) {
      const item = rawConcepts[i] || {};
      let baseKod = String(item.kod_konsep || `KONSEP_${i + 1}`)
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (!baseKod) baseKod = `KONSEP_${i + 1}`;
      let kod = baseKod;
      let suffix = 2;
      while (seenCodes.has(kod)) {
        kod = `${baseKod}_${suffix}`;
        suffix++;
      }
      seenCodes.add(kod);

      const srcLabels = item.labels && typeof item.labels === 'object' ? item.labels : item;
      const cleanLabels = {};
      const bmVal = String(srcLabels.BM || '').trim();
      if (!bmVal) {
        throw new Error(`Label Bahasa Melayu (BM) bagi konsep "${kod}" tidak boleh kosong.`);
      }

      ALL_SUPPORTED_LANGUAGE_CODES_.forEach(code => {
        cleanLabels[code] = String(srcLabels[code] ?? '').trim();
      });

      const rawAliases = Array.isArray(item.aliases) ? item.aliases : String(item.alias_tambahan || '').split('|');
      const aliasSeen = new Set();
      const cleanAliases = [];
      for (const rawAl of rawAliases) {
        const al = String(rawAl || '').trim();
        if (!al) continue;
        const alKey = al.toLowerCase();
        if (!aliasSeen.has(alKey)) {
          aliasSeen.add(alKey);
          cleanAliases.push(al);
        }
      }

      const isAktif =
        item.aktif !== false && String(item.aktif).toLowerCase() !== 'false' && String(item.aktif) !== '0';
      cleanConcepts.push({
        kod_konsep: kod,
        susunan: cleanConcepts.length + 1,
        aktif: isAktif,
        labels: cleanLabels,
        aliases: cleanAliases,
      });
    }

    const ensured = ensureBahasaPerkaraSheetAsOwner_(sysSs, false);
    const bpSheet = ensured.sheet;

    const matrixRows = [BAHASA_PERKARA_HEADERS_];
    cleanConcepts.forEach((c, idx) => {
      const row = [sanitizeLanguageConceptCellText_(c.kod_konsep), idx + 1, c.aktif !== false];
      ALL_SUPPORTED_LANGUAGE_CODES_.forEach(code => {
        row.push(sanitizeLanguageConceptCellText_(c.labels[code] || ''));
      });
      row.push(sanitizeLanguageConceptCellText_(c.aliases.join('|')));
      matrixRows.push(row);
    });

    ensureSheetMinColumns_(bpSheet, BAHASA_PERKARA_HEADERS_.length);
    if (bpSheet.getMaxRows() < matrixRows.length) {
      bpSheet.insertRowsAfter(bpSheet.getMaxRows(), matrixRows.length - bpSheet.getMaxRows());
    }
    bpSheet.getRange(1, 1, matrixRows.length, BAHASA_PERKARA_HEADERS_.length).setValues(matrixRows);

    const existingLastRow = bpSheet.getLastRow();
    if (existingLastRow > matrixRows.length) {
      bpSheet
        .getRange(matrixRows.length + 1, 1, existingLastRow - matrixRows.length, BAHASA_PERKARA_HEADERS_.length)
        .clearContent();
    }

    robustCacheInvalidate_(CACHE_KEY_LANG_PERKARA);
    robustCacheInvalidate_(CACHE_KEY_SYSTEM_INFO);
    const freshSys = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, freshSys, CACHE_TTL_SECONDS);
    const freshCfg = getLanguagePerkaraConfig_(true);
    const masterId = sysSs.getId();
    const sheetGid = bpSheet.getSheetId();

    return {
      message: `Konfigurasi Bahasa & Perkara RPH berjaya disimpan ke Sheet Sistem (${cleanConcepts.length} konsep).`,
      sheetExists: true,
      masterSheetId: masterId,
      sheetSistemUrl: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(masterId)}/edit#gid=${sheetGid}`,
      activeLanguages: freshCfg.activeLanguages,
      concepts: freshCfg.concepts,
      totalConcepts: cleanConcepts.length,
      runtimeConfig: freshCfg,
    };
  } finally {
    lock.releaseLock();
  }
}

function resetLanguagePerkaraDefaultsAsOwner_() {
  const saved = saveLanguagePerkaraConfigAsOwner_({
    activeLanguages: ALL_SUPPORTED_LANGUAGE_CODES_.slice(),
    concepts: getDefaultBahasaPerkaraConcepts_(),
  });
  saved.message = 'Konfigurasi Bahasa & Perkara RPH telah dipulihkan ke lalai sistem (13 bahasa × 29 konsep).';
  return saved;
}

function apiGetLanguagePerkaraAdminConfig() {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_LANGUAGE_PERKARA_ADMIN_CONFIG',
      payload: {},
    }),
  );
}

function apiSaveLanguagePerkaraConfig(payloadJson) {
  return relayWithParsedPayload_('SAVE_LANGUAGE_PERKARA_CONFIG', payloadJson);
}

function apiResetLanguagePerkaraDefaults() {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'RESET_LANGUAGE_PERKARA_DEFAULTS',
      payload: {},
    }),
  );
}

function apiTranslatePerkaraConceptWithAI(payloadJson) {
  return relayWithParsedPayload_('AI_TRANSLATE_PERKARA_CONCEPT', payloadJson);
}
