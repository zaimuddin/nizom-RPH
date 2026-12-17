/**
 * Modul Pengesanan Kemas Kini Kod dari GitHub Release & Notifikasi Pengurus — nizom RPH
 *
 * Strategi Dual-Channel Kalis Rate-Limit:
 * 1. Saluran Utama: Muat turun aset CDN `releases/latest/download/release-manifest.json`
 *    (tiada had 60 req/jam REST API GitHub pada IP kongsi Google Apps Script).
 * 2. Saluran Sekunder: `api.github.com/repos/<repo>/releases/latest` dengan `If-None-Match` (ETag).
 */

var GITHUB_RELEASE_CACHE_KEY = 'GITHUB_RELEASE_INFO_V1';
var GITHUB_RELEASE_STATE_PROP = 'GITHUB_RELEASE_STATE_JSON';
var GITHUB_DISMISSED_VER_PROP = 'GITHUB_DISMISSED_VERSION';
var GITHUB_LAST_NOTIFIED_TAG_PROP = 'GITHUB_LAST_NOTIFIED_TAG';
var GITHUB_CACHE_TTL_SECONDS = 21600; // 6 jam

/**
 * Membandingkan dua versi SemVer (cth: '2.0.0' vs '2.1.3' atau 'v2.0.1-beta.1').
 * Pulangkan -1 jika a < b, 0 jika sama, 1 jika a > b.
 * @param {string} versiA
 * @param {string} versiB
 * @returns {number}
 */
function bandingVersiSemver_(versiA, versiB) {
  var parse = function (raw) {
    var clean = String(raw || '0.0.0').trim().replace(/^v/i, '');
    var parts = clean.split('-');
    var nums = parts[0].split('.').map(function (n) {
      var v = parseInt(n, 10);
      return isNaN(v) ? 0 : v;
    });
    while (nums.length < 3) nums.push(0);
    return {
      major: nums[0],
      minor: nums[1],
      patch: nums[2],
      pre: parts.length > 1 ? parts.slice(1).join('-') : '',
    };
  };

  var a = parse(versiA);
  var b = parse(versiB);

  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;

  if (!a.pre && b.pre) return 1;
  if (a.pre && !b.pre) return -1;
  if (a.pre !== b.pre) return a.pre < b.pre ? -1 : 1;
  return 0;
}

/**
 * Mendapatkan nama repositori GitHub rasmi daripada konfigurasi sekolah / lalai.
 * @returns {string}
 */
function dapatkanGithubRepoSistem_() {
  try {
    var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : null;
    if (sysInfo && sysInfo.github_repo) {
      return String(sysInfo.github_repo).trim();
    }
  } catch (e) {}
  try {
    var propRepo = String(PropertiesService.getScriptProperties().getProperty('NIZOM_GITHUB_REPO') || '').trim();
    if (propRepo) return propRepo;
  } catch (e2) {}
  return typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH';
}

function binaUrlManifestRelease_(repo) {
  var cleanRepo = String(repo || '').trim().replace(/^\/+|\/+$/g, '');
  return 'https://github.com/' + cleanRepo + '/releases/latest/download/release-manifest.json';
}

/**
 * Mengambil manifest keluaran terkini menggunakan Saluran Utama (CDN) dan Saluran Sekunder (API + ETag).
 * @param {string} repo
 * @param {object} stateLama
 * @returns {object}
 */
