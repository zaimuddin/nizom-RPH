/**
 * Konfigurasi versi rasmi aplikasi nizom RPH.
 * Fail ini menjadi sumber tunggal versi untuk pelayan GAS, skrip deployment,
 * aplikasi pemasangan bestari_nizom_rph.exe, dan paparan antaramuka Web App.
 */

const NIZOM_APP_VERSION = '2.2.1';
const NIZOM_BUILD_DATE = '2026-12-26';
const NIZOM_SCHEMA_VERSION = 3;
const NIZOM_GITHUB_REPO_DEFAULT = 'zaimuddin/nizom-RPH';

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
