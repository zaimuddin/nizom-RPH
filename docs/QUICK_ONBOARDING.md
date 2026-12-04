# Onboarding Pantas nizom RPH (Guru, Pentadbir & Pelawat)

Dokumen 1 halaman ini membantu guru, pengesah, pelawat, dan pengurus sistem mula menggunakan **nizom RPH** versi **multi-sesi / multi-tahun** dalam masa 5–15 minit.

## 1) Apa Itu nizom RPH

**nizom RPH** ialah sistem pengurusan Rancangan Pengajaran Harian (RPH) berasaskan Google Apps Script + Google Sheets + Google Drive yang menyokong **berbilang sesi/tahun persekolahan** (`2026`, `2027`, dan seterusnya) dalam satu sistem bersepadu. Anda boleh:

- bertukar antara sesi persekolahan semasa dengan sesi lepas atau akan datang secara terus,
- mengurus jadual pengajaran dan kandungan RPH harian/mingguan mengikut sesi,
- menyemak dan menyalin RPT/Perkara RPH dalam modul Panitia (termasuk salin RPT dari sesi lepas),
- membuat pemantauan dan pengesahan RPH mengikut peranan,
- menjana dokumen Google Doc/PDF dan menghantar e-mel mingguan,
- menggunakan bantuan Gemini AI untuk draf RPH, terjemahan, penggabungan teks, dan JSON Perkara RPH.

## 2) Peranan Pengguna

### Guru
- **Modul utama**: Jadual, Entri RPH, Rekod, Panitia (RPT/Perkara RPH), Profil.
- **Fokus harian**: Kemas kini jadual sesi aktif, tulis & simpan RPH, semak status penghantaran, serta salin RPH/RPT daripada sesi lepas jika perlu.

### Pengesah RPH / Pentadbir Sekolah
- **Modul utama**: Pantau (semakan & pengesahan), Rekod, Panitia.
- **Fokus harian**: Pantau penghantaran mingguan guru dalam sesi dipilih, sahkan atau batalkan pengesahan RPH mengikut polisi sekolah.

### Pelawat (`ia_pelawat`)
- **Modul utama**: Pantau (**baca-sahaja**).
- **Batasan akses**: Boleh meneliti status penghantaran dan kandungan RPH guru bagi pemantauan, tetapi **tidak boleh** mengesah/membatalkan pengesahan, menulis, memadam, atau menerima notifikasi pengesahan.

### Pengurus nizom (Pentadbir Sistem)
- **Modul utama**: Urusnizom (5 tab: `Pengurusan Sesi/Tahun`, `Pengurusan Guru`, `Maklumat Sekolah`, `Tetapan AI`, `Diagnostik`).
- **Fokus operasi**: Mewujudkan sesi/tahun baharu, mengurus cuti sesi dan status `aktif`/`arkib`, mengimbas `SenaraiGSGuru`, mengurus guru & peranan, menyelenggara `TetapanAsas` dan `AIPrompt`, serta menjalankan audit kebenaran Drive.

## 3) Penukar Sesi & Mod Arkib

- **Pemilih Sesi di Header**: Di sebelah kiri pil profil (`user-profile-pill`), terdapat dropdown padat tahun/nama sesi (diambil daripada `senarai_sesi`). Pilihan lalai ialah sesi semasa (`sesi_semasa`).
- **Had Akses Modul Peribadi (`NO_PERSONAL_SHEET`)**: Pada halaman peribadi (**Entri RPH**, **Jadual**, **Rekod**), anda hanya boleh bertukar ke sesi yang mempunyai fail **Google Sheet Persendirian** anda dalam `SenaraiGSGuru` sesi tersebut. Jika tiada rekod peribadi dalam sesi yang dipilih, notis makluman akan dipaparkan dan sesi semasa dikekalkan. Halaman umum (**Dashboard**, **Pantau**, **Panitia**, **Profil**, **Urusnizom**) boleh bertukar sesi secara bebas.
- **Mod Arkib (`status_sesi = arkib`)**: Apabila sesuatu sesi diarkibkan, sepanduk baca-sahaja (`SessionReadOnlyBanner`) dipaparkan dan semua butang simpan/ubah/padam/sahkan dikunci. Anda masih boleh melihat rekod lama, mengeksport Google Doc/PDF, menyalin hari RPH dari sesi arkib ke sesi aktif, dan menyalin RPT Panitia dari sesi lepas.

