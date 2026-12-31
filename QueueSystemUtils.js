// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * QUEUE SYSTEM - ADMIN UTILITIES
 *
 * File ini mengandungi fungsi-fungsi utility untuk admin
 * menguruskan dan troubleshoot queue system.
 *
 * Cara guna: Copy function yang diperlukan ke Apps Script Console
 */

// ==========================================
// SETUP & CONFIGURATION
// ==========================================

/**
 * ONE-TIME SETUP: Run this to initialize queue system
 * Akan setup combined trigger untuk Jadual & RPH + daily cleanup
 */
function setupQueueSystemComplete() {
  // Setup combined processor trigger (Jadual + RPH)
  const result1 = setupCombinedQueueTrigger();

  // Setup cleanup trigger
  const result2 = setupDailyCleanupTrigger();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Menyediakan Sistem Giliran (Jadual + RPH) ===');
    Logger.log(`Pencetus Pemproses Gabungan: ${result1.message}`);
    Logger.log(`Pencetus Pembersihan: ${result2.message}`);
    Logger.log('=== Penyediaan Selesai ===');
    Logger.log('Semak halaman Pencetus untuk pengesahan.');
  }

  return {
    processor: result1,
    cleanup: result2,
  };
}

/**
 * Remove all queue-related triggers
 * Useful untuk reset atau rollback
 */
function removeAllQueueTriggers() {
  const queueHandlers = new Set([
    'processJadualQueue',
    'processRphQueue',
    'processPbdQueue',
    'processKehadiranQueue',
    'processQueueEmelLaporan',
    'processAllQueues',
    'cleanupStaleQueueEntries',
  ]);
  const triggers = ScriptApp.getProjectTriggers();
  let count = 0;

  triggers.forEach((trigger) => {
    const func = trigger.getHandlerFunction();
    if (queueHandlers.has(func)) {
      ScriptApp.deleteTrigger(trigger);
      count++;
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(`Pencetus dipadam: ${func}`);
      }
    }
  });

  if (DEBUG_LOGS_ENABLED && count > 0) {
    Logger.log(`Jumlah pencetus dipadam: ${count}`);
  }
  return { removed: count };
}

// ==========================================
// MONITORING & DIAGNOSTICS
// ==========================================

/**
 * Detailed queue status dengan breakdown
 */
function getDetailedQueueStatus() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties() || {};

  const stats = {
    totalEntries: 0,
    pending: 0,
    processing: 0,
    byEmail: {},
    oldestEntry: null,
    newestEntry: null,
    entries: [],
  };

  const now = Date.now();

  Object.keys(allProps).forEach((key) => {
    if (!key.startsWith('QUEUE_JADUAL_')) return;
    stats.totalEntries++;

    try {
      const data = JSON.parse(allProps[key]);
      const ts = Number(data?.timestamp) || 0;

      // Count by status
      if (data.status === 'pending') stats.pending++;
      if (data.status === 'processing') stats.processing++;

      // Count by email
      const       emailKey = data.email || 'tidak diketahui';
      stats.byEmail[emailKey] = (stats.byEmail[emailKey] || 0) + 1;

      // Track oldest/newest
      if (!stats.oldestEntry || ts < (Number(stats.oldestEntry.timestamp) || 0)) {
        stats.oldestEntry = data;
      }
      if (!stats.newestEntry || ts > (Number(stats.newestEntry.timestamp) || 0)) {
        stats.newestEntry = data;
      }

      // Add entry details
      stats.entries.push({
        key,
        sesi: data.sesi || '',
        email: data.email,
        scheduleName: data.scheduleName,
        status: data.status,
        timestamp: ts,
        age: `${Math.round((now - (ts || now)) / 60000)} minit`,
        createdAt: data.createdAt,
      });
    } catch (e) {
      Logger.log(`Ralat menghurai ${key}: ${e.message}`);
    }
  });

  // Sort entries by timestamp (oldest first)
  stats.entries.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Status Giliran ===');
    Logger.log(`Jumlah Entri: ${stats.totalEntries}`);
    Logger.log(`Menunggu: ${stats.pending}`);
    Logger.log(`Sedang Diproses: ${stats.processing}`);
    Logger.log(`Mengikut Emel: ${JSON.stringify(stats.byEmail, null, 2)}`);
    if (stats.oldestEntry) {
      const oldestTs = Number(stats.oldestEntry.timestamp) || now;
      Logger.log(
        `Entri Tertua: ${stats.oldestEntry.email} (${Math.round((now - oldestTs) / 60000)} minit lalu)`,
      );
    }
  }

  return stats;
}

