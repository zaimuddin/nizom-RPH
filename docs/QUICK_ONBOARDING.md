# Onboarding Pantas nizom RPH (Guru + Pentadbir)

Dokumen 1 halaman ini membantu guru dan pentadbir baharu mula menggunakan nizom RPH dalam masa 5-15 minit.

## 1) Apa Itu nizom RPH

nizom RPH ialah sistem pengurusan Rancangan Pengajaran Harian berasaskan Google Apps Script + Google Sheets. Anda boleh:
- urus jadual pengajaran,
- menulis dan menyimpan RPH harian/mingguan,
- membuat semakan/pengesahan RPH,
- menjana dokumen dan menghantar e-mel,
- menggunakan bantuan AI untuk cadangan kandungan RPH.

## 2) Peranan Pengguna

### Guru
- Modul utama: Jadual, Entri RPH, Rekod, Profil
- Fokus harian: kemas kini jadual, tulis RPH, semak status penghantaran

### Pengesah RPH / Pentadbir Sekolah
- Modul utama: Pantau (pengesahan), Rekod
- Fokus harian: semakan penghantaran guru, verifikasi RPH, pemantauan ringkas

### Pengurus nizom (Pentadbir Sistem)
- Modul utama: Urusnizom
- Fokus operasi: tetapan sekolah, pengurusan guru, konfigurasi AI, audit permission

## 3) 5 Minit Pertama (Semua Pengguna)

1. Log masuk dengan akaun Google yang berdaftar dalam SenaraiGuru.
2. Buka Profil dan semak maklumat asas:
   - panggilan,
   - jawatan,
   - sapaan,
   - tema UI (`cerah`, `charcoal`, `midnight`, `obsidian`).
3. Buka Jadual dan sahkan jadual aktif.
4. Buka Entri RPH, pilih minggu + kelas, isi sekurang-kurangnya 1 entri.
5. Simpan dan semak di Rekod untuk pastikan data direkodkan.

## 4) Aliran Harian Guru (Ringkas)

1. Buka Jadual jika ada perubahan masa/subjek.
2. Buka Entri RPH:
   - pilih minggu,
   - pilih kelas,
   - isi kandungan RPH,
   - guna AI jika perlu untuk draf awal.
3. Simpan entri hari berkenaan.
4. Semak Rekod untuk pengesahan data dan status.

Petua: pastikan kandungan RPH disemak semula sebelum hantar, walaupun draf dibantu AI.

## 5) Aliran Harian Pengesah/Pentadbir

1. Buka Pantau untuk lihat status penghantaran.
2. Tapis ikut minggu/guru jika perlu.
3. Semak kandungan RPH dan buat sah/nyahsah mengikut polisi sekolah.
4. Gunakan Rekod untuk rujukan sejarah jika perlukan semakan silang.

## 6) Langkah Ringkas Pengurus nizom (Admin)

1. Buka Urusnizom.
2. Semak tetapan sekolah (MaklumatSekolah).
3. Semak senarai guru dan status peranan.
4. Semak konfigurasi AI:
   - `GEMINI_API_KEYS`
   - prompt tambahan (generate/translate/merge).
5. Jalankan audit permission secara berkala.

## 7) Kesilapan Lazim & Tindakan Segera

### Data nampak lambat dikemas kini
- Refresh halaman dan semak semula selepas seketika.
- Sistem menggunakan penyegerakan berperingkat (queue) untuk sebahagian aliran.

### Tidak boleh akses modul tertentu
- Semak peranan akaun dalam SenaraiGuru.
- Minta pengurus sistem sahkan status role.

### AI tidak memberi respons
- Teruskan kerja secara manual dahulu.
- Maklumkan kepada pengurus untuk semakan kunci API/konfigurasi AI.

### Gambar profil tidak muncul
- Muat naik semula dari Profil.
- Pastikan sambungan stabil semasa upload.

## 8) Senarai Semak Hari Pertama

- [ ] Profil dikemas kini
- [ ] Tema UI dipilih
- [ ] Jadual aktif disahkan
- [ ] Sekurang-kurangnya 1 RPH berjaya disimpan
- [ ] Rekod berjaya dipaparkan
- [ ] (Pengesah/Pentadbir) sekurang-kurangnya 1 semakan di Pantau
- [ ] (Pengurus) tetapan sekolah + role guru disemak

## 9) Rujukan Cepat

- Gambaran sistem: `README.md`
- Panduan teknikal dalaman: `GEMINI.md`
- Panduan operasi agen/dev: `AGENTS.md`
- Rujukan struktur data: `StrukturGoogleSheetContainer.md`

---

Versi: Onboarding Pantas v1
Bahasa: Melayu
Sasaran: Guru dan pentadbir baharu
