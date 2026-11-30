/* =====================================================================
   T3 — Mengukur total JavaScript yang dimuat saat halaman hub dibuka.
   Jalankan: node tools/measure-initial-js.js
   Skrip yang disisipkan GH.loader tidak dihitung sebagai muat awal.
   ===================================================================== */
'use strict';

var fs = require('fs');
var path = require('path');

var root = path.resolve(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var tags = html.match(/<script\b[^>]*\bsrc\s*=\s*["'][^"']+["'][^>]*>/gi) || [];

var rows = tags.map(function (tag) {
  var m = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
  if (!m) return null;
  var rel = m[1].split('?')[0];
  var file = path.join(root, rel);
  return {
    rel: rel,
    bytes: fs.existsSync(file) ? fs.statSync(file).size : 0,
    missing: !fs.existsSync(file)
  };
}).filter(Boolean);

var total = rows.reduce(function (sum, row) { return sum + row.bytes; }, 0);
var missing = rows.filter(function (row) { return row.missing; });

console.log('Skrip awal: ' + rows.length + ' berkas');
console.log('Total awal: ' + total.toLocaleString('id-ID') + ' byte (' + (total / 1048576).toFixed(2) + ' MiB)');
console.log('Target T3: maksimal 1.258.291 byte (1,2 MB desimal)');
console.log('Status: ' + (total <= 1200000 ? 'LULUS' : 'GAGAL'));
if (missing.length) {
  console.log('Berkas tidak ditemukan: ' + missing.map(function (r) { return r.rel; }).join(', '));
  process.exitCode = 1;
}
console.log('');
console.log('Daftar skrip awal (terbesar dahulu):');
rows.slice().sort(function (a, b) { return b.bytes - a.bytes; }).forEach(function (row) {
  console.log('  ' + String(row.bytes).padStart(9) + '  ' + row.rel);
});
process.exit(total <= 1200000 && !missing.length ? 0 : 1);
