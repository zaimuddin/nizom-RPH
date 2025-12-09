/**
 * Fungsi utama yang dipanggil apabila pengguna melawat URL Web App.
 * Mengendalikan pertukaran halaman (routing) berdasarkan parameter URL.
 */
function doGet(e) {
  // 1. Dapatkan parameter 'page' daripada URL
  // Contoh: .../exec?page=RPH_Entri
  var route = e.parameter.page;
  
  // 2. Jika tiada parameter 'page', lalai kepada 'index' (Papan Pemuka)
  if (!route) {
    route = 'index';
  }
  
  // 3. Senarai fail HTML yang sah untuk keselamatan
  // Pastikan nama fail di sini SAMA dengan nama fail HTML di sidebar kiri editor
  var validRoutes = ['index', 'RPH_Entri', 'RPH_Jadual', 'RPH_Pantau'];
  
  // Jika route yang diminta tiada dalam senarai, kembali ke 'index'
  if (validRoutes.indexOf(route) === -1) {
    route = 'index';
  }

  // 4. Cipta template daripada fail HTML yang dipilih
  var template = HtmlService.createTemplateFromFile(route);
  
  // Hantar URL Web App semasa ke template (berguna untuk pautan navigasi href)
  template.appUrl = ScriptApp.getService().getUrl();
  
  // 5. Paparkan (Evaluate) halaman dengan tetapan standard
  return template.evaluate()
      .setTitle('nizom RPH - ciptaan Ustaz Zaimuddin Hassan') // Tajuk pada tab pelayar
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL) // Benarkan embedding
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes') // Pastikan responsif di mobile
      .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png'); // Ikon Google Docs sebagai hiasan
}

/**
 * Fungsi helper standard untuk memasukkan kandungan fail lain (contoh CSS/JS berasingan).
 * Penggunaan: <?!= include('Stylesheet'); ?> dalam fail HTML.
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
