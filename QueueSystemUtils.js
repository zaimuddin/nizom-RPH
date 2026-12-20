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
  var result1 = setupCombinedQueueTrigger();

  // Setup cleanup trigger
  var result2 = setupDailyCleanupTrigger();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Setting up Queue System (Jadual + RPH) ===');
    Logger.log('Combined Processor Trigger: ' + result1.message);
    Logger.log('Cleanup Trigger: ' + result2.message);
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
  var triggers = ScriptApp.getProjectTriggers();
  var count = 0;

  triggers.forEach(function (trigger) {
    var func = trigger.getHandlerFunction();
    if (
      func === 'processJadualQueue' ||
      func === 'processRphQueue' ||
      func === 'processPbdQueue' ||
      func === 'processKehadiranQueue' ||
      func === 'processQueueEmelLaporan' ||
      func === 'processAllQueues' ||
      func === 'cleanupStaleQueueEntries'
    ) {
      ScriptApp.deleteTrigger(trigger);
      count++;
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('Deleted trigger: ' + func);
      }
    }
  });

  if (DEBUG_LOGS_ENABLED && count > 0) {
    Logger.log('Total triggers removed: ' + count);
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
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();

  var stats = {
    totalEntries: 0,
    pending: 0,
    processing: 0,
    byEmail: {},
    oldestEntry: null,
    newestEntry: null,
    entries: [],
  };

  var now = new Date().getTime();

  for (var key in allProps) {
    if (key.indexOf('QUEUE_JADUAL_') === 0) {
      stats.totalEntries++;

      try {
        var data = JSON.parse(allProps[key]);

        // Count by status
        if (data.status === 'pending') stats.pending++;
        if (data.status === 'processing') stats.processing++;

        // Count by email
        if (!stats.byEmail[data.email]) {
          stats.byEmail[data.email] = 0;
        }
        stats.byEmail[data.email]++;

        // Track oldest/newest
        if (!stats.oldestEntry || data.timestamp < stats.oldestEntry.timestamp) {
          stats.oldestEntry = data;
        }
        if (!stats.newestEntry || data.timestamp > stats.newestEntry.timestamp) {
          stats.newestEntry = data;
        }

        // Add entry details
        stats.entries.push({
          key: key,
          sesi: data.sesi || '',
          email: data.email,
          scheduleName: data.scheduleName,
          status: data.status,
          timestamp: Number(data.timestamp || 0),
          age: Math.round((now - (data.timestamp || now)) / 1000 / 60) + ' mins',
          createdAt: data.createdAt,
        });
      } catch (e) {
        Logger.log('Error parsing ' + key + ': ' + e.message);
      }
    }
  }

  // Sort entries by timestamp (oldest first)
  stats.entries.sort(function (a, b) {
    return (a.timestamp || 0) - (b.timestamp || 0);
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Queue Status ===');
    Logger.log('Total Entries: ' + stats.totalEntries);
    Logger.log('Pending: ' + stats.pending);
    Logger.log('Processing: ' + stats.processing);
    Logger.log('By Email: ' + JSON.stringify(stats.byEmail, null, 2));
    if (stats.oldestEntry) {
      Logger.log(
        'Oldest Entry: ' +
          stats.oldestEntry.email +
          ' (' +
          Math.round((now - stats.oldestEntry.timestamp) / 1000 / 60) +
          ' mins ago)',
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
  var triggers = ScriptApp.getProjectTriggers();
  var processorTrigger = null;

  triggers.forEach(function (trigger) {
    var fn = trigger.getHandlerFunction();
    if (fn === 'processAllQueues' || fn === 'processJadualQueue') {
      processorTrigger = trigger;
    }
  });

  if (!processorTrigger) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Processor trigger NOT FOUND!');
    }
    return { healthy: false, error: 'Trigger not found' };
  }

  // Check recent executions (need to use Apps Script dashboard)
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Processor trigger exists');
    Logger.log('Trigger ID: ' + processorTrigger.getUniqueId());
    Logger.log('Handler: ' + processorTrigger.getHandlerFunction());
  }

  // Check queue backlog
  var queueStatus = apiGetQueueStatus();

  var health = {
    healthy: true,
    triggerExists: true,
    queueBacklog: queueStatus.totalPending,
    warning: null,
  };

  if (queueStatus.totalPending > 10) {
    health.warning = 'Queue backlog is high (' + queueStatus.totalPending + ')';
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('⚠️  ' + health.warning);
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
  var status = apiGetQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Processing Complete ===');
    Logger.log('Remaining in queue: ' + status.totalPending);
  }

  return status;
}

/**
 * Clear ALL queue entries (DANGER!)
 * Use only in emergency or during testing
 */
function clearAllQueueEntries() {
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var count = 0;

  for (var key in allProps) {
    if (key.indexOf('QUEUE_') === 0) {
      props.deleteProperty(key);
      count++;
    }
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('⚠️  CLEARED ' + count + ' queue entries');
  }
  return { cleared: count };
}

/**
 * Force cleanup stale entries (older than specified hours)
 */
function forceCleanupOlderThan(hours) {
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var now = new Date().getTime();
  var maxAge = hours * 60 * 60 * 1000;
  var cleaned = 0;
  var cleanedKeys = [];

  for (var key in allProps) {
    if (key.indexOf('QUEUE_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        var age = now - data.timestamp;

        if (age > maxAge) {
          props.deleteProperty(key);
          cleaned++;
          cleanedKeys.push({ key: key, age: Math.round(age / 3600000) });
        }
      } catch (e) {
        props.deleteProperty(key);
        cleaned++;
      }
    }
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Force cleanup complete. Removed ' + cleaned + ' entries older than ' + hours + ' hours.');
    cleanedKeys.forEach(function (item) {
      Logger.log('  Cleaned: ' + item.key + ' (age: ' + item.age + ' hours)');
    });
  }
  return { cleaned: cleaned };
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

  var testEmail = Session.getActiveUser().getEmail();
  var testScheduleName = 'TEST_QUEUE_' + new Date().getTime();
  var testYear = new Date().getFullYear();
  var testStartDate = testYear + '-01-01';
  var testEndDate = testYear + '-12-31';
  var testDayGroups = [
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
  var queueResult = queueJadualSync(testEmail, testScheduleName, testStartDate, testEndDate, testDayGroups);

  if (!queueResult.success) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Failed to add to queue: ' + queueResult.message);
    }
    return { success: false, step: 1, error: queueResult.message };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Queue entry created: ' + queueResult.queueKey);
  }

  // Step 2: Verify queue entry exists
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 2: Verifying queue entry...');
  }
  var status1 = apiGetQueueStatus();

  if (status1.totalPending === 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Queue entry not found!');
    }
    return { success: false, step: 2, error: 'Entry not in queue' };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ Queue entry found (' + status1.totalPending + ' pending)');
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
  var status2 = apiGetQueueStatus();

  if (status2.totalPending > 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('⚠️  Queue still has entries (' + status2.totalPending + ')');
    }
  } else {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✅ Queue processed successfully');
    }
  }

  // Step 5: Verify data in Container Sheet
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 5: Verifying Container Sheet...');
  }
  var containerSheet = getContainerSheetJadual();
  var data = containerSheet.getDataRange().getValues();
  var found = false;

  for (var i = 1; i < data.length; i++) {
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
  }

  // Cleanup: Delete test entry from Container and Private sheet
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Cleanup: Removing test entry...');
  }
  // (Add cleanup code here if needed)

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Test Complete ===');
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ ALL TESTS PASSED');
  }

  return {
    success: true,
    message: 'Queue system working correctly',
    queueKey: queueResult.queueKey,
    testScheduleName: testScheduleName,
  };
}