function ambilManifestReleaseGitHub_(repo, stateLama) {
  var cleanRepo = String(repo || '').trim();
  var versiSemasa = typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0';
  var manifestUrl = binaUrlManifestRelease_(cleanRepo);

  // Saluran Utama: CDN GitHub Release Asset (tiada had 60 req/jam API)
  try {
    var res = UrlFetchApp.fetch(manifestUrl, {
      method: 'get',
      muteHttpExceptions: true,
      followRedirects: true,
      headers: {
        'User-Agent': 'nizom-RPH-GAS/' + versiSemasa,
        Accept: 'application/json',
      },
    });
    var code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      var parsed = JSON.parse(res.getContentText() || '{}');
      if (parsed && (parsed.version || parsed.tag)) {
        return {
          success: true,
          source: 'release_manifest_cdn',
          manifest: parsed,
          etag: (stateLama && stateLama.etag) || '',
        };
      }
    }
  } catch (cdnErr) {}

  // Saluran Sekunder: REST API GitHub dengan If-None-Match ETag
  var apiUrl = 'https://api.github.com/repos/' + cleanRepo + '/releases/latest';
  var reqHeaders = {
    'User-Agent': 'nizom-RPH-GAS/' + versiSemasa,
    Accept: 'application/vnd.github+json',
  };
  if (stateLama && stateLama.etag) {
    reqHeaders['If-None-Match'] = stateLama.etag;
  }

  var apiRes = UrlFetchApp.fetch(apiUrl, {
    method: 'get',
    muteHttpExceptions: true,
    followRedirects: true,
    headers: reqHeaders,
  });
  var apiCode = apiRes.getResponseCode();
  var respHeaders = apiRes.getAllHeaders ? apiRes.getAllHeaders() : {};
  var newEtag = respHeaders.ETag || respHeaders.etag || (stateLama && stateLama.etag) || '';

  if (apiCode === 304 && stateLama && stateLama.latestVersion) {
    return {
      success: true,
      source: 'github_api_304_not_modified',
      notModified: true,
      etag: newEtag,
      manifest: stateLama,
    };
  }

  if (apiCode >= 200 && apiCode < 300) {
    var rel = JSON.parse(apiRes.getContentText() || '{}');
    var tag = String(rel.tag_name || '').trim();
    var ver = tag.replace(/^v/i, '');
    var rawBody = String(rel.body || '').trim();
    var notes = rawBody
      ? rawBody.split(/\r?\n/).filter(function (l) {
          return !!String(l || '').trim();
        }).slice(0, 10)
      : [];
    return {
      success: true,
      source: 'github_rest_api',
      etag: newEtag,
      manifest: {
        version: ver,
        tag: tag || ('v' + ver),
        releasedAt: rel.published_at || '',
        schemaVersion: typeof NIZOM_SCHEMA_VERSION !== 'undefined' ? NIZOM_SCHEMA_VERSION : 2,
        priority: 'normal',
        changelog: notes,
        releaseUrl: rel.html_url || ('https://github.com/' + cleanRepo + '/releases/latest'),
        files: [],
      },
    };
  }

  if (apiCode === 404) {
    return {
      success: true,
      source: 'no_release_yet',
      noReleaseYet: true,
      etag: newEtag,
      manifest: null,
    };
  }

  return {
    success: false,
    statusCode: apiCode,
    error:
      apiCode === 403
        ? 'Had kadar capaian GitHub API sementara (HTTP 403). Cuba lagi selepas seketika.'
        : 'Gagal menyemak GitHub Release (HTTP ' + apiCode + ').',
  };
}

/**
 * Membina objek ringkasan status kemas kini lengkap termasuk metadata deployment sekolah.
 * @param {object} rawState
 * @returns {object}
 */
