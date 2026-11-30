/* =========================================================
   Susun Kata — pembuat js/data/susun-words.js
   Jalankan: node tools/build-susun-words.js <kbbi-list.txt>
   Sumber contoh: daftar entri KBBI (list_1.0.0.txt) dari
   github.com/damzaky/kumpulan-kata-bahasa-indonesia-KBBI.
   Data disaring ke a–z, panjang 3–8, tanpa duplikat dan kata
   blokir kata utuh. Daftar yang dihasilkan WAJIB diverifikasi manusia.
   ========================================================= */
'use strict';

const fs = require('fs');
const path = require('path');

const SRC = process.argv[2] || 'C:/Users/USER/AppData/Local/Temp/opencode/kbbi-list.txt';
const OUT = path.resolve(__dirname, '../js/data/susun-words.js');

// Dua tingkat penyaringan. Pencocokan selalu kata utuh: sebuah entri hanya
// membuang kata yang persis sama, bukan kata yang mengandung entri itu.
// VALID_BLOCK = makian/vulgar/SARA yang tidak boleh masuk kamus validasi.
const VALID_BLOCK = [
  'bangsat', 'bejad', 'bego', 'brengsek', 'goblok', 'kampret', 'keparat',
  'tolol', 'tai', 'sic', 'sialan', 'laknat', 'haram', 'kafir', 'setan',
  'iblis', 'bunuh', 'perkosa', 'pembunuh', 'penjara', 'terpidana', 'mabuk',
  'sawer', 'sundel', 'pelacur', 'homoseks', 'lesbi', 'gay',
  // Bentuk turunan eksplisit dari akar di atas; bukan pencocokan substring.
  'membunuh', 'pembunuhan', 'memperkosa', 'perkosaan', 'memenjara',
  'penjarakan', 'menghukum', 'menganiaya', 'penganiayaan'
];

// Kunci rak lebih ketat: kata yang boleh diketik pemain belum tentu layak
// menjadi kata kunci. "anjing", "bodoh", "babi", dan "monyet" sengaja
// dikecualikan hanya dari daftar kunci.
const KUNCI_BLOCK = VALID_BLOCK.concat([
  'anjing', 'babi', 'bajingan', 'bodoh', 'monyet'
]);

// Kata kunci 6–8 huruf yang umum dan aman. Kata yang belum ada di daftar
// KBBI tetap ditambahkan sebagai kurasi builder dan dicatat di laporan.
const KUNCI = [
  // 6 huruf
  'kucing', 'sayang', 'ladang', 'gunung', 'lautan', 'langit', 'dingin', 'hangat',
  'burung', 'rumput', 'guntur', 'sungai', 'pantai', 'kereta', 'perahu', 'lantai',
  'lemari', 'bantal', 'tudung', 'sendok', 'piring', 'terpal', 'saring', 'celana',
  'sepatu', 'sandal', 'kuning', 'jingga', 'coklat', 'oranye', 'senyum', 'lompat',
  'cantik', 'tampan', 'kosong', 'pendek', 'tinggi', 'rendah', 'sempit', 'lambat',
  'bagian', 'tengah', 'minggu', 'selasa', 'petang', 'gambar', 'nyanyi', 'sembuh',
  'alamat', 'negara', 'mereka', 'tambah', 'kurang', 'gulung', 'hitung', 'benang',
  'potong', 'tangga', 'gedung', 'kantor', 'petani', 'dagang', 'kompor', 'kulkas',
  'handuk', 'rantai', 'cincin', 'kalung', 'gelang', 'anting', 'cermin', 'amplop',
  'spidol', 'mistar', 'planet', 'kapten', 'gudang', 'bawang', 'benar', 'bikin',
  'campur', 'cukup', 'dalam', 'dampak', 'deras', 'dorong', 'ganti', 'hampir',
  'hilang', 'indah', 'kabar', 'kasih', 'ketik', 'lengkap', 'mampir', 'mudah',
  'nanti', 'nyaman', 'padat', 'panas', 'patut', 'perak', 'pihak', 'sebab',
  'sibuk', 'tahan', 'waktu', 'yakin', 'zaman', 'bingung', 'cerita', 'dengar',
  'geliat', 'harmoni', 'sekolah', 'kolega', 'bersih', 'berani', 'berita',
  'berdua', 'berdoa', 'kemarin', 'lusa', 'nanti', 'rahasia', 'pelangi',
  'percaya', 'pertama', 'terakhir', 'sekitar', 'berbeda', 'berjalan',
  // 7 huruf
  'bermain', 'membaca', 'menulis', 'berlari', 'membeli', 'menjual', 'memasak',
  'minuman', 'makanan', 'pakaian', 'bersama', 'sendiri', 'seorang', 'berkata',
  'terbang', 'pelangi', 'mentari', 'bintang', 'samudra', 'angkasa', 'bahagia',
  'gembira', 'kecewa', 'harimau', 'kancil', 'penyu', 'terjadi', 'terpaksa',
  'berada', 'berilmu', 'berjanji', 'berenang',
  'berjemur', 'bermain', 'belajar', 'mengaji', 'beruang', 'berdatang',
  'permainan', 'kebahagiaan', 'sembilan', 'sepuluh', 'delapan', 'tahunan',
  'mingguan', 'bulanan', 'pesawat', 'stadium', 'restoran', 'tetangga',
  'setelah', 'sebelum', 'berkata', 'berpikir', 'bercakap', 'berunding',
  'berjanji', 'berpesan', 'berusaha', 'berkarya', 'berpuasa', 'berbuka',
  'berdamai', 'berjumpa', 'bertemu', 'berpisah', 'berharap', 'berdoa',
  'berilmu', 'berbudi', 'berbakti', 'bersuara', 'berdansa',
  // 8 huruf
  'berjalan', 'berpikir', 'bercakap', 'berusaha', 'berkarya', 'berpuasa',
  'berenang', 'berjemur', 'berjanji', 'berpesan', 'bertanding',
  'beribadah', 'berlindung', 'berolahraga', 'bersepeda', 'berteriak',
  'berbicara', 'bersuara', 'berdansa', 'bermain', 'berilmu',
  'keluarga', 'sebelas', 'sembilan', 'mingguan', 'pesawat', 'restoran',
  'kemenangan', 'kekalahan', 'kesuksesan', 'keberanian', 'keindahan',
  'kebersihan', 'kedamaian', 'kehidupan', 'kematian', 'masyarakat',
  'peradaban', 'pendidikan', 'kesehatan', 'lingkungan', 'peristiwa',
  'perubahan', 'pengetahuan', 'pemahaman', 'pengalaman', 'keputusan',
  'kebijakan', 'perusahaan', 'kendaraan', 'pemandangan', 'perjalanan',
  'transportasi', 'pembangunan', 'perkembangan', 'persahabatan', 'kerjasama',
  'kebersamaan', 'ketentraman', 'kesejahteraan', 'berterima', 'berbakti'
];

