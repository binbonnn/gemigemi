/* =====================================================================
   T4 — Uji batas tiga validator rekor G6–G8 langsung dari firestore.rules.
   Jalankan: node tools/test-rules-boundaries.js

   CATATAN JUJUR: ini bukan Firebase Emulator. Skrip membaca teks aturan,
   menerjemahkan subset sintaks Rules yang dipakai validator (is/matches/
   in/hasOnly/size) ke JavaScript, lalu menjalankan payload contoh. Bila
   emulator tersedia, jalankan juga uji integrasi terpisah di emulator.
   ===================================================================== */
'use strict';

var fs = require('fs');
var path = require('path');

var rulesPath = path.join(__dirname, '..', 'firestore.rules');
var src = fs.readFileSync(rulesPath, 'utf8');

/* ---------- Ambil definisi fungsi dengan penyeimbang kurung ---------- */
function extractFunctions(text) {
  var found = [];
  var re = /\bfunction\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*\{/g;
  var m;
  while ((m = re.exec(text))) {
    var start = m.index;
    var open = text.indexOf('{', start);
    var depth = 0;
    var end = -1;
    for (var i = open; i < text.length; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') {
        depth--;
        if (depth === 0) { end = i; break; }
      }
    }
    if (end < 0) throw new Error('Fungsi ' + m[1] + ' tidak ditutup.');
    found.push({
      name: m[1],
      params: m[2],
      body: text.slice(open + 1, end)
    });
    re.lastIndex = end + 1;
  }
  return found;
}

