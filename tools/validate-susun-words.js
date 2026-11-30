/* =========================================================
   Susun Kata — validator kamus dan kata kunci.
   Jalankan: node tools/validate-susun-words.js
   Menulis docs/laporan-susun-kata.md berisi jumlah kata,
   hasil simulasi 1.000 rak, dan 50 sampel per panjang.
   ========================================================= */
'use strict';

var fs = require('fs');
var path = require('path');
var words = require('../js/data/susun-words.js');
var core = require('../js/data/susun-core.js');

var PANJANG = [3, 4, 5, 6, 7, 8];
var SAMPEL = 50;
var errors = [];
var warnings = [];
var counts = {};
var lines = [];

function fail(message) { errors.push(message); }
function warn(message) { warnings.push(message); }

var VALID_BLOCK = (words.blokir && words.blokir.valid) || [];
var KUNCI_BLOCK = (words.blokir && words.blokir.kunci) || [];
var WAJIB_ADA = ['pantai', 'lantai', 'rantai', 'bodoh', 'anjing'];
var MAKIAN = ['bangsat', 'brengsek', 'goblok', 'kampret', 'keparat', 'tolol',
  'tai', 'perkosa', 'pembunuh', 'sundel', 'pelacur'];
if (!VALID_BLOCK.length || !KUNCI_BLOCK.length) fail('blokir kata tidak diekspor dari js/data/susun-words.js');

// 30 dari 172 entri yang sebelumnya gugur karena pencocokan substring.
var CONTOH_KEMBALI = [
  'anjing', 'babi', 'bantai', 'bodoh', 'detail', 'gaya', 'gayung', 'gontai',
  'hantai', 'intai', 'lantai', 'monyet', 'pantai', 'partai', 'petai', 'rantai',
  'retail', 'santai', 'satai', 'saweran', 'setang', 'taifun', 'taipan', 'teratai',
  'untai', 'untaian', 'berantai', 'bergaya', 'beruntai', 'berbabil'
];

function check(daftar, label, panjang) {
  var list = daftar && daftar[panjang];
  if (!Array.isArray(list)) { fail(label + ' bukan larik'); return []; }
  var seen = {};
  var clean = [];
  list.forEach(function (item, i) {
    if (typeof item !== 'string') { fail(label + ' indeks ' + i + ' bukan teks'); return; }
    if (item !== item.toLowerCase().trim()) fail(label + ' kata tidak huruf kecil: ' + item);
    if (!/^[a-z]+$/.test(item)) { fail(label + ' karakter di luar a-z: ' + item); return; }
    if (item.length !== panjang) { fail(label + ' panjang ' + item.length + ': ' + item); return; }
    if (seen[item]) { fail(label + ' duplikat: ' + item); return; }
    seen[item] = true;
    if (VALID_BLOCK.indexOf(item) >= 0) { fail(label + ' kata blokir kata utuh: ' + item); return; }
    clean.push(item);
  });
  return clean;
}

var total = 0;
PANJANG.forEach(function (n) {
  var list = check(words.kata, 'kata:' + n, n);
  counts[n] = list.length;
  total += list.length;
});

if (total < 30000) warn('Jumlah kata ' + total + ' di bawah target 30.000 (PRD 3.6).');

// T2: kata utuh yang salah terbuang kini wajib ada di kamus validasi.
WAJIB_ADA.forEach(function (word) {
  if (!words.kamus[word]) fail('kata yang wajib ada tidak ada di kamus validasi: ' + word);
});
MAKIAN.forEach(function (word) {
  if (words.kamus[word]) fail('makian sebenarnya masih ada di kamus validasi: ' + word);
});
if (typeof words.indeks !== 'object' || !words.indeks) fail('indeks sig tidak tersedia');

if (!Array.isArray(words.kunci)) fail('kunci bukan larik');
var kunci = (words.kunci || []).filter(function (item) {
  if (typeof item !== 'string' || !/^[a-z]+$/.test(item) || item.length < 6 || item.length > 8) {
    fail('kata kunci tidak valid: ' + JSON.stringify(item));
    return false;
  }
  return true;
});
if (kunci.length < 400) fail('Jumlah kata kunci ' + kunci.length + ' di bawah 400.');
kunci.forEach(function (word) {
  if (!words.kamus[word]) fail('kata kunci tidak ada di kamus: ' + word);
  if (KUNCI_BLOCK.indexOf(word) >= 0) fail('kata kunci rak memakai kata terblokir: ' + word);
});

// Simulasi ringkas memakai fungsi produksi yang sama dengan tools/simulate-racks.js.
var hasil = [], recent = [];
for (var i = 0; i < 1000; i++) {
  var rack = core.generateRack(core.hashSeed('simulasi-' + i), 7, { recent: recent });
  if (!rack) { fail('Simulasi gagal pada rak ' + (i + 1)); break; }
  hasil.push({ kata: rack.kataValid.length, skor: rack.skorMaks });
  recent.push(rack.kataKunci);
  if (recent.length > 100) recent.shift();
}
function median(field) {
  var values = hasil.map(function (r) { return r[field]; }).sort(function (a, b) { return a - b; });
  var mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}
