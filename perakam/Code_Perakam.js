/**
 * Code_Perakam.js - Standalone Web App Perakam Suara & Gemini 4 Live untuk nizom RPH
 *
 * Web app ini di-deploy pada akaun Google yang tidak menyekat kebenaran mikrofon
 * (Deploy as: Me, Access: Anyone / Anyone even anonymous).
 *
 * Fungsi:
 * - Membuka antaramuka perakam suara & Gemini 4 Live bebas sekatan iframe
 * - Menerima parameter sesi ringkas (sessionId, callbackUrl, mode, theme, lang)
 * - Mengambil konteks penuh (arahanSistem, sapaanAwal, soalan panduan, tema warna) melalui Hibrid Handshake POST
 * - Menghantar audio atau transkripsi Gemini Live kembali ke nizom RPH melalui fetch(callbackUrl)
 */

function doGet(e) {
  var template = HtmlService.createTemplateFromFile('nRPH_Perakam');

  var params = e && e.parameter ? e.parameter : {};
  template.sessionId = String(params.sessionId || params.session_id || '').trim();
  template.callbackUrl = String(params.callbackUrl || params.callback_url || params.targetUrl || '').trim();
  template.initialMode = String(params.mode || 'voice').trim().toLowerCase();
  var rawTheme = String(params.theme || params.temaWarna || 'cerah').trim().toLowerCase();
  template.temaWarna = rawTheme === 'gelap' || rawTheme === 'dark' ? 'gelap' : 'cerah';
  template.language = String(params.lang || params.language || 'BM').trim();
  template.namaGuru = String(params.namaGuru || params.nama_guru || '').trim();
  template.panggilan = String(params.panggilan || 'Cikgu').trim();
  template.sapaan = String(params.sapaan || 'Salam').trim();
  template.mataPelajaran = String(params.mataPelajaran || params.mata_pelajaran || '').trim();
  template.kelas = String(params.kelas || '').trim();

  return template
    .evaluate()
    .setTitle('Perakam Suara & Gemini Live - nizom RPH')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes',
    )
    .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png');
}

function doPost(e) {
  return ContentService.createTextOutput(JSON.stringify({ status: 'ok', timestamp: new Date().getTime() })).setMimeType(
    ContentService.MimeType.JSON,
  );
}
