<h1>nizom RPH - Sistem Pengurusan Rancangan Pengajaran Harian Digital</h1>
<p><strong>nizom RPH</strong> adalah sebuah aplikasi web (Web App) berasaskan persekitaran <em>Google Apps Script</em>
    (GAS) yang direka khusus untuk mendigitalkan proses penulisan, penyimpanan, dan pemantauan Rancangan Pengajaran
    Harian (RPH) bagi guru-guru di sekolah Malaysia.</p>
<p>Sistem ini menggabungkan kuasa <strong>Google Sheets</strong> sebagai pangkalan data belakang, <strong>React</strong>
    untuk antaramuka pengguna yang dinamik, dan integrasi <strong>Gemini AI</strong> untuk membantu penulisan objektif
    pembelajaran secara pintar.</p>
<h2>🌟 Ciri-ciri Utama</h2>
<p>Sistem ini dibahagikan kepada empat modul utama yang saling berhubung:</p>
<h3>1. Papan Pemuka (Dashboard)</h3>
<p>Halaman utama yang moden dan responsif, memaparkan ringkasan aktiviti guru.</p>
<ul>
    <li>
        <p><strong>Navigasi Pantas:</strong> Akses terus ke modul Jadual, Entri RPH, dan Pemantauan.</p>
    </li>
    <li>
        <p><strong>Statistik Semasa:</strong> Paparan widget untuk jumlah RPH selesai, status penghantaran guru, dan
            statistik pengesahan pentadbir.</p>
    </li>
    <li>
        <p><strong>Antaramuka:</strong> Dibina menggunakan Tailwind CSS untuk pengalaman visual yang kemas.</p>
    </li>
</ul>
<h3>2. Pengurusan Jadual (<code>RPH_Jadual</code>)</h3>
<p>Modul konfigurasi awal bagi guru menetapkan jadual waktu mingguan mereka.</p>
<ul>
    <li>
        <p><strong>Grid Interaktif:</strong> Membolehkan guru menyusun subjek mengikut slot masa dan hari.</p>
    </li>
    <li>
        <p><strong>Simpanan Awan:</strong> Data jadual disimpan secara kekal dan dipanggil semula apabila guru ingin
            menulis RPH mingguan.</p>
    </li>
    <li>
        <p><strong>Logik Validasi:</strong> Memastikan tiada pertindihan masa dalam penyusunan jadual.</p>
    </li>
</ul>
<h3>3. Penulisan RPH Pintar (<code>RPH_Entri</code>)</h3>
<p>Nadi utama aplikasi ini di mana guru menulis kandungan pengajaran.</p>
<ul>
    <li>
        <p><strong>Integrasi AI (Gemini):</strong> Menggunakan <code>Google Gemini 2.5 Flash</code> untuk menjana
            cadangan aktiviti atau objektif pembelajaran berdasarkan topik yang dimasukkan.</p>
    </li>
    <li>
        <p><strong>Sistem Grid:</strong> Paparan harian yang intuitif.</p>
    </li>
    <li>
        <p><strong>Fungsi Lanjutan:</strong></p>
        <ul>
            <li>
                <p><em>Copy/Paste:</em> Menyalin perancangan dari hari lain dengan satu klik.</p>
            </li>
            <li>
                <p><em>Merge Cells:</em> Menggabungkan slot masa untuk kelas yang panjang (double period).</p>
            </li>
            <li>
                <p><em>Auto-Save:</em> Mekanisme penyimpanan data automatik ke Google Sheets.</p>
            </li>
        </ul>
    </li>
</ul>
<h3>4. Pemantauan &amp; Analisis (<code>RPH_Pantau</code>)</h3>
<p>Modul khusus untuk Pentadbir Sekolah (Guru Besar/Penolong Kanan).</p>
<ul>
    <li>
        <p><strong>Semakan Status:</strong> Melihat senarai guru yang telah menghantar RPH.</p>
    </li>
    <li>
        <p><strong>Ringkasan Mingguan:</strong> Analisis data penghantaran secara kolektif.</p>
    </li>
    <li>
        <p><strong>Cetakan/Laporan:</strong> (Fungsi asas disediakan dalam struktur HTML untuk pengembangan lanjut).</p>
    </li>