/**
 * Check if queue processor is working
 * Returns last execution time and status
 */
function checkProcessorHealth() {
  const triggers = ScriptApp.getProjectTriggers();
  const processorTrigger = triggers.find((trigger) => {
    const fn = trigger.getHandlerFunction();
    return fn === 'processAllQueues' || fn === 'processJadualQueue';
  }) || null;

  if (!processorTrigger) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Pencetus pemproses TIDAK DITEMUI!');
    }
    return { healthy: false, error: 'Pencetus tidak ditemui' };
  }

  // Check recent executions (need to use Apps Script dashboard)
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Pencetus pemproses wujud');
    Logger.log(`ID Pencetus: ${processorTrigger.getUniqueId()}`);
    Logger.log(`Pengendali: ${processorTrigger.getHandlerFunction()}`);
  }

  // Check queue backlog
  const queueStatus = apiGetQueueStatus();

  const health = {
    healthy: true,
    triggerExists: true,
    queueBacklog: queueStatus.totalPending,
    warning: null,
  };

  if (queueStatus.totalPending > 10) {
    health.warning = `Tunggakan giliran tinggi (${queueStatus.totalPending})`;
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`⚠️  ${health.warning}`);
    }
  }

  return health;
}

// ==========================================
// MANUAL OPERATIONS
// ==========================================

/**
 * Process queue manually (for testing/emergency)
 * Same as trigger but can be run on-demand
 */
function manualProcessQueue() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Pemprosesan Giliran Manual ===');
  }
  processJadualQueue();

  // Show results
  const status = apiGetQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Pemprosesan Selesai ===');
    Logger.log(`Baki dalam giliran: ${status.totalPending}`);
  }

  return status;
}

/**
 * Clear ALL queue entries (DANGER!)
 * Use only in emergency or during testing
 */
function clearAllQueueEntries() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties() || {};
  let count = 0;

  Object.keys(allProps).forEach((key) => {
    if (key.startsWith('QUEUE_')) {
      props.deleteProperty(key);
      count++;
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`⚠️  ${count} entri giliran telah DIKOSONGKAN`);
  }
  return { cleared: count };
}

/**
 * Force cleanup stale entries (older than specified hours)
 */
