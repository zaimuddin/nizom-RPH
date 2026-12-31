// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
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

function isValidPerakamCallbackUrl_(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return false;
  if (!/^https:\/\/script\.(google|googleusercontent)\.com\//i.test(clean)) return false;
  if (/^https:\/\/script\.google\.com\//i.test(clean)) {
    return /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+\/|macros\/)(u\/\d+\/)?s\/[A-Za-z0-9_-]+\/(exec|dev)(\/?|\?.*)$/i.test(
      clean,
    );
  }
  return true;
}

function safeJsonForScript_(value) {
  return (JSON.stringify(value) ?? 'null')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function doGet(e) {
  const template = HtmlService.createTemplateFromFile('nRPH_Perakam');

  const params = e && e.parameter ? e.parameter : {};
  const rawSessionId = String(params.sessionId || params.session_id || '').trim();
  const rawCallbackUrl = String(params.callbackUrl || params.callback_url || params.targetUrl || '').trim();
  const rawMode = String(params.mode || 'voice')
    .trim()
    .toLowerCase();
  const rawTheme = String(params.theme || params.temaWarna || 'cerah')
    .trim()
    .toLowerCase();

  template.sessionId = /^[A-Za-z0-9_-]{8,128}$/.test(rawSessionId) ? rawSessionId : '';
  template.callbackUrl = isValidPerakamCallbackUrl_(rawCallbackUrl) ? rawCallbackUrl : '';
  template.initialMode = rawMode === 'live' ? 'live' : 'voice';
  template.temaWarna = rawTheme === 'gelap' || rawTheme === 'dark' ? 'gelap' : 'cerah';
  template.language = String(params.lang || params.language || 'BM')
    .trim()
    .slice(0, 20);
  template.namaGuru = String(params.namaGuru || params.nama_guru || '')
    .trim()
    .slice(0, 120);
  template.panggilan = String(params.panggilan || 'Cikgu')
    .trim()
    .slice(0, 40);
  template.sapaan = String(params.sapaan || 'Salam')
    .trim()
    .slice(0, 60);
  template.mataPelajaran = String(params.mataPelajaran || params.mata_pelajaran || '')
    .trim()
    .slice(0, 120);
  template.kelas = String(params.kelas || '')
    .trim()
    .slice(0, 80);

  return template
    .evaluate()
    .setTitle('Perakam Suara & Gemini Live - nizom RPH')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png');
}

function doPost(e) {
  return ContentService.createTextOutput(JSON.stringify({ status: 'ok', timestamp: Date.now() })).setMimeType(
    ContentService.MimeType.JSON,
  );
}