## 4) 5 Minit Pertama (Semua Pengguna)

1. Log masuk menggunakan akaun Google rasmi yang didaftarkan dalam `SenaraiGuru`.
2. Semak tahun sesi yang dipaparkan pada dropdown penukar sesi di sebelah kiri pil profil.
3. Buka **Profil** dan sahkan maklumat asas:
   - panggilan, jawatan, sapaan, foto profil (`id_foto`),
   - tema UI (`cerah` atau `gelap`).
4. Buka **Jadual** dan pastikan jadual aktif bagi sesi berkenaan tersedia.
5. Buka **Entri RPH**, pilih minggu + kelas, isi dan simpan sekurang-kurangnya 1 entri.
6. Semak **Rekod** untuk mengesahkan data berjaya disimpan dan boleh dieksport.

## 5) Aliran Harian Guru

1. Semak **Jadual** jika terdapat perubahan waktu/subjek bagi sesi aktif.
2. Buka **Entri RPH**:
   - pilih minggu (tetingkap minggu: `M1 .. minggu semasa+2` untuk sesi aktif, atau semua minggu untuk sesi lepas),
   - pilih kelas, isi RPH, atau gunakan Gemini AI untuk menjana draf awal / menterjemah / menggabung teks,
   - jika perlu, gunakan fungsi salin hari untuk memindahkan RPH (termasuk imej lampiran) dari sesi lepas ke sesi aktif.
3. Simpan entri hari berkenaan; semak **Panitia** sekiranya perlu merujuk Perkara RPH atau menyalin RPT dari sesi terdahulu ke sesi aktif.
4. Buka **Rekod** untuk semakan kelengkapan, janaan Google Doc (`Templat Gabungan RPH`) / PDF, dan penghantaran mingguan.

> **Petua**: Sentiasa semak semula kandungan RPH sebelum dihantar, walaupun draf awal dijana dengan bantuan AI.

## 6) Aliran Harian Pengesah, Pentadbir & Pelawat

1. Buka **Pantau** dan pilih sesi yang ingin disemak melalui penukar sesi.
2. Tapis mengikut minggu, status penghantaran, atau guru tertentu.
3. Klik kad/rekod RPH untuk membaca kandungan lengkap guru.
4. **Pengesah / Pentadbir**: Klik sah atau batal sah mengikut polisi sekolah (hanya aktif apabila sesi berstatus `aktif`). **Pelawat** hanya melihat kandungan dalam mod baca-sahaja.
5. Gunakan **Rekod** untuk rujukan sejarah atau semakan silang.

## 7) Langkah Ringkas Pengurus nizom (Admin)

