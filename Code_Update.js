/**
 * Modul Pengesanan Kemas Kini Kod dari GitHub Release & Notifikasi Pengurus — nizom RPH
 *
 * Strategi Dual-Channel Kalis Rate-Limit:
 * 1. Saluran Utama: Muat turun aset CDN `releases/latest/download/release-manifest.json`
 *    (tiada had 60 req/jam REST API GitHub pada IP kongsi Google Apps Script).
 * 2. Saluran Sekunder: `api.github.com/repos/<repo>/releases/latest` dengan `If-None-Match` (ETag).
 */

const GITHUB_RELEASE_CACHE_KEY = 'GITHUB_RELEASE_INFO_V1';
const GITHUB_RELEASE_STATE_PROP = 'GITHUB_RELEASE_STATE_JSON';
const GITHUB_DISMISSED_VER_PROP = 'GITHUB_DISMISSED_VERSION';
const GITHUB_LAST_NOTIFIED_TAG_PROP = 'GITHUB_LAST_NOTIFIED_TAG';
const GITHUB_CACHE_TTL_SECONDS = 21600; // 6 jam

/**
 * Menormalkan nama repositori GitHub kepada format `owner/repo`.
 * @param {string} rawRepo
 * @returns {string}
 */
function normalisasiRepoGithubUpdate_(rawRepo) {
  let clean = String(rawRepo || '').trim();
  clean = clean.replace(/^https?:\/\/(?:www\.)?github\.com\//i, '');
  clean = clean.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  const parts = clean.split('/').filter(Boolean);
  if (parts.length >= 2) {
    clean = `${parts[0]}/${parts[1].replace(/\.git$/i, '')}`;
  }
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(clean) ? clean : '';
}

/**
 * Memastikan URL luaran menggunakan skema HTTP/HTTPS yang selamat.
 * @param {string} rawUrl
 * @param {string} fallbackUrl
 * @returns {string}
 */
function sanitasiUrlHttpUpdate_(rawUrl, fallbackUrl = '') {
  const clean = String(rawUrl || '').trim();
  return /^https?:\/\//i.test(clean) ? clean : fallbackUrl;
}

/**
 * Membandingkan dua versi SemVer (cth: '2.0.0' vs '2.1.3' atau 'v2.0.1-beta.2' vs 'v2.0.1-beta.10').
 * Pulangkan -1 jika a < b, 0 jika sama, 1 jika a > b.
 * @param {string} versiA
 * @param {string} versiB
 * @returns {number}
 */
function bandingVersiSemver_(versiA, versiB) {
  const parse = (raw) => {
    const clean = String(raw || '0.0.0').trim().replace(/^v/i, '');
    const parts = clean.split('-');
    const nums = parts[0].split('.').map((n) => {
      const v = parseInt(n, 10);
      return Number.isNaN(v) ? 0 : v;
    });
    while (nums.length < 3) nums.push(0);
    return {
      major: nums[0],
      minor: nums[1],
      patch: nums[2],
      pre: parts.length > 1 ? parts.slice(1).join('-') : '',
    };
  };

  const a = parse(versiA);
  const b = parse(versiB);

  if (a.major !== b.major) return a.major < b.major ? -1 : 1;
  if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
  if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;

  if (!a.pre && b.pre) return 1;
  if (a.pre && !b.pre) return -1;
  if (a.pre !== b.pre) {
    const aParts = a.pre.split('.');
    const bParts = b.pre.split('.');
    const maxLen = Math.max(aParts.length, bParts.length);
    for (let i = 0; i < maxLen; i++) {
      if (i >= aParts.length) return -1;
      if (i >= bParts.length) return 1;
      const ai = aParts[i];
      const bi = bParts[i];
      if (ai === bi) continue;
      const aIsNum = /^\d+$/.test(ai);
      const bIsNum = /^\d+$/.test(bi);
      if (aIsNum && bIsNum) {
        return Number(ai) < Number(bi) ? -1 : 1;
      }
      if (aIsNum !== bIsNum) {
        return aIsNum ? -1 : 1;
      }
      return ai < bi ? -1 : 1;
    }
  }
  return 0;
}

/**
 * Mendapatkan nama repositori GitHub rasmi daripada konfigurasi sekolah / lalai.
 * @returns {string}
 */
function dapatkanGithubRepoSistem_() {
  const defaultRepo = typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH';
  try {
    const sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : null;
    const normalized = normalisasiRepoGithubUpdate_(sysInfo?.github_repo);
    if (normalized) return normalized;
  } catch (e) {
    Logger.log(`dapatkanGithubRepoSistem_ getSystemInfo warning: ${e}`);
  }
  try {
    const propRepo = normalisasiRepoGithubUpdate_(PropertiesService.getScriptProperties().getProperty('NIZOM_GITHUB_REPO'));
    if (propRepo) return propRepo;
  } catch (e2) {
    Logger.log(`dapatkanGithubRepoSistem_ prop warning: ${e2}`);
  }
  return normalisasiRepoGithubUpdate_(defaultRepo) || 'zaimuddin/nizom-RPH';
}

function binaUrlManifestRelease_(repo) {
  const cleanRepo = normalisasiRepoGithubUpdate_(repo) || 'zaimuddin/nizom-RPH';
  return `https://github.com/${cleanRepo}/releases/latest/download/release-manifest.json`;
}

/**
 * Mengambil manifest keluaran terkini menggunakan Saluran Utama (CDN) dan Saluran Sekunder (API + ETag).
 * @param {string} repo
 * @param {object} stateLama
 * @returns {object}
 */
function ambilManifestReleaseGitHub_(repo, stateLama) {
  const cleanRepo = normalisasiRepoGithubUpdate_(repo);
  if (!cleanRepo) {
    return {
      success: false,
      error: 'Nama repositori GitHub tidak sah.',
    };
  }
  const versiSemasa = typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.1.0';
  const manifestUrl = binaUrlManifestRelease_(cleanRepo);

  // Saluran Utama: CDN GitHub Release Asset (tiada had 60 req/jam API)
  try {
    const res = UrlFetchApp.fetch(manifestUrl, {
      method: 'get',
      muteHttpExceptions: true,
      followRedirects: true,
      headers: {
        'User-Agent': `nizom-RPH-GAS/${versiSemasa}`,
        Accept: 'application/json',
      },
    });
    const code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      const parsed = JSON.parse(res.getContentText() || '{}');
      if (parsed && (parsed.version || parsed.tag)) {
        return {
          success: true,
          source: 'release_manifest_cdn',
          manifest: parsed,
          etag: stateLama?.etag || '',
        };
      }
    }
  } catch (cdnErr) {
    Logger.log(`ambilManifestReleaseGitHub_ CDN fallback: ${cdnErr}`);
  }

  // Saluran Sekunder: REST API GitHub dengan If-None-Match ETag
  try {
    const apiUrl = `https://api.github.com/repos/${cleanRepo}/releases/latest`;
    const reqHeaders = {
      'User-Agent': `nizom-RPH-GAS/${versiSemasa}`,
      Accept: 'application/vnd.github+json',
    };
    if (stateLama?.etag) {
      reqHeaders['If-None-Match'] = stateLama.etag;
    }

    const apiRes = UrlFetchApp.fetch(apiUrl, {
      method: 'get',
      muteHttpExceptions: true,
      followRedirects: true,
      headers: reqHeaders,
    });
    const apiCode = apiRes.getResponseCode();
    const respHeaders = apiRes.getAllHeaders ? apiRes.getAllHeaders() : {};
    const newEtag = respHeaders.ETag || respHeaders.etag || stateLama?.etag || '';

    if (apiCode === 304 && stateLama?.latestVersion) {
      return {
        success: true,
        source: 'github_api_304_not_modified',
        notModified: true,
        etag: newEtag,
        manifest: stateLama,
      };
    }

    if (apiCode >= 200 && apiCode < 300) {
      const rel = JSON.parse(apiRes.getContentText() || '{}');
      const tag = String(rel.tag_name || '').trim();
      const ver = tag.replace(/^v/i, '');
      const rawBody = String(rel.body || '').trim();
      const notes = rawBody
        ? rawBody.split(/\r?\n/).filter((l) => !!String(l || '').trim()).slice(0, 10)
        : [];
      const fallbackReleaseUrl = `https://github.com/${cleanRepo}/releases/latest`;
      return {
        success: true,
        source: 'github_rest_api',
        etag: newEtag,
        manifest: {
          version: ver,
          tag: tag || `v${ver}`,
          releasedAt: rel.published_at || '',
          schemaVersion: typeof NIZOM_SCHEMA_VERSION !== 'undefined' ? NIZOM_SCHEMA_VERSION : 3,
          priority: 'normal',
          changelog: notes,
          releaseUrl: sanitasiUrlHttpUpdate_(rel.html_url, fallbackReleaseUrl),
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
          : `Gagal menyemak GitHub Release (HTTP ${apiCode}).`,
    };
  } catch (apiErr) {
    Logger.log(`ambilManifestReleaseGitHub_ REST API error: ${apiErr}`);
    return {
      success: false,
      error: `Ralat rangkaian/respon semasa menyemak GitHub Release: ${apiErr?.message || apiErr}`,
    };
  }
}

/**
 * Membina objek ringkasan status kemas kini lengkap termasuk metadata deployment sekolah.
 * @param {object} rawState
 * @returns {object}
 */
function bentukRingkasanKemasKini_(rawState) {
  const st = rawState && typeof rawState === 'object' ? rawState : {};
  const versiSemasa = typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.1.0';
  const skemaSemasa = typeof NIZOM_SCHEMA_VERSION !== 'undefined' ? NIZOM_SCHEMA_VERSION : 3;
  const repo = normalisasiRepoGithubUpdate_(st.githubRepo) || dapatkanGithubRepoSistem_();

  const remoteVer = String(st.latestVersion || '').replace(/^v/i, '').trim();
  const hasUpdate = !!(remoteVer && bandingVersiSemver_(versiSemasa, remoteVer) < 0);

  let dismissedVer = '';
  try {
    dismissedVer = String(PropertiesService.getScriptProperties().getProperty(GITHUB_DISMISSED_VER_PROP) || '').trim();
  } catch (e) {}

  let sysInfo = {};
  try {
    sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
  } catch (e2) {}

  let scriptId = '';
  try {
    scriptId = String(ScriptApp.getScriptId() || '').trim();
  } catch (e3) {}

  const fallbackReleaseUrl = `https://github.com/${repo}/releases/latest`;
  const remoteSchema = Number(st.remoteSchemaVersion || skemaSemasa);

  return {
    currentVersion: versiSemasa,
    currentBuildDate: typeof NIZOM_BUILD_DATE !== 'undefined' ? NIZOM_BUILD_DATE : '',
    currentSchemaVersion: skemaSemasa,
    latestVersion: remoteVer || versiSemasa,
    latestTag: st.latestTag || (remoteVer ? `v${remoteVer}` : `v${versiSemasa}`),
    hasUpdate,
    dismissed: !!(hasUpdate && dismissedVer && dismissedVer === remoteVer),
    dismissedVersion: dismissedVer,
    noReleaseYet: !!st.noReleaseYet,
    releasedAt: st.releasedAt || '',
    remoteSchemaVersion: remoteSchema,
    schemaChanged: remoteSchema > skemaSemasa,
    priority: st.priority || 'normal',
    requiresPostRedeployMaintenance: st.requiresPostRedeployMaintenance !== false,
    changelog: Array.isArray(st.changelog) ? st.changelog : [],
    releaseUrl: sanitasiUrlHttpUpdate_(st.releaseUrl, fallbackReleaseUrl),
    bundleUrl: sanitasiUrlHttpUpdate_(st.bundleUrl, ''),
    fileCount: Number(st.fileCount || 0),
    source: st.source || 'cache',
    checkedAt: st.checkedAt || '',
    error: st.error || '',
    githubRepo: repo,
    scriptId,
    gasUrl: sysInfo?.gas_url || (typeof getCurrentGasEditorUrl_ === 'function' ? getCurrentGasEditorUrl_() : ''),
    ownerRelayUrl: sysInfo?.owner_relay_url || '',
    ownerRelayDeploymentId:
      typeof extractDeploymentIdFromUrl_ === 'function'
        ? extractDeploymentIdFromUrl_(sysInfo?.owner_relay_url)
        : '',
    uiDeploymentId:
      typeof extractDeploymentIdFromUrl_ === 'function'
        ? extractDeploymentIdFromUrl_(sysInfo?.webapp_url)
        : '',
    webappUrl: sysInfo?.webapp_url || '',
  };
}

/**
 * Membaca ringkasan status kemas kini terus dari ScriptCache / ScriptProperties tanpa panggilan rangkaian.
 * @returns {object}
 */
function dapatkanRingkasanKemasKiniDariCache_() {
  try {
    const cached = CacheService.getScriptCache().get(GITHUB_RELEASE_CACHE_KEY);
    if (cached) {
      return bentukRingkasanKemasKini_(JSON.parse(cached));
    }
  } catch (cErr) {}

  try {
    const rawProp = PropertiesService.getScriptProperties().getProperty(GITHUB_RELEASE_STATE_PROP);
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

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    return { sent: 0, skipped: 'locked' };
  }

  try {
    const props = PropertiesService.getScriptProperties();
    const lastNotified = String(props.getProperty(GITHUB_LAST_NOTIFIED_TAG_PROP) || '').trim();
    if (lastNotified && lastNotified === info.latestTag) {
      return { sent: 0, skipped: 'already_notified' };
    }

    const ss = getSystemSpreadsheet_();
    const shGuru = ss?.getSheetByName('SenaraiGuru');
    if (!shGuru || shGuru.getLastRow() <= 1) return { sent: 0 };

    const data = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 12).getValues();
    const recipientSet = new Set();
    for (const row of data) {
      const em = String(row[0] || '').trim().toLowerCase();
      const isMgr = String(row[8] || '').trim().toLowerCase() === 'ya';
      const isAct = String(row[11] || '').trim().toLowerCase() === 'ya';
      if (em && isMgr && isAct) {
        recipientSet.add(em);
      }
    }
    const recipients = Array.from(recipientSet);
    if (recipients.length === 0) return { sent: 0 };

    const sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
    const namaSekolah = sysInfo?.nama_sekolah || 'Sekolah Anda';
    const urusUrl = info.webappUrl
      ? `${info.webappUrl}${info.webappUrl.includes('?') ? '&' : '?'}page=urusnizom`
      : '';
    const changelogText = (info.changelog || []).map((c) => ` - ${c}`).join('\n');

    const subjek = `[nizom RPH] Versi Baharu ${info.latestTag} Tersedia (${namaSekolah})`;
    const badan = [
      'Assalamualaikum / Salam sejahtera,',
      '',
      `Versi baharu sistem nizom RPH (${info.latestTag}) telah diterbitkan di GitHub Releases.`,
      `Versi semasa dipasang: v${info.currentVersion}`,
      `Keutamaan keluaran: ${String(info.priority || 'normal').toUpperCase()}`,
      '',
      ...(changelogText ? ['Ringkasan Perubahan:', changelogText, ''] : []),
      `Pautan Release GitHub: ${info.releaseUrl}`,
      ...(urusUrl ? [`Panel Kemas Kini Urusnizom: ${urusUrl}`, ''] : ['']),
      'Sila kemas kini sistem melalui skrip PowerShell + Bun + CLASP (scripts/nizom-deploy.ps1) ' +
        'atau Userscript Tampermonkey di GAS IDE, kemudian jalankan "Pasca Redeploy Penuh".',
      '',
    ].join('\n');

    let sentCount = 0;
    for (const recipient of recipients) {
      try {
        GmailApp.sendEmail(recipient, subjek, badan);
        sentCount++;
      } catch (mailErr) {
        Logger.log(`Gagal hantar emel notifikasi kemas kini kepada ${recipient}: ${mailErr}`);
      }
    }

    if (sentCount > 0) {
      props.setProperty(GITHUB_LAST_NOTIFIED_TAG_PROP, info.latestTag);
    }
    return { sent: sentCount, recipients };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyemak kemas kini GitHub Release terkini dengan sokongan cache pintar.
 * @param {boolean} paksaSegar
 * @param {boolean} hantarEmelJikaBaharu
 * @returns {object}
 */
function semakKemasKiniGitHub_(paksaSegar, hantarEmelJikaBaharu) {
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  let rawLama = null;
  try {
    const propStr = props.getProperty(GITHUB_RELEASE_STATE_PROP);
    if (propStr) rawLama = JSON.parse(propStr);
  } catch (e) {}

  if (!paksaSegar) {
    try {
      const cachedStr = cache.get(GITHUB_RELEASE_CACHE_KEY);
      if (cachedStr) {
        return bentukRingkasanKemasKini_(JSON.parse(cachedStr));
      }
    } catch (cErr) {}

    // Hadkan panggilan automatik minimum 12 jam sekali jika tidak dipaksa
    if (rawLama?.checkedAt) {
      const umurMs = Date.now() - new Date(rawLama.checkedAt).getTime();
      if (!Number.isNaN(umurMs) && umurMs < 12 * 3600 * 1000) {
        try {
          cache.put(GITHUB_RELEASE_CACHE_KEY, JSON.stringify(rawLama), GITHUB_CACHE_TTL_SECONDS);
        } catch (cachePutErr) {
          Logger.log(`semakKemasKiniGitHub_ cache put warning: ${cachePutErr}`);
        }
        return bentukRingkasanKemasKini_(rawLama);
      }
    }
  }

  const repo = dapatkanGithubRepoSistem_();
  const fetchRes = ambilManifestReleaseGitHub_(repo, rawLama);

  if (!fetchRes.success) {
    const fallbackState = {
      ...(rawLama || {}),
      error: fetchRes.error || 'Gagal menghubungi GitHub.',
      checkedAt: new Date().toISOString(),
      githubRepo: repo,
    };
    return bentukRingkasanKemasKini_(fallbackState);
  }

  const fallbackReleaseUrl = `https://github.com/${repo}/releases/latest`;
  const m = fetchRes.manifest || {};
  const defaultSchema = typeof NIZOM_SCHEMA_VERSION !== 'undefined' ? NIZOM_SCHEMA_VERSION : 3;
  const sanitizedChangelog = Array.isArray(m.changelog)
    ? m.changelog.slice(0, 30).map((item) => String(item || '').slice(0, 240))
    : [];

  const stateBaharu = fetchRes.notModified && rawLama
    ? {
        ...rawLama,
        etag: fetchRes.etag || rawLama.etag || '',
        error: '',
      }
    : {
        githubRepo: repo,
        source: fetchRes.source,
        etag: fetchRes.etag || '',
        noReleaseYet: !!fetchRes.noReleaseYet,
        latestVersion: String(m.version || '').replace(/^v/i, '').trim(),
        latestTag: String(m.tag || (m.version ? `v${m.version}` : '')).trim(),
        releasedAt: m.releasedAt || '',
        remoteSchemaVersion: Number(m.schemaVersion || defaultSchema),
        priority: m.priority || 'normal',
        requiresPostRedeployMaintenance: m.requiresPostRedeployMaintenance !== false,
        changelog: sanitizedChangelog,
        releaseUrl: sanitasiUrlHttpUpdate_(m.releaseUrl, fallbackReleaseUrl),
        bundleUrl: sanitasiUrlHttpUpdate_(m.bundleUrl, ''),
        fileCount: Array.isArray(m.files) ? m.files.length : 0,
        error: '',
      };

  stateBaharu.checkedAt = new Date().toISOString();
  let jsonState = JSON.stringify(stateBaharu);

  // Jaga had saiz ScriptProperties (~9KB per property)
  if (jsonState.length > 8500 && Array.isArray(stateBaharu.changelog)) {
    const compactState = {
      ...stateBaharu,
      changelog: stateBaharu.changelog.slice(0, 10).map((item) => String(item || '').slice(0, 120)),
    };
    jsonState = JSON.stringify(compactState);
  }

  try {
    if (jsonState.length <= 8500) {
      props.setProperty(GITHUB_RELEASE_STATE_PROP, jsonState);
    } else {
      Logger.log(`semakKemasKiniGitHub_: saiz state melebihi had ScriptProperties (${jsonState.length} aksara).`);
    }
  } catch (propErr) {
    Logger.log(`semakKemasKiniGitHub_ setProperty warning: ${propErr}`);
  }

  try {
    if (jsonState.length < 95000) {
      cache.put(GITHUB_RELEASE_CACHE_KEY, jsonState, GITHUB_CACHE_TTL_SECONDS);
    }
  } catch (cacheErr) {
    Logger.log(`semakKemasKiniGitHub_ cache put warning: ${cacheErr}`);
  }

  const summary = bentukRingkasanKemasKini_(stateBaharu);
  if (hantarEmelJikaBaharu && summary.hasUpdate) {
    try {
      summary.emailNotification = hantarEmelNotifikasiKemasKini_(summary);
    } catch (emailErr) {
      Logger.log(`semakKemasKiniGitHub_ emel warning: ${emailErr}`);
    }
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
  const clean = String(versi || '').replace(/^v/i, '').trim();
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
    const info = semakKemasKiniGitHub_(!!paksaSegar, false);
    return { success: true, data: info, error: null };
  } catch (err) {
    return { success: false, data: null, error: String(err?.message ?? err) };
  }
}

function apiAbaikanVersiKemasKini(versi) {
  try {
    ensurePengurusNizomAccess_();
    return { success: true, data: abaikanVersiKemasKini_(versi), error: null };
  } catch (err) {
    return { success: false, data: null, error: String(err?.message ?? err) };
  }
}

/**
 * Membina dialog modal HTML paparan status versi & penjana arahan kemas kini dalam Google Sheet.
 * @param {object} info
 * @returns {string}
 */
function binaHtmlModalKemasKiniSheet_(info) {
  const d = info || dapatkanRingkasanKemasKiniDariCache_();
  const repo = normalisasiRepoGithubUpdate_(d.githubRepo) || 'zaimuddin/nizom-RPH';
  const psCmd =
    `.\\scripts\\nizom-deploy.ps1 -Mode Update -GithubRepo "${repo}" ` +
    `-ScriptId "${d.scriptId || ''}" -OwnerRelayId "${d.ownerRelayDeploymentId || ''}" ` +
    `-UiDeploymentId "${d.uiDeploymentId || ''}"`;
  const ideUrl = d.scriptId
    ? `https://script.google.com/home/projects/${encodeURIComponent(d.scriptId)}/edit`
    : 'https://script.google.com';
  const safeReleaseUrl = sanitasiUrlHttpUpdate_(d.releaseUrl, `https://github.com/${repo}/releases/latest`);

  const changelogHtml =
    d.changelog && d.changelog.length > 0
      ? `<ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;color:#334155;">${d.changelog
          .map((c) => `<li>${escapeHtml_(c)}</li>`)
          .join('')}</ul>`
      : '<p style="margin:6px 0 0;font-size:12px;color:#64748b;">Tiada catatan keluaran tambahan.</p>';

  const statusBanner = d.hasUpdate
    ? `<div style="padding:12px 16px;border-radius:12px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;margin-bottom:14px;">` +
      `<strong>&#127381; Versi Baharu Tersedia: v${escapeHtml_(d.latestVersion)}</strong> (Semasa: v${escapeHtml_(d.currentVersion)})` +
      `${d.schemaChanged ? '<div style="margin-top:4px;font-size:12px;color:#b45309;font-weight:700;">Perubahan skema sheet dikesan — jalankan "Lengkapkan / Baiki 5 Tabsheet" &amp; "Pasca Redeploy Penuh" selepas kemas kini.</div>' : ''}` +
      `</div>`
    : `<div style="padding:12px 16px;border-radius:12px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;margin-bottom:14px;">` +
      `<strong>&#10003; Sistem Anda Adalah Versi Terkini (v${escapeHtml_(d.currentVersion)})</strong>` +
      `${d.noReleaseYet ? ' <span style="font-size:12px;">(Belum ada GitHub Release diterbitkan lagi)</span>' : ''}` +
      `</div>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
body{font-family:"Segoe UI",Arial,sans-serif;margin:0;padding:16px;color:#0f172a;background:#f8fafc;}
.box{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin-bottom:12px;}
pre{background:#0f172a;color:#a7f3d0;padding:10px 12px;border-radius:10px;font-size:11.5px;overflow-x:auto;margin:6px 0;}
.btn{display:inline-block;padding:7px 12px;border-radius:8px;font-size:12px;font-weight:700;text-decoration:none;cursor:pointer;border:1px solid #cbd5e1;background:#fff;color:#0f172a;}
.btn-primary{background:#1e3a8a;border-color:#1e3a8a;color:#fff;}
</style></head><body>
${statusBanner}
<div class="box">
  <div style="font-size:13px;font-weight:800;">Nota Keluaran (${escapeHtml_(d.latestTag)})</div>
  ${changelogHtml}
</div>
<div class="box">
  <div style="font-size:13px;font-weight:800;margin-bottom:4px;">Laluan A (Disyorkan): PowerShell + Bun + CLASP</div>
  <pre id="psCmd">${escapeHtml_(psCmd)}</pre>
  <button class="btn btn-primary" type="button" onclick="salinArahanPs(this)">Salin Arahan PowerShell</button>
</div>
<div class="box">
  <div style="font-size:13px;font-weight:800;margin-bottom:4px;">Laluan B (Pelayar): Tampermonkey dalam GAS IDE</div>
  <div style="font-size:12px;color:#475569;margin-bottom:8px;">Owner Relay ID: <code>${escapeHtml_(d.ownerRelayDeploymentId || '-')}</code> &middot; UI Deployment ID: <code>${escapeHtml_(d.uiDeploymentId || '-')}</code></div>
  <a class="btn btn-primary" href="${escapeHtml_(ideUrl)}" target="_blank" rel="noopener noreferrer">Buka GAS IDE Projek Ini &#8599;</a>
  <a class="btn" href="${escapeHtml_(safeReleaseUrl)}" target="_blank" rel="noopener noreferrer">Lihat GitHub Release &#8599;</a>
</div>
<script>
function salinArahanPs(btn) {
  const text = document.getElementById('psCmd')?.textContent || '';
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      const ok = document.execCommand('copy');
      btn.textContent = ok ? 'Disalin!' : 'Gagal salin — salin manual';
    } catch (e) {
      btn.textContent = 'Gagal salin — salin manual';
    }
    document.body.removeChild(ta);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => { btn.textContent = 'Disalin!'; }).catch(fallback);
  } else {
    fallback();
  }
}
</script>
</body></html>`;
}