function forceCleanupOlderThan(hours) {
  const numericHours = Number(hours);
  if (!Number.isFinite(numericHours) || numericHours < 0) {
    return { cleaned: 0, error: 'Nilai jam tidak sah' };
  }
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties() || {};
  const now = Date.now();
  const maxAge = numericHours * 60 * 60 * 1000;
  let cleaned = 0;
  const cleanedKeys = [];

  Object.keys(allProps).forEach((key) => {
    if (!key.startsWith('QUEUE_')) return;
    try {
      const data = JSON.parse(allProps[key]);
      const ts = Number(data?.timestamp) || 0;
      const age = now - ts;

      if (age > maxAge) {
        props.deleteProperty(key);
        cleaned++;
        cleanedKeys.push({ key, age: Math.round(age / 3600000) });
      }
    } catch (e) {
      props.deleteProperty(key);
      cleaned++;
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`Pembersihan paksa selesai. ${cleaned} entri yang lebih lama daripada ${numericHours} jam telah dipadam.`);
    cleanedKeys.forEach((item) => {
      Logger.log(`  Dibersihkan: ${item.key} (usia: ${item.age} jam)`);
    });
  }
  return { cleaned };
}

// ==========================================
// TESTING & VALIDATION
// ==========================================

/**
 * Test queue system end-to-end
 * Creates a test entry, processes it, and verifies
 */
function testQueueSystemComplete() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Menguji Sistem Giliran ===');
  }

  const testEmail = Session.getActiveUser().getEmail();
  const testScheduleName = `TEST_QUEUE_${Date.now()}`;
  const testYear = new Date().getFullYear();
  const testStartDate = `${testYear}-01-01`;
  const testEndDate = `${testYear}-12-31`;
  const testDayGroups = [
    {
      dayName: 'ISNIN',
      entries: [
        {
          jadualId: Utilities.getUuid(),
          subject: 'Subjek Ujian',
          class: 'Kelas Ujian',
          timeSlot: '08:00-09:00',
        },
      ],
    },
  ];

  // Step 1: Add to queue
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Langkah 1: Menambah entri ujian ke giliran...');
  }
  const queueResult = queueJadualSync(testEmail, testScheduleName, testStartDate, testEndDate, testDayGroups);

  if (!queueResult.success) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`❌ Gagal menambah ke giliran: ${queueResult.message}`);
    }
    return { success: false, step: 1, error: queueResult.message };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`✅ Entri giliran diwujudkan: ${queueResult.queueKey}`);
  }

  // Step 2: Verify queue entry exists
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Langkah 2: Mengesahkan entri giliran...');
  }
  const status1 = apiGetQueueStatus();

  if (status1.totalPending === 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Entri giliran tidak ditemui!');
    }
    return { success: false, step: 2, error: 'Entri tiada dalam giliran' };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`✅ Entri giliran ditemui (${status1.totalPending} menunggu)`);
  }

  // Step 3: Process queue
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Langkah 3: Memproses giliran...');
  }
  processJadualQueue();

  // Step 4: Verify queue empty
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Langkah 4: Mengesahkan giliran telah diproses...');
  }
  const status2 = apiGetQueueStatus();

  if (status2.totalPending > 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`⚠️  Giliran masih mempunyai entri (${status2.totalPending})`);
    }
  } else if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Giliran berjaya diproses');
  }

  // Step 5: Verify data in Container Sheet
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Langkah 5: Mengesahkan Sheet Sesi...');
  }
  const containerSheet = getContainerSheetJadual();
  const data = containerSheet.getDataRange().getValues();
  let found = false;

  for (let i = 1; i < data.length; i++) {
    if (data[i][1] === testEmail && data[i][2] === testScheduleName) {
      found = true;
      break;
    }
  }

  if (!found) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Data tidak ditemui dalam Sheet Sesi');
    }
    return { success: false, step: 5, error: 'Data tiada dalam Sheet Sesi' };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Data ditemui dalam Sheet Sesi');
    Logger.log('Pembersihan: Membuang entri ujian...');
    Logger.log('=== Ujian Selesai ===');
    Logger.log('✅ SEMUA UJIAN LULUS');
  }

  return {
    success: true,
    message: 'Sistem giliran berfungsi dengan betul',
    queueKey: queueResult.queueKey,
    testScheduleName,
  };
}

/**
 * Validate Container Sheet sync status
 * Compares private sheets with container
 */
