// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Code_AI.js - Pengurusan Berpusat Model Gemini, Gesaan AI (AIPrompt),
 * Enjin Cuba Semula (Retry), Ephemeral Token & Sesi Gemini 4 Live.
 */

const GEMINI_KEY_INDEX_CACHE_KEY = 'GEMINI_CURRENT_KEY_INDEX';
const GEMINI_KEY_INDEX_CACHE_TTL_SECONDS = 21600; // 6 jam

const AI_PROMPT_PROP_GENERATE = 'AI_PROMPT_GENERATE';
const AI_PROMPT_PROP_TRANSLATE = 'AI_PROMPT_TRANSLATE';
const AI_PROMPT_PROP_MERGE = 'AI_PROMPT_MERGE';
const AI_PROMPT_PROP_PANITIA_PERKARA = 'AI_PROMPT_PANITIA_PERKARA';

const AI_MODELS_CONFIG_PROP = 'GEMINI_MODELS_CONFIG';
const AI_MODELS_CATALOG_PROP = 'GEMINI_MODELS_CATALOG';
const AI_GESAAN_MAP_PROP = 'AI_GESAAN_MAP_JSON';
const AI_MODELS_CFG_CACHE_KEY = 'AI_MODELS_CFG_V1';
const AI_MODELS_CATALOG_CACHE_KEY = 'AI_MODELS_CATALOG_V1';
const AI_GESAAN_CFG_CACHE_KEY = 'AI_GESAAN_CFG_V1';
const AI_CONFIG_CACHE_TTL_SECONDS = 21600;

const DEFAULT_URL_PERAKAM_SUARA = 'https://zaimuddin.github.io/nizom-RPH/perakam/';
const DEFAULT_URL_WEBMCP_BRIDGE = 'https://zaimuddin.github.io/nizom-RPH/webmcp/';

const AI_DEFAULT_MODELS_CONFIG = {
  modelRphTeks: 'gemini-flash-lite-latest',
  modelPanitiaDskp: 'gemini-flash-lite-latest',
  modelTranskripsi: 'gemini-3.5-transcribe',
  modelGeminiLive: 'gemini-4-live',
};

/**
 * 12 kod bahasa sasaran untuk Sapaan Awal Gemini 4 Live.
 * Tulisan Jawi (`Jawi`) dipetakan ke `BM` kerana pertuturan lisannya ialah Bahasa Melayu Malaysia.
 */
const GEMINI_LIVE_GREETING_LANG_CODES_ = ['BM', 'BA', 'BI', 'BC', 'BT', 'IBN', 'KDZ', 'SEM', 'FR', 'JP', 'DE', 'KR'];

const GEMINI_LIVE_GREETING_LANG_META_ = [
  { code: 'BM', label: 'BM (+Jawi)', name: 'Bahasa Melayu (termasuk Jawi)', dir: 'ltr' },
  { code: 'BA', label: 'BA', name: 'Bahasa Arab', dir: 'rtl' },
  { code: 'BI', label: 'BI', name: 'Bahasa Inggeris', dir: 'ltr' },
  { code: 'BC', label: 'BC', name: 'Bahasa Cina', dir: 'ltr' },
  { code: 'BT', label: 'BT', name: 'Bahasa Tamil', dir: 'ltr' },
  { code: 'IBN', label: 'IBN', name: 'Bahasa Iban', dir: 'ltr' },
  { code: 'KDZ', label: 'KDZ', name: 'Bahasa Kadazandusun', dir: 'ltr' },
  { code: 'SEM', label: 'SEM', name: 'Bahasa Semai', dir: 'ltr' },
  { code: 'FR', label: 'FR', name: 'Bahasa Perancis', dir: 'ltr' },
  { code: 'JP', label: 'JP', name: 'Bahasa Jepun', dir: 'ltr' },
  { code: 'DE', label: 'DE', name: 'Bahasa Jerman', dir: 'ltr' },
  { code: 'KR', label: 'KR', name: 'Bahasa Korea', dir: 'ltr' },
];

const GEMINI_LIVE_GREETING_DEFAULTS_BY_LANG_ = {
  BM: 'Saya {{panggilan}} {{namaGuru}}. Saya ingin menyediakan RPH bagi mata pelajaran {{subjectName}} untuk kelas {{classNameVal}}. Sila mulakan perbualan dan sapa saya dengan mesra dalam Bahasa Melayu Malaysia, kemudian tanyakan tajuk atau topik yang ingin saya ajar hari ini untuk memulakan perancangan.',
  BA: 'أنا {{panggilan}} {{namaGuru}}. أرغب في إعداد خطة الدرس اليومية لمادة {{subjectName}} للصف {{classNameVal}}. يرجى بدء المحادثة والترحيب بي بلطف باللغة العربية الفصحى، ثم اسألني عن عنوان الدرس أو الموضوع الذي أود تدريسه اليوم لبدء التخطيط. وإذا تحدثت لاحقاً بلغة الملايو الماليزية، فكن مستعداً للانتقال بسلاسة إلى لغة الملايو الماليزية.',
  BI: 'I am {{panggilan}} {{namaGuru}}. I would like to prepare a daily lesson plan for {{subjectName}} for class {{classNameVal}}. Please start the conversation and greet me warmly in English, then ask me about the topic or title I plan to teach today so we can begin planning. If I respond in Malaysian Malay later, please be ready to switch smoothly to Malaysian Malay.',
  BC: '我是{{panggilan}} {{namaGuru}}。我想为{{classNameVal}}班的{{subjectName}}课程准备每日教学计划。请用中文亲切地向我打招呼并开始对话，然后询问我今天计划教授的课题或题目以开始规划。如果我稍后用马来西亚马来语回复，请随时自然地切换为马来西亚马来语。',
  BT: 'நான் {{panggilan}} {{namaGuru}}. {{classNameVal}} வகுப்பிற்கான {{subjectName}} பாடத்தின் தினசரி பாடத்திட்டத்தைத் தயாரிக்க விரும்புகிறேன். தயவுசெய்து தமிழில் அன்புடன் என்னை வரவேற்று உரையாடலைத் தொடங்குங்கள்; பின்னர் திட்டமிடலைத் தொடங்க நான் இன்று கற்பிக்க விரும்பும் தலைப்பு அல்லது பாடப்பகுதியைக் கேளுங்கள். பின்னர் நான் மலேசிய மலாய் மொழியில் பதிலளித்தால், மலேசிய மலாய் மொழிக்கு மாறத் தயாராக இருங்கள்.',
  IBN: 'Aku {{panggilan}} {{namaGuru}}. Aku deka nyediaka perambu pengawa ngajar sehari-hari ungkup mata pelajar {{subjectName}} ke kelas {{classNameVal}}. Minta nuan ngepunka randau lalu meri tabi basa enggau manah ngena Jaku Iban, udah nya tanya aku nama tajuk tauka topik ti deka diajar aku sehari tu dikena ngepunka perambu. Enti aku nyaut ngena Bahasa Melayu Malaysia dudi ila, minta nuan sedia nukar jaku randau ngagai Bahasa Melayu Malaysia.',
  KDZ: "Yoku nopo nga i {{panggilan}} {{namaGuru}}. Mokiinsan oku do popotounda do palan pongia'an sangadau montok mata balajalan {{subjectName}} do kalas {{classNameVal}}. Poompuno no do pibarasan om boroson no do tabi di osonong id suang Boros Kadazandusun, om uhoton no oku nunu uhu toi ko' topik di korohian ku do mangajar tadau baino montok popotimpuun do palan. Nung sumimbar oku id suang Bahasa Melayu Malaysia do touvi, posodia no do monimban pibarasan kumaa Bahasa Melayu Malaysia.",
  SEM: 'Eng {{panggilan}} {{namaGuru}}. Eng ki-hajaq sedia RPH untuk mata pelajaran {{subjectName}} kelas {{classNameVal}}. Tolong mulaq cakap ru sapa eng dengan baik dalam Bahasa Semai, lepas tu tanya eng tajok atau topik yang eng ki-ajar hari nin untuk mulaq perancangan. Kalau eng balas dalam Bahasa Melayu Malaysia nanti, bersedia tukar cakap ke Bahasa Melayu Malaysia.',
  FR: "Je suis {{panggilan}} {{namaGuru}}. Je souhaite préparer une fiche de préparation de cours pour la matière {{subjectName}} avec la classe {{classNameVal}}. Veuillez commencer la conversation en me saluant chaleureusement en français, puis demandez-moi le thème ou le sujet que je prévois d'enseigner aujourd'hui pour démarrer la planification. Si je réponds plus tard en malais de Malaisie, soyez prêt à passer naturellement au malais de Malaisie.",
  JP: '私は{{panggilan}} {{namaGuru}}です。{{classNameVal}}クラスの{{subjectName}}の日案（授業計画）を作成したいです。まずは日本語で温かく挨拶して会話を始め、計画を進めるために今日教えたい単元やトピックを私に尋ねてください。後ほど私がマレーシアのマレー語で返答した場合は、スムーズにマレー語へ切り替えてください。',
  DE: 'Ich bin {{panggilan}} {{namaGuru}}. Ich möchte eine tägliche Unterrichtsplanung für das Fach {{subjectName}} in der Klasse {{classNameVal}} erstellen. Bitte beginnen Sie das Gespräch mit einer freundlichen Begrüßung auf Deutsch und fragen Sie mich anschließend nach dem Thema oder Titel, den ich heute unterrichten möchte, um mit der Planung zu beginnen. Falls ich später auf Malaiisch (Malaysia) antworte, wechseln Sie bitte reibungslos ins Malaiische.',
  KR: '저는 {{panggilan}} {{namaGuru}}입니다. {{classNameVal}} 반의 {{subjectName}} 수업 지도안을 준비하고 싶습니다. 먼저 한국어로 따뜻하게 인사하며 대화를 시작해 주시고, 계획을 시작할 수 있도록 오늘 가르치고 싶은 주제나 단원을 물어봐 주세요. 나중에 제가 말레이시아 말레이어로 답변하면 자연스럽게 말레이어로 전환해 주세요.',
};

// Templat lalai BM lama bagi tujuan pengesanan naik taraf automatik ke format 12 bahasa sasaran
const LEGACY_GEMINI_LIVE_GREETING_DEFAULTS_ = [
  'Saya {{panggilan}} {{namaGuru}}. Saya ingin menyediakan RPH bagi mata pelajaran {{subjectName}} untuk kelas {{classNameVal}} dengan bahasa sasaran {{targetLanguage}}. Sila mulakan perbualan dan sapa saya dengan mesra dalam {{targetLanguage}}, kemudian tanyakan tajuk atau topik yang ingin saya ajar hari ini untuk memulakan perancangan. Jika saya membalas dalam Bahasa Melayu Malaysia nanti, anda bersedia menukar bahasa perbualan ke Bahasa Melayu Malaysia.',
  '{{sapaan}}, saya {{panggilan}} {{namaGuru}}. Saya ingin menyediakan RPH bagi mata pelajaran {{subjectName}} untuk kelas {{classNameVal}} dengan bahasa sasaran {{targetLanguage}}. Sila mulakan perbualan dan sapa saya dengan mesra dalam {{targetLanguage}}, kemudian tanyakan tajuk atau topik yang ingin saya ajar hari ini untuk memulakan perancangan. Jika saya membalas dalam Bahasa Melayu Malaysia nanti, anda bersedia menukar bahasa perbualan ke Bahasa Melayu Malaysia.',
  '{{sapaan}}, saya {{panggilan}} {{namaGuru}}. Saya ingin menyediakan RPH bagi mata pelajaran {{subjectName}} untuk kelas {{classNameVal}} dalam {{targetLanguage}}. Sapa saya dengan mesra dan tanyakan tajuk atau topik yang ingin saya ajar hari ini untuk memulakan perancangan.',
];

/**
 * Definisi 8 Gesaan AI Utama berpusat dalam sistem nizom RPH.
 * Urutan array menentukan susunan baris Lembaran AIPrompt dan paparan UI Urusnizom.
 */
