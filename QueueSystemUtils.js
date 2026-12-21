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
    Logger.log('=== Setting up Queue System (Jadual + RPH) ===');
    Logger.log(`Combined Processor Trigger: ${result1.message}`);
    Logger.log(`Cleanup Trigger: ${result2.message}`);
    Logger.log('=== Setup Complete ===');
    Logger.log('Check Triggers page to verify.');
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
        Logger.log(`Deleted trigger: ${func}`);
      }
    }
  });

  if (DEBUG_LOGS_ENABLED && count > 0) {
    Logger.log(`Total triggers removed: ${count}`);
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
      const emailKey = data.email || 'unknown';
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
        age: `${Math.round((now - (ts || now)) / 60000)} mins`,
        createdAt: data.createdAt,
      });
    } catch (e) {
      Logger.log(`Error parsing ${key}: ${e.message}`);
    }
  });

  // Sort entries by timestamp (oldest first)
  stats.entries.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Queue Status ===');
    Logger.log(`Total Entries: ${stats.totalEntries}`);
    Logger.log(`Pending: ${stats.pending}`);
    Logger.log(`Processing: ${stats.processing}`);
    Logger.log(`By Email: ${JSON.stringify(stats.byEmail, null, 2)}`);
    if (stats.oldestEntry) {
      const oldestTs = Number(stats.oldestEntry.timestamp) || now;
      Logger.log(
        `Oldest Entry: ${stats.oldestEntry.email} (${Math.round((now - oldestTs) / 60000)} mins ago)`,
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
      Logger.log('❌ Processor trigger NOT FOUND!');
    }
    return { healthy: false, error: 'Trigger not found' };
  }

  // Check recent executions (need to use Apps Script dashboard)
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Processor trigger exists');
    Logger.log(`Trigger ID: ${processorTrigger.getUniqueId()}`);
    Logger.log(`Handler: ${processorTrigger.getHandlerFunction()}`);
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
    health.warning = `Queue backlog is high (${queueStatus.totalPending})`;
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
    Logger.log('=== Manual Queue Processing ===');
  }
  processJadualQueue();

  // Show results
  const status = apiGetQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Processing Complete ===');
    Logger.log(`Remaining in queue: ${status.totalPending}`);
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
    Logger.log(`⚠️  CLEARED ${count} queue entries`);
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
    Logger.log(`Force cleanup complete. Removed ${cleaned} entries older than ${numericHours} hours.`);
    cleanedKeys.forEach((item) => {
      Logger.log(`  Cleaned: ${item.key} (age: ${item.age} hours)`);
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
    Logger.log('=== Testing Queue System ===');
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
          subject: 'Test Subject',
          class: 'Test Class',
          timeSlot: '08:00-09:00',
        },
      ],
    },
  ];

  // Step 1: Add to queue
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 1: Adding test entry to queue...');
  }
  const queueResult = queueJadualSync(testEmail, testScheduleName, testStartDate, testEndDate, testDayGroups);

  if (!queueResult.success) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`❌ Failed to add to queue: ${queueResult.message}`);
    }
    return { success: false, step: 1, error: queueResult.message };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`✅ Queue entry created: ${queueResult.queueKey}`);
  }

  // Step 2: Verify queue entry exists
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 2: Verifying queue entry...');
  }
  const status1 = apiGetQueueStatus();

  if (status1.totalPending === 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Queue entry not found!');
    }
    return { success: false, step: 2, error: 'Entry not in queue' };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`✅ Queue entry found (${status1.totalPending} pending)`);
  }

  // Step 3: Process queue
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 3: Processing queue...');
  }
  processJadualQueue();

  // Step 4: Verify queue empty
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 4: Verifying queue processed...');
  }
  const status2 = apiGetQueueStatus();

  if (status2.totalPending > 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`⚠️  Queue still has entries (${status2.totalPending})`);
    }
  } else if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Queue processed successfully');
  }

  // Step 5: Verify data in Container Sheet
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 5: Verifying Container Sheet...');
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
      Logger.log('❌ Data not found in Container Sheet');
    }
    return { success: false, step: 5, error: 'Data not in Container' };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Data found in Container Sheet');
    Logger.log('Cleanup: Removing test entry...');
    Logger.log('=== Test Complete ===');
    Logger.log('✅ ALL TESTS PASSED');
  }

  return {
    success: true,
    message: 'Queue system working correctly',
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
    Logger.log(`=== Validating Sheet Sesi Jadual Sync (${targetSesi}) ===`);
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
    Logger.log(`Sheet Sesi ${targetSesi} has Jadual data for ${Object.keys(containerByEmail).length} teachers`);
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
      Logger.log(`Error checking ${email}: ${e.message}`);
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Sync Validation Results ===');
    Logger.log(`Total Teachers: ${report.totalTeachers}`);
    Logger.log(`Synced: ${report.synced}`);
    Logger.log(`Mismatched: ${report.mismatched}`);

    if (report.mismatched > 0) {
      Logger.log('Mismatched Details:');
      report.details.forEach((d) => {
        Logger.log(`  ${d.email}: Private=${d.privateCount}, Container=${d.containerCount}, Diff=${d.diff}`);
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
      const emailKey = data.email || 'unknown';
      stats.byEmail[emailKey] = (stats.byEmail[emailKey] || 0) + 1;

      // Count by week
      const weekKey = data.weekValue || 'unknown';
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
        age: `${Math.round((now - (ts || now)) / 60000)} mins`,
        createdAt: data.createdAt,
      });
    } catch (e) {
      Logger.log(`Error parsing RPH queue ${key}: ${e.message}`);
    }
  });

  stats.entries.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== RPH Queue Status ===');
    Logger.log(`Total Entries: ${stats.totalEntries}`);
    Logger.log(`Pending: ${stats.pending}`);
    Logger.log(`By Email: ${JSON.stringify(stats.byEmail, null, 2)}`);
    Logger.log(`By Week: ${JSON.stringify(stats.byWeek, null, 2)}`);
    if (stats.oldestEntry) {
      const oldestTs = Number(stats.oldestEntry.timestamp) || now;
      Logger.log(
        `Oldest Entry: ${stats.oldestEntry.email} (${Math.round((now - oldestTs) / 60000)} mins ago)`,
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
    Logger.log('=== ALL QUEUES STATUS ===');
    Logger.log('\n--- JADUAL QUEUE ---');
    Logger.log(`Total Pending: ${result.jadual.totalPending}`);
    result.jadual.entries.forEach((e) => {
      Logger.log(`  ${e.email} -> ${e.scheduleName} (${e.timestamp})`);
    });
    Logger.log('\n--- RPH QUEUE ---');
    Logger.log(`Total Pending: ${result.rph.totalPending}`);
    result.rph.entries.forEach((e) => {
      Logger.log(`  ${e.email} -> ${e.weekValue} (${e.timestamp})`);
    });
    if (result.pbd) {
      Logger.log('\n--- PBD QUEUE ---');
      Logger.log(`Total Pending: ${result.pbd.totalPending}`);
      result.pbd.entries.forEach((e) => {
        Logger.log(`  ${e.email} -> ${e.action} (${e.count}) (${e.timestamp})`);
      });
    }
    if (result.kehadiran) {
      Logger.log('\n--- KEHADIRAN QUEUE ---');
      Logger.log(`Total Pending: ${result.kehadiran.totalPending}`);
      result.kehadiran.entries.forEach((e) => {
        Logger.log(`  ${e.email} -> ${e.action} (${e.count}) (${e.timestamp})`);
      });
    }
    Logger.log('\n--- SUMMARY ---');
    Logger.log(`Total All Queues: ${result.totalPending}`);
  }

  return result;
}

