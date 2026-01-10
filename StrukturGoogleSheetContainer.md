# Struktur Google Sheet Container bagi sistem nizom RPH

## Laporan struktur bagi sheet `RPH`

 Lajur (Column) | Nama Bidang (Header) | Contoh Data (Sample Data)                                                                                                                              
----------------|----------------------|----------------------------------------
 A              | id                   | 7eba4bf2-bf38-4e83-b31b-b2a22f036bd5 
 B              | id_jadual            | 049f7e26-b51c-4ebf-ac42-823ee97ec0fe (iaitu dari sheet `JadualGuru`)
 C              | emel_guru            | g-99105080@moe-dl.edu.my 
 D              | tarikh               | 2025-12-21 
 E              | mata_pelajaran       | Bahasa Arab 
 F              | kelas                | 1 Al-Farabi 
 G              | masa                 | 2,3 
 H              | bahasa               | BA 
 I              | rph                  | (Data Rancangan Pengajaran Harian (RPH) yang terperinci dalam fromat markdown.)                                                                                                
 J              | refleksi             | (Data refleksi termasuk nilai kosong dan teks.)                                                                  
 K              | catatan              | guru_bercuti, guru_bertugasan_luar                                                                                                                                         
 L              | tarikh_hantar        | 12/22/2025 14:15:43 
 M              | tarikh_pengesahan    | 12/22/2025 14:15:43                                                                                                                                        
 N              | emel_pengesah        | g-95505080@moe-dl.edu.my                                                                                                                                        
 O              | pbd                  | (teks format json)                                                                                                                                          

## Laporan struktur bagi sheet `JadualGuru`

 Lajur (Column) | Nama Bidang (Header) | Contoh Data (Sample Data)                                                       
----------------|----------------------|--------------------------------------
 A              | id                   | 049f7e26-b51c-4ebf-ac42-823ee97ec0fe 
 B              | emel_guru            | g-99105080@moe-dl.edu.my                                                        
 C              | nama_jadual          | Jadual Pertama                                                                  
 D              | jadual_bermula       | 2025-12-01                                                                      
 E              | jadual_berakhir      | 2026-04-30                                                                      
 F              | hari                 | AHAD, ISNIN, SELASA, RABU, KHAMIS                                               
 G              | mata_pelajaran       | Bahasa Arab, Bahasa Melayu, Matematik                                           
 H              | kelas                | 1 Al-Farabi, 3 Al-Farabi, 2 Al-Baihaqi, 3 Al-Farabi,3 Al-Baihaqi, 2 Al-Farabi   
 I              | masa                 | 2,3, 9,10,11                                         
 J              | perkara_rph          | (teks format json)                                                                        

## Laporan struktur bagi sheet `SenaraiGuru`

| Lajur (Column) | Nama Bidang (Header)       | Contoh Data (Sample Data)                               |
|----------------|----------------------------|---------------------------------------------------------|
| A              | emel_guru                  | g-01010101@moe-dl.edu.my, pentadbir_sekolah@sekolah.edu |
| B              | nama_guru                  | NORSALINA BINTI ABDUL GHANI, MOHD SHAHRILL BIN JAPLUS   |
| C              | panggilan                  | Cikgu, Teacher, Ustaz, Sir                              |
| D              | jawatan                    | Pengetua, Penolong Kanan Pentadbiran, Guru Bahasa Arab  |
| E              | sapaan                     | Assalamualaikum, Hai, (Kosong)                          |
| F              | url_foto                   | (Kosong), url/gambar_saya.jpg                           |
| G              | ia_pengesah_rph            | ya, (Kosong)                                            |
| H              | ia_pentadbir_sekolah       | ya, (Kosong)                                            |
| I              | ia_pengurus_nizom          | ya, (Kosong)                                            |
| J              | ia_pelawat                 | ya, (Kosong)                                            |
| K              | tema_ui                    | Gelap, (Kosong)                                         |

## Laporan struktur bagi sheet `MataPelajaran`

| Lajur (Column) | Nama Bidang (Header)         | Contoh Data (Sample Data)                                                                           |
| :------------: | :--------------------------: | :-------------------------------------------------------------------------------------------------: |
| A              | mata_pelajaran               | Asas Sains Komputer, Bahasa Arab, Bahasa Inggeris, Bahasa Melayu, Biologi, Fizik, Geografi, Sejarah |
| B              | tingkatan_tahun              | 1, 2, 3, 4, 5                                                                                       |
| C              | bahasa_rph                   | Bahasa Melayu, Bahasa Arab, Bahasa Inggeris                                                         |
| D              | perkara_rph                  | Bidang\|Tajuk\|Kemahiran\|Standard Kandungan\|Standard Pembelajaran\|Standard Prestasi\|Strategi Pengajaran dan Pembelajaran\|Aktiviti\|Refleksi |