1. Buka **Urusnizom** (5 tab):
   - **Pengurusan Sesi/Tahun**: Tambah sesi baharu (`tahun_persekolahan`, `hari_cuti_minggu`, `tarikh_mula_persekolahan`, `tarikh_akhir_persekolahan`), urus `KalendarCuti` sesi, tukar status `aktif`/`arkib`, tetapkan `sesi_semasa`, atau jalankan **Imbas `SenaraiGSGuru`** (`apiScanSenaraiGSGuru`). *(Ubah nama atau padam sesi hanya dibenarkan jika folder sesi masih kosong tanpa Sheet Persendirian guru.)*
   - **Pengurusan Guru**: Urus senarai guru dalam `SenaraiGuru` termasuk peranan `ia_pelawat` (`Pelawat`), jana infrastruktur guru bagi sesi dipilih, dan jalankan audit perkongsian Drive (`apiAuditAndSyncPermissions`).
   - **Maklumat Sekolah**: Kemas kini `TetapanAsas` (nama/emel sekolah, `id_logo_sekolah`, `id_gdoc_templat_rph`, `id_folder_perkara_rph`, `id_folder_foto_guru`, metadata deployment).
   - **Tetapan AI**: Urus `GEMINI_API_KEYS` serta 4 prompt dalam `AIPrompt` (`handleGenerateAI`, `handleTranslateDay`, `handleMergeProcess`, `PANITIA_PROCESS_PERKARA_JSON`).
   - **Diagnostik**: Semak status `TetapanAsas`, Owner Relay, dan penyenggaraan pasca-deploy mengikut sesi.

## 8) Kesilapan Lazim & Tindakan Segera

### Pertukaran sesi gagal (`NO_PERSONAL_SHEET`)
- Guru belum mempunyai fail Sheet Persendirian dalam `SenaraiGSGuru` bagi sesi yang dipilih (lazimnya sesi lepas yang guru belum bertugas/mengguna sistem).
- Kekalkan sesi aktif semasa, atau minta Pengurus menjalankan penjanaan infrastruktur / **Imbas `SenaraiGSGuru`** jika fail sebenarnya telah wujud di folder sesi.

### Butang simpan / sahkan terkunci (Mod Arkib)
- Sesi yang dipilih berstatus `arkib` (`status_sesi = arkib`). Tukar kembali ke sesi `aktif` pada penukar sesi untuk melakukan penulisan atau pengesahan.

### Data nampak lambat dikemas kini / cache tidak selari
- Klik **Segarkan Cache Peribadi** di halaman **Profil** atau muat semula halaman. Sistem menggunakan penyegerakan queue ke Sheet Sesi dan cache terasing mengikut sesi.

### Tidak boleh akses modul atau hanya mod baca-sahaja
- Semak peranan (`ia_pengesah_rph`, `ia_pentadbir_sekolah`, `ia_pengurus_nizom`, `ia_pelawat`) dan status `aktif` dalam `SenaraiGuru`.

### AI tidak memberi respons atau gambar profil tidak muncul
- Untuk AI, teruskan kerja secara manual dan maklumkan Pengurus untuk menyemak `GEMINI_API_KEYS`.
- Untuk gambar profil, muat naik semula dari **Profil** (disimpan ke folder `FotoGuru` dan dipaut melalui `id_foto`).

## 9) Senarai Semak Hari Pertama

- [ ] Sesi aktif yang betul dipilih pada penukar sesi
- [ ] Profil (`id_foto`, panggilan, jawatan, sapaan) & tema UI dikemas kini
- [ ] Jadual aktif bagi sesi semasa disahkan
- [ ] Sekurang-kurangnya 1 RPH berjaya disimpan dan kelihatan dalam Rekod
- [ ] (Pengesah/Pentadbir) Sekurang-kurangnya 1 semakan/pengesahan di Pantau berjaya dibuat
- [ ] (Pelawat) Paparan baca-sahaja di Pantau dapat dibuka dengan betul
- [ ] (Pengurus) `TetapanAsas`, sesi semasa + `KalendarCuti`, peranan guru, dan `SenaraiGSGuru` disahkan

## 10) Rujukan Cepat

- Gambaran & panduan sistem: [README.md](../README.md)
- Struktur Sheet Sistem, Sheet Sesi & Drive: [StrukturGoogleSheetMultiSesi.md](../StrukturGoogleSheetMultiSesi.md)
- Panduan teknikal & agen pembangun: [GEMINI.md](../GEMINI.md), [AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md)

---

Versi: Onboarding Pantas v2 (Multi-Sesi)  
Bahasa: Melayu  
Sasaran: Guru, Pengesah, Pentadbir, Pelawat, dan Pengurus nizom