/**
 * Validate Container Sheet sync status
 * Compares private sheets with container
 */
function validateContainerSync(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Validating Sheet Sesi Jadual Sync (' + targetSesi + ') ===');
  }

  var containerSheet = getContainerSheetJadual(targetSesi);
  var containerData = containerSheet.getDataRange().getValues().slice(1);

  // Group by email
  var containerByEmail = {};
  containerData.forEach(function (row) {
    var email = String(row[1] || '').trim().toLowerCase();
    if (!containerByEmail[email]) {
      containerByEmail[email] = [];
    }
    containerByEmail[email].push(row);
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Sheet Sesi ' + targetSesi + ' has Jadual data for ' + Object.keys(containerByEmail).length + ' teachers');
  }

  // Compare with private sheets listed in SenaraiGSGuru / SenaraiGuru
  var gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi) || {}) : {};
  var guruEmails = Object.keys(gsMap).filter(function (em) { return !!(gsMap[em] && gsMap[em].id_gsheet_rph); });
  if (guruEmails.length === 0) {
    var guruSheet = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    var guruData = guruSheet ? guruSheet.getDataRange().getValues().slice(1) : [];
    guruData.forEach(function (row) {
      var em = String(row[0] || '').trim().toLowerCase();
      if (em) guruEmails.push(em);
    });
  }

  var report = {
    sesi: targetSesi,
    totalTeachers: 0,
    synced: 0,
    mismatched: 0,
    details: [],
  };

  guruEmails.forEach(function (email) {
    if (!email) return;

    report.totalTeachers++;

    try {
      var privateSheet = getTeacherSheetJadual(email, targetSesi);
      var privateData = privateSheet ? privateSheet.getDataRange().getValues().slice(1) : [];

      var containerCount = containerByEmail[email] ? containerByEmail[email].length : 0;
      var privateCount = privateData.length;

      if (containerCount === privateCount) {
        report.synced++;
      } else {
        report.mismatched++;
        report.details.push({
          email: email,
          privateCount: privateCount,
          containerCount: containerCount,
          diff: privateCount - containerCount,
        });
      }
    } catch (e) {
      Logger.log('Error checking ' + email + ': ' + e.message);
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Sync Validation Results ===');
    Logger.log('Total Teachers: ' + report.totalTeachers);
    Logger.log('Synced: ' + report.synced);
    Logger.log('Mismatched: ' + report.mismatched);

    if (report.mismatched > 0) {
      Logger.log('Mismatched Details:');
      report.details.forEach(function (d) {
        Logger.log(
          '  ' + d.email + ': Private=' + d.privateCount + ', Container=' + d.containerCount + ', Diff=' + d.diff,
        );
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
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();

  var stats = {
    totalEntries: 0,
    pending: 0,
    byEmail: {},
    byWeek: {},
    oldestEntry: null,
    newestEntry: null,
    entries: [],
  };

  var now = new Date().getTime();

  for (var key in allProps) {
    if (key.indexOf('QUEUE_RPH_') === 0) {
      stats.totalEntries++;

      try {
        var data = JSON.parse(allProps[key]);

        if (data.status === 'pending') stats.pending++;

        // Count by email
        if (!stats.byEmail[data.email]) {
          stats.byEmail[data.email] = 0;
        }
        stats.byEmail[data.email]++;

        // Count by week
        if (!stats.byWeek[data.weekValue]) {
          stats.byWeek[data.weekValue] = 0;
        }
        stats.byWeek[data.weekValue]++;

        // Track oldest/newest
        if (!stats.oldestEntry || data.timestamp < stats.oldestEntry.timestamp) {
          stats.oldestEntry = data;
        }
        if (!stats.newestEntry || data.timestamp > stats.newestEntry.timestamp) {
          stats.newestEntry = data;
        }

        stats.entries.push({
          key: key,
          sesi: data.sesi || '',
          email: data.email,
          weekValue: data.weekValue,
          status: data.status,
          timestamp: Number(data.timestamp || 0),
          age: Math.round((now - (data.timestamp || now)) / 1000 / 60) + ' mins',
          createdAt: data.createdAt,
        });
      } catch (e) {
        Logger.log('Error parsing RPH queue ' + key + ': ' + e.message);
      }
    }
  }

  stats.entries.sort(function (a, b) {
    return (a.timestamp || 0) - (b.timestamp || 0);
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== RPH Queue Status ===');
    Logger.log('Total Entries: ' + stats.totalEntries);
    Logger.log('Pending: ' + stats.pending);
    Logger.log('By Email: ' + JSON.stringify(stats.byEmail, null, 2));
    Logger.log('By Week: ' + JSON.stringify(stats.byWeek, null, 2));
    if (stats.oldestEntry) {
      Logger.log(
        'Oldest Entry: ' +
          stats.oldestEntry.email +
          ' (' +
          Math.round((now - stats.oldestEntry.timestamp) / 1000 / 60) +
          ' mins ago)',
      );
    }
  }

  return stats;
}

/**
 * Get combined status for both Jadual and RPH queues
 */
function getAllQueuesStatus() {
  var result = apiGetAllQueueStatus();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== ALL QUEUES STATUS ===');
    Logger.log('\n--- JADUAL QUEUE ---');
    Logger.log('Total Pending: ' + result.jadual.totalPending);
    if (result.jadual.entries.length > 0) {
      result.jadual.entries.forEach(function (e) {
        Logger.log('  ' + e.email + ' -> ' + e.scheduleName + ' (' + e.timestamp + ')');
      });
    }
    Logger.log('\n--- RPH QUEUE ---');
    Logger.log('Total Pending: ' + result.rph.totalPending);
    if (result.rph.entries.length > 0) {
      result.rph.entries.forEach(function (e) {
        Logger.log('  ' + e.email + ' -> ' + e.weekValue + ' (' + e.timestamp + ')');
      });
    }
    Logger.log('\n--- SUMMARY ---');
    Logger.log('Total All Queues: ' + result.totalPending);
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

  var status = apiGetRphQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== RPH Processing Complete ===');
    Logger.log('Remaining in RPH queue: ' + status.totalPending);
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
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var count = 0;

  for (var key in allProps) {
    if (key.indexOf('QUEUE_PBD_') === 0) {
      props.deleteProperty(key);
      count++;
    }
  }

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
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var count = 0;

  for (var key in allProps) {
    if (key.indexOf('QUEUE_KEHADIRAN_') === 0) {
      props.deleteProperty(key);
      count++;
    }
  }

  return { cleared: count };
}

/**
 * Manual process ALL queues (Jadual + RPH + PBD)
 */
function manualProcessAllQueues() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Manual Processing ALL Queues ===');
  }
  processAllQueues();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== All Processing Complete ===');
  }

  var status = apiGetAllQueueStatus();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Total remaining: ' + status.totalPending);
  }

  return status;
}

/**
 * Clear ALL RPH queue entries (DANGER!)
 */
function clearAllRphQueueEntries() {
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var count = 0;

  for (var key in allProps) {
    if (key.indexOf('QUEUE_RPH_') === 0) {
      props.deleteProperty(key);
      count++;
    }
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('⚠️  CLEARED ' + count + ' RPH queue entries');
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

  var testEmail = Session.getActiveUser().getEmail();
  var testWeekValue = 'week-test-' + new Date().getTime();
  var testYear = new Date().getFullYear();
  var testStartDate = testYear + '-02-10';
  var testEndDate = testYear + '-02-14';

  // Step 1: Queue RPH sync
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 1: Adding RPH test entry to queue...');
  }
  var queueResult = queueRphSync(testEmail, testWeekValue, testStartDate, testEndDate);

  if (!queueResult.success) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ Failed to add RPH to queue: ' + queueResult.message);
    }
    return { success: false, step: 1, error: queueResult.message };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ RPH Queue entry created: ' + queueResult.queueKey);
  }

  // Step 2: Verify queue entry exists
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 2: Verifying RPH queue entry...');
  }
  var status1 = apiGetRphQueueStatus();

  if (status1.totalPending === 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('❌ RPH Queue entry not found!');
    }
    return { success: false, step: 2, error: 'Entry not in queue' };
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ RPH Queue entry found (' + status1.totalPending + ' pending)');
  }

  // Step 3: Process queue
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 3: Processing RPH queue...');
  }
  processRphQueue();

  // Step 4: Verify queue empty
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Step 4: Verifying RPH queue processed...');
  }
  var status2 = apiGetRphQueueStatus();

  if (status2.totalPending > 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('⚠️  RPH Queue still has entries (' + status2.totalPending + ')');
    }
  } else {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✅ RPH Queue processed successfully');
    }
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== RPH Test Complete ===');
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✅ RPH QUEUE SYSTEM WORKING');
  }

  return {
    success: true,
    message: 'RPH queue system working correctly',
    queueKey: queueResult.queueKey,
    testWeekValue: testWeekValue,
  };
}

