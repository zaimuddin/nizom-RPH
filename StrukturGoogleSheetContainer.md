# Struktur Google Sheet Container bagi sistem nizom RPH

## Laporan struktur bagi sheet `MaklumatSekolah`

| No | A                         | B                                          |
| -- | ------------------------- | ------------------------------------------ |
| 1  | nama_sekolah              | SMK Padang Pak Amat, Pasir Puteh, Kelantan |
| 2  | emel_sekolah              | [EMAIL_ADDRESS]                            |
| 3  | tahun_persekolahan        | 2026 (Number input)                        |
| 4  | hari_cuti_minggu          | Jumaat, Sabtu, Ahad                        |
| 5  | tarikh_mula_persekolahan  | Sunday, 30-Nov-2025 (Date picker)          |
| 6  | tarikh_akhir_persekolahan | Thursday, 3-Dec-2026 (Date picker)         |
| 7  | id_gsheet_rph             | [GSHEET_ID_RPH]                            |
| 8  | id_gdrive_folder_rph      | [GDRIVE_FOLDER_RPH_ID]                     |
| 9  | id_gdrive_folder_salinan  | [GDRIVE_FOLDER_SALINAN_ID]                 |
| 10 | id_gcalendar_rph          | [GCALENDAR_RPH_ID]                         |
| 11 | id_gchat_rph              | [GCHAT_RPH_ID]                             |
| 12 | id_gdoc_templat_rph       | [GDOC_TEMPLAT_RPH_ID]                      |

## Laporan struktur bagi sheet `RPH`

- sheet `RPH` ini dengan struktur sebegini juga wujud dalam setiap sheet peribadi guru

| Lajur (Column) | Nama Bidang (Header) | Contoh Data (Sample Data)                                                       |
| -------------- | -------------------- | ------------------------------------------------------------------------------- |
| A              | id                   | 7eba4bf2-bf38-4e83-b31b-b2a22f036bd5                                            |
| B              | id_jadual            | 049f7e26-b51c-4ebf-ac42-823ee97ec0fe (iaitu dari sheet `JadualGuru`)          |
| C              | emel_guru            | g-99105080@moe-dl.edu.my                                                        |
| D              | tarikh               | 2025-12-21                                                                      |
| E              | mata_pelajaran       | Bahasa Arab                                                                     |
| F              | kelas                | 1 Al-Farabi                                                                     |
| G              | masa                 | 2,3                                                                             |
| H              | bahasa               | BA                                                                              |
| I              | rph                  | (Data Rancangan Pengajaran Harian (RPH) yang terperinci dalam fromat markdown.) |
| J              | refleksi             | (Data refleksi termasuk nilai kosong dan teks.)                                 |
| K              | catatan              | guru_bercuti, guru_bertugasan_luar                                              |
| L              | tarikh_hantar        | 12/22/2025 14:15:43                                                             |
| M              | tarikh_pengesahan    | 12/22/2025 14:15:43                                                             |
| N              | emel_pengesah        | g-95505080@moe-dl.edu.my                                                        |
| O              | pbd                  | (teks format json)                                                              |

## Laporan struktur bagi sheet `JadualGuru`

- sheet `JadualGuru` ini dengan struktur sebegini juga wujud dalam setiap sheet peribadi guru

| Lajur (Column) | Nama Bidang (Header) | Contoh Data (Sample Data)                                                     |
| -------------- | -------------------- | ----------------------------------------------------------------------------- |
| A              | id                   | 049f7e26-b51c-4ebf-ac42-823ee97ec0fe                                          |
| B              | emel_guru            | g-99105080@moe-dl.edu.my                                                      |
| C              | nama_jadual          | Jadual Pertama                                                                |
| D              | jadual_bermula       | 2025-12-01                                                                    |
| E              | jadual_berakhir      | 2026-04-30                                                                    |
| F              | hari                 | AHAD, ISNIN, SELASA, RABU, KHAMIS                                             |
| G              | mata_pelajaran       | Bahasa Arab, Bahasa Melayu, Matematik                                         |
| H              | kelas                | 1 Al-Farabi, 3 Al-Farabi, 2 Al-Baihaqi, 3 Al-Farabi,3 Al-Baihaqi, 2 Al-Farabi |
| I              | masa                 | 2,3, 9,10,11                                                                  |
| J              | perkara_rph          | (teks format json)                                                            |

## Laporan struktur bagi sheet `SenaraiGuru`