// Kata kunci tambahan: kosakata sehari-hari yang umum dipakai.
const KUNCI_TAMBAHAN = [
  'kepiting', 'kerang', 'gurita', 'kijang', 'kambing', 'merpati', 'tekukur',
  'perkutut', 'kutilang', 'bajing', 'landak', 'nyamuk', 'kecoa', 'simpanse',
  'gandum', 'jagung', 'kedelai', 'kacang', 'merica', 'minyak', 'mentega',
  'daging', 'brokoli', 'wortel', 'kentang', 'singkong', 'tapioka', 'biskuit',
  'permen', 'kepala', 'rambut', 'telinga', 'hidung', 'bibir', 'lidah', 'leher',
  'punggung', 'tangan', 'lutut', 'betis', 'tumit', 'kulit', 'darah', 'jantung',
  'ginjal', 'tulang', 'lembah', 'dataran', 'padang', 'pohon', 'batang', 'tanjung',
  'ngarai', 'berawan', 'mendung', 'gerimis', 'badai', 'topan', 'tornado',
  'dekade', 'sekarang', 'besok', 'tengah', 'subuh', 'maghrib', 'jendela',
  'selimut', 'karpet', 'televisi', 'komputer', 'printer', 'kamera', 'telepon',
  'dompet', 'gembok', 'kertas', 'pensil', 'gunting', 'jarum', 'ransel', 'payung',
  'mangkuk', 'cangkir', 'blender', 'lapangan', 'jembatan', 'lorong', 'provinsi',
  'ibukota', 'bandara', 'terminal', 'stasiun', 'melihat', 'berdiri', 'bangun',
  'bersih', 'kembali', 'tinggal', 'pindah', 'sampai', 'mulai', 'selesai',
  'berhenti', 'lanjut', 'tunggu', 'temukan', 'simpan', 'ambil', 'terima',
  'tolong', 'bantu', 'peluk', 'tertawa', 'menangis', 'berharap', 'senang',
  'pusing', 'lelah', 'capai', 'sehat', 'sakit', 'kuat', 'lemah', 'panjang',
  'luas', 'murni', 'jujur', 'setia', 'ramah', 'baik', 'buruk', 'kelabu',
  'separuh', 'setengah', 'kedua', 'ketiga', 'ribu', 'juta', 'miliar',
  'berkuda', 'berlayar', 'berenang', 'berkemah', 'bermain', 'bernyanyi',
  'bertepuk', 'berlomba', 'berlatih', 'berlatih', 'bermain', 'berdagang',
  'berkelahi', 'berdansa', 'bersenang', 'bersedih', 'berterima', 'berbudi',
  'berilmu', 'berilmu', 'berjanji', 'berpesan', 'berpakaian', 'berkampung',
  'berdampingan', 'berdekatan', 'berjauhan', 'berurutan', 'berurutan',
  'beruntung', 'berbahaya', 'bermanfaat', 'berpengaruh', 'berkewajiban',
  'berkomunikasi', 'berpengetahuan', 'berpengalaman', 'berketerampilan',
  'kecil', 'besar', 'tinggi', 'rendah', 'panjang', 'pendek', 'lebar', 'sempit',
  'cepat', 'lambat', 'dekat', 'jauh', 'atas', 'bawah', 'depan', 'belakang',
  'kanan', 'kiri', 'tengah', 'samping', 'dalam', 'luar', 'dalam', 'sana',
  'sini', 'sana', 'semua', 'sebagian', 'beberapa', 'lainnya', 'sendiri',
  'bersama', 'sama', 'serupa', 'berbeda', 'berlawanan', 'seimbang'
];