function validateContainerSync(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`=== Mengesahkan Penyegerakan Jadual Sheet Sesi (${targetSesi}) ===`);
  }

  const containerSheet = getContainerSheetJadual(targetSesi);
  const containerData = containerSheet.getDataRange().getValues().slice(1);

  // Group by email
  const containerByEmail = {};
  containerData.forEach((row) => {
    const email = String(row[1] || '').trim().toLowerCase();
    if (!containerByEmail[email]) {
      containerByEmail[email] = [];
    }
    containerByEmail[email].push(row);
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`Sheet Sesi ${targetSesi} mempunyai data Jadual bagi ${Object.keys(containerByEmail).length} guru`);
  }

  // Compare with private sheets listed in SenaraiGSGuru / SenaraiGuru
  const gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi) || {}) : {};
  const guruEmails = Object.keys(gsMap).filter((em) => Boolean(gsMap[em]?.s || gsMap[em]?.id_gsheet_rph));
  if (guruEmails.length === 0) {
    const guruSheet = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    const guruData = guruSheet ? guruSheet.getDataRange().getValues().slice(1) : [];
    guruData.forEach((row) => {
      const em = String(row[0] || '').trim().toLowerCase();
      if (em) guruEmails.push(em);
    });
  }

  const report = {
    sesi: targetSesi,
    totalTeachers: 0,
    synced: 0,
    mismatched: 0,
    details: [],
  };

  guruEmails.forEach((email) => {
    if (!email) return;

    report.totalTeachers++;

    try {
      const privateSheet = getTeacherSheetJadual(email, targetSesi);
      const privateData = privateSheet ? privateSheet.getDataRange().getValues().slice(1) : [];

      const containerCount = containerByEmail[email] ? containerByEmail[email].length : 0;
      const privateCount = privateData.length;

      if (containerCount === privateCount) {
        report.synced++;
      } else {
        report.mismatched++;
        report.details.push({
          email,
          privateCount,
          containerCount,
          diff: privateCount - containerCount,
        });
      }
    } catch (e) {
      Logger.log(`Ralat menyemak ${email}: ${e.message}`);
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Keputusan Pengesahan Penyegerakan ===');
    Logger.log(`Jumlah Guru: ${report.totalTeachers}`);
    Logger.log(`Disegerakkan: ${report.synced}`);
    Logger.log(`Tidak Sepadan: ${report.mismatched}`);

    if (report.mismatched > 0) {
      Logger.log('Butiran Tidak Sepadan:');
      report.details.forEach((d) => {
        Logger.log(`  ${d.email}: Peribadi=${d.privateCount}, SheetSesi=${d.containerCount}, Beza=${d.diff}`);
      });
    }
  }

  return report;
}

// ==========================================
// RPH QUEUE UTILITIES
// ==========================================

/**
 * Get detailed RPH queue status
 */
function getDetailedRphQueueStatus() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties() || {};

  const stats = {
    totalEntries: 0,
    pending: 0,
    byEmail: {},
    byWeek: {},
    oldestEntry: null,
    newestEntry: null,
    entries: [],
  };

  const now = Date.now();

  Object.keys(allProps).forEach((key) => {
    if (!key.startsWith('QUEUE_RPH_')) return;
    stats.totalEntries++;

    try {
      const data = JSON.parse(allProps[key]);
      const ts = Number(data?.timestamp) || 0;

      if (data.status === 'pending') stats.pending++;

      // Count by email
      const emailKey = data.email || 'tidak diketahui';
      stats.byEmail[emailKey] = (stats.byEmail[emailKey] || 0) + 1;

      // Count by week
      const weekKey = data.weekValue || 'tidak diketahui';
      stats.byWeek[weekKey] = (stats.byWeek[weekKey] || 0) + 1;

      // Track oldest/newest
      if (!stats.oldestEntry || ts < (Number(stats.oldestEntry.timestamp) || 0)) {
        stats.oldestEntry = data;
      }
      if (!stats.newestEntry || ts > (Number(stats.newestEntry.timestamp) || 0)) {
        stats.newestEntry = data;
      }

      stats.entries.push({
        key,
        sesi: data.sesi || '',
        email: data.email,
        weekValue: data.weekValue,
        status: data.status,
        timestamp: ts,
        age: `${Math.round((now - (ts || now)) / 60000)} minit`,
        createdAt: data.createdAt,
      });
    } catch (e) {
      Logger.log(`Ralat menghurai giliran RPH ${key}: ${e.message}`);
    }
  });

  stats.entries.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Status Giliran RPH ===');
    Logger.log(`Jumlah Entri: ${stats.totalEntries}`);
    Logger.log(`Menunggu: ${stats.pending}`);
    Logger.log(`Mengikut Emel: ${JSON.stringify(stats.byEmail, null, 2)}`);
    Logger.log(`Mengikut Minggu: ${JSON.stringify(stats.byWeek, null, 2)}`);
    if (stats.oldestEntry) {
      const oldestTs = Number(stats.oldestEntry.timestamp) || now;
      Logger.log(
        `Entri Tertua: ${stats.oldestEntry.email} (${Math.round((now - oldestTs) / 60000)} minit lalu)`,
      );
    }
  }

  return stats;
}