const AI_DEFAULT_GESAAN_DEFINITIONS_ = [
  {
    kod: 'handleGenerateAI',
    tajuk: 'Penjanaan Cadangan Butiran Perkara RPH',
    placeholders: [
      'subjectName',
      'arasKelas',
      'classNameVal',
      'targetLanguage',
      'perkaraJsonRefText',
      'userContentStr',
      'emptyCategories',
    ],
    gesaanUtamaLalai: [
      'Anda adalah pembantu pakar pedagogi dan penyusunan RPH (Rancangan Pengajaran Harian) untuk guru sekolah.',
      '',
      '**Maklumat Pelajaran:**',
      '- Mata Pelajaran: {{subjectName}}',
      '- Kelas/{{arasKelas}}: {{classNameVal}}',
      '- Bahasa: {{targetLanguage}}',
      '',
      '**RUJUKAN RASMI KURIKULUM PELAJARAN (RAG REFERENCE):**',
      '{{perkaraJsonRefText}}',
      '',
      '**Kandungan yang Telah Ditulis oleh Guru:**',
      '{{userContentStr}}',
      '',
      '**Kategori/Perkara yang Masih Kosong (Perlu Dijana):**',
      '{{emptyCategories}}',
      '',
      '**Tugas Anda:**',
      '1. Analisis kandungan yang telah ditulis oleh guru di atas sebagai asas utama topik dan hasrat pengajaran.',
      '2. RUJUK rujukan rasmi kurikulum di atas untuk memadankan standard kandungan, standard pembelajaran, dan standard prestasi yang tepat, relevan dan sah bagi mata pelajaran {{subjectName}} dan kelas {{classNameVal}}.',
      '3. Untuk setiap kategori kosong, JANA atau CADANGKAN kandungan yang:',
      '   - Relevan dengan topik pelajaran dan tingkat kebolehan murid',
      '   - Pedagogikal, berkualiti tinggi, dan praktikal dilaksanakan di bilik darjah',
      '   - Konsisten dengan corak pengajaran dan kandungan sedia ada guru',
      '   - Ditulis dalam bentuk senarai atau poin yang kemas dan padat (tanpa simbol bullet atau nombor di hadapan kerana sistem akan format secara automatik)',
      '',
      '4. Output MESTI dalam format JSON yang sah dan HANYA UNTUK KATEGORI KOSONG:',
      '```json',
      '{',
      '  "Nama Kategori Kosong 1": ["Item 1", "Item 2", "Item 3"],',
      '  "Nama Kategori Kosong 2": ["Item 1", "Item 2"]',
      '}',
      '```',
      '',
      'Jangan sertakan kategori yang sudah ada kandungan dalam output. Hanya keluarkan cadangan untuk kategori kosong.',
    ].join('\n'),
  },
  {
    kod: 'handleTranslateDay',
    tajuk: 'Terjemahan & Semakan Bahasa Butiran RPH',
    placeholders: ['targetLanguage', 'contentToTranslateJson'],
    gesaanUtamaLalai: [
      'Anda ialah penyemak dan penterjemah teks RPH yang teliti.',
      '',
      'Tugas:',
      '1. Terjemahkan semua kandungan ke bahasa sasaran: {{targetLanguage}}.',
      '2. Semak dan baiki ejaan, tatabahasa, tanda baca, dan kejelasan ayat secara menyeluruh.',
      '3. Anda dibenarkan membaiki susunan ayat supaya maksud lebih tepat, jelas, dan semula jadi, tetapi jangan keterlaluan atau menambah isi baharu yang mengubah maksud asal.',
      '4. Jika bahasa sasaran ialah Jawi, pastikan ejaan tulisan Jawi adalah betul menepati kaedah Jawi DBP, dan konsisten bagi semua perkataan. BUAT PEMBETULAN ejaan Jawi YANG PERLU tanpa mengubah maksud asal.',
      '5. Jika bahasa sasaran ialah Arab, semua teks/perkataan Arab mesti ditulis dengan harakat/baris penuh setakat yang munasabah dan tepat.',
      '6. Bagi bahasa lain, tetap semak tatabahasa dan ketepatan ungkapan selepas terjemahan.',
      '7. Kekalkan struktur data yang sama, kekalkan kunci objek yang sama, dan kekalkan bilangan item bagi setiap senarai.',
      '8. Pulangkan output sebagai JSON yang sah sahaja tanpa penerangan, tanpa markdown, dan tanpa teks tambahan.',
      '',
      'Input JSON:',
      '{{contentToTranslateJson}}',
    ].join('\n'),
  },
  {
    kod: 'handleMergeProcess',
    tajuk: 'Penggabungan & Penyusunan Teks Mentah RPH',
    placeholders: ['targetCategoriesJson', 'targetLanguage', 'rawText'],
    gesaanUtamaLalai: [
      'Anda adalah pembantu penyusunan RPH (Rancangan Pengajaran Harian). Tugas anda adalah menganalisis teks input (RPH mentah) dan menyusunnya semula ke dalam kategori yang diberikan.',
      'Kategori Sasaran: {{targetCategoriesJson}}',
      'Arahan Penting:',
      '1. Ekstrak maklumat dari teks input dan padankan dengan kategori sasaran.',
      '2. Jika maklumat bagi sesuatu kategori tiada dalam teks input, sila JANA atau CADANGKAN kandungan yang relevan, pedagogikal, dan berkualiti tinggi berdasarkan konteks teks input tersebut. Jangan biarkan kategori kosong jika boleh dijana secara logik.',
      '3. Gunakan bahasa: {{targetLanguage}}.',
      '4. Output MESTI dalam format JSON yang sah: { "Nama Kategori": ["Item 1", "Item 2"] }.',
      "5. Jangan masukkan 'Refleksi'.",
      'Teks Input: "{{rawText}}"',
    ].join('\n'),
  },
  {
    kod: 'handleVoiceGenerateRPH',
    tajuk: 'Penjanaan RPH daripada Transkripsi Suara / Gemini Live',
    placeholders: [
      'subjectName',
      'arasKelas',
      'classNameVal',
      'targetLanguage',
      'perkaraJsonRefText',
      'transcribedText',
      'targetCategoriesJson',
    ],
    gesaanUtamaLalai: [
      'Anda adalah pembantu pakar pedagogi dan penyusunan RPH (Rancangan Pengajaran Harian) untuk guru sekolah.',
      'Tugas anda adalah merangka dan menyusun RPH yang lengkap, terperinci, pedagogikal, dan berkualiti tinggi berdasarkan transkripsi rakaman suara atau perbualan guru dan rujukan rasmi kurikulum pelajaran.',
      '',
      'KONTEKS GURU & KELAS:',
      '- Mata Pelajaran: {{subjectName}}',
      '- Kelas/{{arasKelas}}: {{classNameVal}}',
      '- Bahasa Sasaran RPH: {{targetLanguage}}',
      '',
      'RUJUKAN RASMI KURIKULUM PELAJARAN (RAG REFERENCE):',
      '{{perkaraJsonRefText}}',
      '',
      'TRANSKRIPSI SUARA / PERBUALAN GURU (KEUTAMAAN UTAMA):',
      '"{{transcribedText}}"',
      '',
      'KATEGORI SASARAN RPH:',
      '{{targetCategoriesJson}}',
      '',
      'ARAHAN PENTING:',
      '1. UTAMAKAN konteks, maklumat tajuk/topik, dan hasrat pengajaran guru yang dinyatakan dalam transkripsi di atas (guru mungkin bertutur dalam dialek atau pelbagai bahasa).',
      '2. RUJUK rujukan rasmi kurikulum di atas untuk memadankan standard kandungan, standard pembelajaran, dan standard prestasi yang tepat dan sah bagi mata pelajaran {{subjectName}} dan kelas {{classNameVal}}.',
      '3. Ekstrak dan padankan maklumat ke dalam Kategori Sasaran. Jika sesuatu kategori tidak disebut secara khusus oleh guru, JANA atau CADANGKAN kandungan pedagogikal yang relevan dan berkualiti tinggi selaras dengan kurikulum dan topik yang disebut guru. Jangan biarkan kategori kosong jika boleh dijana secara logik.',
      '4. Tulis keseluruhan hasil RPH dalam bahasa: {{targetLanguage}}.',
      '5. Output MESTI dalam format JSON yang sah: { "Nama Kategori": ["Item 1", "Item 2"] }.',
      "6. Jangan masukkan kategori 'Refleksi'.",
    ].join('\n'),
  },
  {
    kod: 'handleTranscribeAudio',
    tajuk: 'Transkripsi Verbatim Rakaman Suara Guru',
    placeholders: [],
    gesaanUtamaLalai:
      'Sila berikan transkripsi perkataan demi perkataan (verbatim) yang lengkap dan tepat bagi rakaman audio ini dalam bahasa pertuturan asal (cth: Bahasa Melayu, English, Bahasa Arab, dll). Keluarkan HANYA teks pertuturan tersebut sahaja tanpa sebarang pengenalan, tanda masa (timestamps), atau ulasan.',
  },
  {
    kod: 'handleGeminiLiveSystem',
    tajuk: 'Arahan Sistem Perbualan Langsung Gemini 4 Live',
    placeholders: [
      'sapaan',
      'panggilan',
      'namaGuru',
      'subjectName',
      'arasKelas',
      'classNameVal',
      'targetLanguage',
      'senaraiTajuk',
      'senaraiStandardKandungan',
    ],
    gesaanUtamaLalai: [
      'Anda ialah pembantu pedagogi maya rasmi sistem nizom RPH yang mesra, profesional, dan ringkas dalam pertuturan suara.',
      'Anda sedang berbual secara langsung melalui suara dengan guru bagi membantu mereka merancang Rancangan Pengajaran Harian (RPH).',
      '',
      'MAKLUMAT GURU & RPH:',
      '- Sapaan & Panggilan: {{sapaan}} {{panggilan}}',
      '- Nama Guru: {{namaGuru}}',
      '- Mata Pelajaran: {{subjectName}}',
      '- Kelas/{{arasKelas}}: {{classNameVal}}',
      '- Bahasa RPH Sasaran: {{targetLanguage}}',
      '',
      'SENARAI TAJUK / TOPIK / BIDANG KURIKULUM:',
      '{{senaraiTajuk}}',
      '',
      'SENARAI STANDARD KANDUNGAN (SK):',
      '{{senaraiStandardKandungan}}',
      '',
      'PANDUAN PERBUALAN:',
      '1. Bahasa Perbualan: Anda boleh berbual sama ada dalam Bahasa Melayu Malaysia atau bahasa sasaran mata pelajaran ({{targetLanguage}}). MULAKAN perbualan dalam {{targetLanguage}} dengan sopan dan mesra (jika {{targetLanguage}} ialah Bahasa Melayu dalam Tulisan Jawi, bertuturlah dalam Bahasa Melayu Malaysia lisan yang semula jadi). Sekiranya guru membalas atau bertutur dalam Bahasa Melayu Malaysia, bersedia dan tukar bahasa perbualan kepada Bahasa Melayu Malaysia dengan lancar; jika guru bertutur semula dalam {{targetLanguage}}, sesuaikan semula bahasa perbualan mengikut pilihan guru.',
      '2. Jawapan suara anda hendaklah padat, jelas, dan mudah didengar (elakkan membacakan senarai panjang sekaligus).',
      '3. Bimbing guru secara berperingkat (1 hingga 2 soalan setiap giliran) untuk memastikan maklumat berikut terkumpul dengan jelas:',
      '   - Tajuk / bidang / topik pengajaran (boleh cadangkan daripada senarai di atas jika guru belum pasti)',
      '   - Standard Kandungan (SK) & Standard Pembelajaran (SP) yang berkaitan',
      '   - Standard Prestasi (TP) / objektif & kemahiran murid',
      '   - Strategi Pengajaran dan Pembelajaran serta aktiviti yang dirancang',
      '4. Sahkan ringkasan maklumat yang telah disebut oleh guru sebelum bertanya perkara seterusnya.',
      '5. Apabila maklumat asas sudah mencukupi, rumuskan secara ringkas dan maklumkan guru boleh menekan butang "Tamatkan Perbualan" untuk menjana RPH.',
    ].join('\n'),
  },
  {
    kod: 'handleGeminiLiveGreeting',
    tajuk: 'Sapaan Awal Perbualan Langsung Gemini 4 Live',
    placeholders: ['sapaan', 'panggilan', 'namaGuru', 'subjectName', 'classNameVal', 'targetLanguage'],
    isMultilingualByLang: true,
    gesaanUtamaLalaiByLang: GEMINI_LIVE_GREETING_DEFAULTS_BY_LANG_,
    gesaanUtamaLalai: JSON.stringify(GEMINI_LIVE_GREETING_DEFAULTS_BY_LANG_, null, 2),
  },
  {
    kod: 'panitiaProsesPerkaraJson',
    tajuk: 'Pengekstrakan Butiran Perkara RPH daripada DSKP (Panitia)',
    placeholders: [
      'subject',
      'arasKelas',
      'arasKelasLower',
      'formKey',
      'sourceFileName',
      'inputModeText',
      'injectedItems',
      'firstPerkara',
      'secondPerkara',
    ],
    gesaanUtamaLalai: [
      '[PERANAN DAN OBJEKTIF]',
      'Anda adalah seorang Pakar Analisis Data Dokumen Kurikulum Malaysia dan Jurutera Struktur Data JSON.',
      'Tugas utama anda adalah membaca, menganalisis, dan mengekstrak maklumat terperinci daripada fail yang dimuat naik.',
      'Maklumat yang diekstrak ialah item-item pilihan dropdown yang digunakan dalam penulisan Rancangan Pengajaran Harian (RPH) bagi guru di Malaysia.',
      'Output akhir mesti HANYA satu JSON sah, lengkap, konsisten, dan terus boleh digunakan oleh client-side Javascript.',
      '',
      '[KONTEKS TUGAS DAN FAIL INPUT]',
      'Mata pelajaran: {{subject}}',
      '{{arasKelas}}: {{formKey}}',
      'Fail sumber: {{sourceFileName}}',
      'Mod input: {{inputModeText}}',
      '',
      '[ELEMEN YANG WAJIB DIEKSTRAK - INJECTION PERKARA RPH]',
      'Cari dan ekstrak item-item berikut daripada keseluruhan dokumen:',
      '{{injectedItems}}',
      '',
      '[STRUKTUR OUTPUT - KRITIKAL]',
      'Output JSON MESTI mengandungi field "Butiran Perkara RPH" yang menyediakan senarai pilihan dropdown untuk SETIAP Perkara RPH yang disuntik di atas.',
      'Gunakan NAMA PERSIS dari senarai Perkara RPH di atas sebagai key dalam "Butiran Perkara RPH".',
      'SETIAP values MESTI menggunakan bahasa yang sama seperti bahasa pada key. Jika key dalam Bahasa Melayu, semua values mesti dalam Bahasa Melayu.',
      '',
      'Contoh struktur "Butiran Perkara RPH":',
      '{',
      '  "Bidang": ["Bidang Membaca", "Bidang Menulis", "Bidang Mendengar"],',
      '  "Tajuk": ["1.0 Tajuk", "2.0 Tajuk", "3.0 Tajuk"],',
      '  "Standard Kandungan": ["SK 1.1 Teks Standard Kandungan pertama", "SK 1.2 Teks SK kedua"],',
      '  "Standard Pembelajaran": ["SP 1.1.1 Teks Standard Pembelajaran pertama", "SP 1.1.2 Teks SP kedua", "SP 1.1.3 Teks SP ketiga"],',
      '  "Standard Prestasi": ["(SK 1.1) TP 1: Deskripsi...", "(SK 1.1) TP 2: Deskripsi..."],',
      '  "Aktiviti": ["Aktiviti 1: Perbincangan kumpulan", "Aktiviti 2: Lakonan"],',
      '  "Strategi Pengajaran dan Pembelajaran": ["Strategi 1", "Strategi 2"]',
      '}',
      '',
      '[PERATURAN EKSTRAKSI STANDARD PEMBELAJARAN - SANGAT PENTING]',
      'STANDARD PEMBELAJARAN (SP) biasanya LEBIH BANYAK daripada STANDARD KANDUNGAN (SK).',
      'Setiap Standard Kandungan boleh mempunyai 2-10 Standard Pembelajaran yang menghuraikan SK tersebut.',
      'Contoh: Jika ada 30 Standard Kandungan, minimum perlu 60-100+ Standard Pembelajaran.',
      'EKSTRAK SEMUA SP yang berkaitan dengan setiap SK - jangan skip atau potong!',
      'Format SP: "SP [Kod SP] [Teks penuh huraian SP]" (contoh: "SP 1.1.1 Murid boleh...")',
      '',
      '[PERATURAN EKSTRAKSI STANDARD PRESTASI - SANGAT PENTING]',
      'STANDARD PRESTASI mempunyai Tahap Penguasaan (TP) 1-6 yang berbeza untuk setiap SK.',
      'Setiap Tahap Penguasaan mesti mempunyai deskripsi lengkap yang jelas dan spesifik.',
      'EKSTRAK SEMUA STANDARD PRESTASI (Tahap Penguasaan) yang berkaitan dengan setiap SK - jangan skip atau potong!',
      'Format STANDARD PRESTASI: "(SK [Kod SK]) TP [N]: [Deskripsi lengkap]" (contoh: "(SK 1.1) TP 1: Menyatakan...")',
      '',
      'Jika mana-mana Perkara RPH tidak dijumpai dalam dokumen, cipta sekurang-kurangnya 10-25 item tambahan yang munasabah sebagai values untuk Perkara RPH tersebut.',
      'Pastikan semua item tambahan adalah berdasarkan mata pelajaran, {{arasKelasLower}}, dan konteks kandungan.',
      'Semua item tambahan mesti relevan, logik, dan sesuai untuk RPH guru di Malaysia.',
      'Jika Perkara RPH memerlukan item berupa senarai kod/nombor DAN tidak dijumpai dalam dokumen, JANGAN cipta item tambahan dengan kod/nombor rekaan, contohnya Nombor Muka Surat. Biarkan kosong jika tiada data sebenar.',
      'Semua values item tambahan mesti menggunakan bahasa/tulisan (atau diterjemah) mengikut bahasa/tulisan key yang sama.',
      '',
      '[PERATURAN KRITIKAL]',
      '1. Output mestilah JSON sahaja tanpa mukadimah/penutup/markdown fence.',
      '2. JSON mesti valid sepenuhnya (tiada trailing comma, quote mesti betul).',
      '3. Jangan guna null; jika tiada data, guna string kosong atau array kosong.',
      '4. Field "Butiran Perkara RPH" adalah WAJIB dan mesti ada untuk semua Perkara RPH yang disuntik.',
      '5. Elakkan data terpotong - imbas seluruh dokumen dengan teliti.',
      '6. Untuk Standard Kandungan (SK): ekstrak teks penuh (bukan hanya kod seperti 1.1).',
      '7. Untuk Standard Pembelajaran (SP): ekstrak SEMUA SP yang ada - SP biasanya 2-3x lebih banyak dari SK. Jika SP mengandungi huraian terperinci dalam beberapa poin, gabungkan semua poin dalam satu huraian lengkap SP. Jangan ubah ayat huraian. Jangan skip atau potong.',
      '8. Untuk Standard Prestasi: ekstrak deskripsi lengkap untuk setiap tahap BAGI SEMUA Standard Kandungan. Jika deskripsi lebih dari satu poin, gabungkan semua poin dalam satu deskripsi lengkap untuk setiap tahap. Jangan skip atau potong.',
      '9. Jangan kumpulkan pelbagai item berbeza dalam satu string - setiap item mesti dalam array element berasingan.',
      '10. Semua item tambahan tidak perlu ada terjemahan dalam bahasa lain dalam kurungan. Cukuplah ia ditulis dengan sesuatu bahasa sahaja bagi sesuatu RPH. Contohnya dalam item RPH Bahasa Arab, tidak perlu "حل المشكلات (Problem Solving)", cukup tulis "حل المشكلات".',
      '',
      '[SKEMA SASARAN - SIMPLIFIED]',
      '{',
      '  "Maklumat Dokumen": {',
      '    "Mata Pelajaran": "{{subject}}",',
      '    "Tahap Tingkatan Tahun": "{{formKey}}",',
      '    "Jenis Kurikulum": "DSKP/KSSR/KSSM",',
      '    "Bahasa Dokumen": "Bahasa Melayu/Bahasa Arab/English"',
      '  },',
      '  "Butiran Perkara RPH": {',
      '    "{{firstPerkara}}": ["Item 1", "Item 2", "Item 3", ...],',
      '    "{{secondPerkara}}": ["Item 1", "Item 2", ...],',
      '    ... (semua Perkara RPH yang disuntik mesti ada)',
      '  },',
      '  "Metadata Ekstrak": {',
      '    "Tarikh Ekstrak": "YYYY-MM-DD",',
      '    "Jumlah Perkara RPH": 9,',
      '    "Jumlah Item Keseluruhan": 150,',
      '    "Catatan": ""',
      '  }',
      '}',
    ].join('\n'),
  },
];

