/* =====================================================================
   Tebak Kata Angkasa — pembuat js/data/words.js (T1).
   Jalankan: node tools/build-kata-words.js
   Dependensi build: js/data/susun-words.js (kamus validasi T2).
   Dependensi runtime: TIDAK ADA; js/data/words.js adalah array statis.
   Kandidat jawaban dikurasi dari kosakata sehari-hari, lalu hanya dipakai
   bila ada di kamus Susun. Sisanya diambil dari entri KBBI yang sudah
   disaring; ejaan dan kelayakan tetap wajib diverifikasi manusia.
   ===================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const susun = require('../js/data/susun-words.js');

const OUT = path.resolve(__dirname, '../js/data/words.js');
const ROOT = path.resolve(__dirname, '..');
const TARGET = { 4: 250, 5: 700, 6: 250 };

// Korpus lokal untuk mengurutkan pengisi: teks UI/README soal yang memang
// sudah ada di proyek. Tidak memakai daftar kata yang sedang dibangun.
const KORPUS = ['README.md', 'index.html', 'js/app.js'];
fs.readdirSync(path.join(ROOT, 'js/core')).forEach(function (name) {
  if (/\.js$/.test(name)) KORPUS.push('js/core/' + name);
});
fs.readdirSync(path.join(ROOT, 'js')).forEach(function (name) {
  if (/^game-.*\.js$/.test(name)) KORPUS.push('js/' + name);
});
['knowledge.js', 'advmath.js', 'nusantara-data.js', 'refleks-core.js',
  'susun-core.js', 'piksel-core.js', 'piksel-tracks.js'].forEach(function (name) {
  KORPUS.push('js/data/' + name);
});
var frekuensi = {};
KORPUS.forEach(function (rel) {
  var file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) return;
  var tokens = fs.readFileSync(file, 'utf8').toLowerCase().match(/[a-z]+/g) || [];
  tokens.forEach(function (w) {
    if (w.length >= 4 && w.length <= 6) frekuensi[w] = (frekuensi[w] || 0) + 1;
  });
});

// Kata tugas, kata ganti, kata seru, dan pengisi kalimat yang dilarang
// menjadi jawaban. Daftar ini sengaja lebih luas dari contoh di audit.
const FUNGSI = [
  'ada', 'adalah', 'agar', 'ahi', 'ait', 'aku', 'akan', 'aku', 'anda', 'antar',
  'apa', 'apakah', 'atau', 'bagi', 'bahkan', 'bagaimana', 'banyak', 'baru',
  'beberapa', 'belum', 'berada', 'berikut', 'bersama', 'betul', 'bila', 'bisa',
  'bukan', 'dalam', 'dari', 'di', 'dia', 'diatas', 'dibawah',
  'didalam', 'dengan', 'diluar', 'dulu', 'esok', 'hanya', 'lusa',
  'ini', 'itu', 'jadi', 'jangan', 'juga', 'kalau', 'kami', 'kamu', 'karena',
  'kepada', 'kepadanya', 'daripada',
  'kecuali', 'ketika', 'kita', 'lagi', 'lalu', 'lebih', 'maka', 'mampu',
  'mana', 'masing', 'masih', 'menjadi', 'mereka', 'mungkin',
  'kali', 'nanti', 'oleh', 'pada', 'padahal', 'para', 'pernah', 'saja',
  'sana', 'sangat', 'saya', 'sementara', 'seorang', 'seperti', 'sesuai', 'sini',
  'jika', 'sudah', 'sungguh', 'supaya', 'telah', 'tentang', 'ternyata', 'tetapi',
  'tidak', 'tiga', 'untuk', 'walaupun', 'yang'
];

// Kata yang ejaannya ragu, terlalu teknis, atau sensitif untuk jawaban.
const TIDAK_LAYAK = [
  'abnormal', 'absurd', 'adiktif', 'afair', 'ain', 'ajib', 'akrobat', 'alibi',
  'amoral', 'anarki', 'anjing', 'apatis', 'apriori', 'arbiter', 'asing',
  'astaga', 'atheis', 'bangsat', 'bajingan', 'bejad', 'bego', 'bodoh',
  'brengsek', 'goblok', 'haram', 'hentai', 'homoseks', 'iblis', 'kafir',
  'kampret', 'keparat', 'lesbi', 'mabuk', 'mouse', 'perkosa', 'pembunuh',
  'penjara', 'porno', 'sawer', 'setan', 'sialan', 'sic', 'sundel', 'tai',
  'tolol', 'trans', 'vulgar', 'zina'
];

// Kata yang tetap boleh ditebakan, tetapi tidak layak dijadikan jawaban:
// nama diri, istilah teknis/kode, dan kata yang terlalu umum sebagai pengisi.
const TIDAK_JAWABAN = [
  'afrika', 'andi', 'asia', 'banten', 'dani', 'dayak', 'demak', 'debus',
  'eropa', 'india', 'israel', 'italia', 'jahan', 'jawa', 'jepang', 'kemal',
  'kutai', 'maret', 'papua', 'riau', 'romawi', 'yunani',
  'open', 'plan', 'seed', 'tile', 'wide', 'trim', 'ring', 'port', 'rank',
  'gain', 'hero', 'blok', 'foton', 'tiwah', 'avatar', 'litium', 'agresi',
  'padri', 'gabon', 'frasa', 'start', 'kombo', 'meski', 'kuala', 'piksel',
  'swedia', 'buddha', 'bismut', 'maluku', 'rwanda', 'proton', 'hamzah',
  'paling', 'target', 'meta', 'anjing', 'bodoh', 'monyet',
  'mode', 'skor', 'level', 'profil', 'button', 'image', 'script', 'token',
  'array', 'build', 'node', 'diskon', 'iodin', 'delta', 'gawai', 'jampi',
  'sebuah', 'dahulu', 'sekali', 'selalu', 'selama', 'antara', 'sedang',
  'ribuan', 'satu', 'lima', 'tiap', 'atas', 'diri', 'semua', 'kapan',
  'subjek', 'premis', 'barium', 'kalium', 'helium', 'fasis', 'silih',
  'kembar', 'sandi',
  // Nama diri/negara yang muncul sebagai pengisi KBBI: bukan kosakata umum.
  'bosnia', 'zambia', 'guinea', 'panama', 'mesir', 'eropa', 'afrika',
  'asia', 'italia', 'jepang', 'jerman', 'prancis', 'inggris', 'amerika'
];

// Kandidat kurasi: dikumpulkan per panjang, diutamakan sebelum pengisi KBBI.
const KURASI = {
  4: [
    'abad', 'adik', 'adil', 'agar', 'ahli', 'ajar', 'akad', 'akal', 'akar',
    'alam', 'alat', 'alih', 'alun', 'aman', 'anak', 'apik', 'arah', 'asah',
    'asam', 'asap', 'asin', 'asuh', 'atap', 'awal', 'awas', 'awet', 'awan',
    'ayam', 'ayat', 'baca', 'bahu', 'baja', 'baki', 'baku', 'baju', 'bara',
    'baru', 'batu', 'beban', 'beku', 'beli', 'beri', 'biji', 'bisa', 'bisu',
    'bubuk', 'buku', 'bumi', 'busa', 'buta', 'cabe', 'cair', 'cara', 'ciri',
    'cita', 'dadu', 'daun', 'daya', 'debu', 'dewa', 'diam', 'dini', 'dosa',
    'duit', 'duku', 'emas', 'enak', 'fana', 'foto', 'gaji', 'gaya', 'gigi',
    'gila', 'gula', 'hati', 'haus', 'hobi', 'hulu', 'hina', 'ikan', 'ilmu',
    'jago', 'jamu', 'jari', 'jati', 'jauh', 'jaya', 'jual', 'juru', 'kaca',
    'kail', 'kain', 'kaki', 'kari', 'keju', 'kota', 'kuda', 'kuku', 'laba',
    'laki', 'lari', 'laut', 'luka', 'madu', 'maju', 'meja', 'muda', 'muka',
    'nada', 'naga', 'nama', 'nasi', 'niat', 'obat', 'padi', 'pagi', 'paku',
    'pala', 'pari', 'ragu', 'rapi', 'rasa', 'riuh', 'saku', 'sama', 'sapi',
    'sari', 'sisa', 'susu', 'tahu', 'tali', 'urat', 'ular', 'wangi', 'waktu'
  ],
  5: [
    'abadi', 'adiku', 'agama', 'ampuh', 'anak', 'asli', 'awasan', 'babak',
    'bahan', 'bakaran', 'balap', 'balik', 'bangku', 'bantuan', 'batas',
    'bawang', 'bebek', 'benar', 'beras', 'berna', 'bibit', 'bicar', 'buku',
    'bulan', 'bunga', 'buruh', 'caber', 'cahya', 'calon', 'candi', 'cawan',
    'celah', 'cinta', 'citra', 'cokelat', 'daging', 'dahaga', 'dasar', 'dekak',
    'elang', 'embun', 'enak', 'gagak', 'garam', 'gatal', 'gaya', 'gemar',
    'gerak', 'gigih', 'gula', 'gurih', 'hantu', 'harum', 'hati', 'haus',
    'heran', 'hilang', 'hirup', 'hobi', 'hujan', 'hukum', 'ingin', 'injak',
    'jagat', 'jampi', 'jenaka', 'jilid', 'jimat', 'jujur', 'jumat', 'kamar',
    'kandas', 'kantor', 'karti', 'kasih', 'katak', 'kawat', 'kebun', 'kedai',
    'keju', 'kelas', 'kembali', 'kenal', 'kertas', 'ketik', 'kicau', 'kiri',
    'kode', 'kopi', 'kulit', 'kunci', 'kursi', 'ladang', 'lapar', 'lebar',
    'leher', 'lemah', 'lepas', 'lidah', 'loket', 'lutut', 'madu', 'maju',
    'mampu', 'manis', 'mantap', 'marah', 'meja', 'melati', 'merek', 'muda',
    'murah', 'musuh', 'nenek', 'niat', 'nyala', 'nyawa', 'obat', 'pagi',
    'pahit', 'paku', 'paman', 'panci', 'pasar', 'pencil', 'perut', 'pintu',
    'pisau', 'pohon', 'pompa', 'pupuk', 'ragu', 'ramah', 'rawat', 'riuh',
    'ruang', 'sabar', 'sahih', 'sawah', 'sehat', 'sejuk', 'senang', 'siang',
    'sibuk', 'sikat', 'sopan', 'susu', 'takut', 'taman', 'tebal', 'telur',
    'teman', 'tenda', 'tinta', 'tumit', 'udang', 'usaha', 'utang', 'wangi',
    'warna', 'zaman', 'bebek', 'beras', 'kawan', 'cinta', 'sawah', 'kebun',
    'hutan', 'sejuk', 'manis', 'pahit', 'pedas', 'gurih', 'garam', 'elang',
    'gagak', 'singa', 'gajah', 'zebra', 'bunga', 'hujan', 'angin', 'petir',
    'salju', 'embun', 'kabut', 'danau', 'pulau', 'bukit', 'basah', 'jalan',
    'mobil', 'motor', 'kapal', 'roket', 'pintu', 'kursi', 'kasur', 'garpu',
    'gelas', 'jaket', 'wangi', 'harum', 'warna', 'merah', 'putih', 'hitam',
    'hijau', 'perak', 'sedih', 'marah', 'takut', 'buruk', 'bagus', 'besar',
    'kecil', 'lebar', 'cepat', 'dekat', 'bawah', 'depan', 'siang', 'tahun',
    'menit', 'detik', 'ratus', 'huruf', 'angka', 'suara', 'nilai', 'ujian',
    'murid', 'kelas', 'dosen', 'ruang', 'pasar', 'harga', 'murah', 'mahal',
    'panen', 'tanam', 'bibit', 'pupuk', 'kotak', 'botol', 'cawan', 'kuali',
    'panci', 'wajan', 'sabun', 'sikat', 'ember', 'tulis', 'minum', 'makan',
    'tidur', 'mandi', 'sakit', 'sehat', 'kamar', 'taman', 'kolam', 'sumur',
    'lampu', 'nyala', 'padam', 'kabel', 'radio', 'layar', 'pisau', 'koran',
    'surat', 'dunia', 'orbit', 'pilot', 'sabar', 'udang', 'katak', 'kodok',
    'siput', 'buaya', 'kadal', 'cicak', 'tokek', 'penyu', 'kerang', 'cumi',
    'beras', 'jagung', 'kacang', 'merica', 'minyak', 'daging', 'wortel',
    'kentang', 'permen', 'apel', 'mangga', 'jeruk', 'anggur', 'nanas',
    'sawit', 'cabai', 'tomat', 'timun', 'bayam', 'kubis', 'mawar', 'kaktus',
    'bapak', 'kakak', 'istri', 'suami', 'guru', 'murid', 'dosen', 'pria',
    'remaja', 'kafe', 'hotel', 'toko', 'museum', 'teluk', 'selat', 'pasir',
    'puncak', 'lereng', 'jurang', 'ceria', 'gembira', 'senyum', 'lompat',
    'pukul', 'tarik', 'tolak', 'gigit', 'sedot', 'telan', 'lepas', 'bantu',
    'peluk', 'ambil', 'terima', 'tunggu', 'pergi', 'datang', 'pulang',
    'berdiri', 'duduk', 'jalan', 'lari', 'main', 'beli', 'jual', 'baca',
    'tulis', 'cuci', 'masak', 'kerja', 'bangun', 'mulai', 'selesai', 'lanjut'
  ],
  6: [
    'kucing', 'sayang', 'ladang', 'gunung', 'lautan', 'langit', 'dingin',
    'hangat', 'burung', 'rumput', 'guntur', 'sungai', 'pantai', 'kereta',
    'perahu', 'lantai', 'lemari', 'bantal', 'tudung', 'sendok', 'piring',
    'terpal', 'saring', 'celana', 'sepatu', 'sandal', 'kuning', 'jingga',
    'oranye', 'senyum', 'lompat', 'cantik', 'tampan', 'kosong', 'pendek',
    'tinggi', 'rendah', 'sempit', 'lambat', 'bagian', 'tengah', 'minggu',
    'selasa', 'petang', 'gambar', 'nyanyi', 'sembuh', 'alamat', 'negara',
    'tambah', 'kurang', 'gulung', 'hitung', 'benang', 'potong', 'tangga',
    'gedung', 'kantor', 'petani', 'dagang', 'kompor', 'kulkas', 'handuk',
    'rantai', 'cincin', 'kalung', 'gelang', 'anting', 'cermin', 'amplop',
    'spidol', 'mistar', 'planet', 'kapten', 'gudang', 'kepala', 'rambut',
    'hidung', 'telinga', 'tangan', 'jantung', 'tulang', 'kulit', 'leher',
    'jempol', 'lembah', 'selat', 'teluk', 'pasir', 'puncak', 'lereng',
    'jurang', 'gandum', 'kunyit', 'bawang', 'pisang', 'pepaya', 'durian',
    'kelapa', 'selada', 'melati', 'kaktus', 'karpet', 'gembok', 'ransel',
    'dompet', 'pensil', 'pulpen', 'kamera', 'laptop', 'kabel', 'kipas',
    'kunci', 'topi', 'kaos', 'dasi', 'desa', 'kampung', 'dusun', 'bandara',
    'stasiun', 'warung', 'hotel', 'sekolah', 'museum', 'stadion', 'taman',
    'kebun', 'hutan', 'bukit', 'padang', 'danau', 'kolam', 'sumur', 'candi',
    'masjid', 'gereja', 'melihat', 'mendengar', 'membaca', 'menulis',
    'bermain', 'berlari', 'berjalan', 'berdiri', 'berenang', 'berlatih',
    'berjanji', 'berharap', 'bertemu', 'berpikir', 'berbicara', 'berkuda',
    'berlayar', 'berkemah', 'bernyanyi', 'berdagang', 'berjalan', 'pulang',
    'pergi', 'datang', 'tunggu', 'simpan', 'terima', 'bantu', 'peluk',
    'tendang', 'dorong', 'tarik', 'pukul', 'gigit', 'kunyah', 'telan',
    'lelah', 'pusing', 'kuat', 'lemah', 'panjang', 'lebar', 'luas', 'murni',
    'jujur', 'setia', 'ramah', 'buruk', 'kelabu', 'cepat', 'lambat', 'dekat',
    'jauh', 'bawah', 'depan', 'belakang', 'kanan', 'kiri', 'tengah', 'samping',
    'luar', 'serupa', 'seimbang', 'bahasa', 'budaya', 'musik', 'teater',
    'sastra', 'seni', 'lukis', 'pahat', 'pelatih', 'pemain', 'wasit',
    'medali', 'juara', 'vitamin', 'apotek', 'klinik', 'pelajaran', 'penggaris',
    'kapur', 'papan', 'nilai', 'ujian', 'huruf', 'angka', 'kata', 'nama',
    'tahun', 'bulan', 'minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat',
    'sabtu', 'subuh', 'malam', 'sore', 'angin', 'hujan', 'badai', 'topan',
    'petir', 'salju', 'kabut', 'gerimis', 'mendung', 'berawan', 'suhu',
    'panas', 'dingin', 'hangat', 'sejuk', 'mobil', 'motor', 'kapal', 'taksi',
    'ojek', 'bemo', 'roket', 'pesawat', 'truk', 'rumah', 'kursi', 'kasur',
    'bantal', 'selimut', 'panci', 'wajan', 'kuali', 'garpu', 'gelas',
    'cangkir', 'botol', 'ember', 'sabun', 'sikat', 'kertas', 'koran',
    'majalah', 'radio', 'televisi', 'telepon', 'komputer', 'printer',
    'layar', 'lamp', 'gembok', 'payung', 'jaket', 'celana', 'sepatu'
  ]
};

function clean(value) {
  return String(value === null || value === undefined ? '' : value).toLowerCase().trim();
}

function urutkan(list) {
  return list.slice().sort(function (a, b) { return a.localeCompare(b); });
}

var hasil = { jawaban: {}, valid: {} };
var laporan = [];

[4, 5, 6].forEach(function (n) {
  var fungsiset = {};
  var tidakLayak = {};
  var tidakJawaban = {};
  FUNGSI.forEach(function (w) { fungsiset[clean(w)] = true; });
  TIDAK_LAYAK.forEach(function (w) { tidakLayak[clean(w)] = true; });
  TIDAK_JAWABAN.forEach(function (w) { tidakJawaban[clean(w)] = true; });

  var seen = {};
  var jawaban = [];
  function tambah(list) {
    (list || []).forEach(function (raw) {
      if (jawaban.length >= TARGET[n]) return;
      var w = clean(raw);
      if (!/^[a-z]+$/.test(w) || w.length !== n) return;
      if (seen[w] || fungsiset[w] || tidakLayak[w] || tidakJawaban[w]) return;
      if (!susun.kamus[w]) return;
      seen[w] = true;
      jawaban.push(w);
    });
  }

  tambah(KURASI[n]);
  console.log('Kurasi ' + n + ' huruf lolos saring: ' + jawaban.length);
  // Pengisi pertama: kata yang benar-benar muncul di korpus proyek, diurutkan
  // dari yang paling sering. Ini mengutamakan kosakata UI/soal yang akrab.
  var dariKorpus = susun.kata[n].filter(function (w) {
    return !seen[w] && !fungsiset[w] && !tidakLayak[w] && !tidakJawaban[w] && frekuensi[w] > 0;
  }).sort(function (a, b) {
    return frekuensi[b] - frekuensi[a] || a.localeCompare(b);
  });
  tambah(dariKorpus);
  console.log('Korpus ' + n + ' huruf terpakai: ' + dariKorpus.length);

  // Sisa pengisi dari kamus Susun dengan benih tetap agar build dapat diulang.
  var kandidat = susun.kata[n].filter(function (w) {
    return !seen[w] && !fungsiset[w] && !tidakLayak[w] && !tidakJawaban[w];
  });
  var rngSeed = 2166136261;
  function next() {
    rngSeed ^= rngSeed << 13;
    rngSeed ^= rngSeed >>> 17;
    rngSeed ^= rngSeed << 5;
    rngSeed >>>= 0;
    return rngSeed / 4294967296;
  }
  var pool = kandidat.slice();
  while (pool.length && jawaban.length < TARGET[n]) {
    var i = Math.floor(next() * pool.length);
    var w = pool.splice(i, 1)[0];
    seen[w] = true;
    jawaban.push(w);
  }
  if (jawaban.length < TARGET[n]) {
    throw new Error('Jawaban ' + n + ' huruf hanya ' + jawaban.length + ', butuh ' + TARGET[n]);
  }

  var valid = susun.kata[n].filter(function (w) { return !tidakLayak[w]; });
  hasil.jawaban[n] = urutkan(jawaban);
  hasil.valid[n] = urutkan(valid);
  laporan.push(n + ' huruf: jawaban ' + hasil.jawaban[n].length +
    ', valid ' + hasil.valid[n].length);
});

function emit(name, list) {
  var lines = [];
  for (var i = 0; i < list.length; i += 14) {
    lines.push('        ' + list.slice(i, i + 14).map(function (w) {
      return "'" + w + "'";
    }).join(', '));
  }
  return '        ' + name + ': [\n' + lines.join(',\n') + '\n        ]';
}

var body = `/* =====================================================================
   Game Hub — Tebak Kata Angkasa: daftar kata (dibuat tools/build-kata-words.js).
   Format: { jawaban:{4,5,6}, valid:{4,5,6} }.
   Semua huruf kecil. ${laporan.join('. ')}.
   Jawaban adalah kurasi kosakata umum yang ada di kamus Susun (T2), dengan
   pengisi entri KBBI yang sudah disaring. Ejaan dan kelayakan WAJIB
   diverifikasi manusia. Runtime tidak memuat susun-words.js.
   ===================================================================== */
(function () {
    'use strict';

    var w = typeof window !== 'undefined' ? window : {};
    var GH = w.GH = w.GH || {};

    var kata = {
      jawaban: {
${[4, 5, 6].map(function (n) { return emit(n, hasil.jawaban[n]); }).join(',\n')}
      },
      valid: {
${[4, 5, 6].map(function (n) { return emit(n, hasil.valid[n]); }).join(',\n')}
      }
    };

    // Nama runtime yang dipakai game-kata.js adalah GH.words; kataWords
    // dipertahankan sebagai alias untuk validator dan uji Node.
    GH.words = kata;
    GH.kataWords = kata;
    if (typeof module !== 'undefined' && module.exports) module.exports = kata;
    if (typeof window !== 'undefined') window.GH = GH;
})();
`;

fs.writeFileSync(OUT, body, 'utf8');
console.log('Ditulis:', OUT);
laporan.forEach(function (line) { console.log(line); });