/* ---------- Terjemahan subset Rules -> JS ---------- */
function translate(code) {
  return code
    .replace(/\b([A-Za-z_][\w.\[\]']*(?:\([^)]*\))?)\s+is\s+(string|int|number|map|bool|list|timestamp|null)\b/g,
      function (_, expr, type) { return '__isType(' + expr + ', ' + JSON.stringify(type) + ')'; })
    .replace(/([A-Za-z_][\w.\[\]']*)\.matches\('([^']*)'\)/g,
      function (_, expr, pattern) { return '__matches(' + expr + ', ' + JSON.stringify(pattern) + ')'; })
    .replace(/([A-Za-z_][\w.\[\]']*)\.keys\(\)\.hasOnly\(\[/g, '__hasOnly($1, [')
    .replace(/([A-Za-z_][\w.\[\]']*)\.keys\(\)\.hasAll\(\[/g, '__hasAll($1, [')
    .replace(/([A-Za-z_][\w.\[\]']*)\.size\(\)/g, '$1.length')
    .replace(/([A-Za-z_][\w.\[\]']*)\s+in\s+\[/g, '__inList($1, [');
}

var PRELUDE = [
  'function __isType(v, t) {',
  '  if (t === "string") return typeof v === "string";',
  '  if (t === "int") return Number.isInteger(v);',
  '  if (t === "number") return typeof v === "number" && Number.isFinite(v);',
  '  if (t === "map") return !!v && typeof v === "object" && !Array.isArray(v);',
  '  if (t === "bool") return typeof v === "boolean";',
  '  if (t === "list") return Array.isArray(v);',
  '  if (t === "timestamp") return typeof v === "number";',
  '  if (t === "null") return v === null;',
  '  return false;',
  '}',
  'function __matches(v, p) { return typeof v === "string" && new RegExp(p).test(v); }',
  'function __hasOnly(d, keys) { return Object.keys(d).every(function (k) { return keys.indexOf(k) >= 0; }); }',
  'function __hasAll(d, keys) { return keys.every(function (k) { return k in d; }); }',
  'function __inList(v, list) { return list.indexOf(v) >= 0; }'
].join('\n');

var funcs = extractFunctions(src);
var needed = ['isStr', 'isInt', 'isNum', 'validTime', 'optionalStr', 'optionalUid',
  'validPlayerName', 'validAvatar', 'validDuelCode', 'isSignedIn',
  'validRefleksMode', 'validRefleksRecord', 'validSusunMode', 'validSusunRecord',
  'validKataMode', 'validKataRecord'];
needed.forEach(function (name) {
  if (!funcs.some(function (f) { return f.name === name; })) {
    throw new Error('Fungsi aturan tidak ditemukan: ' + name);
  }
});

var compiled = PRELUDE + '\n' + funcs.filter(function (f) {
  return needed.indexOf(f.name) >= 0;
}).map(function (f) {
  return 'function ' + f.name + '(' + f.params + ') {' + translate(f.body) + '}';
}).join('\n');

function check(validator, data, signedIn) {
  var factory = new Function('REQUEST',
    'var request = REQUEST;\n' + compiled + '\nreturn ' + validator + '();');
  return !!factory({
    auth: signedIn === false ? null : { uid: 'uid-uji' },
    resource: { data: data }
  });
}

var base = { ts: 1731234567890 };
var cases = [
  // validator, label, data, signedIn, hasil yang diharapkan
  ['validRefleksRecord', 'uji-T1 sah (avg 250, 5 benar)', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 7500, avg: 250, consistency: 12.3, correct: 5, mode: 'uji-T1' }), true, true],
  ['validRefleksRecord', 'uji-T1 rata-rata 80 ms ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 9200, avg: 80, consistency: 12.3, correct: 5, mode: 'uji-T1' }), true, false],
  ['validRefleksRecord', 'uji-T2 hanya 2 benar ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 7500, avg: 250, consistency: 12.3, correct: 2, mode: 'uji-T2' }), true, false],
  ['validRefleksRecord', 'uji skor 10.000 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 10000, avg: 100, consistency: 12.3, correct: 5, mode: 'uji-T3' }), true, false],
  ['validRefleksRecord', 'uji-T4 sah dengan uid', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 6000, avg: 400, consistency: 30, correct: 3, mode: 'uji-T4', uid: 'uid-uji' }), true, true],
  ['validRefleksRecord', 'maraton sah (avg 0)', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 12000, avg: 0, consistency: 40, correct: 20, mode: 'maraton' }), true, true],
  ['validRefleksRecord', 'maraton 101 percobaan ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 100, avg: 0, consistency: 40, correct: 101, mode: 'maraton' }), true, false],
  ['validRefleksRecord', 'harian sah (7 benar)', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 5000, avg: 0, consistency: 40, correct: 7, mode: 'harian-20261130' }), true, true],
  ['validRefleksRecord', 'harian 6 benar ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 5000, avg: 0, consistency: 40, correct: 6, mode: 'harian-20261130' }), true, false],
  ['validRefleksRecord', 'harian skor 40.000 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 40000, avg: 0, consistency: 40, correct: 7, mode: 'harian-20261130' }), true, false],
  ['validRefleksRecord', 'mode asing ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 100, avg: 200, consistency: 0, correct: 3, mode: 'admin' }), true, false],
  ['validRefleksRecord', 'tamu ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 7500, avg: 250, consistency: 12, correct: 5, mode: 'uji-T1' }), false, false],
  ['validRefleksRecord', 'field asing ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 7500, avg: 250, consistency: 12, correct: 5, mode: 'uji-T1', cheat: true }), true, false],

  ['validKataRecord', 'latihan 6 huruf sah', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 180, percobaan: 2, panjang: 6, menang: true, mode: 'Latihan bebas' }), true, true],
  ['validKataRecord', 'Misi harian sah', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 100, percobaan: 6, panjang: 5, menang: true, mode: 'Misi harian' }), true, true],
  ['validKataRecord', 'Ekspedisi 5/5 sah', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 900, percobaan: 5, panjang: 5, menang: true, mode: 'Ekspedisi · 5/5 sektor' }), true, true],
  ['validKataRecord', 'latihan skor 300 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 300, percobaan: 2, panjang: 6, menang: true, mode: 'Latihan bebas' }), true, false],
  ['validKataRecord', 'percobaan 8 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 100, percobaan: 8, panjang: 6, menang: false, mode: 'Latihan bebas' }), true, false],
  ['validKataRecord', 'panjang 7 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 100, percobaan: 2, panjang: 7, menang: true, mode: 'Latihan bebas' }), true, false],
  ['validKataRecord', 'Ekspedisi skor 3.000 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 3000, percobaan: 5, panjang: 5, menang: true, mode: 'Ekspedisi · 5/5 sektor' }), true, false],
  ['validKataRecord', 'Ekspedisi 6 sektor ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 900, percobaan: 6, panjang: 5, menang: true, mode: 'Ekspedisi · 5/5 sektor' }), true, false],
  ['validKataRecord', 'mode asing ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 100, percobaan: 2, panjang: 5, menang: true, mode: 'harian' }), true, false],

  ['validSusunRecord', 'Latihan Bebas sah', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 1200, kata: 80, bintang: 2, mode: 'Latihan Bebas' }), true, true],
  ['validSusunRecord', 'Harian bertanggal sah', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 900, kata: 60, bintang: 1, mode: 'Tantangan Harian · 20261130' }), true, true],
  ['validSusunRecord', 'Kampanye level 10 sah', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 1000, kata: 70, bintang: 3, mode: 'Kampanye · Level 10' }), true, true],
  ['validSusunRecord', 'Race Unik skor 7.000 sah', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 7000, kata: 200, bintang: 3, mode: 'Race Unik' }), true, true],
  ['validSusunRecord', 'solo skor 6.000 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 6000, kata: 80, bintang: 3, mode: 'Latihan Bebas' }), true, false],
  ['validSusunRecord', 'kata 600 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 900, kata: 600, bintang: 3, mode: 'Latihan Bebas' }), true, false],
  ['validSusunRecord', 'bintang 4 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 900, kata: 60, bintang: 4, mode: 'Latihan Bebas' }), true, false],
  ['validSusunRecord', 'mode Level 3 ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 900, kata: 60, bintang: 3, mode: 'Level 3' }), true, false],
  ['validSusunRecord', 'tamu ditolak', Object.assign({}, base, { name: 'Pemain', avatar: '🦊', score: 900, kata: 60, bintang: 3, mode: 'Latihan Bebas' }), false, false]
];

var lulus = 0;
var gagal = 0;
cases.forEach(function (c) {
  var hasil;
  try { hasil = check(c[0], c[2], c[3]); }
  catch (err) { hasil = 'ERROR: ' + err.message; }
  var ok = hasil === c[4];
  if (ok) lulus++; else gagal++;
  console.log((ok ? 'LULUS' : 'GAGAL') + ' — ' + c[0] + ' · ' + c[1] +
    ' (diharapkan ' + c[4] + ', didapat ' + hasil + ')');
});

console.log('');
console.log('Batas validator: ' + lulus + ' lulus, ' + gagal + ' gagal.');
console.log('Catatan: penerjemah subset Rules, bukan Firebase Emulator.');
process.exit(gagal ? 1 : 0);