| Lajur (Column) | Nama Bidang (Header) | Contoh Data (Sample Data)                               |
| -------------- | -------------------- | ------------------------------------------------------- |
| A              | emel_guru            | g-01010101@moe-dl.edu.my, pentadbir_sekolah@sekolah.edu |
| B              | nama_guru            | NORSALINA BINTI ABDUL GHANI, MOHD SHAHRILL BIN JAPLUS   |
| C              | panggilan            | Cikgu, Teacher, Ustaz, Sir                              |
| D              | jawatan              | Pengetua, Penolong Kanan Pentadbiran, Guru Bahasa Arab  |
| E              | sapaan               | Assalamualaikum, Hai, (Kosong)                          |
| F              | url_foto             | (Kosong), url/gambar_saya.jpg                           |
| G              | ia_pengesah_rph      | ya, (default Kosong)                                    |
| H              | ia_pentadbir_sekolah | ya, (default Kosong)                                    |
| I              | ia_pengurus_nizom    | ya, (default Kosong)                                    |
| J              | ia_pelawat           | ya, (default Kosong)                                    |
| K              | tema_ui              | Gelap, Cerah (default Cerah)                            |
| L              | aktif                | ya, Kosong (default "ya")                               |
| M              | id_gsheet_rph        | 1wt45kD_YMtiQp1OizWm2URYuQFvPrQw3xKzJpO-Gn4k            |
| N              | id_gdrive_folder_rph | 1APp3Z4-xXiC2h4iqTXmRCZnJTPHHyX8s                       |
| O              | id_gcalendar_rph     | 1t7wjsG2re6CDX11PtHOq0v_T4BwqNLZ6bhgDEjh715c            |

## Laporan struktur bagi sheet `MataPelajaran`

| Lajur (Column) | Nama Bidang (Header) |                                                            Contoh Data (Sample Data)                                                            |
| :------------: | :------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------: |
|       A       |    mata_pelajaran    |                       Asas Sains Komputer, Bahasa Arab, Bahasa Inggeris, Bahasa Melayu, Biologi, Fizik, Geografi, Sejarah                       |
|       B       |   tingkatan_tahun   |                                                                  1, 2, 3, 4, 5                                                                  |
|       C       |      bahasa_rph      |                                                   Bahasa Melayu, Bahasa Arab, Bahasa Inggeris                                                   |
|       D       |     perkara_rph     | Bidang\|Tajuk\|Kemahiran\|Standard Kandungan\|Standard Pembelajaran\|Standard Prestasi\|Strategi Pengajaran dan Pembelajaran\|Aktiviti\|Refleksi |

### Contoh Data Penuh bagi sheet `MataPelajaran`:

| A                   | B               | C               | D            |                                 |                               |                                 |                             |                           |                                                          |                |                                             |
| ------------------- | --------------- | --------------- | ------------ | ------------------------------- | ----------------------------- | ------------------------------- | --------------------------- | ------------------------- | -------------------------------------------------------- | -------------- | ------------------------------------------- |
| mata_pelajaran      | tingkatan_tahun | bahasa_rph      | perkara_rph  |                                 |                               |                                 |                             |                           |                                                          |                |                                             |
| Asas Sains Komputer | 1               | Bahasa Melayu   | Bidang       | Tajuk                           | Kemahiran                     | Standard Kandungan              | Standard Pembelajaran       | Standard Prestasi         | Strategi Pengajaran dan Pembelajaran                     | Aktiviti       | Refleksi                                    |
| Asas Sains Komputer | 2               | Bahasa Melayu   | Bidang       | Tajuk                           | Kemahiran                     | Standard Kandungan              | Standard Pembelajaran       | Standard Prestasi         | Strategi Pengajaran dan Pembelajaran                     | Aktiviti       | Refleksi                                    |
| Asas Sains Komputer | 3               | Bahasa Melayu   | Bidang       | Tajuk                           | Kemahiran                     | Standard Kandungan              | Standard Pembelajaran       | Standard Prestasi         | Strategi Pengajaran dan Pembelajaran                     | Aktiviti       | Refleksi                                    |
| Bahasa Arab         | 1               | Bahasa Arab     | الوحدة | المهارات اللغوية | الوحدات اللغوية | مِعيار المُحتَوى | مِعيار التعلّم | مِعيار الأداء | استراتيجيّات التدريس والتعلّم | الأنشطة | المُلاحَظَة الذَاتِيّة |
| Bahasa Arab         | 2               | Bahasa Arab     | الوحدة | المهارات اللغوية | الوحدات اللغوية | مِعيار المُحتَوى | مِعيار التعلّم | مِعيار الأداء | استراتيجيّات التدريس والتعلّم | الأنشطة | المُلاحَظَة الذَاتِيّة |
| Bahasa Arab         | 3               | Bahasa Arab     | الوحدة | المهارات اللغوية | الوحدات اللغوية | مِعيار المُحتَوى | مِعيار التعلّم | مِعيار الأداء | استراتيجيّات التدريس والتعلّم | الأنشطة | المُلاحَظَة الذَاتِيّة |
| Bahasa Inggeris     | 1               | Bahasa Inggeris | Domain       | Title                           | Skill                         | Content Standard                | Learning Standard           | Performance Standard      | Teaching and Learning Strategies                         | Activities     | Reflection                                  |
| Bahasa Inggeris     | 2               | Bahasa Inggeris | Domain       | Title                           | Skill                         | Content Standard                | Learning Standard           | Performance Standard      | Teaching and Learning Strategies                         | Activities     | Reflection                                  |
| Bahasa Inggeris     | 3               | Bahasa Inggeris | Domain       | Title                           | Skill                         | Content Standard                | Learning Standard           | Performance Standard      | Teaching and Learning Strategies                         | Activities     | Reflection                                  |
| Bahasa Inggeris     | 4               | Bahasa Inggeris | Domain       | Title                           | Skill                         | Content Standard                | Learning Standard           | Performance Standard      | Teaching and Learning Strategies                         | Activities     | Reflection                                  |
| Bahasa Inggeris     | 5               | Bahasa Inggeris | Domain       | Title                           | Skill                         | Content Standard                | Learning Standard           | Performance Standard      | Teaching and Learning Strategies                         | Activities     | Reflection                                  |
| Bahasa Melayu       | 1               | Bahasa Melayu   | Bidang       | Tajuk                           | Kemahiran                     | Standard Kandungan              | Standard Pembelajaran       | Standard Prestasi         | Strategi Pengajaran dan Pembelajaran                     | Aktiviti       | Refleksi                                    |