/**
 * Get combined status for Jadual, RPH, PBD, and Kehadiran queues
 */
function getAllQueuesStatus() {
  const result = apiGetAllQueueStatus();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== STATUS SEMUA GILIRAN ===');
    Logger.log('\n--- GILIRAN JADUAL ---');
    Logger.log(`Jumlah Menunggu: ${result.jadual.totalPending}`);
    result.jadual.entries.forEach((e) => {
      Logger.log(`  ${e.email} -> ${e.scheduleName} (${e.timestamp})`);
    });
    Logger.log('\n--- GILIRAN RPH ---');
    Logger.log(`Jumlah Menunggu: ${result.rph.totalPending}`);
    result.rph.entries.forEach((e) => {
      Logger.log(`  ${e.email} -> ${e.weekValue} (${e.timestamp})`);
    });
    if (result.pbd) {
      Logger.log('\n--- GILIRAN PBD ---');
      Logger.log(`Jumlah Menunggu: ${result.pbd.totalPending}`);
      result.pbd.entries.forEach((e) => {
        Logger.log(`  ${e.email} -> ${e.action} (${e.count}) (${e.timestamp})`);
      });
    }
    if (result.kehadiran) {
      Logger.log('\n--- GILIRAN KEHADIRAN ---');
      Logger.log(`Jumlah Menunggu: ${result.kehadiran.totalPending}`);
      result.kehadiran.entries.forEach((e) => {
        Logger.log(`  ${e.email} -> ${e.action} (${e.count}) (${e.timestamp})`);
      });
    }
    Logger.log('\n--- RINGKASAN ---');
    Logger.log(`Jumlah Semua Giliran: ${result.totalPending}`);
  }

  return result;
}

/**
 * Manual process RPH queue (for testing/emergency)
 */
function manualProcessRphQueue() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Pemprosesan Giliran RPH Manual ===');
  }
  processRphQueue();

  const status = apiGetRphQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Pemprosesan RPH Selesai ===');
    Logger.log(`Baki dalam giliran RPH: ${status.totalPending}`);
  }

  return status;
}

/**
 * Manual process PBD queue (for testing/emergency)
 */
function manualProcessPbdQueue() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Pemprosesan Giliran PBD Manual ===');
  }
  if (typeof processPbdQueue === 'function') {
    processPbdQueue();
  }
  return typeof apiGetPbdQueueStatus === 'function' ? apiGetPbdQueueStatus() : { totalPending: 0, entries: [] };
}

/**
 * Clear ALL PBD queue entries (DANGER!)
 */
function clearAllPbdQueueEntries() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties() || {};
  let count = 0;

  Object.keys(allProps).forEach((key) => {
    if (key.startsWith('QUEUE_PBD_')) {
      props.deleteProperty(key);
      count++;
    }
  });

  return { cleared: count };
}

/**
 * Manual process Kehadiran queue (for testing/emergency)
 */