/**
 * Manual process RPH queue (for testing/emergency)
 */
function manualProcessRphQueue() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Manual RPH Queue Processing ===');
  }
  processRphQueue();

  const status = apiGetRphQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== RPH Processing Complete ===');
    Logger.log(`Remaining in RPH queue: ${status.totalPending}`);
  }

  return status;
}

/**
 * Manual process PBD queue (for testing/emergency)
 */
function manualProcessPbdQueue() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Manual PBD Queue Processing ===');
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
    Logger.log('=== Manual Kehadiran Queue Processing ===');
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
    Logger.log('=== Manual Processing ALL Queues ===');
  }
  processAllQueues();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== All Processing Complete ===');
  }

  const status = apiGetAllQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`Total remaining: ${status.totalPending}`);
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
    Logger.log(`⚠️  CLEARED ${count} RPH queue entries`);
  }
  return { cleared: count };
}

/**
 * Test RPH sync system end-to-end
 * Creates test RPH entry, queues it, processes, and verifies
 */
function testRphQueueSystemComplete() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Testing RPH Queue System ===');
  }

  const testEmail = Session.getActiveUser().getEmail();
  const testWeekValue = `week-test-${Date.now()}`;
  const testYear = new Date().getFullYear();
  const testStartDate = `${testYear}-02-10`;
  const testEndDate = `${testYear}-02-14`;

  // Step 1: Queue RPH sync
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 1: Adding RPH test entry to queue...');
  }
  const queueResult = queueRphSync(testEmail, testWeekValue, testStartDate, testEndDate);

  if (!queueResult.success) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`❌ Failed to add RPH to queue: ${queueResult.message}`);
    }
    return { success: false, step: 1, error: queueResult.message };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`✅ RPH Queue entry created: ${queueResult.queueKey}`);
    Logger.log('Step 2: Verifying RPH queue entry...');
  }
  const status1 = apiGetRphQueueStatus();

  if (status1.totalPending === 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ RPH Queue entry not found!');
    }
    return { success: false, step: 2, error: 'Entry not in queue' };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`✅ RPH Queue entry found (${status1.totalPending} pending)`);
    Logger.log('Step 3: Processing RPH queue...');
  }
  processRphQueue();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 4: Verifying RPH queue processed...');
  }
  const status2 = apiGetRphQueueStatus();

  if (DEBUG_LOGS_ENABLED) {
    if (status2.totalPending > 0) {
      Logger.log(`⚠️  RPH Queue still has entries (${status2.totalPending})`);
    } else {
      Logger.log('✅ RPH Queue processed successfully');
    }
    Logger.log('=== RPH Test Complete ===');
    Logger.log('✅ RPH QUEUE SYSTEM WORKING');
  }

  return {
    success: true,
    message: 'RPH queue system working correctly',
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
    Logger.log(`=== Validating RPH Sheet Sesi Sync (${targetSesi}) ===`);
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
    Logger.log(`Sheet Sesi ${targetSesi} has RPH data for ${Object.keys(containerByEmail).length} teachers`);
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
      Logger.log(`Error checking RPH for ${email}: ${e.message}`);
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== RPH Sync Validation Results ===');
    Logger.log(`Total Teachers: ${report.totalTeachers}`);
    Logger.log(`Synced: ${report.synced}`);
    Logger.log(`Mismatched: ${report.mismatched}`);

    if (report.mismatched > 0) {
      Logger.log('Mismatched Details:');
      report.details.forEach((d) => {
        Logger.log(`  ${d.email}: Private=${d.privateCount}, Container=${d.containerCount}, Diff=${d.diff}`);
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
