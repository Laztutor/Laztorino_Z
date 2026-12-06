import { Article, SiteConfig } from '../types/news';

export const NEWSPULSE_CATEGORIES = [
  'Politik',
  'Ekonomi',
  'Teknologi',
  'Olahraga',
  'Hiburan',
  'Kesehatan',
  'Nasional',
] as const;

export const DEFAULT_BLOGSPOT_URL = 'https://gen-z-end-hypen.blogspot.com/';
export const DEFAULT_BLOGSPOT_ID = '2880996949604830325';
export const DEFAULT_BLOGSPOT_TITLE = 'Gen Z - ENHYPEN';
export const DEFAULT_REMOTE_SERVER_URL =
  'https://ais-pre-gzavp7hoeaue2n5scjt3w7-903693277809.asia-northeast1.run.app';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  siteName: 'News_ARt',
  tagline:
    'Portal berita terupdate dan terkini. Menyajikan informasi terpercaya, cepat, dan mendalam dari berbagai penjuru dunia.',
  seoDescription:
    'News_ARt - Portal berita terupdate dan terkini dengan tata letak modern, mode gelap adaptif, struktur SEO-friendly, dan integrasi Buletin Harian Blogger.',
  connectedFeedUrl: DEFAULT_BLOGSPOT_URL,
  connectedBlogId: DEFAULT_BLOGSPOT_ID,
  connectedBlogTitle: DEFAULT_BLOGSPOT_TITLE,
  remoteServerUrl: DEFAULT_REMOTE_SERVER_URL,
  autoSyncBlogspot: true,
  syncMode: 'merge',
  postsPerPage: 6,
  showBreakingTicker: true,
  showHeroLead: true,
  showTrendingSidebar: true,
  showNewsletterBox: true,
  showBuletinHub: true,
  showReadingProgress: true,
  showDropCaps: true,
  autoDailyAiUpdate: false,
  socialLinks: {
    facebook: 'https://www.facebook.com/',
    twitter: 'https://x.com/explore',
    instagram: 'https://www.instagram.com/',
    youtube: 'https://www.youtube.com/',
  },
};