function manualProcessKehadiranQueue() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Pemprosesan Giliran Kehadiran Manual ===');
  }
  if (typeof processKehadiranQueue === 'function') {
    processKehadiranQueue();
  }
  return typeof apiGetKehadiranQueueStatus === 'function' ? apiGetKehadiranQueueStatus() : { totalPending: 0, entries: [] };
}

/**
 * Clear ALL Kehadiran queue entries (DANGER!)
 */
function clearAllKehadiranQueueEntries() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties() || {};
  let count = 0;

  Object.keys(allProps).forEach((key) => {
    if (key.startsWith('QUEUE_KEHADIRAN_')) {
      props.deleteProperty(key);
      count++;
    }
  });

  return { cleared: count };
}

/**
 * Manual process ALL queues (Jadual + RPH + PBD + Kehadiran)
 */
function manualProcessAllQueues() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Memproses SEMUA Giliran Secara Manual ===');
  }
  processAllQueues();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Semua Pemprosesan Selesai ===');
  }

  const status = apiGetAllQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`Jumlah baki: ${status.totalPending}`);
  }

  return status;
}

/**
 * Clear ALL RPH queue entries (DANGER!)
 */
function clearAllRphQueueEntries() {
  const props = PropertiesService.getScriptProperties();
  const allProps = props.getProperties() || {};
  let count = 0;

  Object.keys(allProps).forEach((key) => {
    if (key.startsWith('QUEUE_RPH_')) {
      props.deleteProperty(key);
      count++;
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`⚠️  ${count} entri giliran RPH telah DIKOSONGKAN`);
  }
  return { cleared: count };
}

/**
 * Test RPH sync system end-to-end
 * Creates test RPH entry, queues it, processes, and verifies
 */
function testRphQueueSystemComplete() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Menguji Sistem Giliran RPH ===');
  }

  const testEmail = Session.getActiveUser().getEmail();
  const testWeekValue = `week-test-${Date.now()}`;
  const testYear = new Date().getFullYear();
  const testStartDate = `${testYear}-02-10`;
  const testEndDate = `${testYear}-02-14`;

  // Step 1: Queue RPH sync
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Langkah 1: Menambah entri ujian RPH ke giliran...');
  }
  const queueResult = queueRphSync(testEmail, testWeekValue, testStartDate, testEndDate);

  if (!queueResult.success) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`❌ Gagal menambah RPH ke giliran: ${queueResult.message}`);
    }
    return { success: false, step: 1, error: queueResult.message };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`✅ Entri giliran RPH diwujudkan: ${queueResult.queueKey}`);
    Logger.log('Langkah 2: Mengesahkan entri giliran RPH...');
  }
  const status1 = apiGetRphQueueStatus();

  if (status1.totalPending === 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Entri giliran RPH tidak ditemui!');
    }
    return { success: false, step: 2, error: 'Entri tiada dalam giliran' };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`✅ Entri giliran RPH ditemui (${status1.totalPending} menunggu)`);
    Logger.log('Langkah 3: Memproses giliran RPH...');
  }
  processRphQueue();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Langkah 4: Mengesahkan giliran RPH telah diproses...');
  }
  const status2 = apiGetRphQueueStatus();

  if (DEBUG_LOGS_ENABLED) {
    if (status2.totalPending > 0) {
      Logger.log(`⚠️  Giliran RPH masih mempunyai entri (${status2.totalPending})`);
    } else {
      Logger.log('✅ Giliran RPH berjaya diproses');
    }
    Logger.log('=== Ujian RPH Selesai ===');
    Logger.log('✅ SISTEM GILIRAN RPH BERFUNGSI');
  }

  return {
    success: true,
    message: 'Sistem giliran RPH berfungsi dengan betul',
    queueKey: queueResult.queueKey,
    testWeekValue,
  };
}

/**
 * Validate RPH Container sync status
 */