function bentukRingkasanKemasKini_(rawState) {
  var st = rawState && typeof rawState === 'object' ? rawState : {};
  var versiSemasa = typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0';
  var skemaSemasa = typeof NIZOM_SCHEMA_VERSION !== 'undefined' ? NIZOM_SCHEMA_VERSION : 2;
  var repo = st.githubRepo || dapatkanGithubRepoSistem_();

  var remoteVer = String(st.latestVersion || '').replace(/^v/i, '').trim();
  var hasUpdate = !!(remoteVer && bandingVersiSemver_(versiSemasa, remoteVer) < 0);

  var dismissedVer = '';
  try {
    dismissedVer = String(PropertiesService.getScriptProperties().getProperty(GITHUB_DISMISSED_VER_PROP) || '').trim();
  } catch (e) {}

  var sysInfo = {};
  try {
    sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
  } catch (e2) {}

  var scriptId = '';
  try {
    scriptId = String(ScriptApp.getScriptId() || '').trim();
  } catch (e3) {}

  return {
    currentVersion: versiSemasa,
    currentBuildDate: typeof NIZOM_BUILD_DATE !== 'undefined' ? NIZOM_BUILD_DATE : '',
    currentSchemaVersion: skemaSemasa,
    latestVersion: remoteVer || versiSemasa,
    latestTag: st.latestTag || (remoteVer ? 'v' + remoteVer : 'v' + versiSemasa),
    hasUpdate: hasUpdate,
    dismissed: !!(hasUpdate && dismissedVer && dismissedVer === remoteVer),
    dismissedVersion: dismissedVer,
    noReleaseYet: !!st.noReleaseYet,
    releasedAt: st.releasedAt || '',
    remoteSchemaVersion: Number(st.remoteSchemaVersion || skemaSemasa),
    schemaChanged: Number(st.remoteSchemaVersion || skemaSemasa) > skemaSemasa,
    priority: st.priority || 'normal',
    requiresPostRedeployMaintenance: st.requiresPostRedeployMaintenance !== false,
    changelog: Array.isArray(st.changelog) ? st.changelog : [],
    releaseUrl: st.releaseUrl || ('https://github.com/' + repo + '/releases/latest'),
    bundleUrl: st.bundleUrl || '',
    fileCount: Number(st.fileCount || 0),
    source: st.source || 'cache',
    checkedAt: st.checkedAt || '',
    error: st.error || '',
    githubRepo: repo,
    scriptId: scriptId,
    ownerRelayDeploymentId: (sysInfo && sysInfo.owner_relay_deployment_id) || '',
    uiDeploymentId: (sysInfo && sysInfo.deployment_id) || '',
    webappUrl: (sysInfo && sysInfo.webapp_url) || '',
  };
}

/**
 * Membaca ringkasan status kemas kini terus dari ScriptCache / ScriptProperties tanpa panggilan rangkaian.
 * @returns {object}
 */
function dapatkanRingkasanKemasKiniDariCache_() {
  try {
    var cached = CacheService.getScriptCache().get(GITHUB_RELEASE_CACHE_KEY);
    if (cached) {
      return bentukRingkasanKemasKini_(JSON.parse(cached));
    }
  } catch (cErr) {}

  try {
    var rawProp = PropertiesService.getScriptProperties().getProperty(GITHUB_RELEASE_STATE_PROP);
    if (rawProp) {
      return bentukRingkasanKemasKini_(JSON.parse(rawProp));
    }
  } catch (pErr) {}

  return bentukRingkasanKemasKini_({});
}

/**
 * Menghantar e-mel makluman kemas kini kepada semua pengurus aktif sekali bagi setiap keluaran.
 * @param {object} info
 * @returns {object}
 */
