/**
 * Code_Perakam.js - Standalone Web App Perakam Suara untuk nizom RPH
 * 
 * Web app ini di-deploy pada akaun Google yang tidak menyekat kebenaran mikrofon
 * (Deploy as: Me, Access: Anyone / Anyone even anonymous).
 * 
 * Fungsi:
 * - Membuka antaramuka perakam suara bebas sekatan iframe
 * - Menerima konteks (guru, kelas, mata pelajaran, bahasa, sessionId, callbackUrl)
 * - Merakam audio dan menghantar semula ke nizom RPH melalui fetch(callbackUrl, { action: 'save_recorded_audio' })
 */

function doGet(e) {
  var template = HtmlService.createTemplateFromFile('RPH_Perakam');

  var params = (e && e.parameter) ? e.parameter : {};
  template.sessionId = String(params.sessionId || '').trim();
  template.callbackUrl = String(params.callbackUrl || '').trim();
  template.namaGuru = String(params.namaGuru || '').trim();
  template.panggilan = String(params.panggilan || 'Cikgu').trim();
  template.sapaan = String(params.sapaan || 'Salam').trim();
  template.mataPelajaran = String(params.mataPelajaran || '').trim();
  template.kelas = String(params.kelas || '').trim();
  template.language = String(params.language || 'BM').trim().toUpperCase();

  return template
    .evaluate()
    .setTitle('Perakam Suara - nizom RPH')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes'
    )
    .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png');
}

function doPost(e) {
  return ContentService.createTextOutput(JSON.stringify({ status: 'ok', timestamp: new Date().getTime() }))
    .setMimeType(ContentService.MimeType.JSON);
}