const KUNCI_TAMBAHAN3 = [
  'wilayah', 'daerah', 'distrik', 'bangunan', 'tembok', 'balkon', 'halaman',
  'perabot', 'furnitur', 'perkakas', 'keuangan', 'tabungan', 'pinjaman',
  'cicilan', 'angsuran', 'profit', 'bisnis', 'profesi', 'jabatan', 'karyawan',
  'majikan', 'pimpinan', 'pegawai', 'pekerja', 'pedagang', 'pembeli',
  'penjual', 'konsumen', 'keadaan', 'kekuatan', 'keunikan', 'ketaatan',
  'kekayaan', 'kejutan', 'kelucuan', 'keahlian', 'penemuan', 'pencipta',
  'penulis', 'pembaca', 'penonton', 'pemeran', 'penyanyi', 'pelukis',
  'pemahat', 'pemain', 'pelatih', 'perairan', 'pesisir', 'tanjung',
  'genteng', 'plafon', 'serambi', 'ruangan', 'koridor', 'berdaya',
  'berbudi', 'berilmu', 'berkala', 'berulang', 'berpihak', 'berkawan',
  'bersatu', 'berdansa', 'bersuara', 'berenang', 'berjemur', 'berpuasa',
  'berbuka', 'berdamai', 'berjumpa', 'bertemu', 'berpisah', 'berharap',
  'berbakti', 'pedesaan', 'perkebunan', 'pertemuan', 'perjanjian',
  'penyelesaian', 'ketentuan', 'kebetulan', 'keharusan', 'kebenaran',
  'kejujuran', 'kesetiaan', 'kepatuhan', 'kesuburan', 'kesegaran',
  'kepuasan', 'kecemasan', 'kemarahan', 'kesedihan', 'pemahaman',
  'penilaian', 'penentuan', 'penguasaan', 'pengawasan', 'pengelolaan',
  'penggunaan', 'pencapaian', 'peredaran', 'penerimaan', 'penolakan',
  'penundaan', 'penyimpanan', 'pengamanan', 'pengisian', 'pencucian',
  'penyatuan', 'penyiaran', 'penerbitan', 'penulisan', 'pembacaan',
  'pengucapan', 'pengenalan', 'pelafalan',
  'peluang', 'hambatan', 'tujuan', 'proses', 'layanan', 'kualitas',
  'standar', 'maksud'
];

const KUNCI_TAMBAHAN2 = [
  'pemuda', 'pemudi', 'wanita', 'balita', 'remaja', 'dewasa', 'manula',
  'lansia', 'sahabat', 'pasangan', 'otentik', 'peternakan', 'perikanan',
  'kerajinan', 'industri', 'ekonomi', 'politik', 'keamanan', 'militer',
  'apotek', 'dokter', 'perawat', 'klinik', 'vitamin', 'teknologi', 'fisika',
  'biologi', 'geografi', 'sejarah', 'sastra', 'bahasa', 'budaya', 'musik',
  'teater', 'jurnal', 'majalah', 'internet', 'website', 'semesta', 'matahari',
  'galaksi', 'nebula', 'meteor', 'asteroid', 'energi', 'listrik', 'magnet',
  'cahaya', 'berkawan', 'berpihak', 'bersatu', 'berulang', 'berkala',
  'berilmu', 'berbudi', 'berkembang', 'berkumpul', 'berkesan', 'berdampak',
  'bernilai', 'berarti', 'berlaku', 'berdasar', 'bertujuan', 'berpusat',
  'bersifat', 'berwarna', 'berbentuk', 'berukuran'
];