function hantarEmelNotifikasiKemasKini_(info) {
  if (!info || !info.hasUpdate) return { sent: 0 };
  var props = PropertiesService.getScriptProperties();
  var lastNotified = String(props.getProperty(GITHUB_LAST_NOTIFIED_TAG_PROP) || '').trim();
  if (lastNotified && lastNotified === info.latestTag) {
    return { sent: 0, skipped: 'already_notified' };
  }

  var ss = getSystemSpreadsheet_();
  var shGuru = ss.getSheetByName('SenaraiGuru');
  if (!shGuru || shGuru.getLastRow() <= 1) return { sent: 0 };

  var data = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 12).getValues();
  var recipients = [];
  for (var i = 0; i < data.length; i++) {
    var em = String(data[i][0] || '').trim().toLowerCase();
    var isMgr = String(data[i][8] || '').trim().toLowerCase() === 'ya';
    var isAct = String(data[i][11] || '').trim().toLowerCase() === 'ya';
    if (em && isMgr && isAct) {
      recipients.push(em);
    }
  }
  if (recipients.length === 0) return { sent: 0 };

  var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
  var namaSekolah = (sysInfo && sysInfo.nama_sekolah) || 'Sekolah Anda';
  var urusUrl = info.webappUrl ? info.webappUrl + (info.webappUrl.indexOf('?') !== -1 ? '&' : '?') + 'page=urusnizom' : '';
  var changelogText = (info.changelog || []).map(function (c) {
    return ' - ' + c;
  }).join('\n');

  var subjek = '[nizom RPH] Versi Baharu ' + info.latestTag + ' Tersedia (' + namaSekolah + ')';
  var badan =
    'Assalamualaikum dan salam sejahtera,\n\n' +
    'Versi baharu sistem nizom RPH (' + info.latestTag + ') telah diterbitkan di GitHub Releases.\n' +
    'Versi semasa dipasang: v' + info.currentVersion + '\n' +
    'Keutamaan keluaran: ' + String(info.priority || 'normal').toUpperCase() + '\n\n' +
    (changelogText ? 'Ringkasan Perubahan:\n' + changelogText + '\n\n' : '') +
    'Pautan Release GitHub: ' + info.releaseUrl + '\n' +
    (urusUrl ? 'Panel Kemas Kini Urusnizom: ' + urusUrl + '\n\n' : '\n') +
    'Sila kemas kini sistem melalui skrip PowerShell + Bun + CLASP (scripts/nizom-deploy.ps1) ' +
    'atau Userscript Tampermonkey di GAS IDE, kemudian jalankan "Pasca Redeploy Penuh".\n';

  var sentCount = 0;
  for (var r = 0; r < recipients.length; r++) {
    try {
      GmailApp.sendEmail(recipients[r], subjek, badan);
      sentCount++;
    } catch (mailErr) {
      Logger.log('Gagal hantar emel notifikasi kemas kini kepada ' + recipients[r] + ': ' + mailErr);
    }
  }

  if (sentCount > 0) {
    props.setProperty(GITHUB_LAST_NOTIFIED_TAG_PROP, info.latestTag);
  }
  return { sent: sentCount, recipients: recipients };
}

/**
 * Menyemak kemas kini GitHub Release terkini dengan sokongan cache pintar.
 * @param {boolean} paksaSegar
 * @param {boolean} hantarEmelJikaBaharu
 * @returns {object}
 */
function semakKemasKiniGitHub_(paksaSegar, hantarEmelJikaBaharu) {
  var props = PropertiesService.getScriptProperties();
  var cache = CacheService.getScriptCache();
  var rawLama = null;
  try {
    var propStr = props.getProperty(GITHUB_RELEASE_STATE_PROP);
    if (propStr) rawLama = JSON.parse(propStr);
  } catch (e) {}

  if (!paksaSegar) {
    try {
      var cachedStr = cache.get(GITHUB_RELEASE_CACHE_KEY);
      if (cachedStr) {
        return bentukRingkasanKemasKini_(JSON.parse(cachedStr));
      }
    } catch (cErr) {}

    // Hadkan panggilan automatik minimum 12 jam sekali jika tidak dipaksa
    if (rawLama && rawLama.checkedAt) {
      var umurMs = Date.now() - new Date(rawLama.checkedAt).getTime();
      if (!isNaN(umurMs) && umurMs < 12 * 3600 * 1000) {
        cache.put(GITHUB_RELEASE_CACHE_KEY, JSON.stringify(rawLama), GITHUB_CACHE_TTL_SECONDS);
        return bentukRingkasanKemasKini_(rawLama);
      }
    }
  }

  var repo = dapatkanGithubRepoSistem_();
  var fetchRes = ambilManifestReleaseGitHub_(repo, rawLama);

  if (!fetchRes.success) {
    var fallbackState = rawLama || {};
    fallbackState.error = fetchRes.error || 'Gagal menghubungi GitHub.';
    fallbackState.checkedAt = new Date().toISOString();
    fallbackState.githubRepo = repo;
    return bentukRingkasanKemasKini_(fallbackState);
  }

  var m = fetchRes.manifest || {};
  var stateBaharu = fetchRes.notModified && rawLama
    ? rawLama
    : {
        githubRepo: repo,
        source: fetchRes.source,
        etag: fetchRes.etag || '',
        noReleaseYet: !!fetchRes.noReleaseYet,
        latestVersion: String(m.version || '').replace(/^v/i, '').trim(),
        latestTag: String(m.tag || (m.version ? 'v' + m.version : '')).trim(),
        releasedAt: m.releasedAt || '',
        remoteSchemaVersion: Number(m.schemaVersion || (typeof NIZOM_SCHEMA_VERSION !== 'undefined' ? NIZOM_SCHEMA_VERSION : 2)),
        priority: m.priority || 'normal',
        requiresPostRedeployMaintenance: m.requiresPostRedeployMaintenance !== false,
        changelog: Array.isArray(m.changelog) ? m.changelog : [],
        releaseUrl: m.releaseUrl || ('https://github.com/' + repo + '/releases/latest'),
        bundleUrl: m.bundleUrl || '',
        fileCount: Array.isArray(m.files) ? m.files.length : 0,
        error: '',
      };

  stateBaharu.checkedAt = new Date().toISOString();
  var jsonState = JSON.stringify(stateBaharu);
  props.setProperty(GITHUB_RELEASE_STATE_PROP, jsonState);
  cache.put(GITHUB_RELEASE_CACHE_KEY, jsonState, GITHUB_CACHE_TTL_SECONDS);

  var summary = bentukRingkasanKemasKini_(stateBaharu);
  if (hantarEmelJikaBaharu && summary.hasUpdate) {
    try {
      summary.emailNotification = hantarEmelNotifikasiKemasKini_(summary);
    } catch (emailErr) {}
  }

  return summary;
}

