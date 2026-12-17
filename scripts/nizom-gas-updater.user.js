// ==UserScript==
// @name         nizom RPH — Pengemaskini Automatik GAS IDE
// @namespace    https://github.com/zaimuddin/nizom-RPH
// @version      1.0.0
// @description  Muat turun keluaran terkini nizom RPH dari GitHub Release, laksanakan Smart Delta Sync (SHA-256), dan bantu Dual Redeployment terus dalam Google Apps Script IDE.
// @author       nizom RPH
// @match        https://script.google.com/*/projects/*/edit*
// @match        https://script.google.com/home/projects/*/edit*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_setClipboard
// @connect      github.com
// @connect      api.github.com
// @connect      raw.githubusercontent.com
// @connect      objects.githubusercontent.com
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  var DEFAULT_REPO = 'zaimuddin/nizom-RPH';
  var SHADOW_HOST_ID = 'nizom-rph-gas-updater-host';

  if (document.getElementById(SHADOW_HOST_ID)) return;

  function extractScriptId() {
    var m = window.location.pathname.match(/\/projects\/([^/]+)\/edit/i);
    return m ? m[1] : 'unknown_project';
  }

  var SCRIPT_ID = extractScriptId();
  var STORAGE_CFG_KEY = 'nizom_cfg_' + SCRIPT_ID;
  var STORAGE_HASH_KEY = 'nizom_hashes_' + SCRIPT_ID;
  var STORAGE_CHECKPOINT_KEY = 'nizom_checkpoint_' + SCRIPT_ID;

  function loadCfg() {
    try {
      var raw = GM_getValue(STORAGE_CFG_KEY, '');
      var parsed = raw ? JSON.parse(raw) : {};
      return {
        githubRepo: parsed.githubRepo || DEFAULT_REPO,
        ownerRelayDeploymentId: parsed.ownerRelayDeploymentId || '',
        uiDeploymentId: parsed.uiDeploymentId || '',
        uiAccess: parsed.uiAccess || 'DOMAIN',
      };
    } catch (e) {
      return { githubRepo: DEFAULT_REPO, ownerRelayDeploymentId: '', uiDeploymentId: '', uiAccess: 'DOMAIN' };
    }
  }

  function saveCfg(cfg) {
    GM_setValue(STORAGE_CFG_KEY, JSON.stringify(cfg));
  }

  function loadSavedHashes() {
    try {
      var raw = GM_getValue(STORAGE_HASH_KEY, '');
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveHashes(mapObj) {
    GM_setValue(STORAGE_HASH_KEY, JSON.stringify(mapObj || {}));
  }

  function gmFetchText(url) {
    return new Promise(function (resolve, reject) {
      GM_xmlhttpRequest({
        method: 'GET',
        url: url,
        headers: { 'Cache-Control': 'no-cache' },
        onload: function (res) {
          if (res.status >= 200 && res.status < 300) {
            resolve(res.responseText);
          } else {
            reject(new Error('HTTP ' + res.status + ' bagi ' + url));
          }
        },
        onerror: function () {
          reject(new Error('Ralat rangkaian semasa memuat turun: ' + url));
        },
      });
    });
  }

  async function sha256Hex(text) {
    var data = new TextEncoder().encode(String(text || ''));
    var digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map(function (b) { return b.toString(16).padStart(2, '0'); })
      .join('');
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function retryStep(fn, maxAttempts, delayMs) {
    var tries = maxAttempts || 3;
    var wait = delayMs || 500;
    var lastErr = null;
    for (var i = 0; i < tries; i++) {
      try {
        var res = await fn();
        if (res) return res;
      } catch (e) {
        lastErr = e;
      }
      await sleep(wait);
    }
    if (lastErr) throw lastErr;
    return null;
  }

  function getSidebarFileElements() {
    var items = Array.prototype.slice.call(
      document.querySelectorAll('[role="treeitem"], [role="listitem"], [data-file-name], .file-list-item')
    );
    var map = {};
    items.forEach(function (el) {
      var label = (el.getAttribute('aria-label') || el.getAttribute('data-file-name') || el.textContent || '').trim();
      var m = label.match(/^([A-Za-z0-9_.-]+\.(gs|html|json))/i);
      if (m) {
        var fileName = m[1];
        if (!map[fileName]) map[fileName] = el;
      }
    });
    return map;
  }

  function toGasIdeFileName(manifestPath) {
    if (/\.js$/i.test(manifestPath)) return manifestPath.replace(/\.js$/i, '.gs');
    return manifestPath;
  }

  function getMonacoActiveModel() {
    try {
      var pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
      if (pageWin.monaco && pageWin.monaco.editor && typeof pageWin.monaco.editor.getModels === 'function') {
        var models = pageWin.monaco.editor.getModels();
        if (models && models.length > 0) {
          return models[models.length - 1];
        }
      }
    } catch (e) {}
    return null;
  }

  async function setEditorContentSafely(contentText) {
    var model = getMonacoActiveModel();
    if (model && typeof model.setValue === 'function') {
      model.setValue(contentText);
      await sleep(250);
      if (model.getValue().length === contentText.length) {
        return true;
      }
    }

    // Fallback: fokus textarea Monaco dan tampal melalui DataTransfer/Clipboard
    var ta = document.querySelector('.monaco-editor textarea.inputarea, .monaco-editor textarea');
    if (!ta) {
      throw new Error('Medan editor Monaco tidak ditemui.');
    }
    ta.focus();
    await sleep(150);
    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', code: 'KeyA', ctrlKey: true, bubbles: true }));
    await sleep(120);

    var pasted = false;
    try {
      var dt = new DataTransfer();
      dt.setData('text/plain', contentText);
      var ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      ta.dispatchEvent(ev);
      pasted = true;
    } catch (clipErr) {}

    if (!pasted) {
      GM_setClipboard(contentText, 'text');
      document.execCommand('selectAll');
      document.execCommand('paste');
    }
    await sleep(300);
    return true;
  }

  function findElementByTextOrAria(selectors, regexList) {
    var candidates = [];
    selectors.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (el) {
        candidates.push(el);
      });
    });
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (el.offsetParent === null) continue;
      var txt = ((el.getAttribute('aria-label') || '') + ' ' + (el.textContent || '')).trim();
      for (var r = 0; r < regexList.length; r++) {
        if (regexList[r].test(txt)) return el;
      }
    }
    return null;
  }

  async function saveActiveGasFile() {
    var saveBtn = findElementByTextOrAria(
      ['button', '[role="button"]'],
      [/save project/i, /simpan projek/i, /^save$/i, /^simpan$/i]
    );
    if (saveBtn && !saveBtn.disabled && saveBtn.getAttribute('aria-disabled') !== 'true') {
      saveBtn.click();
    } else {
      var ta = document.querySelector('.monaco-editor textarea.inputarea, .monaco-editor textarea') || document.activeElement;
      if (ta) {
        ta.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, bubbles: true }));
      }
    }
    await sleep(1200);
    return true;
  }

  async function createNewFileInGasIde(gasFileName) {
    var isHtml = /\.html$/i.test(gasFileName);
    var baseName = gasFileName.replace(/\.(gs|html)$/i, '');

    var addBtn = await retryStep(function () {
      return findElementByTextOrAria(['button', '[role="button"]'], [/add a file/i, /tambah fail/i]);
    }, 3, 400);
    if (!addBtn) throw new Error('Butang "+" (Add a file) tidak ditemui.');
    addBtn.click();
    await sleep(350);

    var typeMenuItem = await retryStep(function () {
      return findElementByTextOrAria(
        ['[role="menuitem"]', 'button', 'li'],
        isHtml ? [/^html$/i] : [/^script$/i, /^skrip$/i]
      );
    }, 3, 400);
    if (!typeMenuItem) throw new Error('Pilihan jenis fail (' + (isHtml ? 'HTML' : 'Script') + ') tidak ditemui.');
    typeMenuItem.click();
    await sleep(350);

    var nameInput = await retryStep(function () {
      return document.querySelector('input[aria-label*="file" i]:not([type="hidden"]), [role="dialog"] input[type="text"], input.mat-mdc-input-element:focus');
    }, 3, 400);
    if (!nameInput) throw new Error('Medan nama fail baharu tidak ditemui.');

    nameInput.focus();
    nameInput.value = baseName;
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(150);
    nameInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
    await sleep(900);

    var sidebar = getSidebarFileElements();
    if (!sidebar[gasFileName]) {
      throw new Error('Fail baharu "' + gasFileName + '" belum muncul di senarai kiri.');
    }
    return sidebar[gasFileName];
  }

  async function openGasFile(gasFileName, allowCreate) {
    var sidebar = getSidebarFileElements();
    var targetEl = sidebar[gasFileName];
    if (!targetEl && allowCreate) {
      targetEl = await createNewFileInGasIde(gasFileName);
    }
    if (!targetEl) {
      throw new Error('Fail "' + gasFileName + '" tidak ditemui di bar sisi GAS IDE.');
    }
    targetEl.click();
    await sleep(600);
    return true;
  }

  async function runManageDeploymentRound(deploymentId, descriptionText) {
    var deployTopBtn = await retryStep(function () {
      return findElementByTextOrAria(['button', '[role="button"]'], [/^deploy$/i, /^gunakan$/i, /^laksana$/i]);
    }, 3, 400);
    if (!deployTopBtn) throw new Error('Butang "Deploy" di bar atas tidak ditemui.');
    deployTopBtn.click();
    await sleep(350);

    var manageItem = await retryStep(function () {
      return findElementByTextOrAria(['[role="menuitem"]', 'button', 'li'], [/manage deployments/i, /urus penggunaan/i, /urus deployment/i]);
    }, 3, 400);
    if (!manageItem) throw new Error('Menu "Manage deployments" tidak ditemui.');
    manageItem.click();
    await sleep(1000);

    // Cari deployment sasaran dalam dialog
    var dialog = document.querySelector('[role="dialog"]');
    if (!dialog) throw new Error('Dialog Manage deployments tidak terbuka.');

    if (deploymentId) {
      var depMatches = Array.prototype.slice.call(dialog.querySelectorAll('[role="listitem"], [role="option"], button, div'));
      var foundDepRow = depMatches.find(function (n) {
        return (n.textContent || '').indexOf(deploymentId) !== -1;
      });
      if (foundDepRow) {
        foundDepRow.click();
        await sleep(300);
      }
    }

    var editBtn = await retryStep(function () {
      return findElementByTextOrAria(['[role="dialog"] button', '[role="dialog"] [role="button"]'], [/edit/i, /sunting/i]);
    }, 3, 400);
    if (!editBtn) throw new Error('Butang Edit pada dialog deployment tidak ditemui.');
    editBtn.click();
    await sleep(500);

    var verSelect = await retryStep(function () {
      return findElementByTextOrAria(['[role="dialog"] [role="combobox"]', '[role="dialog"] [role="listbox"]', '[role="dialog"] select'], [/version/i, /versi/i, /@/i]);
    }, 3, 400);
    if (verSelect) {
      verSelect.click();
      await sleep(350);
      var newVerOpt = await retryStep(function () {
        return findElementByTextOrAria(['[role="option"]', 'mat-option', 'li'], [/new version/i, /versi baharu/i]);
      }, 3, 350);
      if (newVerOpt) {
        newVerOpt.click();
        await sleep(350);
      }
    }

    var descInput = dialog.querySelector('input[aria-label*="description" i], input[aria-label*="perihal" i], textarea');
    if (descInput) {
      descInput.focus();
      descInput.value = descriptionText;
      descInput.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(200);
    }

    var deploySubmitBtn = await retryStep(function () {
      return findElementByTextOrAria(['[role="dialog"] button'], [/^deploy$/i, /^laksana$/i]);
    }, 3, 400);
    if (!deploySubmitBtn) throw new Error('Butang pengesahan "Deploy" tidak ditemui.');
    deploySubmitBtn.click();
    await sleep(2200);

    var doneBtn = findElementByTextOrAria(['[role="dialog"] button'], [/^done$/i, /^selesai$/i, /^close$/i, /^tutup$/i]);
    if (doneBtn) {
      doneBtn.click();
      await sleep(400);
    }
    return true;
  }

  // ========================================
  // UI PANEL SHADOW DOM
  // ========================================
  function createPanelUI() {
    var host = document.createElement('div');
    host.id = SHADOW_HOST_ID;
    host.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:999999;font-family:Segoe UI,Arial,sans-serif;';
    document.body.appendChild(host);

    var shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<style>' +
      '*{box-sizing:border-box;font-family:"Segoe UI",Roboto,Arial,sans-serif;}' +
      '.wrap{width:380px;max-width:calc(100vw - 24px);background:#ffffff;border:1px solid #cbd5e1;border-radius:16px;box-shadow:0 20px 45px -12px rgba(15,23,42,0.28);overflow:hidden;color:#0f172a;}' +
      '.wrap.collapsed .body{display:none;}' +
      '.hdr{background:linear-gradient(135deg,#0f766e 0%,#1e3a8a 100%);color:#fff;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;}' +
      '.hdr-title{font-size:12.5px;font-weight:800;}' +
      '.hdr-sub{font-size:10px;opacity:0.88;}' +
      '.body{padding:12px 14px;max-height:76vh;overflow-y:auto;font-size:12px;space-y:10px;}' +
      '.row{margin-bottom:8px;}' +
      'label{display:block;font-size:10.5px;font-weight:700;color:#475569;margin-bottom:3px;}' +
      'input,select{width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:8px;font-size:11.5px;}' +
      '.btn{padding:7px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-size:11.5px;font-weight:700;cursor:pointer;}' +
      '.btn:hover:not(:disabled){background:#f1f5f9;}' +
      '.btn:disabled{opacity:0.55;cursor:not-allowed;}' +
      '.btn-primary{background:#1e3a8a;border-color:#1e3a8a;color:#fff;}' +
      '.btn-primary:hover:not(:disabled){background:#1e40af;}' +
      '.btn-teal{background:#0f766e;border-color:#0f766e;color:#fff;}' +
      '.btn-teal:hover:not(:disabled){background:#115e59;}' +
      '.btn-amber{background:#d97706;border-color:#d97706;color:#fff;}' +
      '.status{padding:8px 10px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:11px;margin:8px 0;line-height:1.45;}' +
      '.status.warn{background:#fffbeb;border-color:#fde68a;color:#92400e;}' +
      '.status.err{background:#fef2f2;border-color:#fecaca;color:#991b1b;}' +
      '.status.ok{background:#ecfdf5;border-color:#a7f3d0;color:#065f46;}' +
      '.list{max-height:150px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;padding:6px;background:#f8fafc;margin-bottom:8px;}' +
      '.fitem{display:flex;justify-content:space-between;font-size:10.5px;padding:2px 4px;border-bottom:1px solid #e2e8f0;}' +
      '.tag{font-weight:800;font-size:9.5px;padding:1px 5px;border-radius:4px;}' +
      '.t-new{background:#dbeafe;color:#1e40af;}.t-chg{background:#fef3c7;color:#92400e;}.t-ok{background:#dcfce7;color:#166534;}.t-loc{background:#f1f5f9;color:#475569;}' +
      '</style>' +
      '<div class="wrap" id="wrap">' +
        '<div class="hdr" id="hdrToggle">' +
          '<div><div class="hdr-title">nizom RPH — GAS Updater</div><div class="hdr-sub" id="hdrSub">Script: ' + SCRIPT_ID.slice(0, 14) + '...</div></div>' +
          '<span id="tglIcon" style="font-size:14px;font-weight:800;">&#9662;</span>' +
        '</div>' +
        '<div class="body">' +
          '<div class="row"><label>Repositori GitHub</label><input id="inpRepo" type="text" /></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;" class="row">' +
            '<div><label>Owner Relay ID</label><input id="inpRelayId" type="text" placeholder="AKfycb..." /></div>' +
            '<div><label>UI Deploy ID</label><input id="inpUiId" type="text" placeholder="AKfycb..." /></div>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;" class="row">' +
            '<button class="btn btn-primary" id="btnCheck">Semak Release &amp; Delta</button>' +
            '<label style="display:inline-flex;align-items:center;gap:4px;margin:0;font-size:10.5px;cursor:pointer;"><input type="checkbox" id="chkForceFull" style="width:auto;" /> Paksa Penuh</label>' +
          '</div>' +
          '<div id="statusBox" class="status">Sedia menyemak keluaran terkini dari GitHub Release.</div>' +
          '<div id="deltaList" class="list" style="display:none;"></div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<button class="btn btn-teal" id="btnSyncFiles" disabled>1. Sinkronisasi Fail</button>' +
            '<button class="btn btn-amber" id="btnDualDeploy" disabled>2. Dual Redeploy</button>' +
            '<button class="btn" id="btnResume" style="display:none;">Sambung Checkpoint</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var cfg = loadCfg();
    var $ = function (id) { return shadow.getElementById(id); };
    $('inpRepo').value = cfg.githubRepo;
    $('inpRelayId').value = cfg.ownerRelayDeploymentId;
    $('inpUiId').value = cfg.uiDeploymentId;

    var syncInputs = function () {
      cfg.githubRepo = $('inpRepo').value.trim() || DEFAULT_REPO;
      cfg.ownerRelayDeploymentId = $('inpRelayId').value.trim();
      cfg.uiDeploymentId = $('inpUiId').value.trim();
      saveCfg(cfg);
    };
    ['inpRepo', 'inpRelayId', 'inpUiId'].forEach(function (id) {
      $(id).addEventListener('change', syncInputs);
    });

    $('hdrToggle').addEventListener('click', function () {
      var w = $('wrap');
      w.classList.toggle('collapsed');
      $('tglIcon').textContent = w.classList.contains('collapsed') ? '\u25B4' : '\u25BE';
    });

    var currentManifest = null;
    var deltaPlan = [];
    var fetchedContents = {};

    function setStatus(kind, htmlMsg) {
      var box = $('statusBox');
      box.className = 'status' + (kind ? ' ' + kind : '');
      box.innerHTML = htmlMsg;
    }

    $('btnCheck').addEventListener('click', async function () {
      syncInputs();
      $('btnCheck').disabled = true;
      $('btnSyncFiles').disabled = true;
      $('btnDualDeploy').disabled = true;
      setStatus('', 'Memuat turun <code>release-manifest.json</code> dari GitHub...');
      try {
        var url = 'https://github.com/' + cfg.githubRepo + '/releases/latest/download/release-manifest.json';
        var rawManifest = await gmFetchText(url);
        currentManifest = JSON.parse(rawManifest);
        var savedHashes = loadSavedHashes();
        var sidebarMap = getSidebarFileElements();
        var forceFull = $('chkForceFull').checked;

        deltaPlan = [];
        fetchedContents = {};
        var counts = { BARU: 0, DIUBAH: 0, TIADA_PERUBAHAN: 0, TAMBAHAN_TEMPATAN: 0 };
        var manifestGasNames = {};

        (currentManifest.files || []).forEach(function (f) {
          var gasName = toGasIdeFileName(f.path);
          manifestGasNames[gasName] = true;
          if (/^appsscript(-ownerrelay|-uideployment)?\.json$/i.test(f.path)) {
            return; // Varian manifest dikendalikan pada langkah Dual Redeploy
          }
          var existsInIde = !!sidebarMap[gasName];
          var knownHash = savedHashes[gasName] || '';
          var status = 'TIADA_PERUBAHAN';
          if (!existsInIde) {
            status = 'BARU';
          } else if (forceFull || !knownHash || knownHash !== f.sha256) {
            status = 'DIUBAH';
          }
          counts[status]++;
          deltaPlan.push({
            path: f.path,
            gasName: gasName,
            sha256: f.sha256,
            rawUrl: f.rawUrl,
            status: status,
          });
        });

        Object.keys(sidebarMap).forEach(function (ideName) {
          if (ideName !== 'appsscript.json' && !manifestGasNames[ideName]) {
            counts.TAMBAHAN_TEMPATAN++;
            deltaPlan.push({ path: ideName, gasName: ideName, status: 'TAMBAHAN_TEMPATAN' });
          }
        });

        var listEl = $('deltaList');
        listEl.style.display = 'block';
        listEl.innerHTML = deltaPlan.map(function (item) {
          var cls = item.status === 'BARU' ? 't-new' : item.status === 'DIUBAH' ? 't-chg' : item.status === 'TIADA_PERUBAHAN' ? 't-ok' : 't-loc';
          return '<div class="fitem"><span>' + item.gasName + '</span><span class="tag ' + cls + '">' + item.status + '</span></div>';
        }).join('');

        var perluTulis = counts.BARU + counts.DIUBAH;
        setStatus(
          'ok',
          '<strong>Release v' + currentManifest.version + '</strong> ditemui.<br/>' +
          'Baru: <strong>' + counts.BARU + '</strong> · Diubah: <strong>' + counts.DIUBAH + '</strong> · Kekal: <strong>' + counts.TIADA_PERUBAHAN + '</strong>' +
          (counts.TAMBAHAN_TEMPATAN ? ' · Tambahan tempatan: ' + counts.TAMBAHAN_TEMPATAN : '')
        );
        $('btnSyncFiles').disabled = perluTulis === 0;
        $('btnDualDeploy').disabled = false;
      } catch (err) {
        setStatus('err', 'Gagal menyemak release: ' + err.message);
      } finally {
        $('btnCheck').disabled = false;
      }
    });

    async function runFileSync(startIdx) {
      if (!currentManifest) return;
      var targets = deltaPlan.filter(function (x) { return x.status === 'BARU' || x.status === 'DIUBAH'; });
      var savedHashes = loadSavedHashes();
      $('btnSyncFiles').disabled = true;
      $('btnResume').style.display = 'none';

      try {
        for (var i = startIdx || 0; i < targets.length; i++) {
          var item = targets[i];
          setStatus('', 'Memproses (' + (i + 1) + '/' + targets.length + '): <strong>' + item.gasName + '</strong>...');
          var text = fetchedContents[item.path] || (await gmFetchText(item.rawUrl));
          var computed = await sha256Hex(text);
          if (item.sha256 && computed !== item.sha256) {
            throw new Error('Semakan SHA-256 gagal bagi fail ' + item.path);
          }
          fetchedContents[item.path] = text;

          await openGasFile(item.gasName, item.status === 'BARU');
          await setEditorContentSafely(text);
          await saveActiveGasFile();

          savedHashes[item.gasName] = computed;
          saveHashes(savedHashes);
          GM_setValue(STORAGE_CHECKPOINT_KEY, JSON.stringify({ index: i + 1, version: currentManifest.version }));
        }
        GM_setValue(STORAGE_CHECKPOINT_KEY, '');
        setStatus('ok', 'Semua ' + targets.length + ' fail berjaya disegerakkan! Seterusnya klik <strong>2. Dual Redeploy</strong>.');
        $('btnDualDeploy').disabled = false;
      } catch (err) {
        var cpRaw = GM_getValue(STORAGE_CHECKPOINT_KEY, '');
        var idxCur = cpRaw ? (JSON.parse(cpRaw).index || 0) : 0;
        var failedItem = targets[idxCur];
        if (failedItem && fetchedContents[failedItem.path]) {
          GM_setClipboard(fetchedContents[failedItem.path], 'text');
        }
        setStatus(
          'warn',
          '<strong>Mod Assisted Fallback:</strong> Terhenti pada <code>' + (failedItem ? failedItem.gasName : '-') + '</code> (' + err.message + '). Kod fail disalin ke papan keratan. Selesaikan fail ini secara manual lalu klik <strong>Sambung Checkpoint</strong>.'
        );
        $('btnResume').style.display = 'inline-block';
      } finally {
        $('btnSyncFiles').disabled = false;
      }
    }

    $('btnSyncFiles').addEventListener('click', function () { runFileSync(0); });
    $('btnResume').addEventListener('click', function () {
      var cpRaw = GM_getValue(STORAGE_CHECKPOINT_KEY, '');
      var idx = cpRaw ? (JSON.parse(cpRaw).index || 0) : 0;
      runFileSync(idx);
    });

    $('btnDualDeploy').addEventListener('click', async function () {
      syncInputs();
      if (!currentManifest) {
        setStatus('warn', 'Sila klik "Semak Release & Delta" terlebih dahulu.');
        return;
      }
      var sidebarMap = getSidebarFileElements();
      if (!sidebarMap['appsscript.json']) {
        setStatus(
          'warn',
          '<strong>appsscript.json tidak kelihatan!</strong> Sila buka <em>Project Settings</em> (ikon gear) di GAS IDE dan tandakan <strong>Show "appsscript.json" manifest file in editor</strong>, kemudian klik semula.'
        );
        return;
      }

      var findManifestUrl = function (name) {
        var hit = (currentManifest.files || []).find(function (f) { return f.path === name; });
        return hit ? hit.rawUrl : '';
      };

      $('btnDualDeploy').disabled = true;
      try {
        var relayUrl = findManifestUrl('appsscript-ownerrelay.json');
        var uiUrl = findManifestUrl('appsscript-uideployment.json');
        if (!relayUrl || !uiUrl) throw new Error('Manifest varian appsscript tidak ditemui dalam release-manifest.json.');

        setStatus('', 'Pusingan 1/2: Menulis manifest Owner Relay & menjalankan Deploy...');
        var relayJson = await gmFetchText(relayUrl);
        await openGasFile('appsscript.json', false);
        await setEditorContentSafely(relayJson);
        await saveActiveGasFile();
        await runManageDeploymentRound(cfg.ownerRelayDeploymentId, 'Owner Relay v' + currentManifest.version);

        setStatus('', 'Pusingan 2/2: Menulis manifest UI Web App & menjalankan Deploy...');
        var uiJson = await gmFetchText(uiUrl);
        await openGasFile('appsscript.json', false);
        await setEditorContentSafely(uiJson);
        await saveActiveGasFile();
        await runManageDeploymentRound(cfg.uiDeploymentId, 'UI Web App v' + currentManifest.version);

        setStatus(
          'ok',
          '<strong>Dual Redeployment v' + currentManifest.version + ' selesai!</strong><br/>Sila buka modul <strong>Urusnizom &rarr; Diagnostik Sistem</strong> dan klik <strong>Pasca Redeploy Penuh</strong>.'
        );
      } catch (err) {
        setStatus(
          'warn',
          '<strong>Assisted Fallback (Deployment):</strong> ' + err.message + '. Sila sahkan kemas kini deployment secara manual melalui menu <em>Deploy &rarr; Manage deployments</em>.'
        );
      } finally {
        $('btnDualDeploy').disabled = false;
      }
    });
  }

  createPanelUI();
})();
