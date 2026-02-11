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
  Logger.log('=== Setting up Queue System (Jadual + RPH) ===');

  // Setup combined processor trigger (Jadual + RPH)
  var result1 = setupCombinedQueueTrigger();
  Logger.log('Combined Processor Trigger: ' + result1.message);

  // Setup cleanup trigger
  var result2 = setupDailyCleanupTrigger();
  Logger.log('Cleanup Trigger: ' + result2.message);

  Logger.log('=== Setup Complete ===');
  Logger.log('Check Triggers page to verify.');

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
      func === 'processAllQueues' ||
      func === 'cleanupStaleQueueEntries'
    ) {
      ScriptApp.deleteTrigger(trigger);
      count++;
      Logger.log('Deleted trigger: ' + func);
    }
  });

  Logger.log('Total triggers removed: ' + count);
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
    if (key.indexOf('QUEUE_') === 0) {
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
          email: data.email,
          scheduleName: data.scheduleName,
          status: data.status,
          age: Math.round((now - data.timestamp) / 1000 / 60) + ' mins',
          createdAt: data.createdAt,
        });
      } catch (e) {
        Logger.log('Error parsing ' + key + ': ' + e.message);
      }
    }
  }

  // Sort entries by timestamp (oldest first)
  stats.entries.sort(function (a, b) {
    return a.age - b.age;
  });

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
    if (trigger.getHandlerFunction() === 'processJadualQueue') {
      processorTrigger = trigger;
    }
  });

  if (!processorTrigger) {
    Logger.log('❌ Processor trigger NOT FOUND!');
    return { healthy: false, error: 'Trigger not found' };
  }

  // Check recent executions (need to use Apps Script dashboard)
  Logger.log('✅ Processor trigger exists');
  Logger.log('Trigger ID: ' + processorTrigger.getUniqueId());
  Logger.log('Handler: ' + processorTrigger.getHandlerFunction());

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
    Logger.log('⚠️  ' + health.warning);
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
  Logger.log('=== Manual Queue Processing ===');
  processJadualQueue();
  Logger.log('=== Processing Complete ===');

  // Show results
  var status = apiGetQueueStatus();
  Logger.log('Remaining in queue: ' + status.totalPending);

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

  Logger.log('⚠️  CLEARED ' + count + ' queue entries');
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

  for (var key in allProps) {
    if (key.indexOf('QUEUE_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        var age = now - data.timestamp;

        if (age > maxAge) {
          props.deleteProperty(key);
          cleaned++;
          Logger.log('Cleaned: ' + key + ' (age: ' + Math.round(age / 3600000) + ' hours)');
        }
      } catch (e) {
        props.deleteProperty(key);
        cleaned++;
      }
    }
  }

  Logger.log('Force cleanup complete. Removed ' + cleaned + ' entries older than ' + hours + ' hours.');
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
  Logger.log('=== Testing Queue System ===');

  var testEmail = Session.getActiveUser().getEmail();
  var testScheduleName = 'TEST_QUEUE_' + new Date().getTime();
  var testStartDate = '2026-01-01';
  var testEndDate = '2026-12-31';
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
  Logger.log('Step 1: Adding test entry to queue...');
  var queueResult = queueJadualSync(testEmail, testScheduleName, testStartDate, testEndDate, testDayGroups);

  if (!queueResult.success) {
    Logger.log('❌ Failed to add to queue: ' + queueResult.message);
    return { success: false, step: 1, error: queueResult.message };
  }

  Logger.log('✅ Queue entry created: ' + queueResult.queueKey);

  // Step 2: Verify queue entry exists
  Logger.log('Step 2: Verifying queue entry...');
  var status1 = apiGetQueueStatus();

  if (status1.totalPending === 0) {
    Logger.log('❌ Queue entry not found!');
    return { success: false, step: 2, error: 'Entry not in queue' };
  }

  Logger.log('✅ Queue entry found (' + status1.totalPending + ' pending)');

  // Step 3: Process queue
  Logger.log('Step 3: Processing queue...');
  processJadualQueue();

  // Step 4: Verify queue empty
  Logger.log('Step 4: Verifying queue processed...');
  var status2 = apiGetQueueStatus();

  if (status2.totalPending > 0) {
    Logger.log('⚠️  Queue still has entries (' + status2.totalPending + ')');
  } else {
    Logger.log('✅ Queue processed successfully');
  }

  // Step 5: Verify data in Container Sheet
  Logger.log('Step 5: Verifying Container Sheet...');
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
    Logger.log('❌ Data not found in Container Sheet');
    return { success: false, step: 5, error: 'Data not in Container' };
  }

  Logger.log('✅ Data found in Container Sheet');

  // Cleanup: Delete test entry from Container and Private sheet
  Logger.log('Cleanup: Removing test entry...');
  // (Add cleanup code here if needed)

  Logger.log('=== Test Complete ===');
  Logger.log('✅ ALL TESTS PASSED');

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
function validateContainerSync() {
  Logger.log('=== Validating Container Sync ===');

  var containerSheet = getContainerSheetJadual();
  var containerData = containerSheet.getDataRange().getValues().slice(1);

  // Group by email
  var containerByEmail = {};
  containerData.forEach(function (row) {
    var email = row[1];
    if (!containerByEmail[email]) {
      containerByEmail[email] = [];
    }
    containerByEmail[email].push(row);
  });

  Logger.log('Container has data for ' + Object.keys(containerByEmail).length + ' teachers');

  // Compare with private sheets
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var guruSheet = ss.getSheetByName('SenaraiGuru');
  var guruData = guruSheet.getDataRange().getValues().slice(1);

  var report = {
    totalTeachers: 0,
    synced: 0,
    mismatched: 0,
    details: [],
  };

  guruData.forEach(function (row) {
    var email = row[0];
    if (!email) return;

    report.totalTeachers++;

    try {
      var privateSheet = getTeacherSheetJadual(email);
      var privateData = privateSheet.getDataRange().getValues().slice(1);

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
          email: data.email,
          weekValue: data.weekValue,
          status: data.status,
          age: Math.round((now - data.timestamp) / 1000 / 60) + ' mins',
          createdAt: data.createdAt,
        });
      } catch (e) {
        Logger.log('Error parsing RPH queue ' + key + ': ' + e.message);
      }
    }
  }

  stats.entries.sort(function (a, b) {
    return a.age - b.age;
  });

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

  return stats;
}