/**
 * Handler trigger berjadual harian untuk semakan GitHub Release & notifikasi pengurus.
 */
function semakKemasKiniGitHubBerkala() {
  return semakKemasKiniGitHub_(true, true);
}

/**
 * Menandakan sesuatu versi kemas kini sebagai diabaikan pada banner papan pemuka.
 * @param {string} versi
 * @returns {object}
 */
function abaikanVersiKemasKini_(versi) {
  var clean = String(versi || '').replace(/^v/i, '').trim();
  if (!clean) {
    return { dismissed: false, message: 'Nombor versi tidak sah.' };
  }
  PropertiesService.getScriptProperties().setProperty(GITHUB_DISMISSED_VER_PROP, clean);
  return {
    dismissed: true,
    dismissedVersion: clean,
    summary: dapatkanRingkasanKemasKiniDariCache_(),
  };
}

function apiSemakKemasKiniGitHub(paksaSegar) {
  try {
    ensurePengurusNizomAccess_();
    var info = semakKemasKiniGitHub_(!!paksaSegar, false);
    return { success: true, data: info, error: null };
  } catch (err) {
    return { success: false, data: null, error: String(err && err.message ? err.message : err) };
  }
}

function apiAbaikanVersiKemasKini(versi) {
  try {
    ensurePengurusNizomAccess_();
    return { success: true, data: abaikanVersiKemasKini_(versi), error: null };
  } catch (err) {
    return { success: false, data: null, error: String(err && err.message ? err.message : err) };
  }
}

/**
 * Membina dialog modal HTML paparan status versi & penjana arahan kemas kini dalam Google Sheet.
 * @param {object} info
 * @returns {string}
 */
