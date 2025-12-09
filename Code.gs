/**
 * Kod Pelayan (Server-side) untuk Sistem nizom RPH
 * Menguruskan routing halaman dan pengesahan pengguna.
 */

// 1. Fungsi Routing Halaman (doGet)
function doGet(e) {
  var page = e.parameter.page || 'index'; // Default ke index jika tiada parameter
  var template;

  // Semak autoriti pengguna dahulu sebelum membenarkan akses ke halaman sensitif
  var userInfo = getUserInfo();

  // Jika emel tidak didaftarkan, tunjukkan halaman ralat atau akses ditolak
  // (Kecuali index mungkin boleh diakses umum jika perlu, tapi ikut arahan Ustaz, semua perlu semak)
  if (!userInfo.authorized) {
    return HtmlService.createHtmlOutput('<div style="font-family:sans-serif; text-align:center; margin-top:50px;">' +
      '<h1>Akses Ditolak</h1>' +
      '<p>Emel anda (' + userInfo.email + ') tidak didaftarkan dalam sistem SenaraiGuru.</p>' +
      '<p>Sila hubungi pentadbir sistem.</p></div>')
      .setTitle('Akses Ditolak')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  // Routing Halaman
  switch (page) {
    case 'jadual':
      template = HtmlService.createTemplateFromFile('RPH_Jadual');
      break;
    case 'entri':
      template = HtmlService.createTemplateFromFile('RPH_Entri');
      break;
    case 'pantau':
      template = HtmlService.createTemplateFromFile('RPH_Pantau');
      break;
    default:
      template = HtmlService.createTemplateFromFile('index');
      break;
  }

  // --- PEMBETULAN KRITIKAL DI SINI ---
  // Masukkan data pengguna ke dalam template dengan nama 'jsonUserData' (bukan userServerData)
  // Ini supaya ia sepadan dengan panggilan <?= jsonUserData ?> dalam HTML
  template.jsonUserData = JSON.stringify(userInfo);

  // Masukkan URL aplikasi untuk navigasi (fix untuk ralat 'appUrl is not defined')
  template.appUrl = ScriptApp.getService().getUrl();

  //Paparkan (Evaluate) halaman dengan tetapan standard
  return template.evaluate()
    .setTitle('nizom RPH - ciptaan Ustaz Zaimuddin Hassan') // Tajuk pada tab pelayar
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL) // Benarkan embedding
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes') // Pastikan responsif di mobile
    .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png'); // Ikon Google Docs sebagai hiasan
}


// 2. Fungsi Helper untuk membenarkan fail lain dimasukkan (jika Ustaz guna kaedah include nanti)
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// 3. Fungsi Mendapatkan Maklumat Pengguna (Logik Utama)
function getUserInfo() {
  var email = Session.getActiveUser().getEmail();

  // Sambungan ke Spreadsheet Aktif
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("SenaraiGuru");

  if (!sheet) {
    // Fallback jika sheet tidak wujud (untuk elak error script)
    return { authorized: false, email: email, error: "Sheet SenaraiGuru hilang" };
  }

  var data = sheet.getDataRange().getValues();
  // Anggap Baris 1 adalah Header, data mula Baris 2

  // Indeks Kolum (0-based) berdasarkan arahan Ustaz:
  // A:0 (emel), B:1 (nama_guru), C:2 (panggilan), D:3 (jawatan), 
  // E:4 (sapaan), F:5 (foto), G:6 (tema_ui), H:7 (pengesah), 
  // I:8 (pentadbir_sekolah), J:9 (pentadbir_sistem)

  var userFound = null;

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var rowEmail = row[0]; // Kolum A

    if (rowEmail == email) {
      userFound = {
        authorized: true,
        email: email,
        nama_guru: row[1],
        panggilan: row[2],
        jawatan: row[3],
        sapaan: row[4],
        foto: row[5],
        tema_ui: row[6],
        pengesah: String(row[7]).toLowerCase() === 'ya',
        pentadbir_sekolah: String(row[8]).toLowerCase() === 'ya',
        pentadbir_sistem: String(row[9]).toLowerCase() === 'ya'
      };
      break;
    }
  }

  if (userFound) {
    return userFound;
  } else {
    return { authorized: false, email: email };
  }
}

// 4. Fungsi API untuk dipanggil oleh Client-side (google.script.run)
function apiGetUserInfo() {
  return getUserInfo();
}

// Fungsi Simpan Jadual (Placeholder untuk RPH_Jadual)
function simpanJadual(jsonData) {
  // Logik simpan ke DB/Sheet akan datang
  Logger.log("Data diterima: " + jsonData);
  return { success: true, message: "Jadual disimpan" };
}