</ul>
<h2>🛠 Teknologi &amp; Seni Bina</h2>
<p>Aplikasi ini menggunakan pendekatan <em>Serverless</em> sepenuhnya di atas infrastruktur Google.</p>
<p>| <strong>Komponen</strong> | <strong>Teknologi</strong> | <strong>Keterangan</strong> |
    | <strong>Backend</strong> | Google Apps Script (V8 Runtime) | Menguruskan routing (<code>doGet</code>), API
    dalaman, dan logik pelayan. |
    | <strong>Frontend</strong> | React 18 &amp; ReactDOM | Digunakan melalui CDN untuk membolehkan <em>State
        Management</em> yang kompleks tanpa proses <em>build</em>. |
    | <strong>Penggayaan</strong> | Tailwind CSS (CDN) | Rangka kerja CSS utiliti untuk reka bentuk UI yang pantas dan
    responsif. |
    | <strong>Pangkalan Data</strong> | Google Sheets | Menyimpan data guru, jadual, dan rekod RPH. |
    | <strong>AI Engine</strong> | Google Gemini API | Model <code>gemini-2.5-flash</code> dipanggil melalui
    <code>UrlFetchApp</code> untuk respons pantas. |
    | <strong>Ikon</strong> | Lucide React / Inline SVG | Ikon vektor ringan untuk antaramuka. |</p>
<h2>📋 Prasyarat Pemasangan</h2>
<p>Sebelum menggunakan kod ini, pastikan anda mempunyai akses kepada:</p>
<ol>
    <li>
        <p>Akaun Google (Workspace atau Peribadi).</p>
    </li>
    <li>
        <p>Google Sheets (sebagai Pangkalan Data).</p>
    </li>
    <li>
        <p>API Key daripada <a href="https://aistudio.google.com/" title="null" class="docs-creator">Google AI
                Studio</a> untuk fungsi Gemini.</p>
    </li>
</ol>
<h2>🚀 Panduan Pemasangan (Deployment)</h2>
<p>Ikuti langkah-langkah ini untuk memasang sistem nizom RPH di persekitaran Google Apps Script anda:</p>
<h3>Langkah 1: Persediaan Google Sheet</h3>
<p>Sediakan satu Google Sheet baharu dengan tab-tab berikut (cadangan struktur):</p>
<ul>
    <li>
        <p><code>SenaraiGuru</code>: Lajur untuk Nama, Emel (untuk pengesahan log masuk), dan Jawatan.</p>
    </li>
    <li>
        <p><code>DataJadual</code>: Untuk menyimpan data JSON jadual waktu.</p>
    </li>
    <li>
        <p><code>DataRPH</code>: Untuk menyimpan rekod harian RPH.</p>
    </li>
</ul>
<h3>Langkah 2: Persediaan Skrip</h3>
<ol>
    <li>
        <p>Buka Google Sheet tersebut, pergi ke <strong>Extensions &gt; Apps Script</strong>.</p>
    </li>
    <li>
        <p>Salin kandungan fail berikut ke dalam editor GAS:</p>
        <ul>
            <li>
                <p><code>Code.gs</code> (Fail pelayan utama).</p>
            </li>
            <li>
                <p>Buat fail HTML baharu untuk: <code>index.html</code>, <code>RPH_Jadual.html</code>,
                    <code>RPH_Entri.html</code>, <code>RPH_Pantau.html</code>.</p>
            </li>
        </ul>
    </li>
    <li>
        <p>Pastikan nama fail adalah tepat seperti dalam kod <code>Code.gs</code> fungsi <code>doGet</code>.</p>
    </li>
