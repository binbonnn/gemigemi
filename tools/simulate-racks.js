/* =========================================================
   Susun Kata — simulasi 1.000 rak 7 huruf (Lampiran L3.2).
   Jalankan: node tools/simulate-racks.js
   ========================================================= */
'use strict';

var core = require('../js/data/susun-core.js');
var C = core.WORDS.kunci || [];
var JUMLAH = 1000;
var recent = [];
var hasil = [];
var mulai = process.hrtime.bigint();

for (var i = 0; i < JUMLAH; i++) {
  var rack = core.generateRack(core.hashSeed('simulasi-' + i), 7, { recent: recent });
  if (!rack) throw new Error('Rak ke-' + (i + 1) + ' gagal dibuat');
  var kunciDiRak = rack.kataValid.filter(function (word) { return C.indexOf(word) >= 0; });
  hasil.push({
    kata: rack.kataValid.length,
    skor: rack.skorMaks,
    kunci: kunciDiRak.length
  });
  recent.push(rack.kataKunci);
  if (recent.length > 100) recent.shift();
}

var elapsedMs = Number(process.hrtime.bigint() - mulai) / 1e6;

function median(field) {
  var values = hasil.map(function (r) { return r[field]; }).sort(function (a, b) { return a - b; });
  var mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

var lebihSatu = hasil.filter(function (r) { return r.kunci > 1; }).length;
var ringkasan = {
  rak: JUMLAH,
  medianKata: median('kata'),
  medianSkorMaks: median('skor'),
  persenLebihSatuKunci: Math.round((lebihSatu / JUMLAH) * 1000) / 10,
  rataRataMsPerRak: Math.round((elapsedMs / JUMLAH) * 1000) / 1000,
  totalMs: Math.round(elapsedMs * 100) / 100
};

console.log(JSON.stringify(ringkasan, null, 2));
console.log('');
console.log('Target L3.2: median kata 35-90, median skor 600-1800, waktu rak < 100 ms.');
