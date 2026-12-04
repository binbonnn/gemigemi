# Bukti guest alert

Dihasilkan oleh `node tools/test-guest-alert.js` dengan Edge headless + CDP pada 2026-12-04T16:44:49.545Z.

Runner memakai `harness-g1g3.html` tanpa `registered=1`, jadi identitas yang diuji adalah tamu. Setiap game dibuka pada lobby, lalu state bermain aktif dijalankan memakai alur asli game. Gerbang rotasi G5/G9 ditutup otomatis sebelum pemeriksaan state bermain.

## Ringkasan

- Total pemeriksaan: **19**
- Lulus: **19**
- Gagal: **0**

Kriteria lobby: guest notice tampil dan berisi kata "tamu", banner hub tidak ikut tampil. Kriteria state bermain: tidak ada guest notice, banner hub, atau tombol "Buat Profil" di header.

## Matriks

| Layar | Guest notice lobby | Guest notice play | Tombol profil header play | Status |
|---|---|---|---|---|
| Hub utama | ya | - | - | LULUS |
| G1 Perkalian 1–10 | ya | tidak | tidak | LULUS |
| G2 Pengetahuan Dasar | ya | tidak | tidak | LULUS |
| G3 Perkalian Lanjutan | ya | tidak | tidak | LULUS |
| G4 Memo Mayhem | ya | tidak | tidak | LULUS |
| G5 Nusantara Sirna | ya | tidak | tidak | LULUS |
| G6 Duel Refleks | ya | tidak | tidak | LULUS |
| G7 Tebak Kata Angkasa | ya | tidak | tidak | LULUS |
| G8 Susun Kata | ya | tidak | tidak | LULUS |
| G9 Piksel Prix | ya | tidak | tidak | LULUS |

## Temuan

- Tidak ada pelanggaran aturan guest alert.

## Catatan

Uji ini memeriksa komponen guest alert (`.guest-notice`, `[data-gh-guest-notice]`, `[data-guest-banner]`, `.game-head__profile`) pada DOM Edge headless. Notifikasi gameplay seperti feedback jawaban, status ronde, konfirmasi, dan hasil permainan tidak termasuk komponen yang diuji dan tetap dipertahankan. Verifikasi perangkat fisik dan dua klien nyata belum tercakup.