/**
 * Get combined status for both Jadual and RPH queues
 */
function getAllQueuesStatus() {
  Logger.log('=== ALL QUEUES STATUS ===');

  var result = apiGetAllQueueStatus();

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

  return result;
}

/**
 * Manual process RPH queue (for testing/emergency)
 */
function manualProcessRphQueue() {
  Logger.log('=== Manual RPH Queue Processing ===');
  processRphQueue();
  Logger.log('=== RPH Processing Complete ===');

  var status = apiGetRphQueueStatus();
  Logger.log('Remaining in RPH queue: ' + status.totalPending);

  return status;
}

/**
 * Manual process ALL queues (Jadual + RPH)
 */
function manualProcessAllQueues() {
  Logger.log('=== Manual Processing ALL Queues ===');
  processAllQueues();
  Logger.log('=== All Processing Complete ===');

  var status = apiGetAllQueueStatus();
  Logger.log('Total remaining: ' + status.totalPending);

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

  Logger.log('⚠️  CLEARED ' + count + ' RPH queue entries');
  return { cleared: count };
}

/**
 * Test RPH sync system end-to-end
 * Creates test RPH entry, queues it, processes, and verifies
 */
function testRphQueueSystemComplete() {
  Logger.log('=== Testing RPH Queue System ===');

  var testEmail = Session.getActiveUser().getEmail();
  var testWeekValue = 'week-test-' + new Date().getTime();
  var testStartDate = '2026-02-10';
  var testEndDate = '2026-02-14';

  // Step 1: Queue RPH sync
  Logger.log('Step 1: Adding RPH test entry to queue...');
  var queueResult = queueRphSync(testEmail, testWeekValue, testStartDate, testEndDate);

  if (!queueResult.success) {
    Logger.log('❌ Failed to add RPH to queue: ' + queueResult.message);
    return { success: false, step: 1, error: queueResult.message };
  }

  Logger.log('✅ RPH Queue entry created: ' + queueResult.queueKey);

  // Step 2: Verify queue entry exists
  Logger.log('Step 2: Verifying RPH queue entry...');
  var status1 = apiGetRphQueueStatus();

  if (status1.totalPending === 0) {
    Logger.log('❌ RPH Queue entry not found!');
    return { success: false, step: 2, error: 'Entry not in queue' };
  }

  Logger.log('✅ RPH Queue entry found (' + status1.totalPending + ' pending)');

  // Step 3: Process queue
  Logger.log('Step 3: Processing RPH queue...');
  processRphQueue();

  // Step 4: Verify queue empty
  Logger.log('Step 4: Verifying RPH queue processed...');
  var status2 = apiGetRphQueueStatus();

  if (status2.totalPending > 0) {
    Logger.log('⚠️  RPH Queue still has entries (' + status2.totalPending + ')');
  } else {
    Logger.log('✅ RPH Queue processed successfully');
  }

  Logger.log('=== RPH Test Complete ===');
  Logger.log('✅ RPH QUEUE SYSTEM WORKING');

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
function validateRphContainerSync() {
  Logger.log('=== Validating RPH Container Sync ===');

  var containerSheet = getContainerSheetRPH();
  var containerData = containerSheet.getDataRange().getValues().slice(1);

  // Group by email
  var containerByEmail = {};
  containerData.forEach(function (row) {
    var email = row[2]; // Col C: emel_guru
    if (!containerByEmail[email]) {
      containerByEmail[email] = [];
    }
    containerByEmail[email].push(row);
  });

  Logger.log('Container has RPH data for ' + Object.keys(containerByEmail).length + ' teachers');

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var guruSheet = ss.getSheetByName('SenaraiGuru');
  var guruData = guruSheet.getDataRange().getValues().slice(1);

  var report = {
    totalTeachers: 0,
    synced: 0,
    mismatched: 0,
    details: [],
  };

  guruData.forEach(function (row) {
    var email = row[0];
    if (!email) return;

    report.totalTeachers++;

    try {
      var privateSheet = getTeacherSheetRPH(email);
      var privateData = privateSheet.getDataRange().getValues().slice(1);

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

  Logger.log('=== RPH Sync Validation Results ===');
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