function binaHtmlModalKemasKiniSheet_(info) {
  var d = info || dapatkanRingkasanKemasKiniDariCache_();
  var psCmd =
    '.\\scripts\\nizom-deploy.ps1 -Mode Update -GithubRepo "' +
    (d.githubRepo || 'zaimuddin/nizom-RPH') +
    '" -ScriptId "' +
    (d.scriptId || '') +
    '" -OwnerRelayId "' +
    (d.ownerRelayDeploymentId || '') +
    '" -UiDeploymentId "' +
    (d.uiDeploymentId || '') +
    '"';
  var ideUrl = d.scriptId ? 'https://script.google.com/home/projects/' + encodeURIComponent(d.scriptId) + '/edit' : 'https://script.google.com';

  var changelogHtml =
    d.changelog && d.changelog.length > 0
      ? '<ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;color:#334155;">' +
        d.changelog.map(function (c) {
          return '<li>' + escapeHtml_(c) + '</li>';
        }).join('') +
        '</ul>'
      : '<p style="margin:6px 0 0;font-size:12px;color:#64748b;">Tiada catatan keluaran tambahan.</p>';

  var statusBanner = d.hasUpdate
    ? '<div style="padding:12px 16px;border-radius:12px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;margin-bottom:14px;">' +
      '<strong>&#127381; Versi Baharu Tersedia: v' + escapeHtml_(d.latestVersion) + '</strong> (Semasa: v' + escapeHtml_(d.currentVersion) + ')' +
      (d.schemaChanged ? '<div style="margin-top:4px;font-size:12px;color:#b45309;font-weight:700;">Perubahan skema sheet dikesan — jalankan "Lengkapkan / Baiki 5 Tabsheet" &amp; "Pasca Redeploy Penuh" selepas kemas kini.</div>' : '') +
      '</div>'
    : '<div style="padding:12px 16px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;margin-bottom:14px;">' +
      '<strong>&#10003; Sistem Anda Adalah Versi Terkini (v' + escapeHtml_(d.currentVersion) + ')</strong>' +
      (d.noReleaseYet ? ' <span style="font-size:12px;">(Belum ada GitHub Release diterbitkan lagi)</span>' : '') +
      '</div>';

  return (
    '<!DOCTYPE html><html><head><meta charset="utf-8" /><style>' +
    'body{font-family:"Segoe UI",Arial,sans-serif;margin:0;padding:16px;color:#0f172a;background:#f8fafc;}' +
    '.box{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin-bottom:12px;}' +
    'pre{background:#0f172a;color:#a7f3d0;padding:10px 12px;border-radius:10px;font-size:11.5px;overflow-x:auto;margin:6px 0;}' +
    '.btn{display:inline-block;padding:7px 12px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;cursor:pointer;border:1px solid #cbd5e1;background:#fff;color:#0f172a;}' +
    '.btn-primary{background:#1e3a8a;border-color:#1e3a8a;color:#fff;}' +
    '</style></head><body>' +
    statusBanner +
    '<div class="box">' +
      '<div style="font-size:13px;font-weight:800;">Nota Keluaran (' + escapeHtml_(d.latestTag) + ')</div>' +
      changelogHtml +
    '</div>' +
    '<div class="box">' +
      '<div style="font-size:13px;font-weight:800;margin-bottom:4px;">Laluan A (Disyorkan): PowerShell + Bun + CLASP</div>' +
      '<pre id="psCmd">' + escapeHtml_(psCmd) + '</pre>' +
      '<button class="btn btn-primary" onclick="navigator.clipboard.writeText(document.getElementById(\'psCmd\').textContent);this.textContent=\'Disalin!\';">Salin Arahan PowerShell</button>' +
    '</div>' +
    '<div class="box">' +
      '<div style="font-size:13px;font-weight:800;margin-bottom:4px;">Laluan B (Pelayar): Tampermonkey dalam GAS IDE</div>' +
      '<div style="font-size:12px;color:#475569;margin-bottom:8px;">Owner Relay ID: <code>' + escapeHtml_(d.ownerRelayDeploymentId || '-') + '</code> &middot; UI Deployment ID: <code>' + escapeHtml_(d.uiDeploymentId || '-') + '</code></div>' +
      '<a class="btn btn-primary" href="' + escapeHtml_(ideUrl) + '" target="_blank" rel="noopener noreferrer">Buka GAS IDE Projek Ini &#8599;</a> ' +
      '<a class="btn" href="' + escapeHtml_(d.releaseUrl) + '" target="_blank" rel="noopener noreferrer">Lihat GitHub Release &#8599;</a>' +
    '</div>' +
    '</body></html>'
  );
}