function wholeWord(list, w) {
  return list.indexOf(w) >= 0;
}

function bad(w, forKeyword) {
  if (!/^[a-z]+$/.test(w) || w.length < 3 || w.length > 8) return true;
  if (wholeWord(VALID_BLOCK, w)) return true;
  if (forKeyword && wholeWord(KUNCI_BLOCK, w)) return true;
  return false;
}

function clean(text) {
  return String(text || '').trim().toLowerCase();
}

const source = fs.readFileSync(SRC, 'utf8');
const sets = { 3: [], 4: [], 5: [], 6: [], 7: [], 8: [] };
const seen = new Set();
let skipped = 0;

source.split(/\r?\n/).forEach(function (line) {
  const w = clean(line);
  if (!w || bad(w) || seen.has(w)) { skipped++; return; }
  seen.add(w);
  sets[w.length].push(w);
});

const missingKunci = [];
const kunci = [];
KUNCI.concat(KUNCI_TAMBAHAN, KUNCI_TAMBAHAN2, KUNCI_TAMBAHAN3).map(clean).forEach(function (w) {
  if (bad(w, true) || w.length < 6 || w.length > 8 || kunci.indexOf(w) >= 0) return;
  if (!seen.has(w)) {
    missingKunci.push(w);
    seen.add(w);
    sets[w.length].push(w);
  }
  kunci.push(w);
});

Object.keys(sets).forEach(function (n) { sets[n].sort(); });
kunci.sort(function (a, b) { return a.length - b.length || a.localeCompare(b); });

function emitList(name, list, indent) {
  const pad = ' '.repeat(indent);
  const lines = [];
  for (let i = 0; i < list.length; i += 14) {
    lines.push(pad + list.slice(i, i + 14).map(function (w) { return `'${w}'`; }).join(', '));
  }
  return name + ': [\n' + lines.join(',\n') + '\n  ]';
}

const counts = Object.keys(sets).map(function (n) { return n + ':' + sets[n].length; }).join(' ');
const body = `/* =====================================================================
   Game Hub — Susun Kata: kamus dan daftar kata kunci.
   Sumber: daftar entri KBBI yang disaring (lihat tools/build-susun-words.js).
   Disaring ke a-z, panjang 3-8, tanpa duplikat dan kata blokir.
   ${counts}
   Kata kunci: ${kunci.length} (${missingKunci.length} ditambahkan dari kurasi builder).
   KUALITAS DAN EJAAN WAJIB DIVERIFIKASI MANUSIA. Jangan anggap daftar ini
   sudah bersih hanya karena lolos validator otomatis.
   ===================================================================== */
(function () {
  'use strict';

  var w = typeof window !== 'undefined' ? window : {};
  var GH = w.GH = w.GH || {};

  var kata = {
${Object.keys(sets).map(function (n) { return '  ' + emitList(n, sets[n], 4); }).join(',\n')}
  };

  var kunci = [
${(() => { const lines = []; for (let i = 0; i < kunci.length; i += 14) lines.push('    ' + kunci.slice(i, i + 14).map(function (x) { return `'${x}'`; }).join(', ')); return lines.join(',\n'); })()}
  ];

  function sig(value) {
    return String(value || '').split('').sort().join('');
  }

  var indeks = {};
  var kamus = {};
  Object.keys(kata).forEach(function (n) {
    kata[n].forEach(function (word) {
      kamus[word] = true;
      var s = sig(word);
      if (!indeks[s]) indeks[s] = [];
      if (indeks[s].indexOf(word) < 0) indeks[s].push(word);
    });
  });
  Object.keys(indeks).forEach(function (s) { indeks[s].sort(); });

  var blokirValid = ${JSON.stringify(VALID_BLOCK)};
  var blokirKunci = ${JSON.stringify(KUNCI_BLOCK)};

  var WORDS = {
    kata: kata, kunci: kunci, indeks: indeks, kamus: kamus,
    blokir: { valid: blokirValid, kunci: blokirKunci }
  };
  GH.susunWords = WORDS;
  if (typeof module !== 'undefined' && module.exports) module.exports = WORDS;
  if (typeof window !== 'undefined') window.GH = GH;
})();
`;

fs.writeFileSync(OUT, body, 'utf8');
console.log('Ditulis:', OUT);
console.log('Jumlah per panjang:', counts);
console.log('Kata kunci:', kunci.length, '| ditambahkan dari kurasi:', missingKunci.length);
console.log('Dilewati:', skipped);
if (missingKunci.length) console.log('Kata kurasi:', missingKunci.join(', '));