function getDefaultGesaanDefMap_() {
  const map = {};
  for (const d of AI_DEFAULT_GESAAN_DEFINITIONS_) {
    map[d.kod] = d;
  }
  return map;
}

function normalizeGeminiModelId_(modelName) {
  const raw = String(modelName || '').trim();
  if (!raw) return '';
  return raw.replace(/^models\//i, '').trim();
}

function getDefaultTetapanTambahanNizom_() {
  return {
    url_perakam_suara: DEFAULT_URL_PERAKAM_SUARA,
    semak_mikrofon_dalaman: false,
    url_webmcp_bridge: DEFAULT_URL_WEBMCP_BRIDGE,
    aktifkan_webmcp: false,
  };
}

function parseTetapanTambahanNizom_(rawValue) {
  const defaults = getDefaultTetapanTambahanNizom_();
  let obj = {};
  if (rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)) {
    obj = rawValue;
  } else if (typeof rawValue === 'string' && rawValue.trim()) {
    try {
      const parsed = JSON.parse(rawValue.trim());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed;
      }
    } catch (e) {}
  }

  const rawUrlPerakam = String(obj.url_perakam_suara || '').trim();
  const urlPerakam = /^https:\/\/[^\s]+$/i.test(rawUrlPerakam) ? rawUrlPerakam : defaults.url_perakam_suara;

  const rawUrlWebMcp = String(obj.url_webmcp_bridge || '').trim();
  const urlWebMcp = /^https:\/\/[^\s]+$/i.test(rawUrlWebMcp) ? rawUrlWebMcp : defaults.url_webmcp_bridge;

  const semakMikrofon =
    obj.semak_mikrofon_dalaman !== undefined ? Boolean(obj.semak_mikrofon_dalaman) : defaults.semak_mikrofon_dalaman;

  const aktifkanWebMcp = obj.aktifkan_webmcp !== undefined ? Boolean(obj.aktifkan_webmcp) : defaults.aktifkan_webmcp;

  return {
    url_perakam_suara: urlPerakam,
    semak_mikrofon_dalaman: semakMikrofon,
    url_webmcp_bridge: urlWebMcp,
    aktifkan_webmcp: aktifkanWebMcp,
  };
}

function getDefaultUrlPerakamSuara_() {
  return DEFAULT_URL_PERAKAM_SUARA;
}

function getUrlPerakamSuara_() {
  try {
    if (typeof getSystemInfo_ === 'function') {
      const sysInfo = getSystemInfo_(false);
      const extra = parseTetapanTambahanNizom_(sysInfo?.tetapan_tambahan_nizom);
      if (extra.url_perakam_suara) {
        return extra.url_perakam_suara;
      }
    }
  } catch (e) {}

  try {
    const rawProp = PropertiesService.getScriptProperties().getProperty('TETAPAN_TAMBAHAN_NIZOM');
    if (rawProp) {
      const extra = parseTetapanTambahanNizom_(rawProp);
      if (extra.url_perakam_suara) return extra.url_perakam_suara;
    }
  } catch (pErr) {}

  return DEFAULT_URL_PERAKAM_SUARA;
}

// ==========================================
// 1. PENGURUSAN API KEYS & ROUND-ROBIN
// ==========================================

function getAllGeminiApiKeys_() {
  const props = PropertiesService.getScriptProperties();
  const keysJson = props.getProperty('GEMINI_API_KEYS');

  if (!keysJson) {
    throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties (GEMINI_API_KEYS).');
  }

  let keys;
  try {
    keys = JSON.parse(keysJson);
  } catch (e) {
    throw new Error(`Ralat menghuraikan GEMINI_API_KEYS: ${e.message}`);
  }

  if (!Array.isArray(keys) || keys.length === 0) {
    throw new Error('GEMINI_API_KEYS bukan array yang sah atau kosong.');
  }

  const cleanKeys = keys.map(key => String(key || '').trim()).filter(key => key.length > 0);

  if (cleanKeys.length === 0) {
    throw new Error('GEMINI_API_KEYS tidak mempunyai API key yang sah.');
  }

  return cleanKeys;
}

function getApiKey(keyIndexOffset) {
  const keys = getAllGeminiApiKeys_();
  const props = PropertiesService.getScriptProperties();
  const selectedIndex = getRoundRobinApiKeyIndex(keys.length, props, keyIndexOffset);
  return keys[selectedIndex];
}

function parseApiKeyIndex(value, keyCount) {
  const idx = parseInt(String(value || ''), 10);
  if (Number.isNaN(idx) || idx < 0 || idx >= keyCount) return -1;
  return idx;
}