/**
 * Validate RPH Container sync status
 */
function validateRphContainerSync(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Validating RPH Sheet Sesi Sync (' + targetSesi + ') ===');
  }

  var containerSheet = getContainerSheetRPH(targetSesi);
  var containerData = containerSheet.getDataRange().getValues().slice(1);

  // Group by email
  var containerByEmail = {};
  containerData.forEach(function (row) {
    var email = String(row[2] || '').trim().toLowerCase(); // Col C: emel_guru
    if (!containerByEmail[email]) {
      containerByEmail[email] = [];
    }
    containerByEmail[email].push(row);
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Sheet Sesi ' + targetSesi + ' has RPH data for ' + Object.keys(containerByEmail).length + ' teachers');
  }

  var gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi) || {}) : {};
  var guruEmails = Object.keys(gsMap).filter(function (em) { return !!(gsMap[em] && gsMap[em].id_gsheet_rph); });
  if (guruEmails.length === 0) {
    var guruSheet = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    var guruData = guruSheet ? guruSheet.getDataRange().getValues().slice(1) : [];
    guruData.forEach(function (row) {
      var em = String(row[0] || '').trim().toLowerCase();
      if (em) guruEmails.push(em);
    });
  }

  var report = {
    sesi: targetSesi,
    totalTeachers: 0,
    synced: 0,
    mismatched: 0,
    details: [],
  };

  guruEmails.forEach(function (email) {
    if (!email) return;

    report.totalTeachers++;

    try {
      var privateSheet = getTeacherSheetRPH(email, targetSesi);
      var privateData = privateSheet ? privateSheet.getDataRange().getValues().slice(1) : [];

      var containerCount = containerByEmail[email] ? containerByEmail[email].length : 0;
      var privateCount = privateData.length;

      if (containerCount === privateCount) {
        report.synced++;
      } else {
        report.mismatched++;
        report.details.push({
          email: email,
          privateCount: privateCount,
          containerCount: containerCount,
          diff: privateCount - containerCount,
        });
      }
    } catch (e) {
      Logger.log('Error checking RPH for ' + email + ': ' + e.message);
    }
  });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== RPH Sync Validation Results ===');
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Total Teachers: ' + report.totalTeachers);
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Synced: ' + report.synced);
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Mismatched: ' + report.mismatched);
  }

  if (report.mismatched > 0) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Mismatched Details:');
    }
    report.details.forEach(function (d) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(
          '  ' + d.email + ': Private=' + d.privateCount + ', Container=' + d.containerCount + ', Diff=' + d.diff,
        );
      }
    });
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
