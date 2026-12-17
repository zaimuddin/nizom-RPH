/**
 * Konfigurasi versi rasmi aplikasi nizom RPH.
 * Fail ini menjadi sumber tunggal versi untuk pelayan GAS, skrip deployment,
 * userscript Tampermonkey, dan paparan antaramuka Web App.
 */

var NIZOM_APP_VERSION = '2.0.0';
var NIZOM_BUILD_DATE = '2026-12-17';
var NIZOM_SCHEMA_VERSION = 2;
var NIZOM_GITHUB_REPO_DEFAULT = 'zaimuddin/nizom-RPH';

/**
 * Mengembalikan maklumat versi semasa sistem nizom RPH.
 * @returns {object} Ringkasan versi aplikasi, tarikh bina, versi skema, dan repositori lalai
 */
function getVersiSistemSemasa_() {
  return {
    versi: NIZOM_APP_VERSION,
    tarikhBina: NIZOM_BUILD_DATE,
    versiSkema: NIZOM_SCHEMA_VERSION,
    githubRepoLalai: NIZOM_GITHUB_REPO_DEFAULT,
  };
}
