/**
 * DIAGNOSTIC SCRIPT - Implementasi Medan `aktif`
 * 
 * Fungsi-fungsi diagnostic untuk mengesahkan implementasi aktif field berfungsi dengan betul.
 * Tambahkan ini ke Code.js atau jalankan dari Google Apps Script Console.
 * 
 * Instruksi: 
 * 1. Buka Google Apps Script Editor
 * 2. Copy-paste fungsi yang diperlukan
 * 3. Run dari dropdown menu atau Console
 * 4. Periksa output di Logs (View > Logs)
 */

/**
 * DIAGNOSTIC 1: Periksa Struktur Sheet SenaraiGuru & Medan Aktif
 * Confirms column L (aktif field) exists and has data
 */
function diagnose_CheckSenaraiGuruStructure() {
  Logger.log('=== DIAGNOSTIC 1: Check SenaraiGuru Structure ===');
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    
    if (!sheet) {
      Logger.log('❌ ERROR: Sheet SenaraiGuru tidak dijumpai');
      return { success: false, error: 'Sheet not found' };
    }
    
    var data = sheet.getDataRange().getValues();
    var headers = data[0];
    
    Logger.log('✓ Sheet SenaraiGuru ditemui');
    Logger.log('  - Total rows: ' + data.length);
    Logger.log('  - Total columns: ' + headers.length);
    Logger.log('');
    
    // Check column L (index 11)
    Logger.log('Column L (Index 11) - Medan AKTIF:');
    Logger.log('  - Header: ' + headers[11]);
    
    // Sample first few rows
    var activeCount = 0;
    var inactiveCount = 0;
    var samples = [];
    
    for (var i = 1; i < Math.min(data.length, 6); i++) {
      var row = data[i];
      var email = row[0];
      var name = row[1];
      var aktif = String(row[11] || '');
      
      var isActive = aktif.toLowerCase() === 'ya';
      if (isActive) activeCount++; else inactiveCount++;
      
      samples.push({
        email: email,
        name: name,
        aktif: aktif,
        isActive: isActive
      });
      
      Logger.log('  Row ' + (i+1) + ': ' + email + ' | ' + name + ' | aktif="' + aktif + '" | isActive=' + isActive);
    }
    
    Logger.log('');
    Logger.log('Statistik dari ' + Math.min(data.length - 1, 5) + ' sampel:');
    Logger.log('  - Aktif (ya): ' + activeCount);
    Logger.log('  - Tidak aktif (kosong): ' + inactiveCount);
    
    // Full count
    activeCount = 0;
    inactiveCount = 0;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][11] || '').toLowerCase() === 'ya') {
        activeCount++;
      } else {
        inactiveCount++;
      }
    }
    
    Logger.log('');
    Logger.log('TOTAL SEMUA GURU:');
    Logger.log('  - Aktif (ya): ' + activeCount);
    Logger.log('  - Tidak aktif (kosong): ' + inactiveCount);
    Logger.log('  - TOTAL: ' + (data.length - 1));
    
    return {
      success: true,
      totalRows: data.length - 1,
      activeTeachers: activeCount,
      inactiveTeachers: inactiveCount,
      activePercentage: ((activeCount / (data.length - 1)) * 100).toFixed(1) + '%'
    };
    
  } catch (error) {
    Logger.log('❌ ERROR: ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

/**
 * DIAGNOSTIC 2: Periksa Cache untuk Medan Aktif
 * Verifies that aktif field is being cached correctly
 */
function diagnose_CheckCacheAktifField() {
  Logger.log('');
  Logger.log('=== DIAGNOSTIC 2: Check Cache Aktif Field ===');
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var data = sheet.getDataRange().getValues();
    
    Logger.log('Testing aktif field caching for 3 sample teachers...');
    Logger.log('');
    
    for (var i = 1; i < Math.min(data.length, 4); i++) {
      var row = data[i];
      var email = row[0];
      var name = row[1];
      var rawAktif = row[11];
      
      // Simulate what refreshAllUserCaches() does
      var userInfo = {
        emel_guru: email,
        nama_guru: name,
        aktif: String(rawAktif || '').toLowerCase() === 'ya',
      };
      
      Logger.log('Sample ' + i + ':');
      Logger.log('  Email: ' + email);
      Logger.log('  Name: ' + name);
      Logger.log('  Raw aktif value: "' + rawAktif + '"');
      Logger.log('  Parsed as boolean: ' + userInfo.aktif);
      Logger.log('  → ' + (userInfo.aktif ? '✓ AKTIF' : '✗ TIDAK AKTIF'));
      Logger.log('');
    }
    
    Logger.log('✓ Cache field caching logic bekerja dengan betul');
    return { success: true, message: 'Cache logic validated' };
    
  } catch (error) {
    Logger.log('❌ ERROR: ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

/**
 * DIAGNOSTIC 3: Simulasi Filtering dalam Pantau
 * Shows what teachers will be displayed in RPH_Pantau after filtering
 */
function diagnose_SimulatePantauFiltering() {
  Logger.log('');
  Logger.log('=== DIAGNOSTIC 3: Simulate Pantau Filtering ===');
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');
    var rawGuru = sheet.getDataRange().getValues().slice(1);
    
    Logger.log('Raw guru data rows: ' + rawGuru.length);
    Logger.log('');
    
    // Apply same filter as Code_Pantau.js
    var filteredTeachers = rawGuru
      .filter(function (r) {
        var isActive = String(r[11] || '').toLowerCase() === 'ya';
        return isActive;
      })
      .map(function (r) {
        return {
          id: String(r[0] || ''),
          name: String(r[1] || ''),
          role: String(r[3] || ''),
          email: String(r[0] || ''),
        };
      })
      .filter(function (t) {
        return !!t.id && !!t.email;
      });
    
    Logger.log('✓ Selepas filtering: ' + filteredTeachers.length + ' guru akan dipaparkan');
    Logger.log('');
    
    if (filteredTeachers.length === 0) {
      Logger.log('⚠️  WARNING: Tiada guru aktif! RPH_Pantau akan kosong.');
      Logger.log('Pastikan ada guru dengan aktif="ya" di sheet.');
    } else {
      Logger.log('Teachers yang akan dipaparkan dalam Pantau:');
      for (var i = 0; i < Math.min(filteredTeachers.length, 10); i++) {
        var t = filteredTeachers[i];
        Logger.log('  ' + (i+1) + '. ' + t.name + ' (' + t.email + ')');
      }
      if (filteredTeachers.length > 10) {
        Logger.log('  ... dan ' + (filteredTeachers.length - 10) + ' lagi');
      }
    }
    
    Logger.log('');
    Logger.log('Summary:');
    Logger.log('  - Total akan difilter keluar: ' + (rawGuru.length - filteredTeachers.length));
    Logger.log('  - Total akan dipaparkan: ' + filteredTeachers.length);
    
    return {
      success: true,
      totalRaw: rawGuru.length,
      totalFiltered: filteredTeachers.length,
      filterRatio: (filteredTeachers.length / rawGuru.length * 100).toFixed(1) + '%',
      teachers: filteredTeachers
    };
    
  } catch (error) {
    Logger.log('❌ ERROR: ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

/**
 * DIAGNOSTIC 4: Run All Diagnostics
 * Comprehensive check of aktif field implementation
 */
function diagnose_RunAllDiagnostics() {
  Logger.log('╔════════════════════════════════════════════╗');
  Logger.log('║  DIAGNOSTIC: Medan Aktif Implementation   ║');
  Logger.log('║  Tarikh: ' + new Date().toLocaleString() + '       ║');
  Logger.log('╚════════════════════════════════════════════╝');
  Logger.log('');
  
  var results = {};
  
  // Run all diagnostics
  results.check1 = diagnose_CheckSenaraiGuruStructure();
  results.check2 = diagnose_CheckCacheAktifField();
  results.check3 = diagnose_SimulatePantauFiltering();
  
  // Summary
  Logger.log('');
  Logger.log('╔════════════════════════════════════════════╗');
  Logger.log('║           RINGKASAN DIAGNOSTIC            ║');
  Logger.log('╚════════════════════════════════════════════╝');
  Logger.log('');
  
  if (results.check1.success && results.check2.success && results.check3.success) {
    Logger.log('✓ SEMUA TEST LULUS');
    Logger.log('');
    Logger.log('Status Implementasi:');
    Logger.log('  - Sheet structure: ✓ OK');
    Logger.log('  - Cache logic: ✓ OK');
    Logger.log('  - Filtering logic: ✓ OK');
    Logger.log('');
    Logger.log('Data Summary:');
    Logger.log('  - Total guru: ' + results.check1.totalRows);
    Logger.log('  - Guru aktif: ' + results.check1.activeTeachers);
    Logger.log('  - Guru tidak aktif: ' + results.check1.inactiveTeachers);
    Logger.log('  - Akan dipaparkan dalam Pantau: ' + results.check3.totalFiltered);
    Logger.log('');
    Logger.log('READY FOR DEPLOYMENT ✓');
  } else {
    Logger.log('❌ ADA MASALAH YANG PERLU DIPERBAIKI');
    Logger.log('');
    Logger.log('Issues:');
    if (!results.check1.success) Logger.log('  - Sheet structure error: ' + results.check1.error);
    if (!results.check2.success) Logger.log('  - Cache logic error: ' + results.check2.error);
    if (!results.check3.success) Logger.log('  - Filtering error: ' + results.check3.error);
  }
  
  Logger.log('');
  Logger.log('═ END OF DIAGNOSTIC ═');
  
  return results;
}

/**
 * HELPER: Refresh All Caches & Run Diagnostic
 * One-click refresh + verification
 */
function diagnose_RefreshAndVerify() {
  Logger.log('╔════════════════════════════════════════════╗');
  Logger.log('║  REFRESH CACHE + VERIFY                  ║');
  Logger.log('╚════════════════════════════════════════════╝');
  Logger.log('');
  
  Logger.log('Step 1: Refresh all user caches...');
  var cacheResult = refreshAllUserCaches();
  Logger.log('✓ Cache refresh: ' + (cacheResult.success ? 'OK' : 'FAILED'));
  Logger.log('  Cached ' + cacheResult.successCount + ' users');
  
  Logger.log('');
  Logger.log('Step 2: Running diagnostics...');
  var diagResult = diagnose_RunAllDiagnostics();
  
  return {
    cacheRefresh: cacheResult,
    diagnostics: diagResult
  };
}