export const INITIAL_ARTICLES: Article[] = [
  {
    id: 'np-1',
    slug: 'koridor-energi-hijau-dan-ekonomi-digital-jakarta-2026',
    title: 'Koridor Energi Hijau dan Akselerasi Infrastruktur Ekonomi Digital di Kawasan Metropolitan',
    excerpt:
      'Integrasi panel surya pada gedung perkantoran serta pusat data hemat daya mulai membentuk peta baru pertumbuhan ekonomi rendah karbon di Asia Tenggara.',
    content: [
      'Menjelang penutupan kuartal keempat 2026, lanskap bisnis di kawasan pusat kota mengalami pergeseran struktural yang nyata. Gedung-gedung perkantoran tidak lagi sekadar menjadi ruang kerja, melainkan simpul mikro-jaringan listrik yang memasok energi bersih secara mandiri untuk operasional komputasi awan.',
      'Laporan gabungan pelaku industri mencatat penurunan biaya operasional energi hingga 18 persen pada kawasan niaga yang mengadopsi arsitektur surya terintegrasi dan sistem pendingin air sungai terkendali. Langkah ini menjawab tuntutan efisiensi sekaligus regulasi pelaporan emisi korporasi yang semakin ketat.',
      'Di sisi hilir, konektivitas antarwilayah yang semakin rapat membuka akses lebih merata bagi perusahaan rintisan teknologi finansial dan logistik. Para pengamat menilai kombinasi antara ketersediaan energi terbarukan dan infrastruktur jaringan serat optik menjadi penentu daya saing investasi jangka panjang.',
      'Pemerintah daerah bersama konsorsium swasta kini memperluas jalur pedestrian tepi air yang menyatu dengan koridor transportasi listrik. Pendekatan tata kota tersebut tidak hanya menekan jejak karbon, tetapi juga menghidupkan kembali ruang publik yang produktif bagi warga urban.',
    ],
    pullQuote:
      'Transformasi ekonomi digital tidak lagi diukur dari kecepatan transaksi semata, melainkan dari seberapa bersih energi yang menggerakkan setiap pusat datanya.',
    category: 'Ekonomi',
    author: 'Nadia Pramudita',
    authorRole: 'Redaktur Ekonomi & Tata Kota',
    publishedAt: '2026-12-05T05:30:00+07:00',
    readTimeMinutes: 6,
    imageUrl: '/src/assets/images/hero_digital_economy_1796480563569.jpg',
    imageCaption: 'Kawasan bisnis tepi sungai dengan integrasi panel surya fasad gedung di senja hari.',
    isFeatured: true,
    isTrending: true,
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Koridor Energi Hijau & Ekonomi Digital Metropolitan 2026 | News_ARt',
    seoDescription:
      'Analisis lengkap integrasi energi surya pada kawasan bisnis modern dan dampaknya terhadap efisiensi infrastruktur ekonomi digital.',
    keywords: ['Ekonomi Hijau', 'Infrastruktur Digital', 'Energi Surya', 'Tata Kota'],
  },
  {
    id: 'np-2',
    slug: 'terobosan-komputasi-fotonik-efisiensi-pusat-data-nasional',
    title: 'Terobosan Komputasi Fotonik Pangkas Konsumsi Daya Pusat Data Hingga Separuh',
    excerpt:
      'Peneliti optik memperkenalkan interkoneksi berbasis cahaya yang mempercepat transfer data antar-prosesor tanpa memicu panas berlebih.',
    content: [
      'Kebutuhan pemrosesan kecerdasan buatan yang terus menanjak mendorong laboratorium riset mencari pengganti jalur tembaga konvensional di dalam server. Teknologi komputasi fotonik yang memanfaatkan pulsa cahaya kini mulai memasuki tahap uji coba komersial terbatas.',
      'Berbeda dari penghantar listrik tradisional yang kehilangan banyak energi akibat hambatan termal, waveguide optik berskala mikrometer mampu mengirimkan data berkecepatan tinggi dengan suhu kerja yang jauh lebih stabil. Dampaknya langsung terasa pada pengurangan kebutuhan air untuk menara pendingin.',
      'Beberapa konsorsium perguruan tinggi dan industri semikonduktor regional menyatakan siap mengadopsi modul hibrida fotonik-silikon pada pertengahan tahun depan. Langkah ini diharapkan menekan biaya sewa komputasi bagi peneliti independen dan pengembang aplikasi lokal.',
    ],
    pullQuote:
      'Mengganti elektron dengan foton pada jarak antar-rak server merupakan lompatan paling rasional untuk menjaga pertumbuhan komputasi tetap berkelanjutan.',
    category: 'Teknologi',
    author: 'Mazroid78',
    authorRole: 'Jurnalis Sains & Teknologi',
    publishedAt: '2026-12-05T04:15:00+07:00',
    readTimeMinutes: 5,
    imageUrl: '/src/assets/images/news_ai_research_1796480565616.jpg',
    imageCaption: 'Pengujian kalibrasi komponen optik presisi di studio riset fotonik.',
    isFeatured: true,
    isTrending: true,
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Terobosan Komputasi Fotonik untuk Efisiensi Pusat Data | News_ARt',
    seoDescription:
      'Bagaimana interkoneksi optik berbasis cahaya memangkas konsumsi listrik dan panas pada infrastruktur komputasi modern.',
    keywords: ['Komputasi Fotonik', 'Pusat Data', 'Teknologi', 'Riset Optik'],
  },
  {
    id: 'np-3',
    slug: 'perluasan-jalur-kereta-komuter-listrik-terpadu-lintas-koridor',
    title: 'Perluasan Jalur Kereta Komuter Listrik Pangkas Waktu Tempuh Lintas Koridor Urban',
    excerpt:
      'Integrasi tarif dan jadwal antarsistem transportasi rel meningkatkan okupansi penumpang harian sebesar 27 persen dalam tiga bulan terakhir.',
    content: [
      'Pengoperasian segmen layang terbaru yang menghubungkan kawasan permukiman timur dengan pusat niaga mulai mengubah pola mobilitas pekerja harian. Waktu tempuh yang sebelumnya memakan hampir dua jam di jalan raya kini terpangkas menjadi 34 menit dengan kepastian jadwal.',
      'Selain peremajaan armada berdaya baterai regeneratif, operator transportasi menerapkan sistem persinyalan otomatis yang memungkinkan jarak antarkereta dipersingkat hingga empat menit pada jam sibuk pagi dan sore.',
      'Kementerian perhubungan menargetkan pembangunan tiga simpul alih moda baru sebelum akhir kuartal kedua tahun depan agar pengguna sepeda dan bus pengumpan dapat berpindah moda dalam satu atap tanpa keluar dari area berbayar.',
    ],
    category: 'Politik',
    author: 'Bagas Wiratama',
    authorRole: 'Koresponden Kebijakan Publik',
    publishedAt: '2026-12-05T02:40:00+07:00',
    readTimeMinutes: 4,
    imageUrl: '/src/assets/images/news_urban_transit_1796480565912.jpg',
    imageCaption: 'Rangkaian kereta komuter listrik melintasi jalur layang koridor hijau perkotaan.',
    isFeatured: true,
    isTrending: true,
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Kebijakan Transportasi Publik & Kereta Komuter Listrik | News_ARt',
    seoDescription:
      'Laporan peningkatan mobilitas warga dan kebijakan integrasi antarmoda transportasi rel listrik di kawasan metropolitan.',
    keywords: ['Kebijakan Publik', 'Transportasi', 'Politik', 'Mobilitas'],
  },
  {
    id: 'np-4',
    slug: 'parlemen-dan-pemerintah-bahas-regulasi-tata-kelola-data-nasional',
    title: 'Parlemen dan Pemerintah Finalisasi Aturan Pelaksana Tata Kelola Data Publik Nasional',
    excerpt:
      'Regulasi turunan yang segera disahkan menekankan audit keamanan berkala, interoperabilitas antarlembaga, dan sanksi tegas kebocoran data.',
    content: [
      'Rapat kerja lintas komisi di parlemen menyepakati kerangka akhir peraturan pelaksana perlindungan data pribadi dan layanan publik berbasis elektronik. Aturan ini mewajibkan setiap instansi penyelenggara sistem digital menunjuk pejabat pengawas privasi independen.',
      'Salah satu poin krusial adalah kewajiban pelaporan insiden siber maksimal 72 jam kepada otoritas pengawas dan pemegang hak data. Pemerintah juga menyiapkan skema bantuan teknis bagi pemerintah daerah tingkat kabupaten agar standar enkripsi dapat terpenuhi merata.',
      'Kalangan akademisi menyambut positif ketegasan regulasi baru ini sembari mengingatkan perlunya konsistensi penegakan agar tidak berhenti sebatas dokumen administratif.',
    ],
    category: 'Politik',
    author: 'Surya Adiwinata',
    authorRole: 'Redaktur Politik & Hukum',
    publishedAt: '2026-12-04T20:15:00+07:00',
    readTimeMinutes: 5,
    imageUrl: '/src/assets/images/news_creative_architecture_1796480566265.jpg',
    imageCaption: 'Kompleks fasilitas publik berarsitektur modern lokasi dialog kebijakan nasional.',
    isTrending: true,
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Finalisasi Aturan Tata Kelola Data Publik Nasional | News_ARt',
    seoDescription:
      'Kesepakatan parlemen dan pemerintah mengenai audit keamanan berkala serta perlindungan data layanan publik digital.',
    keywords: ['Politik', 'Regulasi Data', 'Parlemen', 'Pemerintahan'],
  },
  {
    id: 'np-5',
    slug: 'atlet-bulu-tangkis-dan-skuad-atletik-dunia-mulai-tur-musim-dingin',
    title: 'Tur Bulu Tangkis & Atletik Dunia Masuki Seri Penutup Musim dengan Peta Persaingan Ketat',
    excerpt:
      'Generasi pemain muda Asia Tenggara mencatat lonjakan peringkat dunia menjelang rangkaian turnamen penutup kalender kompetisi internasional.',
    content: [
      'Kalender olahraga dunia memasuki fase krusial di pengujung tahun. Sejumlah wakil Indonesia di sektor ganda putra dan tunggal putri berhasil mengamankan tiket menuju turnamen final seri dunia setelah tampil konsisten di tiga kejuaraan beruntun.',
      'Tim pelatih menekankan pemulihan fisik berbasis sport science dan analisis video pola servis lawan untuk menjaga ketahanan stamina selama jadwal pertandingan yang padat.',
      'Sementara di kancah sepak bola Eropa dan Formula 1, rotasi pemain inti serta pembaruan paket aerodinamika menjadi sorotan utama pengamat menjelang jeda musim.',
    ],
    category: 'Olahraga',
    author: 'Dimas Pradipta',
    authorRole: 'Editor Olahraga',
    publishedAt: '2026-12-04T18:10:00+07:00',
    readTimeMinutes: 4,
    imageUrl: '/src/assets/images/news_coastal_climate_1796480566497.jpg',
    imageCaption: 'Lintasan terbuka kawasan pesisir tempat pemusatan latihan ketahanan fisik atlet.',
    isTrending: true,
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Persaingan Seri Penutup Tur Bulu Tangkis & Olahraga Dunia | News_ARt',
    seoDescription:
      'Perkembangan terbaru peringkat dunia atlet Indonesia dan persaingan seri penutup kalender olahraga internasional.',
    keywords: ['Olahraga', 'Bulu Tangkis', 'Sport Science', 'Kompetisi Dunia'],
  },
  {
    id: 'np-6',
    slug: 'kebangkitan-kedai-kopi-spesialti-berbasis-kemitraan-petani-lokal',
    title: 'Kebangkitan Kedai Kopi Spesialti & Ruang Kreatif Berbasis Kemitraan Petani Nusantara',
    excerpt:
      'Transparansi harga panen dan teknik pascapanen terukur membuat biji kopi dataran tinggi lokal mendominasi menu seduh manual di kota besar.',
    content: [
      'Di balik secangkir kopi seduh manual yang disajikan di sudut-sudut kota, terjalin rantai pasok yang kini jauh lebih pendek dan adil. Banyak pengelola sangrai independen memilih membeli langsung dari kelompok tani di Gayo, Flores, hingga Toraja dengan kontrak harga tahunan.',
      'Pendampingan proses fermentasi dan pengeringan di tingkat kebun menghasilkan profil rasa yang konsisten tanpa bergantung pada biji impor. Konsumen pun semakin terbiasa membaca catatan asal kebun, ketinggian tanam, hingga tanggal sangrai pada setiap kemasan.',
      'Tren ini turut memicu lahirnya ruang-ruang temu komunitas kreatif yang memadukan bar seduh minimalis dengan pemutaran film independen dan diskusi musik akhir pekan.',
    ],
    category: 'Hiburan',
    author: 'Citra Larasati',
    authorRole: 'Editor Hiburan & Gaya Hidup',
    publishedAt: '2026-12-04T15:10:00+07:00',
    readTimeMinutes: 4,
    imageUrl: '/src/assets/images/news_sustainable_coffee_1796480566554.jpg',
    imageCaption: 'Penyeduhan kopi spesialti manual di ruang temu komunitas kreatif.',
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Kebangkitan Kedai Kopi Spesialti & Ruang Kreatif | News_ARt',
    seoDescription:
      'Cerita transparansi rantai pasok kopi nusantara dan berkembangnya ruang budaya serta hiburan komunitas independen.',
    keywords: ['Hiburan', 'Gaya Hidup', 'Kopi Spesialti', 'Komunitas Kreatif'],
  },
  {
    id: 'np-7',
    slug: 'klinik-preventif-dan-telemedisin-perluas-skrining-kesehatan-urban',
    title: 'Integrasi Klinik Preventif dan Telemedisin Perluas Akses Skrining Kesehatan Harian',
    excerpt:
      'Pemanfaatan rekam medis terpadu dan pemeriksaan metabolik berkala membantu deteksi dini risiko kardiovaskular pada usia produktif.',
    content: [
      'Layanan kesehatan primer di kawasan urban mulai bergeser dari pendekatan kuratif menuju pemantauan preventif berkelanjutan. Jaringan klinik terpadu kini menyediakan paket pemeriksaan metabolik cepat yang langsung tersinkronisasi dengan aplikasi konsultasi dokter keluarga.',
      'Menurut praktisi kesehatan masyarakat, deteksi dini tekanan darah dan kualitas tidur selama enam bulan terakhir menekan angka rujukan darurat di rumah sakit rujukan hingga 14 persen.',
      'Program edukasi gizi seimbang serta jalur aktivitas fisik di ruang terbuka hijau menjadi pelengkap utama untuk menjaga kebugaran warga pekerja.',
    ],
    category: 'Kesehatan',
    author: 'dr. Kartika Ayu',
    authorRole: 'Kontributor Kesehatan Masyarakat',
    publishedAt: '2026-12-04T11:25:00+07:00',
    readTimeMinutes: 5,
    imageUrl: '/src/assets/images/news_ai_research_1796480565616.jpg',
    imageCaption: 'Pengujian instrumen pemantauan optik medis di laboratorium kesehatan.',
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Klinik Preventif & Telemedisin Perluas Skrining Kesehatan | News_ARt',
    seoDescription:
      'Laporan pemanfaatan teknologi kesehatan preventif dan rekam medis terpadu untuk deteksi dini di usia produktif.',
    keywords: ['Kesehatan', 'Telemedisin', 'Preventif', 'Gaya Hidup Sehat'],
  },
  {
    id: 'np-8',
    slug: 'restorasi-sabuk-mangrove-pesisir-pulihkan-ekosistem-karbon-biru',
    title: 'Restorasi Sabuk Mangrove Pesisir Pulihkan Populasi Biota Laut dan Serapan Karbon Biru',
    excerpt:
      'Pemantauan citra satelit menunjukkan 4.200 hektare hutan bakau yang direhabilitasi sejak tiga tahun lalu kini efektif meredam abrasi musiman.',
    content: [
      'Program rehabilitasi pesisir berbasis masyarakat nelayan di sejumlah kepulauan mencatat hasil menggembirakan. Kawasan mangrove muda yang ditanam secara bertahap kini membentuk sabuk hijau rapat yang menahan gelombang pasang sekaligus menjadi tempat pemijahan kepiting dan ikan karang.',
      'Para peneliti kelautan menyoroti peran krusial sedimen mangrove dalam menyimpan karbon biru hingga empat kali lebih padat dibandingkan hutan daratan tropis pada luas area yang sama.',
      'Keberhasilan tersebut tidak lepas dari keterlibatan langsung warga pesisir dalam pemetaan bibit dan pengawasan zona konservasi, yang sekaligus membuka peluang ekowisata edukatif berkelanjutan.',
    ],
    category: 'Nasional',
    author: 'Dr. Hendra Kusuma',
    authorRole: 'Kontributor Ekologi Kelautan',
    publishedAt: '2026-12-03T16:25:00+07:00',
    readTimeMinutes: 5,
    imageUrl: '/src/assets/images/news_coastal_climate_1796480566497.jpg',
    imageCaption: 'Pemandangan udara sabuk hijau mangrove yang berbatasan langsung dengan perairan dangkal.',
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Restorasi Sabuk Mangrove Pesisir & Ekosistem Karbon Biru | News_ARt',
    seoDescription:
      'Hasil pemantauan rehabilitasi ribuan hektare hutan bakau yang memulihkan ekosistem pesisir dan ketahanan iklim nasional.',
    keywords: ['Mangrove', 'Karbon Biru', 'Nasional', 'Konservasi'],
  },
  {
    id: 'np-9',
    slug: 'standar-baru-keamanan-identitas-digital-dan-privasi-pembaca',
    title: 'Standar Baru Keamanan Identitas Digital dan Perlindungan Data Pembaca Media Daring',
    excerpt:
      'Penerapan enkripsi ujung ke ujung serta pengurangan pelacak pihak ketiga menjadi tolok ukur kredibilitas penerbit berita independen.',
    content: [
      'Kesadaran publik terhadap jejak data pribadi mendorong banyak pengelola media independen dan blogger profesional memangkas skrip pelacak iklan yang membebani peramban. Selain mempercepat waktu muat halaman di perangkat seluler, langkah ini meningkatkan skor performa mesin pencari.',
      'Audit teknis terkini memperlihatkan bahwa situs berita dengan arsitektur ringan dan metadata terstruktur mencatat waktu kunjungan rata-rata 40 persen lebih lama dibandingkan situs yang sarat pelacak eksternal.',
    ],
    category: 'Teknologi',
    author: 'Mazroid78',
    authorRole: 'Jurnalis Sains & Teknologi',
    publishedAt: '2026-12-03T10:20:00+07:00',
    readTimeMinutes: 3,
    imageUrl: '/src/assets/images/hero_digital_economy_1796480563569.jpg',
    imageCaption: 'Infrastruktur jaringan data modern di pusat bisnis metropolitan.',
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Standar Keamanan Data & Privasi Pembaca Media Daring | News_ARt',
    seoDescription:
      'Bagaimana penghapusan pelacak berat meningkatkan kecepatan akses, privasi pembaca, dan peringkat SEO portal berita.',
    keywords: ['Privasi Digital', 'SEO Teknis', 'Teknologi', 'Media Daring'],
  },
  {
    id: 'np-10',
    slug: 'arsitektur-kayu-tropis-pada-ruang-baca-publik-generasi-baru',
    title: 'Festival Arsitektur Kayu Tropis dan Ruang Baca Publik Hadirkan Wajah Baru Kota Kreatif',
    excerpt:
      'Perpustakaan komunitas modern memadukan kisi-kisi kayu berkelanjutan, taman air, dan pameran seni ruang terbuka.',
    content: [
      'Gelombang pembangunan ruang baca publik di berbagai kota kini menaruh perhatian besar pada kenyamanan termal pasif dan fungsi hiburan edukatif warga. Penggunaan kisi-kisi kayu jati olahan yang dipadukan dengan beton ekspos mampu menyaring terik matahari sore sekaligus menjaga sirkulasi udara silang.',
      'Kurator acara menyebutkan kunjungan keluarga, pelajar, dan pekerja kreatif meningkat dua kali lipat sejak fasilitas tersebut menggelar pemutaran dokumenter dan diskusi buku gratis setiap akhir pekan.',
    ],
    category: 'Hiburan',
    author: 'Tari Wulandari',
    authorRole: 'Penulis Arsitektur & Seni',
    publishedAt: '2026-12-02T17:00:00+07:00',
    readTimeMinutes: 4,
    imageUrl: '/src/assets/images/news_creative_architecture_1796480566265.jpg',
    imageCaption: 'Fasad kisi kayu tropis dan kolam refleksi pada gedung perpustakaan komunitas.',
    sourceName: 'Redaksi News_ARt',
    seoTitle: 'Festival Arsitektur Kayu Tropis & Ruang Baca Publik | News_ARt',
    seoDescription:
      'Mengulas desain ruang baca komunitas yang menjadi pusat literasi, pameran seni, dan hiburan kreatif warga kota.',
    keywords: ['Arsitektur Tropis', 'Ruang Publik', 'Hiburan', 'Perpustakaan'],
  },
];