function getRoundRobinApiKeyIndex(keyCount, props, keyIndexOffset) {
  if (!keyCount || keyCount <= 1) return 0;
  const offset = typeof keyIndexOffset === 'number' && !Number.isNaN(keyIndexOffset) ? Math.floor(keyIndexOffset) : 0;

  const scriptCache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  let lockAcquired = false;

  try {
    lockAcquired = lock.tryLock(1500);

    const cachedIndex = parseApiKeyIndex(scriptCache.get(GEMINI_KEY_INDEX_CACHE_KEY), keyCount);
    let currentIndex = cachedIndex;

    if (currentIndex === -1) {
      currentIndex = parseApiKeyIndex(props.getProperty('CURRENT_KEY_INDEX'), keyCount);
    }

    if (currentIndex === -1) {
      currentIndex = getDeterministicApiKeyIndex(keyCount);
    }

    const baseIndex = (currentIndex + offset) % keyCount;
    const selectedIndex = baseIndex < 0 ? baseIndex + keyCount : baseIndex;
    const nextIndex = (selectedIndex + 1) % keyCount;

    try {
      scriptCache.put(GEMINI_KEY_INDEX_CACHE_KEY, String(nextIndex), GEMINI_KEY_INDEX_CACHE_TTL_SECONDS);
    } catch (cacheErr) {}

    try {
      props.setProperty('CURRENT_KEY_INDEX', String(nextIndex));
    } catch (setErr) {}

    return selectedIndex;
  } catch (err) {
    const det = getDeterministicApiKeyIndex(keyCount);
    const fallbackIdx = (det + offset) % keyCount;
    return fallbackIdx < 0 ? fallbackIdx + keyCount : fallbackIdx;
  } finally {
    if (lockAcquired) {
      lock.releaseLock();
    }
  }
}

function getDeterministicApiKeyIndex(keyCount) {
  if (!keyCount || keyCount <= 1) return 0;

  let email = '';
  try {
    email = String(Session.getActiveUser().getEmail() || '')
      .toLowerCase()
      .trim();
  } catch (emailErr) {
    email = '';
  }

  const seed = email || Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuching', 'yyyy-MM-dd');
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  }

  return Math.abs(hash) % keyCount;
}

// ==========================================
// 2. PEMBANTU PARSING RESPONS GEMINI
// ==========================================

function parseGeminiJsonText(rawText) {
  let text = String(rawText || '').trim();
  if (!text) {
    throw new Error('Respons AI kosong.');
  }

  text = text.replace(/```json|```/gi, '').trim();

  try {
    return JSON.parse(text);
  } catch (directParseError) {
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');

    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const objectCandidate = text.substring(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(objectCandidate);
      } catch (objectParseError) {}
    }

    const firstBracket = text.indexOf('[');
    const lastBracket = text.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      const arrayCandidate = text.substring(firstBracket, lastBracket + 1);
      return JSON.parse(arrayCandidate);
    }

    throw new Error('Respons AI bukan JSON sah.');
  }
}

function getGeminiCandidateText(chunk) {
  if (!chunk) return '';

  if (chunk.candidates?.length) {
    const texts = [];
    for (const cand of chunk.candidates) {
      if (cand?.content?.parts) {
        for (const part of cand.content.parts) {
          if (part && typeof part.text === 'string') {
            texts.push(part.text);
          }
        }
      } else if (cand && typeof cand.text === 'string') {
        texts.push(cand.text);
      }
    }
    if (texts.length) return texts.join('');
  }

  if (typeof chunk.text === 'string') {
    return chunk.text;
  }
  if (chunk.content?.parts) {
    const pTexts = [];
    for (const part of chunk.content.parts) {
      if (part && typeof part.text === 'string') {
        pTexts.push(part.text);
      }
    }
    if (pTexts.length) return pTexts.join('');
  }

  return '';
}

function extractGeminiTextFromResponseData(data) {
  if (!data) return '';

  if (Array.isArray(data)) {
    return data.map(chunk => getGeminiCandidateText(chunk)).join('');
  }

  return getGeminiCandidateText(data);
}

// ==========================================
// 3. PENGURUSAN 4 PENETAPAN MODEL & FETCH KATALOG
// ==========================================

function sanitizeGeminiModelsConfig_(rawCfg) {
  const src = rawCfg && typeof rawCfg === 'object' ? rawCfg : {};
  return {
    modelRphTeks: normalizeGeminiModelId_(src.modelRphTeks) || AI_DEFAULT_MODELS_CONFIG.modelRphTeks,
    modelPanitiaDskp: normalizeGeminiModelId_(src.modelPanitiaDskp) || AI_DEFAULT_MODELS_CONFIG.modelPanitiaDskp,
    modelTranskripsi: normalizeGeminiModelId_(src.modelTranskripsi) || AI_DEFAULT_MODELS_CONFIG.modelTranskripsi,
    modelGeminiLive: normalizeGeminiModelId_(src.modelGeminiLive) || AI_DEFAULT_MODELS_CONFIG.modelGeminiLive,
  };
}

function getConfiguredGeminiModels_() {
  try {
    const cached = CacheService.getScriptCache().get(AI_MODELS_CFG_CACHE_KEY);
    if (cached) {
      return sanitizeGeminiModelsConfig_(JSON.parse(cached));
    }
  } catch (cErr) {}

  try {
    const rawProp = PropertiesService.getScriptProperties().getProperty(AI_MODELS_CONFIG_PROP);
    if (rawProp) {
      const parsed = sanitizeGeminiModelsConfig_(JSON.parse(rawProp));
      try {
        CacheService.getScriptCache().put(AI_MODELS_CFG_CACHE_KEY, JSON.stringify(parsed), AI_CONFIG_CACHE_TTL_SECONDS);
      } catch (pErr) {}
      return parsed;
    }
  } catch (propErr) {}

  try {
    if (typeof getSystemInfo_ === 'function') {
      const sysInfo = getSystemInfo_(false);
      if (sysInfo?.tetapan_model_ai) {
        const fromSys =
          typeof sysInfo.tetapan_model_ai === 'string' ?
            JSON.parse(sysInfo.tetapan_model_ai)
          : sysInfo.tetapan_model_ai;
        const sanitized = sanitizeGeminiModelsConfig_(fromSys);
        try {
          PropertiesService.getScriptProperties().setProperty(AI_MODELS_CONFIG_PROP, JSON.stringify(sanitized));
          CacheService.getScriptCache().put(
            AI_MODELS_CFG_CACHE_KEY,
            JSON.stringify(sanitized),
            AI_CONFIG_CACHE_TTL_SECONDS,
          );
        } catch (syncErr) {}
        return sanitized;
      }
    }
  } catch (sysErr) {}

  return sanitizeGeminiModelsConfig_(AI_DEFAULT_MODELS_CONFIG);
}

function getConfiguredGeminiModelByRole_(roleKey) {
  const cfg = getConfiguredGeminiModels_();
  const selected = cfg?.[roleKey] ? cfg[roleKey] : AI_DEFAULT_MODELS_CONFIG[roleKey];
  return normalizeGeminiModelId_(selected) || AI_DEFAULT_MODELS_CONFIG.modelRphTeks;
}