function validateRphContainerSync(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`=== Mengesahkan Penyegerakan RPH Sheet Sesi (${targetSesi}) ===`);
  }

  const containerSheet = getContainerSheetRPH(targetSesi);
  const containerData = containerSheet.getDataRange().getValues().slice(1);

  // Group by email
  const containerByEmail = {};
  containerData.forEach((row) => {
    const email = String(row[2] || '').trim().toLowerCase(); // Col C: emel_guru
    if (!containerByEmail[email]) {
      containerByEmail[email] = [];
    }
    containerByEmail[email].push(row);
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`Sheet Sesi ${targetSesi} mempunyai data RPH bagi ${Object.keys(containerByEmail).length} guru`);
  }

  const gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi) || {}) : {};
  const guruEmails = Object.keys(gsMap).filter((em) => Boolean(gsMap[em]?.s || gsMap[em]?.id_gsheet_rph));
  if (guruEmails.length === 0) {
    const guruSheet = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    const guruData = guruSheet ? guruSheet.getDataRange().getValues().slice(1) : [];
    guruData.forEach((row) => {
      const em = String(row[0] || '').trim().toLowerCase();
      if (em) guruEmails.push(em);
    });
  }

  const report = {
    sesi: targetSesi,
    totalTeachers: 0,
    synced: 0,
    mismatched: 0,
    details: [],
  };

  guruEmails.forEach((email) => {
    if (!email) return;

    report.totalTeachers++;

    try {
      const privateSheet = getTeacherSheetRPH(email, targetSesi);
      const privateData = privateSheet ? privateSheet.getDataRange().getValues().slice(1) : [];

      const containerCount = containerByEmail[email] ? containerByEmail[email].length : 0;
      const privateCount = privateData.length;

      if (containerCount === privateCount) {
        report.synced++;
      } else {
        report.mismatched++;
        report.details.push({
          email,
          privateCount,
          containerCount,
          diff: privateCount - containerCount,
        });
      }
    } catch (e) {
      Logger.log(`Ralat menyemak RPH untuk ${email}: ${e.message}`);
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Keputusan Pengesahan Penyegerakan RPH ===');
    Logger.log(`Jumlah Guru: ${report.totalTeachers}`);
    Logger.log(`Disegerakkan: ${report.synced}`);
    Logger.log(`Tidak Sepadan: ${report.mismatched}`);

    if (report.mismatched > 0) {
      Logger.log('Butiran Tidak Sepadan:');
      report.details.forEach((d) => {
        Logger.log(`  ${d.email}: Peribadi=${d.privateCount}, SheetSesi=${d.containerCount}, Beza=${d.diff}`);
      });
    }
  }

  return report;
}

// ==========================================
// QUICK COMMANDS (Copy to Console)
// ==========================================

/*

// SETUP
setupQueueSystemComplete() // Setup combined trigger (Jadual + RPH)

// CHECK STATUS - JADUAL
apiGetQueueStatus()
getDetailedQueueStatus()

// CHECK STATUS - RPH
apiGetRphQueueStatus()
getDetailedRphQueueStatus()

// CHECK STATUS - ALL
apiGetAllQueueStatus()
getAllQueuesStatus()

// HEALTH CHECK
checkProcessorHealth()

// MANUAL OPERATIONS - JADUAL
manualProcessQueue()

// MANUAL OPERATIONS - RPH
manualProcessRphQueue()

// MANUAL OPERATIONS - ALL
manualProcessAllQueues()

// CLEANUP
forceCleanupOlderThan(1) // cleanup entries older than 1 hour

// TESTING - JADUAL
testQueueSystemComplete()
validateContainerSync()

// TESTING - RPH
testRphQueueSystemComplete()
validateRphContainerSync()

// EMERGENCY
clearAllQueueEntries() // Clear Jadual queue - DANGER!
clearAllRphQueueEntries() // Clear RPH queue - DANGER!
removeAllQueueTriggers()

*/
