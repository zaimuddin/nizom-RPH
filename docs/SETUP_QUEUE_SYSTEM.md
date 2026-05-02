# Setup Queue System untuk Jadual Sync

## Pengenalan

Sistem queue telah dibangunkan untuk meningkatkan keselamatan dan prestasi sync jadual ke Container Sheet. Dengan sistem ini:

- **Container Sheet tidak perlu dishare** kepada semua guru
- **Time Trigger** (Owner) yang handle sync ke Container Sheet
- **Queue system** membolehkan multiple submissions per user tanpa overwrite
- **Automatic cleanup** untuk elakkan Script Properties penuh

## Arkitektur

```
User Web App (simpanJadual)
   ↓
Private Sheet (JadualGuru)
   ↓
Script Properties Queue (QUEUE_<timestamp>_<random>)
   ↓
Time Trigger (processAllQueues) - runs every 5 minutes as Owner
   ↓
Container Sheet (JadualGuru)
   ↓
Delete processed queue entry
```

## Setup Langkah-Langkah

### 1. Setup Time Trigger untuk Process Queue

Jalankan fungsi ini **SEKALI SAHAJA** melalui Apps Script Editor:

```javascript
setupJadualSyncTrigger();
```

**Cara jalankan:**

1. Buka Apps Script Editor
2. Pilih fungsi `setupJadualSyncTrigger` dari dropdown
3. Klik Run (▶️)
4. Authorize jika diminta

**Apa yang berlaku:**

- Time trigger akan dicipta untuk run `processAllQueues` setiap 5 minit
- Trigger akan run sebagai Owner (script owner)
- Jika trigger lama wujud (`processJadualQueue`/`processRphQueue`), ia akan dimigrasi automatik

### 2. Setup Daily Cleanup Trigger (Optional)

Jalankan fungsi ini **SEKALI SAHAJA** untuk cleanup queue entries yang lama:

```javascript
setupDailyCleanupTrigger();
```

**Cara jalankan:**

1. Buka Apps Script Editor
2. Pilih fungsi `setupDailyCleanupTrigger` dari dropdown
3. Klik Run (▶️)

**Apa yang berlaku:**

- Daily trigger akan dicipta untuk run `cleanupStaleQueueEntries` pada 2 AM
- Queue entries yang lebih 24 jam akan dipadam
- Prevent Script Properties dari penuh

### 3. Verify Triggers

Semak triggers telah dicipta dengan betul:

1. Buka Apps Script Editor
2. Klik ikon jam (⏰) di sidebar kiri - "Triggers"
3. Pastikan ada 2 triggers:
   - `processAllQueues` - Time-driven, Every 5 minutes
   - `cleanupStaleQueueEntries` - Time-driven, Day timer, 2am-3am

### 4. Uji Queue System

Untuk menguji queue system berfungsi:

```javascript
// 1. Check queue status (should be empty initially)
apiGetQueueStatus();

// 2. Simpan jadual melalui UI (RPH_Jadual.html)

// 3. Check queue status lagi (should have 1 pending entry)
apiGetQueueStatus();

// 4. Tunggu 5 minit untuk trigger process

// 5. Check queue status lagi (should be empty - processed)
apiGetQueueStatus();

// 6. Verify data di Container Sheet
```

## Troubleshooting

### Queue tidak diproses

**Gejala:** Queue entries masih pending selepas 5+ minit

**Penyelesaian:**

1. Semak trigger masih aktif (Triggers page)
2. Semak Executions log untuk ralat:
   - Klik ikon list (☰) di sidebar
   - Pilih "Executions"
   - Cari entry `processAllQueues`
   - Baca error message jika ada
3. Test manual: Jalankan `processAllQueues()` secara manual

### Script Properties penuh

**Gejala:** Error "Properties exceeded maximum size"

**Penyelesaian:**

1. Jalankan manual cleanup:
   ```javascript
   cleanupStaleQueueEntries();
   ```
2. Setup daily cleanup trigger jika belum (lihat langkah 2)
3. Kurangkan frequency jika perlu (e.g. setiap 3 minit instead of 5)

### Container Sheet tidak update

**Gejala:** Private sheet ada data, tetapi Container Sheet kosong

**Penyelesaian:**

1. Check queue status - ada entry tertinggal?
2. Check Container Sheet permissions - Owner boleh akses?
3. Check Executions log untuk error
4. Test manual: Call `processAllQueues()` secara manual

## API Functions

### Untuk Admin/Debugging

```javascript
// Check queue status
apiGetQueueStatus();
// Returns: { totalPending: 0, entries: [...] }

// Process queue manually (testing)
processAllQueues();

// Cleanup stale entries manually
cleanupStaleQueueEntries();
// Returns: number of entries cleaned

// Setup/reset triggers
setupJadualSyncTrigger();
setupDailyCleanupTrigger();
```

## Nota Keselamatan

1. **Container Sheet Permission:**
   - Sekarang Container Sheet hanya perlu diberi akses kepada Script Owner
   - Guru tidak perlu edit permission ke Container Sheet
   - Lebih selamat dan mudah manage

2. **Script Properties Quota:**
   - Maximum 500KB per property store
   - Queue entries akan auto-cleanup selepas 24 jam
   - Monitor queue size dengan `apiGetQueueStatus()`

3. **Trigger Quota:**
   - Time trigger: 90 minit/hari (cukup untuk 5-minute intervals)
   - Jika exceeded, sistem auto-retry next trigger run

## File Changes

### Code.js (NEW Functions)

- `queueJadualSync()` - Add jadual to queue
- `getQueueEntries()` - Get pending entries
- `deleteQueueEntry()` - Delete processed entry
- `cleanupStaleQueueEntries()` - Cleanup old entries
- `processJadualQueue()` - Main processing function (Owner)
- `processRphQueue()` - Main processing function RPH (Owner)
- `processAllQueues()` - Combined processor (Jadual + RPH + Profil)
- `syncJadualToContainerAsOwner()` - Sync as Owner
- `setupJadualSyncTrigger()` - Setup time trigger
- `setupDailyCleanupTrigger()` - Setup cleanup trigger
- `apiGetQueueStatus()` - Check queue status

### Code_Jadual.js (MODIFIED)

- `simpanJadual()` - Now calls `queueJadualSync()` instead of direct sync
- `syncJadualToContainer()` - REMOVED (replaced by Owner version)

## Maintenance

### Monthly Check

1. Review Executions log untuk errors pattern
2. Check queue backlog: `apiGetQueueStatus()`
3. Verify triggers still active

### Yearly Review

1. Review trigger frequency - still optimal?
2. Check Script Properties usage
3. Update cleanup threshold jika perlu

---

**Setup Date:** {{ DATE }}
**Setup By:** {{ ADMIN }}
**Script Version:** 2.0 (Queue System)