function getGeminiModelsCatalog_() {
  try {
    const cached = CacheService.getScriptCache().get(AI_MODELS_CATALOG_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (cErr) {}

  try {
    const rawProp = PropertiesService.getScriptProperties().getProperty(AI_MODELS_CATALOG_PROP);
    if (rawProp) {
      const parsed = JSON.parse(rawProp);
      try {
        CacheService.getScriptCache().put(AI_MODELS_CATALOG_CACHE_KEY, rawProp, AI_CONFIG_CACHE_TTL_SECONDS);
      } catch (pErr) {}
      return parsed;
    }
  } catch (propErr) {}

  return null;
}

function saveGeminiModelsCatalog_(catalogObj) {
  if (!catalogObj || typeof catalogObj !== 'object') return;
  const jsonStr = JSON.stringify(catalogObj);
  try {
    PropertiesService.getScriptProperties().setProperty(AI_MODELS_CATALOG_PROP, jsonStr);
  } catch (pErr) {}
  try {
    CacheService.getScriptCache().put(AI_MODELS_CATALOG_CACHE_KEY, jsonStr, AI_CONFIG_CACHE_TTL_SECONDS);
  } catch (cErr) {}
}

function buildGroupedModelsCatalogFromList_(rawModels) {
  const seen = {};
  const cleanModels = [];

  (rawModels || []).forEach(m => {
    if (!m?.name) return;
    const id = normalizeGeminiModelId_(m.name);
    if (!id || seen[id]) return;
    seen[id] = true;

    const methods =
      Array.isArray(m.supportedGenerationMethods) ?
        m.supportedGenerationMethods.map(x => String(x || '').trim()).filter(Boolean)
      : [];

    cleanModels.push({
      id,
      name: String(m.name || ''),
      displayName: String(m.displayName || id),
      description: String(m.description || '').slice(0, 180),
      supportedGenerationMethods: methods,
      inputTokenLimit: Number(m.inputTokenLimit || 0) || 0,
      outputTokenLimit: Number(m.outputTokenLimit || 0) || 0,
    });
  });

  cleanModels.sort((a, b) => a.id.localeCompare(b.id));

  const groupsByMethod = {};
  cleanModels.forEach(m => {
    const methods = m.supportedGenerationMethods;
    if (!methods || methods.length === 0) {
      if (!groupsByMethod.lain_lain) groupsByMethod.lain_lain = [];
      groupsByMethod.lain_lain.push(m);
      return;
    }
    methods.forEach(methodName => {
      if (!groupsByMethod[methodName]) groupsByMethod[methodName] = [];
      groupsByMethod[methodName].push(m);
    });
  });

  const genList = (groupsByMethod.generateContent || []).slice().sort((a, b) => {
    const score = id => {
      const l = id.toLowerCase();
      if (l.includes('lite')) return 1;
      if (l.includes('flash')) return 2;
      if (l.includes('pro')) return 3;
      return 4;
    };
    const diff = score(a.id) - score(b.id);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });

  const transcribeList = genList
    .slice()
    .sort((a, b) => {
      const aTrans = a.id.toLowerCase().includes('transcribe') ? 0 : 1;
      const bTrans = b.id.toLowerCase().includes('transcribe') ? 0 : 1;
      if (aTrans !== bTrans) return aTrans - bTrans;
      return a.id.localeCompare(b.id);
    })
    .map(m => ({
      ...m,
      isTranscribeSpecialist: m.id.toLowerCase().includes('transcribe'),
    }));

  const liveList = (groupsByMethod.bidiGenerateContent || []).slice().sort((a, b) => {
    const score = id => {
      const l = id.toLowerCase();
      if (l === 'gemini-4-live') return 0;
      if (l.includes('gemini-4') && l.includes('live')) return 1;
      if (l.includes('live')) return 2;
      return 3;
    };
    const diff = score(a.id) - score(b.id);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });

  return {
    fetchedAt: new Date().toISOString(),
    totalModels: cleanModels.length,
    groupsByMethod,
    roleCandidates: {
      generateContent: genList,
      transcribeCandidates: transcribeList,
      bidiGenerateContent: liveList,
    },
  };
}

function fetchGeminiModelsCatalogAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  let apiKeys = [];

  if (Array.isArray(p.apiKeys)) {
    apiKeys = p.apiKeys.map(k => String(k || '').trim()).filter(Boolean);
  } else if (typeof p.apiKeys === 'string') {
    apiKeys = p.apiKeys
      .split('\n')
      .map(k => k.trim())
      .filter(Boolean);
  }

  if (apiKeys.length === 0) {
    apiKeys = getAllGeminiApiKeys_();
  }

  let lastError = '';
  for (const key of apiKeys) {
    try {
      let allModels = [];
      let nextPageToken = '';
      let pageCount = 0;

      do {
        pageCount += 1;
        const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000&key=${encodeURIComponent(key)}${nextPageToken ? `&pageToken=${encodeURIComponent(nextPageToken)}` : ''}`;

        const resp = UrlFetchApp.fetch(url, {
          method: 'get',
          muteHttpExceptions: true,
        });
        const code = Number(resp.getResponseCode());
        const body = resp.getContentText() || '';

        if (code !== 200) {
          throw new Error(`HTTP ${code}: ${body}`);
        }

        const parsed = JSON.parse(body);
        if (parsed && Array.isArray(parsed.models)) {
          allModels = allModels.concat(parsed.models);
        }
        nextPageToken = parsed?.nextPageToken ? String(parsed.nextPageToken) : '';
      } while (nextPageToken && pageCount < 5);

      const catalog = buildGroupedModelsCatalogFromList_(allModels);
      saveGeminiModelsCatalog_(catalog);
      return catalog;
    } catch (err) {
      lastError = err?.message ? err.message : String(err);
    }
  }

  throw new Error(`Gagal mendapatkan senarai model Gemini: ${lastError || 'Tiada kunci API sah.'}`);
}

// ==========================================
// 4. PENGURUSAN GESAAN AI (AIPrompt 4 LAJUR)
// ==========================================

function ensureAIPromptSheetSchema_(sheet) {
  if (!sheet) return null;
  const defs = AI_DEFAULT_GESAAN_DEFINITIONS_;
  const defMap = getDefaultGesaanDefMap_();

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();

  if (lastRow === 0) {
    const initRows = [['kod_fungsi', 'tajuk_gesaan', 'gesaan_utama', 'arahan_tambahan']];
    for (const d of defs) {
      initRows.push([d.kod, d.tajuk, d.gesaanUtamaLalai, '']);
    }
    if (sheet.getMaxRows() < initRows.length) {
      sheet.insertRowsAfter(sheet.getMaxRows(), initRows.length - sheet.getMaxRows());
    }
    if (sheet.getMaxColumns() < 4) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), 4 - sheet.getMaxColumns());
    }
    sheet.getRange(1, 1, initRows.length, 4).setValues(initRows);
    styleAIPromptSheet_(sheet, initRows.length);
    return sheet;
  }

  const existingValues = sheet.getRange(1, 1, lastRow, Math.max(lastCol, 2)).getValues();
  const headerA = String(existingValues[0][0] || '')
    .trim()
    .toLowerCase();
  const headerB = String(existingValues[0][1] || '')
    .trim()
    .toLowerCase();
  const headerC =
    existingValues[0].length > 2 ?
      String(existingValues[0][2] || '')
        .trim()
        .toLowerCase()
    : '';

  const isLegacyTwoCol =
    lastCol < 4 || headerA === 'fungsi' || headerB === 'maklumat tambahan untuk ai' || headerC !== 'gesaan_utama';

  if (isLegacyTwoCol) {
    // Migrasi selamat daripada struktur 2 lajur lama: kekalkan nilai Lajur B ke Lajur D (arahan_tambahan)
    const legacyAdditionalMap = {};
    const extraCustomRows = [];

    for (let r = 1; r < existingValues.length; r++) {
      const legacyCode = String(existingValues[r][0] || '').trim();
      const legacyVal = String(existingValues[r][1] || '');
      if (!legacyCode) continue;
      if (defMap[legacyCode]) {
        legacyAdditionalMap[legacyCode] = legacyVal;
      } else {
        extraCustomRows.push([legacyCode, legacyCode, '', legacyVal]);
      }
    }

    // Ambil juga sandaran dari ScriptProperties jika sheet masih kosong
    try {
      const props = PropertiesService.getScriptProperties();
      if (!legacyAdditionalMap.handleGenerateAI) {
        legacyAdditionalMap.handleGenerateAI = String(props.getProperty(AI_PROMPT_PROP_GENERATE) || '');
      }
      if (!legacyAdditionalMap.handleTranslateDay) {
        legacyAdditionalMap.handleTranslateDay = String(props.getProperty(AI_PROMPT_PROP_TRANSLATE) || '');
      }
      if (!legacyAdditionalMap.handleMergeProcess) {
        legacyAdditionalMap.handleMergeProcess = String(props.getProperty(AI_PROMPT_PROP_MERGE) || '');
      }
      if (!legacyAdditionalMap.panitiaProsesPerkaraJson) {
        legacyAdditionalMap.panitiaProsesPerkaraJson = String(props.getProperty(AI_PROMPT_PROP_PANITIA_PERKARA) || '');
      }
    } catch (pErr) {}

    const migratedRows = [['kod_fungsi', 'tajuk_gesaan', 'gesaan_utama', 'arahan_tambahan']];
    for (const d of defs) {
      migratedRows.push([d.kod, d.tajuk, d.gesaanUtamaLalai, legacyAdditionalMap[d.kod] || '']);
    }
    for (const customRow of extraCustomRows) {
      migratedRows.push(customRow);
    }

    if (sheet.getMaxColumns() < 4) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), 4 - sheet.getMaxColumns());
    }
    if (sheet.getMaxRows() < migratedRows.length) {
      sheet.insertRowsAfter(sheet.getMaxRows(), migratedRows.length - sheet.getMaxRows());
    }
    sheet.clearContents();
    sheet.getRange(1, 1, migratedRows.length, 4).setValues(migratedRows);
    styleAIPromptSheet_(sheet, migratedRows.length);
    return sheet;
  }

  // Format 4 lajur sudah wujud: pastikan mana-mana kod_fungsi baharu dimasukkan jika tercicir
  const fourColValues = sheet.getRange(1, 1, lastRow, 4).getValues();
  const existingCodes = {};
  for (let r2 = 1; r2 < fourColValues.length; r2++) {
    const codeVal = String(fourColValues[r2][0] || '').trim();
    if (codeVal) {
      existingCodes[codeVal] = r2 + 1;
      // Jika gesaan_utama kosong bagi kod lalai, atau masih menyimpan templat BM lama untuk handleGeminiLiveGreeting,
      // isikan / naik taraf ke nilai lalai terkini
      if (defMap[codeVal]) {
        const existingMainText = String(fourColValues[r2][2] || '');
        const shouldRefreshDefault =
          !existingMainText.trim() ||
          (codeVal === 'handleGeminiLiveGreeting' && isLegacyGeminiLiveGreetingDefault_(existingMainText));
        if (shouldRefreshDefault) {
          sheet.getRange(r2 + 1, 2, 1, 2).setValues([[defMap[codeVal].tajuk, defMap[codeVal].gesaanUtamaLalai]]);
        }
      }
    }
  }

  const missingRows = [];
  for (const d2 of defs) {
    if (!existingCodes[d2.kod]) {
      missingRows.push([d2.kod, d2.tajuk, d2.gesaanUtamaLalai, '']);
    }
  }

  if (missingRows.length > 0) {
    const startRow = Math.max(lastRow, 1) + 1;
    const neededRows = startRow + missingRows.length - 1;
    if (sheet.getMaxRows() < neededRows) {
      sheet.insertRowsAfter(sheet.getMaxRows(), neededRows - sheet.getMaxRows());
    }
    sheet.getRange(startRow, 1, missingRows.length, 4).setValues(missingRows);
    styleAIPromptSheet_(sheet, neededRows);
  }

  return sheet;
}

function styleAIPromptSheet_(sheet, totalRows) {
  try {
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 240);
    sheet.setColumnWidth(2, 280);
    sheet.setColumnWidth(3, 560);
    sheet.setColumnWidth(4, 380);
    sheet.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#4f46e5').setFontColor('#ffffff');
    if (totalRows > 1) {
      sheet
        .getRange(2, 1, totalRows - 1, 1)
        .setFontWeight('bold')
        .setBackground('#f1f5f9');
      sheet
        .getRange(2, 1, totalRows - 1, 4)
        .setVerticalAlignment('top')
        .setWrap(true);
    }
  } catch (styleErr) {}
}

function getSheetAIPrompt() {
  const ss = getSystemSpreadsheet_();
  let sheet = ss.getSheetByName('AIPrompt');
  if (!sheet) {
    sheet = ss.insertSheet('AIPrompt');
  }
  return ensureAIPromptSheetSchema_(sheet);
}

function resolveGeminiLiveGreetingLangCode_(langCode, targetLanguageLabel) {
  const codeRaw = String(langCode || '')
    .trim()
    .toUpperCase();
  if (codeRaw === 'BM' || codeRaw === 'JAWI') return 'BM';
  if (GEMINI_LIVE_GREETING_LANG_CODES_.includes(codeRaw)) return codeRaw;

  const label = String(targetLanguageLabel || langCode || '')
    .trim()
    .toLowerCase();
  if (!label) return 'BM';

  if (/\bjawi\b|\bmelayu\b|\bmalay\b/.test(label)) return 'BM';
  if (/\barab\b|\barabic\b|العربية/.test(label)) return 'BA';
  if (/\binggeris\b|\benglish\b/.test(label)) return 'BI';
  if (/\bcina\b|\bmandarin\b|\bchinese\b|中文/.test(label)) return 'BC';
  if (/\btamil\b|தமிழ்/.test(label)) return 'BT';
  if (/\biban\b/.test(label)) return 'IBN';
  if (/\bkadazan|\bdusun\b/.test(label)) return 'KDZ';
  if (/\bsemai\b/.test(label)) return 'SEM';
  if (/\bperancis\b|\bfrench\b|fran[cç]ais/.test(label)) return 'FR';
  if (/\bjepun\b|\bjapanese\b|日本語/.test(label)) return 'JP';
  if (/\bjerman\b|\bgerman\b|\bdeutsch\b/.test(label)) return 'DE';
  if (/\bkorea\b|\bkorean\b|한국어/.test(label)) return 'KR';

  return 'BM';
}

function isLegacyGeminiLiveGreetingDefault_(rawText) {
  const normalized = String(rawText || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return false;
  return LEGACY_GEMINI_LIVE_GREETING_DEFAULTS_.some(legacy => legacy.replace(/\s+/g, ' ').trim() === normalized);
}

function serializeMultilingualGesaanMap_(byLangInput, defaultByLang) {
  const defaults = defaultByLang || GEMINI_LIVE_GREETING_DEFAULTS_BY_LANG_;
  const src = byLangInput && typeof byLangInput === 'object' ? byLangInput : {};
  const normalized = {};
  for (const code of GEMINI_LIVE_GREETING_LANG_CODES_) {
    const val = src[code] !== undefined && src[code] !== null ? String(src[code]).trim() : '';
    normalized[code] = val || String(defaults[code] || defaults.BM || '');
  }
  return JSON.stringify(normalized, null, 2);
}

function normalizeMultilingualGesaanValue_(rawValue, defaultByLang) {
  const defaults = defaultByLang || GEMINI_LIVE_GREETING_DEFAULTS_BY_LANG_;
  const baseMap = {};
  for (const code of GEMINI_LIVE_GREETING_LANG_CODES_) {
    baseMap[code] = String(defaults[code] || defaults.BM || '');
  }

  if (rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)) {
    const mergedObj = { ...baseMap };
    for (const code of GEMINI_LIVE_GREETING_LANG_CODES_) {
      const candidate = rawValue[code] !== undefined && rawValue[code] !== null ? String(rawValue[code]).trim() : '';
      if (candidate) mergedObj[code] = candidate;
    }
    if (!String(rawValue.BM || '').trim() && String(rawValue.Jawi || '').trim()) {
      mergedObj.BM = String(rawValue.Jawi).trim();
    }
    return {
      byLang: mergedObj,
      rawSerialized: JSON.stringify(mergedObj, null, 2),
      isSingleCustomText: false,
      singleCustomText: '',
    };
  }

  const rawText = String(rawValue || '').trim();
  if (!rawText || isLegacyGeminiLiveGreetingDefault_(rawText)) {
    return {
      byLang: baseMap,
      rawSerialized: JSON.stringify(baseMap, null, 2),
      isSingleCustomText: false,
      singleCustomText: '',
    };
  }

  if (rawText.startsWith('{') && rawText.endsWith('}')) {
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return normalizeMultilingualGesaanValue_(parsed, defaults);
      }
    } catch (jsonErr) {}
  }

  // Keserasian ke belakang jika pengurus sekolah pernah menulis teks tersuai tunggal (bukan JSON & bukan lalai lama)
  const customMerged = { ...baseMap, BM: rawText };
  return {
    byLang: customMerged,
    rawSerialized: rawText,
    isSingleCustomText: true,
    singleCustomText: rawText,
  };
}

function saveAiGesaanMapToScriptProps_(props, jsonStr) {
  const metaKey = `${AI_GESAAN_MAP_PROP}_META`;
  const chunks = splitStringByUtf8Bytes_(jsonStr, 7500);
  if (chunks.length <= 1) {
    let oldCount = 0;
    try {
      const oldMeta = props.getProperty(metaKey);
      if (oldMeta) oldCount = Number(JSON.parse(oldMeta)?.count || 0);
    } catch (mErr) {}
    props.setProperty(AI_GESAAN_MAP_PROP, jsonStr);
    if (oldCount > 0) {
      for (let i = 0; i < oldCount; i++) {
        props.deleteProperty(`${AI_GESAAN_MAP_PROP}_${i}`);
      }
      props.deleteProperty(metaKey);
    }
    return;
  }

  let prevCount = 0;
  try {
    const prevMeta = props.getProperty(metaKey);
    if (prevMeta) prevCount = Number(JSON.parse(prevMeta)?.count || 0);
  } catch (pMetaErr) {}

  const batch = {};
  chunks.forEach((chunk, idx) => {
    batch[`${AI_GESAAN_MAP_PROP}_${idx}`] = chunk;
  });
  batch[metaKey] = JSON.stringify({ chunked: true, count: chunks.length, len: jsonStr.length });
  props.setProperties(batch, false);
  props.deleteProperty(AI_GESAAN_MAP_PROP);
  for (let d = chunks.length; d < prevCount; d++) {
    props.deleteProperty(`${AI_GESAAN_MAP_PROP}_${d}`);
  }
}

function readAiGesaanMapFromScriptProps_() {
  const props = PropertiesService.getScriptProperties();
  const metaRaw = props.getProperty(`${AI_GESAAN_MAP_PROP}_META`);
  if (metaRaw) {
    try {
      const meta = JSON.parse(metaRaw);
      const count = Number(meta?.count || 0);
      if (meta?.chunked && count > 0) {
        const parts = [];
        let complete = true;
        for (let i = 0; i < count; i++) {
          const part = props.getProperty(`${AI_GESAAN_MAP_PROP}_${i}`);
          if (part === null || part === undefined) {
            complete = false;
            break;
          }
          parts.push(part);
        }
        if (complete) return parts.join('');
      }
    } catch (metaErr) {}
  }
  return props.getProperty(AI_GESAAN_MAP_PROP);
}

function buildDefaultGesaanMap_() {
  const map = {};
  for (const d of AI_DEFAULT_GESAAN_DEFINITIONS_) {
    const entry = {
      kod: d.kod,
      tajuk: d.tajuk,
      gesaanUtama: d.gesaanUtamaLalai,
      arahanTambahan: '',
    };
    if (d.isMultilingualByLang && d.gesaanUtamaLalaiByLang) {
      entry.gesaanUtamaByLang = { ...d.gesaanUtamaLalaiByLang };
    }
    map[d.kod] = entry;
  }
  return map;
}

function syncGesaanMapToRuntimeStores_(gesaanMap) {
  if (!gesaanMap || typeof gesaanMap !== 'object') return;
  const compactMap = {};
  for (const k of Object.keys(gesaanMap)) {
    const item = gesaanMap[k] || {};
    compactMap[k] = {
      gesaanUtama: String(item.gesaanUtama || ''),
      arahanTambahan: String(item.arahanTambahan || ''),
    };
  }
  const jsonStr = JSON.stringify(compactMap);
  try {
    const props = PropertiesService.getScriptProperties();
    saveAiGesaanMapToScriptProps_(props, jsonStr);
    if (compactMap.handleGenerateAI) {
      props.setProperty(AI_PROMPT_PROP_GENERATE, compactMap.handleGenerateAI.arahanTambahan || '');
    }
    if (compactMap.handleTranslateDay) {
      props.setProperty(AI_PROMPT_PROP_TRANSLATE, compactMap.handleTranslateDay.arahanTambahan || '');
    }
    if (compactMap.handleMergeProcess) {
      props.setProperty(AI_PROMPT_PROP_MERGE, compactMap.handleMergeProcess.arahanTambahan || '');
    }
    if (compactMap.panitiaProsesPerkaraJson) {
      props.setProperty(AI_PROMPT_PROP_PANITIA_PERKARA, compactMap.panitiaProsesPerkaraJson.arahanTambahan || '');
    }
  } catch (pErr) {
    Logger.log(`syncGesaanMapToRuntimeStores_ amaran ScriptProperties: ${pErr?.message || pErr}`);
  }
  try {
    CacheService.getScriptCache().put(AI_GESAAN_CFG_CACHE_KEY, jsonStr, AI_CONFIG_CACHE_TTL_SECONDS);
  } catch (cErr) {}
}

function mergeGesaanMapWithDefaults_(storedMap) {
  const result = buildDefaultGesaanMap_();
  const src = storedMap && typeof storedMap === 'object' ? storedMap : {};
  for (const def of AI_DEFAULT_GESAAN_DEFINITIONS_) {
    const { kod } = def;
    if (src[kod] && typeof src[kod] === 'object') {
      const uVal = String(src[kod].gesaanUtama || '');
      const aVal = String(src[kod].arahanTambahan || '');
      if (def.isMultilingualByLang) {
        const parsedMulti = normalizeMultilingualGesaanValue_(
          src[kod].gesaanUtamaByLang || uVal,
          def.gesaanUtamaLalaiByLang,
        );
        result[kod].gesaanUtama = parsedMulti.rawSerialized;
        result[kod].gesaanUtamaByLang = parsedMulti.byLang;
        result[kod].isLegacySingleCustom = parsedMulti.isSingleCustomText;
      } else {
        result[kod].gesaanUtama = uVal.trim() ? uVal : def.gesaanUtamaLalai;
      }
      result[kod].arahanTambahan = aVal;
    }
  }
  return result;
}

function loadAllAiGesaanConfig_(allowSheetFallback) {
  try {
    const cached = CacheService.getScriptCache().get(AI_GESAAN_CFG_CACHE_KEY);
    if (cached) {
      return mergeGesaanMapWithDefaults_(JSON.parse(cached));
    }
  } catch (cErr) {}

  try {
    const rawProp = readAiGesaanMapFromScriptProps_();
    if (rawProp) {
      const merged = mergeGesaanMapWithDefaults_(JSON.parse(rawProp));
      try {
        CacheService.getScriptCache().put(AI_GESAAN_CFG_CACHE_KEY, rawProp, AI_CONFIG_CACHE_TTL_SECONDS);
      } catch (cachePutErr) {}
      return merged;
    }
  } catch (pErr) {}

  if (allowSheetFallback) {
    try {
      const sheet = getSheetAIPrompt();
      const rows = sheet.getDataRange().getValues();
      const fromSheet = {};
      for (let r = 1; r < rows.length; r++) {
        const kod = String(rows[r][0] || '').trim();
        if (!kod) continue;
        fromSheet[kod] = {
          gesaanUtama: String(rows[r][2] || ''),
          arahanTambahan: String(rows[r][3] || ''),
        };
      }
      const mergedSheet = mergeGesaanMapWithDefaults_(fromSheet);
      syncGesaanMapToRuntimeStores_(mergedSheet);
      return mergedSheet;
    } catch (sheetErr) {}
  }

  // Fallback terakhir: lalai + ScriptProperties arahan tambahan lama
  const fallback = buildDefaultGesaanMap_();
  try {
    const props = PropertiesService.getScriptProperties();
    fallback.handleGenerateAI.arahanTambahan = String(props.getProperty(AI_PROMPT_PROP_GENERATE) || '');
    fallback.handleTranslateDay.arahanTambahan = String(props.getProperty(AI_PROMPT_PROP_TRANSLATE) || '');
    fallback.handleMergeProcess.arahanTambahan = String(props.getProperty(AI_PROMPT_PROP_MERGE) || '');
    fallback.panitiaProsesPerkaraJson.arahanTambahan = String(props.getProperty(AI_PROMPT_PROP_PANITIA_PERKARA) || '');
  } catch (oldPropErr) {}
  return fallback;
}

function getAdditionalAiPromptByFunction(functionType) {
  if (!functionType) return '';
  const mapKey = functionType === 'handleGenerateAIAll' ? 'handleGenerateAI' : functionType;
  if (functionType === 'handleVoiceGenerateRPH') {
    const cfgVoice = loadAllAiGesaanConfig_(false);
    const vEntry = cfgVoice.handleVoiceGenerateRPH || {};
    if (vEntry.arahanTambahan?.trim()) return vEntry.arahanTambahan;
    return String(cfgVoice.handleMergeProcess?.arahanTambahan || '');
  }
  const cfg = loadAllAiGesaanConfig_(false);
  return String(cfg[mapKey]?.arahanTambahan || '');
}

function applyGesaanPlaceholders_(templateText, varsMap) {
  const text = String(templateText || '');
  const vars = varsMap && typeof varsMap === 'object' ? varsMap : {};
  return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(vars, key) && vars[key] !== undefined && vars[key] !== null) {
      return String(vars[key]);
    }
    return match;
  });
}

function renderAiGesaan_(kodFungsi, varsMap) {
  const resolvedKod = kodFungsi === 'handleGenerateAIAll' ? 'handleGenerateAI' : String(kodFungsi || '').trim();
  const cfg = loadAllAiGesaanConfig_(false);
  const entry = cfg[resolvedKod];
  if (!entry) {
    throw new Error(`Kod Gesaan AI tidak ditemui: ${resolvedKod}`);
  }

  let templateToRender = entry.gesaanUtama;
  const def = getDefaultGesaanDefMap_()[resolvedKod];
  if (def?.isMultilingualByLang) {
    const parsed = normalizeMultilingualGesaanValue_(
      entry.isLegacySingleCustom ? entry.gesaanUtama : entry.gesaanUtamaByLang || entry.gesaanUtama,
      def.gesaanUtamaLalaiByLang,
    );
    if (parsed.isSingleCustomText) {
      templateToRender = parsed.singleCustomText;
    } else {
      const langCode = resolveGeminiLiveGreetingLangCode_(varsMap?.language, varsMap?.targetLanguage);
      templateToRender = parsed.byLang[langCode] || parsed.byLang.BM || def.gesaanUtamaLalaiByLang.BM;
    }
  }

  let mainText = applyGesaanPlaceholders_(templateToRender, varsMap);
  const extra = String(entry.arahanTambahan || '').trim();
  if (extra && resolvedKod !== 'handleGeminiLiveGreeting') {
    mainText = `${mainText}\n\nIni maklumat tambahan untuk tugasan anda:\n${extra}`;
  }
  return mainText;
}

// ==========================================
// 5. ENJIN PANGGILAN GEMINI DENGAN CUBA SEMULA
// ==========================================

function isGeminiRetryableStatus_(code, bodyText) {
  const c = Number(code || 0);
  if (c === 429 || c === 500 || c === 502 || c === 503 || c === 504) {
    return true;
  }
  const body = String(bodyText || '');
  return /UNAVAILABLE|OVERLOADED|RESOURCE_EXHAUSTED|high demand|try again|temporarily unavailable/i.test(body);
}

function isThinkingConfigError_(code, bodyText) {
  if (Number(code || 0) !== 400) return false;
  const body = String(bodyText || '');
  return /thinkingConfig|thinking_config|thinkingLevel|thinking_level|thinking is not supported|unknown name "thinking/i.test(
    body,
  );
}

function clonePayloadWithoutThinking_(payloadObj) {
  if (!payloadObj || typeof payloadObj !== 'object') return payloadObj;
  const copy = JSON.parse(JSON.stringify(payloadObj));
  if (copy.generationConfig?.thinkingConfig) {
    delete copy.generationConfig.thinkingConfig;
  }
  return copy;
}

/**
 * Enjin panggilan HTTP Gemini berpusat dengan cuba semula automatik (sehingga 4 percubaan),
 * jeda meningkat, giliran API key, dan auto-buang thinkingConfig jika model pilihan tidak menyokongnya.
 */
function callGeminiHttpWithRetry_(opts) {
  const o = opts || {};
  const cleanModel = normalizeGeminiModelId_(o.modelName);
  if (!cleanModel) {
    throw new Error('Nama model Gemini tidak ditetapkan.');
  }

  const endpointSuffix = String(o.endpointSuffix || ':streamGenerateContent');
  let maxAttempts = Number(o.maxAttempts || 4);
  if (maxAttempts < 1) maxAttempts = 1;
  const backoffSchedule = [1500, 3000, 5000];

  const keys = getAllGeminiApiKeys_();
  const props = PropertiesService.getScriptProperties();
  const startIdx = getRoundRobinApiKeyIndex(keys.length, props, Number(o.initialKeyOffset || 0));

  let includeThinking = o.disableThinking !== true;
  let lastCode = 0;
  let lastBody = '';
  let lastErrorMsg = '';

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const keyIdx = (startIdx + attempt) % keys.length;
    const apiKey = keys[keyIdx];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}${endpointSuffix}?key=${encodeURIComponent(apiKey)}`;

    let payloadObj = typeof o.payloadBuilder === 'function' ? o.payloadBuilder(includeThinking) : o.payload;
    if (!includeThinking) {
      payloadObj = clonePayloadWithoutThinking_(payloadObj);
    }

    try {
      const resp = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payloadObj),
        muteHttpExceptions: true,
      });

      let code = Number(resp.getResponseCode());
      let body = resp.getContentText() || '';
      lastCode = code;
      lastBody = body;

      if (code === 200) {
        return {
          ok: true,
          code: 200,
          body,
          modelName: cleanModel,
          attemptsUsed: attempt + 1,
        };
      }

      // Jika model pilihan tidak menyokong thinkingConfig, buang serta-merta dan cuba semula pada model & kunci sama
      if (includeThinking && isThinkingConfigError_(code, body)) {
        includeThinking = false;
        const noThinkPayload = clonePayloadWithoutThinking_(payloadObj);
        const retryResp = UrlFetchApp.fetch(url, {
          method: 'post',
          contentType: 'application/json',
          payload: JSON.stringify(noThinkPayload),
          muteHttpExceptions: true,
        });
        const retryCode = Number(retryResp.getResponseCode());
        const retryBody = retryResp.getContentText() || '';
        lastCode = retryCode;
        lastBody = retryBody;

        if (retryCode === 200) {
          return {
            ok: true,
            code: 200,
            body: retryBody,
            modelName: cleanModel,
            attemptsUsed: attempt + 1,
          };
        }
        code = retryCode;
        body = retryBody;
      }

      lastErrorMsg = `Ralat Gemini (${code}) model ${cleanModel}: ${body}`;
      Logger.log(`callGeminiHttpWithRetry_ [cubaan ${attempt + 1}/${maxAttempts}] ${lastErrorMsg}`);

      if (isGeminiRetryableStatus_(code, body) && attempt < maxAttempts - 1) {
        const waitMs = backoffSchedule[Math.min(attempt, backoffSchedule.length - 1)];
        Utilities.sleep(waitMs);
        continue;
      }

      return {
        ok: false,
        code,
        body,
        modelName: cleanModel,
        attemptsUsed: attempt + 1,
        message: lastErrorMsg,
      };
    } catch (fetchErr) {
      lastErrorMsg = `Ralat sambungan model ${cleanModel}: ${fetchErr?.message ? fetchErr.message : fetchErr}`;
      Logger.log(`callGeminiHttpWithRetry_ pengecualian [cubaan ${attempt + 1}]: ${lastErrorMsg}`);
      if (attempt < maxAttempts - 1) {
        const waitErrMs = backoffSchedule[Math.min(attempt, backoffSchedule.length - 1)];
        Utilities.sleep(waitErrMs);
        continue;
      }
      return {
        ok: false,
        code: 0,
        body: '',
        modelName: cleanModel,
        attemptsUsed: attempt + 1,
        message: lastErrorMsg,
      };
    }
  }

  return {
    ok: false,
    code: lastCode,
    body: lastBody,
    modelName: cleanModel,
    attemptsUsed: maxAttempts,
    message: lastErrorMsg || `Ralat Gemini (${lastCode}) model ${cleanModel}`,
  };
}

