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

var LENGTHS = [4, 5, 6];
var CHUNK = 300;
var SAMPLE = 50;

// Blokir minimum untuk kata kasar/SARA/vulgar yang bisa muncul dari daftar
// buatan model. Ini bukan pengganti tinjauan manusia.
var BLOCK = [
    'anjing', 'bangsat', 'bego', 'bodoh', 'brengsek', 'babi', 'goblok',
    'kampret', 'keparat', 'monyet', 'tolol', 'tai', 'sic'
];

var TARGETS = { jawaban: { 4: 250, 5: 700, 6: 250 }, valid: { 4: 2000, 5: 5000, 6: 2000 } };
var errors = [];
var warnings = [];
var report = [];
var counts = {};

function fail(message) { errors.push(message); }
function warn(message) { warnings.push(message); }

function checkList(kind, length) {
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
        seen[value] = 1;
        clean.push(value);
    });
    counts[label] = clean.length;
    var target = TARGETS[kind][length];
    if (clean.length < target) {
        warn(label + ' baru ' + clean.length + ' kata; target ' + target + '. Perlu ditambah dan diverifikasi manusia.');
    }
    return clean;
}

LENGTHS.forEach(function (length) {
    var jawaban = checkList('jawaban', length);
    var valid = checkList('valid', length);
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

report.unshift('# Laporan verifikasi daftar kata — Tebak Kata Angkasa');
report.unshift('');
report.unshift('Dihasilkan oleh `node tools/validate-words.js`. Daftar ini dibuat dari pengetahuan');
report.unshift(builderNote());
report.unshift('');
report.unshift('## Status');
report.unshift('');
report.unshift(errors.length ? 'GAGAL: ' + errors.length + ' kesalahan bentuk.' : 'LULUS: tidak ada kesalahan bentuk, duplikat, atau kata terblokir.');
report.unshift(warnings.length ? 'PERHATIAN: ' + warnings.length + ' kekurangan jumlah kata terhadap target PRD 1.7.' : 'Jumlah kata memenuhi target PRD 1.7.');
report.unshift('');
report.unshift('Pemeriksaan manusia masih wajib: ejaan baku, kata serapan yang ejaannya bervariasi,');
report.unshift('makna, dan kesesuaian daftar jawaban dengan percakapan sehari-hari.');
report.unshift('');

function builderNote() {
    return 'model tanpa kamus eksternal, sehingga ejaan dan kelayakan masih perlu dicek manusia.';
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
