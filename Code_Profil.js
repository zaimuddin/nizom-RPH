/**
 * Kod Pelayan untuk RPH_Profil.html
 * Menguruskan simpanan profil guru.
 */

/**
 * 4. Simpan Profil Guru
 */
function apiSimpanProfil(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) throw new Error('Sheet SenaraiGuru tidak dijumpai.');

    var data = sheet.getDataRange().getValues();
    var rowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      if (data[i][0] == email) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) throw new Error('Pengguna tidak ditemui.');

    // Kemaskini kolum: C(panggilan), D(jawatan), E(sapaan), F(url_foto), K(tema_ui)
    // Index: 2, 3, 4, 5, 10
    // Sanitize url_foto to prevent XSS and formula injection
    var sanitizedUrlFoto = sanitizePhotoUrl(payload.url_foto || '');

    sheet.getRange(rowIndex, 3).setValue(payload.panggilan);
    sheet.getRange(rowIndex, 4).setValue(payload.jawatan);
    sheet.getRange(rowIndex, 5).setValue(payload.sapaan);
    sheet.getRange(rowIndex, 6).setValue(sanitizedUrlFoto);
    sheet.getRange(rowIndex, 11).setValue(payload.tema_ui);

    return { success: true, message: 'Profil berjaya dikemaskini.' };
  } catch (e) {
    return { success: false, message: 'Ralat: ' + e.message };
  }
}