## Laporan struktur bagi sheet `KelasMurid`

| Lajur (Column) | Nama Bidang (Header) |                                                        Contoh Data (Sample Data)                                                        |
| :------------: | :------------------: | :--------------------------------------------------------------------------------------------------------------------------------------: |
|       A       |      nama_kelas      |                                                     1 ASPIRASI, 1 BESTARI, 2 EFEKTIF                                                     |
|       B       |   nama_guru_kelas   |                                                HARTINI BT HASAN, FAUZIYAH BINTI MOHD ZAIN                                                |
|       C       |     murid_murid     | ADNI AQEELA BINTI AMIRRUDDIN\|ADRIANA MALAEKA ADNI BINTI NORAZHARI\|ILLYYINA QISTINA BINTI KARIMON ARIFFIN\|MARISSA ARDIANA BINTI MAZLAN |

### Contoh Data Penuh bagi sheet `KelasMurid`:

| nama_kelas | nama_guru_kelas              | murid_murid                                                                                                                                                                                                                                                                                                                        |
| ---------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 ASPIRASI | HARTINI BT HASAN             | ADNI AQEELA BINTI AMIRRUDDIN\|ADRIANA MALAEKA ADNI BINTI NORAZHARI\|ILLYYINA QISTINA BINTI KARIMON ARIFFIN\|MARISSA ARDIANA BINTI MAZLAN\|MARYAM AWLIYA BINTI MUHAMMAD IMRAN JAMBAI\|MOHAMAD AIDIQ MUKHRIZ BIN KASUMI\|MOHAMAD AIRIEL ZAFRIEL BIN MOHD AZARIFF\|MOHAMAD DANISH RAYYAN BIN MOHAMAD                                  |
| 1 BESTARI  | FAUZIYAH BINTI MOHD ZAIN     | AHMAD ZUNNUR HANIF BIN AHMAD ZUBIR\|ALLYSHA NUR ADRIANNA ZARRA BINTI ZULKEFLI\|CHE SAFIYYA HUSNA BINTI CHE ZA AZLIN\|DANIEL RAYYAN BIN MOHD IRWAN\|MOHAMMAD AMER ARSYAAD BIN AHMAD\|MUHAMAD DANISH HAIKAL BIN MD HASANUL\|MUHAMMAD ADAM FARISH BIN HAFIZUL\|MUHAMMAD ADIEF DARWISH BIN MOHD KHAIRUL\|MUHAMMAD AZRAIN BIN MOHD ALIF |
| 1 CEKAL    | MOHD JEMS FRIZOL BIN IBRAHIM | AAISYATUN NAZIIHAH BINTI MOHD ASUHAN\|KHAIRUL AMMAR BIN KHAIRUL ANUAR\|MUHAMAD ZAIM HAIQAL BIN MOHD FAIZAL\|MUHAMMAD AIMAN HAKIM BIN MOHD HAMIZA\|MUHAMMAD AIMAN MUSLIM BIN MUHAMMAD KHOLID\|MUHAMMAD AKALIL ZUHRI BIN MOHD ALI                                                                                                    |


## Laporan struktur bagi sheet `AIPrompt`

| Lajur (Column) | Nama Bidang (Header) |                 Contoh Data (Sample Data)                 |
| :------------: | :------------------: | :--------------------------------------------------------: |
|       A       |       Function       | handleGenerateAI, handleTranslateDay, handleMergeProcess |
|       B       |   Prompt Tambahan   |    [Teks prompt dengan maklumat yang lebih terperinci]    |


### Struktur Sheet "AIPrompt"

| A (Function)       | B (Prompt Tambahan)        |
| ------------------ | -------------------------- |
| handleGenerateAI   | [Prompt untuk Generate AI] |
| handleTranslateDay | [Prompt untuk Translation] |
| handleMergeProcess | [Prompt untuk Merge]       |
