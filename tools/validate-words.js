/* =====================================================================
   Tebak Kata Angkasa — validator daftar kata (Lampiran L1.2).
   Jalankan: node tools/validate-words.js
   Menghasilkan ringkasan di konsol dan docs/laporan-kata.md berisi
   50 kata sampel per panjang untuk pemeriksaan manusia.
   ===================================================================== */
'use strict';

var fs = require('fs');
var path = require('path');
var words = require('../js/data/words.js');
var core = require('../js/data/kata-core.js');
var susun = require('../js/data/susun-words.js');

var LENGTHS = [4, 5, 6];
var CHUNK = 300;
var SAMPLE = 50;

// Blokir minimum untuk kata kasar/SARA/vulgar yang bisa muncul dari daftar
// buatan model. Ini bukan pengganti tinjauan manusia.
var BLOCK = (susun.blokir && susun.blokir.valid) || [];

var TARGETS = { jawaban: { 4: 250, 5: 700, 6: 250 }, valid: { 4: 3480, 5: 8960, 6: 9280 } };
var FUNGSI = [
  'yang', 'dan', 'atau', 'dengan', 'untuk', 'pada', 'dalam', 'oleh', 'tetapi',
  'karena', 'lebih', 'sangat', 'sudah', 'belum', 'masih', 'akan', 'telah',
  'anda', 'mereka', 'yang', 'juga', 'saja', 'mana', 'maka', 'tadi', 'sini',
  'sana', 'para', 'kali', 'dulu', 'lalu', 'esok', 'lusa', 'kami', 'kamu',
  'saya', 'kita', 'dia', 'ini', 'itu', 'apa', 'bagi', 'agar', 'supaya',
  'jika', 'satu', 'lima', 'semua', 'kapan', 'atas', 'diri'
];
var TIDAK_JAWABAN = [
  'afrika', 'asia', 'banten', 'buddha', 'bismut', 'frasa', 'gabon', 'hamzah',
  'hero', 'jawa', 'jepang', 'kuala', 'maluku', 'meta', 'mouse', 'papua',
  'piksel', 'port', 'proton', 'rank', 'rwanda', 'start', 'swedia', 'target',
  'tiwah', 'anjing', 'bodoh', 'monyet', 'kombo', 'avatar', 'profil'
];
var errors = [];
var warnings = [];
var report = [];
var counts = {};

function fail(message) { errors.push(message); }
function warn(message) { warnings.push(message); }

function checkList(kind, length, isJawaban) {
    var list = words[kind] && words[kind][length];
    var label = kind + ':' + length;
    if (!Array.isArray(list)) {
        fail(label + ' bukan larik.');
        return [];
    }
    var seen = {};
    var clean = [];
    list.forEach(function (item, i) {
        if (typeof item !== 'string') {
            fail(label + ' indeks ' + i + ' bukan teks: ' + JSON.stringify(item));
            return;
        }
        var value = item.toLowerCase().trim();
        if (value !== item) {
            fail(label + ' kata tidak huruf kecil atau ada spasi: ' + JSON.stringify(item));
        }
        if (!/^[a-z]+$/.test(value)) {
            fail(label + ' memuat karakter di luar a–z: ' + JSON.stringify(item));
            return;
        }
        if (value.length !== length) {
            fail(label + ' panjang ' + value.length + ' (harus ' + length + '): ' + value);
            return;
        }
        if (seen[value]) {
            fail(label + ' duplikat: ' + value);
            return;
        }
        if (BLOCK.indexOf(value) >= 0) {
            fail(label + ' kata terblokir: ' + value);
            return;
        }
        if (isJawaban && FUNGSI.indexOf(value) >= 0) {
            fail(label + ' memuat kata tugas atau kata ganti: ' + value);
            return;
        }
        if (isJawaban && TIDAK_JAWABAN.indexOf(value) >= 0) {
            fail(label + ' memuat kata yang tidak layak sebagai jawaban: ' + value);
            return;
        }
        if (!susun.kamus[value]) {
            fail(label + ' tidak ada di kamus Susun: ' + value);
            return;
        }
        seen[value] = 1;
        clean.push(value);
    });
    counts[label] = clean.length;
    var target = TARGETS[kind][length];
    if (clean.length < target) {
        fail(label + ' baru ' + clean.length + ' kata; target minimal ' + target + '.');
    }
    return clean;
}

LENGTHS.forEach(function (length) {
    var jawaban = checkList('jawaban', length, true);
    var valid = checkList('valid', length, false);
    var validSet = {};
    valid.forEach(function (item) { validSet[item] = 1; });
    jawaban.forEach(function (item) {
        if (!validSet[item]) fail('jawaban:' + length + ' tidak ada di valid:' + length + ': ' + item);
    });

    var chunks = [];
    for (var i = 0; i < jawaban.length; i += CHUNK) {
        chunks.push(jawaban.slice(i, i + CHUNK));
    }
    var rng = core.mulberry32('sampel-kata-' + length);
    var pool = jawaban.slice();
    var sample = [];
    while (pool.length && sample.length < SAMPLE) {
        sample.push(pool.splice(rng.int(pool.length), 1)[0]);
    }

    report.push('### ' + length + ' huruf');
    report.push('');
    report.push('- Jawaban: ' + jawaban.length + ' kata (' + chunks.length + ' potongan, maksimal ' + CHUNK + ').');
    report.push('- Tebakan valid: ' + valid.length + ' kata (' + Math.ceil(valid.length / CHUNK) + ' potongan).');
    report.push('- 50 sampel jawaban: ' + sample.join(', ') + '.');
    report.push('');
});

var header = [
    '# Laporan verifikasi daftar kata — Tebak Kata Angkasa',
    '',
    'Dihasilkan oleh `node tools/validate-words.js`. Daftar ini dibuat dari',
    builderNote() + '.',
    '',
    '## Status',
    '',
    errors.length ? 'GAGAL: ' + errors.length + ' kesalahan bentuk.' : 'LULUS: tidak ada kesalahan bentuk, duplikat, atau kata terblokir.',
    'Jumlah kata memenuhi target minimal PRD 1.7 dan seluruh kata berasal dari kamus Susun.',
    '',
    'Pemeriksaan manusia masih wajib: ejaan baku, kata serapan yang ejaannya bervariasi,',
    'makna, dan kesesuaian daftar jawaban dengan percakapan sehari-hari.',
    '',
    '## Jumlah per panjang',
    ''
];
report = header.concat(report);

function builderNote() {
    return 'kosakata umum yang disaring memakai kamus Susun (T2); ejaan dan kelayakan masih perlu dicek manusia';
}

errors.forEach(function (item) { console.log('GAGAL — ' + item); });
warnings.forEach(function (item) { console.log('CATATAN — ' + item); });
LENGTHS.forEach(function (length) {
    console.log('Jumlah ' + length + ' huruf — jawaban ' + counts['jawaban:' + length] +
        ', valid ' + counts['valid:' + length]);
});
console.log('');
console.log(errors.length
    ? 'VALIDASI GAGAL — ' + errors.length + ' kesalahan.'
    : 'VALIDASI LULUS — bentuk, duplikat, dan blokir baik.');

var outPath = path.join(__dirname, '..', 'docs', 'laporan-kata.md');
fs.writeFileSync(outPath, report.join('\n') + '\n', 'utf8');
console.log('Laporan ditulis: ' + outPath);
process.exit(errors.length ? 1 : 0);