var simulasi = {
  rak: hasil.length,
  medianKata: median('kata'),
  medianSkor: median('skor')
};

lines.push('# Susun Kata — Laporan Kamus dan Simulasi');
lines.push('');
lines.push('Dibuat otomatis oleh `tools/validate-susun-words.js`. Jalankan ulang setelah');
lines.push('mengedit `js/data/susun-words.js`.');
lines.push('');
lines.push('## Jumlah kata');
lines.push('');
lines.push('| Panjang | Jumlah |');
lines.push('| --- | ---: |');
PANJANG.forEach(function (n) { lines.push('| ' + n + ' huruf | ' + counts[n] + ' |'); });
lines.push('| **Total** | **' + total + '** |');
lines.push('');
lines.push('Kata kunci 6–8 huruf: **' + kunci.length + '** kata.');
lines.push('');
lines.push('Kamus validasi dan kata kunci rak memakai daftar blokir terpisah. Pencocokan');
lines.push('blokir memakai kata utuh, sehingga `pantai`, `lantai`, dan `rantai` tidak');
lines.push('lagi gugur karena mengandung `tai`. `anjing` dan `bodoh` boleh diketik,');
lines.push('tetapi tidak dipakai sebagai kata kunci rak. Makian sebenarnya tetap diblokir.');
lines.push('');
lines.push('30 contoh kata yang kembali masuk kamus setelah perbaikan T2:');
lines.push('');
lines.push(CONTOH_KEMBALI.join(', '));
lines.push('');
lines.push('Sumber data: daftar entri KBBI yang disaring lewat');
lines.push('`tools/build-susun-words.js` menjadi huruf `a–z`, panjang 3–8, tanpa duplikat');
lines.push('dan tanpa kata blokir. Lima kata kunci ditambahkan dari kurasi builder');
lines.push('(printer, temukan, ketiga, lainnya, website).');
lines.push('');
lines.push('## Hasil simulasi 1.000 rak 7 huruf');
lines.push('');
lines.push('| Metrik | Nilai | Target L3.2 |');
lines.push('| --- | ---: | --- |');
lines.push('| Median kata valid per rak | ' + simulasi.medianKata + ' | 35–90 |');
lines.push('| Median skor maksimum rak | ' + simulasi.medianSkor + ' | 600–1800 |');
lines.push('');
lines.push('Waktu pembuatan satu rak dan persentase rak dengan lebih dari satu kata');
lines.push('kunci tercantat di keluaran `node tools/simulate-racks.js`. Tidak ada konstanta');
lines.push('nilai huruf atau pengali panjang yang diubah; penyesuaian dilakukan dengan');
lines.push('memberi bobot 0,7 pada pemilihan kata kunci menurut skor maksimum raknya.');
lines.push('');
lines.push('## Daftar yang perlu diverifikasi manusia');
lines.push('');
lines.push('**Seluruh kata** di `js/data/susun-words.js` berasal dari daftar otomatis dan');
lines.push('wajib diperiksa kembali untuk ejaan baku, kelayakan kata, dan ketiadaan kata');
lines.push('kasar/SARA yang lolos dari daftar blokir. Validator hanya memeriksa bentuk,');
lines.push('panjang, duplikat, dan kata blokir yang dikenal.');
lines.push('');
lines.push('Berikut 50 kata acak per panjang sebagai sampel pemeriksaan cepat:');
lines.push('');
PANJANG.forEach(function (n) {
  var rng = core.mulberry32(core.hashSeed('sampel-susun-' + n));
  var list = (words.kata && words.kata[n] || []).slice();
  var picked = [];
  for (var j = 0; j < SAMPEL && list.length; j++) {
    picked.push(list.splice(rng.int(list.length), 1)[0]);
  }
  lines.push('### ' + n + ' huruf (' + picked.length + ' sampel)');
  lines.push('');
  lines.push(picked.join(', '));
  lines.push('');
});

lines.push('## Status validasi otomatis');
lines.push('');
lines.push(errors.length ? errors.map(function (e) { return '- GAGAL: ' + e; }).join('\n')
  : '- Lolos: bentuk a–z, panjang tepat, tanpa duplikat, tanpa kata blokir, kata kunci lengkap.');
if (warnings.length) lines.push(warnings.map(function (e) { return '- Catatan: ' + e; }).join('\n'));
lines.push('');

fs.writeFileSync(path.resolve(__dirname, '../docs/laporan-susun-kata.md'), lines.join('\n'), 'utf8');
console.log('Ditulis: docs/laporan-susun-kata.md');
console.log('Total kata: ' + total + ' | kata kunci: ' + kunci.length);
console.log('Simulasi: median kata ' + simulasi.medianKata + ', median skor ' + simulasi.medianSkor);
console.log('Validasi: ' + errors.length + ' gagal, ' + warnings.length + ' catatan.');
if (errors.length) {
  errors.slice(0, 20).forEach(function (e) { console.error('  ' + e); });
  process.exit(1);
}