</ol>
<h3>Langkah 3: Konfigurasi API Key</h3>
<p>Untuk membolehkan fungsi AI, anda perlu menetapkan <em>Script Properties</em>:</p>
<ol>
    <li>
        <p>Di editor Apps Script, pergi ke <strong>Project Settings</strong> (ikon gear).</p>
    </li>
    <li>
        <p>Skrol ke bawah ke bahagian <strong>Script Properties</strong>.</p>
    </li>
    <li>
        <p>Klik <strong>Add script property</strong>.</p>
        <ul>
            <li>
                <p><strong>Property:</strong> <code>GEMINI_API_KEY</code></p>
            </li>
            <li>
                <p><strong>Value:</strong> </p><math-block class="math-block math-node"
                    data-math="Masukkan API Key Gemini anda di sini" title="" contenteditable="false"><span
                        class="math-render"><span class="katex-display"><span class="katex"><span class="katex-html"
                                    aria-hidden="true"><span class="base"><span class="strut"
                                            style="height: 0.8889em; vertical-align: -0.1944em;"></span><span
                                            class="mord mathnormal" style="margin-right: 0.109em;">M</span><span
                                            class="mord mathnormal">a</span><span class="mord mathnormal">s</span><span
                                            class="mord mathnormal">u</span><span
                                            class="mord mathnormal">kkan</span><span
                                            class="mord mathnormal">A</span><span class="mord mathnormal"
                                            style="margin-right: 0.1389em;">P</span><span class="mord mathnormal"
                                            style="margin-right: 0.0785em;">I</span><span class="mord mathnormal"
                                            style="margin-right: 0.0359em;">Key</span><span
                                            class="mord mathnormal">G</span><span class="mord mathnormal">e</span><span
                                            class="mord mathnormal">minian</span><span
                                            class="mord mathnormal">d</span><span class="mord mathnormal">a</span><span
                                            class="mord mathnormal">d</span><span class="mord mathnormal">i</span><span
                                            class="mord mathnormal">s</span><span
                                            class="mord mathnormal">ini</span></span></span></span></span></span><span
                        class="math-src" spellcheck="false"></span></math-block>
            </li>
        </ul>
    </li>
    <li>
        <p>Klik <strong>Save</strong>.</p>
    </li>
</ol>
<h3>Langkah 4: Penerbitan (Deploy)</h3>
<ol>
    <li>
        <p>Klik butang <strong>Deploy</strong> &gt; <strong>New deployment</strong>.</p>
    </li>
    <li>
        <p>Pilih jenis <strong>Web app</strong>.</p>
    </li>
    <li>
        <p>Tetapkan konfigurasi:</p>
        <ul>
            <li>
                <p><em>Description:</em> Versi 1.0</p>
            </li>
            <li>
                <p><em>Execute as:</em> <strong>User accessing the web app</strong> (Penting untuk merekod emel guru
                    yang log masuk).</p>
            </li>
            <li>
                <p><em>Who has access:</em> <strong>Anyone with Google Account</strong> (atau domain sekolah anda).</p>
            </li>
        </ul>
    </li>
    <li>
        <p>Klik <strong>Deploy</strong> dan salin URL yang diberikan.</p>
    </li>
</ol>
<h2>🔒 Struktur Keselamatan</h2>
<h3>Pengesahan Pengguna</h3>
<p>Sistem menggunakan fungsi <code>Session.getActiveUser().getEmail()</code> dalam <code>Code.gs</code>.</p>
<ul>
    <li>
        <p>Sistem akan menyemak sama ada emel pengguna wujud dalam tab <code>SenaraiGuru</code>.</p>
    </li>
    <li>
        <p>Jika tidak wujud, akses akan disekat dengan paparan "Akses Ditolak".</p>
    </li>
</ul>
<h3>Perlindungan API Key</h3>
<p>API Key Gemini tidak didedahkan di bahagian pelanggan (client-side). Semua panggilan ke Gemini dilakukan melalui
    fungsi pelayan <code>apiCallGemini(prompt)</code> menggunakan <code>UrlFetchApp</code>, memastikan kunci rahsia anda
    kekal selamat.</p>
<h2>🤝 Menyumbang</h2>
<p>Sistem ini dibangunkan dengan semangat sumber terbuka untuk pendidikan. Sebarang penambahbaikan, terutamanya dari
    segi:</p>
<ul>
    <li>
        <p>Pengoptimuman <code>prompt</code> untuk Gemini AI.</p>
    </li>
    <li>
        <p>Penambahan templat pelaporan PDF.</p>
    </li>
    <li>
        <p>Integrasi Takwim Sekolah.</p>
    </li>
</ul>
<p>Amat dialu-alukan.</p>
<p><strong>Penenafian:</strong> Sistem ini adalah alat bantu pengurusan. Ketepatan kandungan RPH adalah tanggungjawab
    guru sepenuhnya.</p>