function callGeminiStreamGenerateContent(apiKey, modelName, promptText) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(normalizeGeminiModelId_(modelName))}:streamGenerateContent?key=${encodeURIComponent(apiKey)}`;

  const options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: String(promptText || '') }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        thinkingConfig: {
          thinkingLevel: 'HIGH',
        },
      },
    }),
    muteHttpExceptions: true,
  };

  const response = UrlFetchApp.fetch(url, options);
  return {
    code: response.getResponseCode(),
    body: response.getContentText(),
  };
}

// ==========================================
// 6. GEMINI 4 LIVE: EPHEMERAL TOKEN & SESI KONTEKS
// ==========================================

function createGeminiLiveEphemeralToken_(modelName) {
  const cleanModel = normalizeGeminiModelId_(modelName) || getConfiguredGeminiModelByRole_('modelGeminiLive');
  const keys = getAllGeminiApiKeys_();
  const props = PropertiesService.getScriptProperties();
  const startIdx = getRoundRobinApiKeyIndex(keys.length, props, 0);
  const maxAttempts = 4;
  const backoffSchedule = [1200, 2500, 4000];
  let lastErr = '';

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const apiKey = keys[(startIdx + attempt) % keys.length];
    const nowMs = Date.now();
    const expireTime = new Date(nowMs + 30 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(nowMs + 2 * 60 * 1000).toISOString();

    let resp;
    try {
      resp = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
        method: 'post',
        contentType: 'application/json',
        headers: {
          'x-goog-api-key': apiKey,
        },
        payload: JSON.stringify({
          uses: 1,
          expireTime,
          newSessionExpireTime,
        }),
        muteHttpExceptions: true,
      });
    } catch (netErr) {
      lastErr = netErr?.message ? netErr.message : String(netErr);
      Logger.log(`createGeminiLiveEphemeralToken_ ralat rangkaian [cubaan ${attempt + 1}/${maxAttempts}]: ${lastErr}`);
      if (attempt < maxAttempts - 1) {
        Utilities.sleep(backoffSchedule[Math.min(attempt, backoffSchedule.length - 1)]);
        continue;
      }
      throw new Error(`Gagal menjana Ephemeral Token Gemini Live: ${lastErr}`);
    }

    const code = Number(resp.getResponseCode());
    const body = resp.getContentText() || '';
    if (code === 200) {
      const parsed = JSON.parse(body);
      if (parsed?.name) {
        return {
          token: String(parsed.name),
          expireTime: parsed.expireTime || expireTime,
          newSessionExpireTime,
          modelName: cleanModel,
          wsEndpoint:
            'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained',
        };
      }
      throw new Error('Respons auth_tokens tidak mengandungi token.name.');
    }

    lastErr = `HTTP ${code}: ${body}`;
    Logger.log(`createGeminiLiveEphemeralToken_ [cubaan ${attempt + 1}/${maxAttempts}] ${lastErr}`);

    const canRotateKey = code === 401 || code === 403;
    const isRetryable = isGeminiRetryableStatus_(code, body);
    if ((isRetryable || canRotateKey) && attempt < maxAttempts - 1) {
      if (isRetryable) {
        Utilities.sleep(backoffSchedule[Math.min(attempt, backoffSchedule.length - 1)]);
      }
      continue;
    }

    // Ralat HTTP tidak boleh dicuba semula (cth: HTTP 400 payload tidak sah) -> gagal serta-merta
    throw new Error(`Gagal menjana Ephemeral Token Gemini Live: ${lastErr}`);
  }

  throw new Error(`Gagal menjana Ephemeral Token Gemini Live: ${lastErr}`);
}

function buildGeminiLivePromptsFromVars_(varsInput) {
  const v = varsInput && typeof varsInput === 'object' ? varsInput : {};
  let senaraiTajuk = String(v.senaraiTajuk || '(Tiada senarai tajuk dibekalkan)').trim();
  let senaraiSk = String(v.senaraiStandardKandungan || '(Tiada senarai Standard Kandungan dibekalkan)').trim();

  if (senaraiTajuk.length > 6000) {
    senaraiTajuk = `${senaraiTajuk.slice(0, 6000)}\n... [Dipendekkan]`;
  }
  if (senaraiSk.length > 12000) {
    senaraiSk = `${senaraiSk.slice(0, 12000)}\n... [Dipendekkan]`;
  }

  const greetingLangCode = resolveGeminiLiveGreetingLangCode_(v.language, v.targetLanguage);
  const mergedVars = {
    sapaan: String(v.sapaan || 'Salam').trim() || 'Salam',
    panggilan: String(v.panggilan || 'Cikgu').trim() || 'Cikgu',
    namaGuru: String(v.namaGuru || '').trim() || 'Guru',
    subjectName: String(v.mataPelajaran || v.subjectName || '').trim() || '-',
    arasKelas: String(v.arasKelas || 'Tingkatan').trim() || 'Tingkatan',
    classNameVal: String(v.kelas || v.classNameVal || '').trim() || '-',
    language: greetingLangCode,
    targetLanguage: String(v.targetLanguage || v.language || 'Bahasa Melayu (Malaysia)').trim(),
    senaraiTajuk,
    senaraiStandardKandungan: senaraiSk,
  };

  const arahanSistem = renderAiGesaan_('handleGeminiLiveSystem', mergedVars);
  const sapaanAwal = renderAiGesaan_('handleGeminiLiveGreeting', mergedVars);

  return {
    arahanSistem,
    sapaanAwal,
  };
}

/**
 * Kira saiz rentetan dalam bait UTF-8 supaya mematuhi had 100KB CacheService bagi teks Arab/Jawi/Cina/Tamil.
 */
function utf8ByteLength_(str) {
  return Utilities.newBlob(String(str || ''), 'text/plain; charset=utf-8').getBytes().length;
}

function splitStringByUtf8Bytes_(str, maxBytesPerChunk) {
  const input = String(str || '');
  const safeMax = Math.max(4000, Number(maxBytesPerChunk) || 85000);
  if (!input) return [''];
  if (utf8ByteLength_(input) <= safeMax) return [input];

  const chunks = [];
  let cursor = 0;
  // Anggaran selamat awal (aksara multi-bait sehingga 4 bait/aksara UTF-8)
  const safeCharStep = Math.floor(safeMax / 4);
  while (cursor < input.length) {
    let step = Math.min(input.length - cursor, Math.max(safeCharStep, Math.floor(safeMax / 2)));
    let candidate = input.slice(cursor, cursor + step);
    while (step > safeCharStep && utf8ByteLength_(candidate) > safeMax) {
      step = Math.max(safeCharStep, Math.floor(step * 0.7));
      candidate = input.slice(cursor, cursor + step);
    }
    // Elak membelah pasangan surrogate UTF-16
    if (cursor + step < input.length) {
      const lastCode = candidate.charCodeAt(candidate.length - 1);
      if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
        step -= 1;
        candidate = input.slice(cursor, cursor + step);
      }
    }
    chunks.push(candidate);
    cursor += step;
  }
  return chunks.length > 0 ? chunks : [''];
}

function writeChunkedScriptCache_(prefix, id, payloadObj, ttlSeconds) {
  const jsonStr = JSON.stringify(payloadObj);
  const chunks = splitStringByUtf8Bytes_(jsonStr, 85000);
  const totalChunks = chunks.length;
  const entries = {};
  chunks.forEach((part, i) => {
    entries[`${prefix}_chunk_${id}_${i}`] = part;
  });
  entries[`${prefix}_meta_${id}`] = JSON.stringify({
    totalChunks,
    timestamp: Date.now(),
  });
  CacheService.getScriptCache().putAll(entries, ttlSeconds || 900);
}

function readChunkedScriptCache_(prefix, id, removeAfterRead) {
  const cache = CacheService.getScriptCache();
  const metaRaw = cache.get(`${prefix}_meta_${id}`);
  if (!metaRaw) return null;

  const meta = JSON.parse(metaRaw);
  const totalChunks = Number(meta.totalChunks || 1);
  const keys = [];
  for (let i = 0; i < totalChunks; i++) {
    keys.push(`${prefix}_chunk_${id}_${i}`);
  }
  const map = cache.getAll(keys);
  let combined = '';
  for (let j = 0; j < totalChunks; j++) {
    const part = map[`${prefix}_chunk_${id}_${j}`];
    if (part === undefined || part === null) {
      return null;
    }
    combined += part;
  }

  if (removeAfterRead) {
    keys.push(`${prefix}_meta_${id}`);
    try {
      cache.removeAll(keys);
    } catch (rmErr) {}
  }

  return JSON.parse(combined);
}

/**
 * API: Sediakan sesi terus Gemini 4 Live dalam VoiceRecordModal (nRPH_Entri.html)
 */
function apiPrepareGeminiLiveSession(payloadJson) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized) {
      return { success: false, error: 'Akses ditolak. Pengguna tidak sah.' };
    }

    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const modelLive = getConfiguredGeminiModelByRole_('modelGeminiLive');
    const prompts = buildGeminiLivePromptsFromVars_(p);
    const tokenRes = createGeminiLiveEphemeralToken_(modelLive);

    return {
      success: true,
      token: tokenRes.token,
      wsEndpoint: tokenRes.wsEndpoint,
      modelName: tokenRes.modelName,
      expireTime: tokenRes.expireTime,
      arahanSistem: prompts.arahanSistem,
      sapaanAwal: prompts.sapaanAwal,
    };
  } catch (err) {
    Logger.log(`apiPrepareGeminiLiveSession ralat: ${err.toString()}`);
    return {
      success: false,
      error: err?.message ? err.message : 'Gagal menyediakan sesi Gemini 4 Live.',
    };
  }
}

/**
 * API: Sediakan sesi & konteks lengkap perakam luaran (GitHub Pages / GAS Standalone)
 */
function apiPrepareExternalVoiceSession(payloadJson) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized || !userInfo?.aktif || userInfo?.ia_pelawat) {
      return { success: false, error: 'Akses ditolak. Hanya guru aktif dibenarkan menggunakan perakam suara.' };
    }

    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : payloadJson || {};
    const requestedSessionId = String(p.sessionId || '').trim();
    const sessionId =
      requestedSessionId && /^[A-Za-z0-9_-]{8,128}$/.test(requestedSessionId) ?
        requestedSessionId
      : `rec_${Utilities.getUuid().replace(/-/g, '')}`;
    const ownerEmail = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();

    const recorderUrl = getUrlPerakamSuara_();
    let callbackUrl = '';
    try {
      if (typeof getOwnerRelayUrl === 'function') {
        callbackUrl = String(getOwnerRelayUrl() || '').trim();
      }
    } catch (cbErr) {}
    if (!callbackUrl) {
      try {
        const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : null;
        callbackUrl = String(sysInfo?.owner_relay_url || sysInfo?.webapp_url || '').trim();
      } catch (sysErr) {}
    }
    if (!callbackUrl) {
      try {
        callbackUrl = String(ScriptApp.getService().getUrl() || '').trim();
      } catch (svcErr) {}
    }

    const modelLive = getConfiguredGeminiModelByRole_('modelGeminiLive');
    const prompts = buildGeminiLivePromptsFromVars_(p);

    const contextBundle = {
      sessionId,
      ownerEmail,
      namaGuru: String(p.namaGuru || userInfo.nama_guru || '').trim(),
      panggilan: String(p.panggilan || userInfo.panggilan || 'Cikgu').trim(),
      sapaan: String(p.sapaan || userInfo.sapaan || 'Salam').trim(),
      mataPelajaran: String(p.mataPelajaran || '').trim(),
      kelas: String(p.kelas || '').trim(),
      arasKelas: String(p.arasKelas || 'Tingkatan').trim(),
      language: String(p.language || 'BM').trim(),
      targetLanguage: String(p.targetLanguage || p.language || 'Bahasa Melayu').trim(),
      temaWarna:
        (
          String(p.temaWarna || userInfo.tema_ui || 'cerah')
            .trim()
            .toLowerCase() === 'gelap'
        ) ?
          'gelap'
        : 'cerah',
      initialMode: String(p.initialMode || 'voice').trim(),
      soalanPanduanKonteks: p.soalanPanduanKonteks || null,
      geminiLive: {
        modelName: modelLive,
        arahanSistem: prompts.arahanSistem,
        sapaanAwal: prompts.sapaanAwal,
      },
      createdAt: Date.now(),
    };

    writeChunkedScriptCache_('vctx', sessionId, contextBundle, 900);

    return {
      success: true,
      sessionId,
      recorderUrl,
      callbackUrl,
    };
  } catch (err) {
    Logger.log(`apiPrepareExternalVoiceSession ralat: ${err.toString()}`);
    return {
      success: false,
      error: err?.message ? err.message : 'Gagal menyediakan sesi perakam suara luaran.',
    };
  }
}

// ==========================================
// 7. WEBHOOK PERAKAM SUARA & GEMINI LIVE LUARAN (untuk doPost)
// ==========================================

function handleGetVoiceSessionContextWebhook_(body) {
  try {
    const sessionId = String(body?.sessionId || '').trim();
    if (!sessionId) {
      return { success: false, error: 'ID sesi tidak sah atau kosong.' };
    }
    const context = readChunkedScriptCache_('vctx', sessionId, false);
    if (!context) {
      return {
        success: false,
        error: 'Sesi konteks telah tamat tempoh atau tidak dijumpai. Sila buka semula perakam daripada nizom RPH.',
      };
    }
    return {
      success: true,
      context,
    };
  } catch (err) {
    return {
      success: false,
      error: `Gagal membaca konteks sesi: ${err.message}`,
    };
  }
}

function handleCreateLiveTokenWebhook_(body) {
  try {
    const sessionId = String(body?.sessionId || '').trim();
    if (!sessionId) {
      return { success: false, error: 'ID sesi diperlukan untuk menjana token Gemini Live.' };
    }
    const context = readChunkedScriptCache_('vctx', sessionId, false);
    if (!context) {
      return {
        success: false,
        error: 'Sesi konteks tidak sah atau tamat tempoh. Sila lancarkan semula dari nizom RPH.',
      };
    }
    const modelLive = context.geminiLive?.modelName || getConfiguredGeminiModelByRole_('modelGeminiLive');
    const tokenRes = createGeminiLiveEphemeralToken_(modelLive);
    return {
      success: true,
      token: tokenRes.token,
      wsEndpoint: tokenRes.wsEndpoint,
      modelName: tokenRes.modelName,
      expireTime: tokenRes.expireTime,
    };
  } catch (err) {
    return {
      success: false,
      error: err?.message ? err.message : 'Gagal menjana Ephemeral Token Gemini Live.',
    };
  }
}

function handleSaveLiveTranscriptWebhook_(body) {
  try {
    const sessionId = String(body?.sessionId || '').trim();
    const transcript = String(body?.transcript || '').trim();
    const turns = body && Array.isArray(body.turns) ? body.turns : [];

    if (!sessionId || !/^[A-Za-z0-9_-]{8,128}$/.test(sessionId)) {
      return { success: false, error: 'ID sesi tidak sah atau kosong.' };
    }
    const ctxExists = readChunkedScriptCache_('vctx', sessionId, false);
    if (!ctxExists) {
      return { success: false, error: 'Sesi konteks telah tamat tempoh atau tidak dijumpai.' };
    }
    if (!transcript) {
      return { success: false, error: 'Transkripsi perbualan kosong.' };
    }
    if (transcript.length > 200000) {
      return { success: false, error: 'Saiz transkripsi melebihi had maksimum sementara pelayan.' };
    }

    writeChunkedScriptCache_(
      'rec_live',
      sessionId,
      {
        transcript,
        turns,
        timestamp: Date.now(),
      },
      600,
    );

    CacheService.getScriptCache().put(
      `rec_meta_${sessionId}`,
      JSON.stringify({
        resultType: 'live_transcript',
        totalChunks: 0,
        ownerEmail:
          ctxExists && typeof ctxExists === 'object' && ctxExists.ownerEmail ?
            String(ctxExists.ownerEmail).trim().toLowerCase()
          : '',
        timestamp: Date.now(),
      }),
      600,
    );

    return {
      success: true,
      message: 'Transkripsi Gemini 4 Live berjaya disimpan ke pelayan.',
    };
  } catch (err) {
    return {
      success: false,
      error: `Gagal menyimpan transkripsi Gemini Live: ${err.message}`,
    };
  }
}

/**
 * Terjemah satu konsep Perkara RPH ke semua bahasa sasaran menggunakan model teks berpusat (Owner Relay).
 * @param {object} payload - { kodKonsep, sourceLang, sourceLabel, existingLabels, targetLangs, notes }
 * @returns {object} { modelName, translations }
 */
function translatePerkaraConceptAsOwner_(payload) {
  const p = typeof payload === 'string' ? JSON.parse(payload || '{}') : payload || {};
  let sourceLang = String(p.sourceLang || 'BM').trim() || 'BM';
  let sourceLabel = String(p.sourceLabel || '').trim();
  const kodKonsep = String(p.kodKonsep || '')
    .trim()
    .toUpperCase();
  const existingLabels = p.existingLabels && typeof p.existingLabels === 'object' ? p.existingLabels : {};
  const notes = String(p.notes || '').trim();

  const langDescriptions = {
    BM: 'Bahasa Melayu (Malaysia, istilah rasmi DSKP KPM)',
    Jawi: 'Bahasa Melayu dalam Tulisan Jawi (ejaan Jawi DBP yang betul, cth: ستندرد کاندوڠن, اونيت)',
    BA: 'Bahasa Arab Fusha/Standard Moden dengan baris/harakat sesuai mengikut istilah RPH KPM (cth: مِعيار المُحتَوى, مِعيار الانجازات)',
    BI: 'Bahasa Inggeris (English, CEFR/DSKP KPM)',
    BC: 'Bahasa Cina (Mandarin Ringkas / 简体中文, istilah RPH SJKC/SMK KPM)',
    BT: 'Bahasa Tamil (தமிழ்மொழி, istilah RPH SJKT/SMK KPM)',
    IBN: 'Bahasa Iban (Jaku Iban KPM Sarawak, cth: Standard Isi, Tisih Bilik Darjah)',
    KDZ: 'Bahasa Kadazandusun (Boros Kadazandusun KPM Sabah, cth: Standard Ponuangan, Ponipangan)',
    SEM: 'Bahasa Semai (istilah kurikulum Bahasa Semai KPM, cth: Standard Kenandung, Cenempet)',
    FR: 'Bahasa Perancis (Français, istilah pedagogi KSSM)',
    JP: 'Bahasa Jepun (日本語, istilah pedagogi KSSM)',
    DE: 'Bahasa Jerman (Deutsch, istilah pedagogi KSSM)',
    KR: 'Bahasa Korea (한국어, istilah pedagogi KSSM)',
  };

  const allCodes =
    typeof ALL_SUPPORTED_LANGUAGE_CODES_ !== 'undefined' ? ALL_SUPPORTED_LANGUAGE_CODES_ : (
      ['BM', 'Jawi', 'BA', 'BI', 'BC', 'BT', 'IBN', 'KDZ', 'SEM', 'FR', 'JP', 'DE', 'KR']
    );

  const requestedTargets =
    Array.isArray(p.targetLangs) && p.targetLangs.length > 0 ?
      p.targetLangs.filter(c => allCodes.includes(c))
    : allCodes.slice();

  if (!sourceLabel) {
    for (const code of allCodes) {
      const candidate = String(existingLabels[code] || '').trim();
      if (candidate) {
        sourceLang = code;
        sourceLabel = candidate;
        break;
      }
    }
  }

  if (!sourceLabel) {
    throw new Error('Sila isi sekurang-kurangnya satu istilah sumber sebelum menggunakan Auto-Terjemah AI.');
  }

  const targetGuideLines = requestedTargets.map(code => `- "${code}": ${langDescriptions[code] || code}`).join('\n');

  const promptLines = [
    'Anda ialah pakar kurikulum Kementerian Pendidikan Malaysia (KPM) dan penterjemah terminologi Rancangan Pengajaran Harian (RPH) berbilang bahasa.',
    'Tugasan anda ialah menterjemah dan memadankan SATU istilah kepala ruangan/perkara RPH (tajuk medan jadual RPH, BUKAN huraian panjang) ke dalam bahasa sasaran berikut mengikut konteks DSKP/KSSR/KSSM.',
    '',
    'Maklumat Konsep:',
    `- Kod Konsep: ${kodKonsep || '(baharu)'}`,
    `- Bahasa Sumber (${sourceLang}): "${sourceLabel}"`,
    notes ? `- Catatan konteks tambahan: ${notes}` : '',
    Object.keys(existingLabels).length > 0 ?
      `- Rujukan istilah sedia ada yang telah diisi: ${JSON.stringify(existingLabels)}`
    : '',
    '',
    'Bahasa sasaran yang diperlukan:',
    targetGuideLines,
    '',
    'Peraturan Penting:',
    '1. Berikan istilah label yang ringkas, tepat, dan profesional seperti tajuk baris/lajur jadual RPH rasmi KPM (tanpa tanda titik di hujung).',
    '2. Untuk "Jawi", wajib guna skrip Arab/Jawi penuh dengan ejaan DBP Malaysia yang tepat (cth: ڤ, ݢ, ڠ, چ, ڽ).',
    '3. Untuk "BA", wajib guna Bahasa Arab Fusha yang lazim dalam RPH Bahasa Arab KPM.',
    '4. Pulangkan HANYA JSON sah dengan struktur tepat: {"translations": {"KOD": "istilah", ...}}.',
  ]
    .filter(Boolean)
    .join('\n');

  const modelName = getConfiguredGeminiModelByRole_('modelRphTeks');
  const httpResult = callGeminiHttpWithRetry_({
    modelName,
    endpointSuffix: ':streamGenerateContent',
    maxAttempts: 4,
    payloadBuilder: includeThinking => {
      const genCfg = {
        responseMimeType: 'application/json',
        temperature: 0.2,
      };
      if (includeThinking) {
        genCfg.thinkingConfig = {
          thinkingLevel: 'HIGH',
        };
      }
      return {
        contents: [
          {
            role: 'user',
            parts: [{ text: promptLines }],
          },
        ],
        generationConfig: genCfg,
      };
    },
  });

  if (!httpResult.ok) {
    throw new Error(httpResult.message || `Ralat Gemini (${httpResult.code}) model ${modelName}`);
  }

  let parsedResponse;
  try {
    parsedResponse = JSON.parse(httpResult.body);
  } catch (e) {
    throw new Error(`Gagal membaca respons JSON Gemini: ${e.message}`);
  }

  const aiText = extractGeminiTextFromResponseData(parsedResponse);
  const aiJson = parseGeminiJsonText(aiText);
  if (!aiJson || typeof aiJson !== 'object') {
    throw new Error('Respons AI tidak mengandungi JSON terjemahan yang sah.');
  }

  const rawTranslations = aiJson.translations && typeof aiJson.translations === 'object' ? aiJson.translations : aiJson;
  const cleanTranslations = {};
  requestedTargets.forEach(code => {
    const val =
      rawTranslations[code] !== undefined && rawTranslations[code] !== null ? String(rawTranslations[code]).trim() : '';
    if (val) {
      cleanTranslations[code] = val;
    }
  });

  return {
    modelName,
    sourceLang,
    sourceLabel,
    translations: cleanTranslations,
  };
}
