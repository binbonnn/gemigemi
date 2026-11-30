# Rencana perbaikan dan verifikasi Game 6–9

Disusun sebelum kode diubah, mengikuti urutan enam fase pada prompt pemilik.

## Fase 0 — Rencana, inventaris, garis dasar

- Dibaca: `README.md`, `index.html`, `js/app.js`, `js/core/router.js`, `js/core/room.js`,
  `js/core/net.js`, `js/core/store.js`, `firestore.rules`, `docs/*-rencana.md`, dan laporan.
- Inventaris elemen interaktif G6–G9 dibuat di `docs/matriks-fungsi.md` dengan kolom
  Hasil/Bukti masih kosong, lalu diisi setelah uji nyata.
- Garis dasar dicatat: 16 runner `tools/test-*.js` (kecuali `test-memo-browser.js` yang
  dikenal menggantung) + `validate-rules`, `validate-words`, `validate-susun-words`,
  `simulate-racks` — semuanya exit 0. JavaScript awal hub = 41 skrip / 3.859.169 byte
  (3,68 MB).

## Fase 1 — Data kata (T1, T2)

1. `tools/build-kata-words.js` baru:valid dari `GH.susunWords.kamus` yang sudah disaring
   kata utuh; jawaban dikurasi dari kamus, target 250/700/250 untuk 4/5/6 huruf.
2. `js/data/words.js` diregenerasi; `js/data/kata-core.js` `runTests()` diperluas untuk
   jumlah, himpunan bagian, kata terlarang, non-pengulangan 365 hari, dan duplikat.
3. `tools/validate-words.js` menjadikan target sebagai syarat lulus; `docs/laporan-kata.md`
   diperbarui beserta 50 sampel jawaban per panjang.
4. `tools/build-susun-words.js`: blokir memakai pencocokan kata utuh; kamus validasi
   lebih longgar daripada kata kunci rak. `js/data/susun-words.js` dibangun ulang;
   `tools/validate-susun-words.js` dan `tools/simulate-racks.js` dijalankan.

## Fase 2 — Pemuat malas (T3)

1. `js/core/loader.js` baru: `GH.loader.load(urlList)` menyisipkan skrip, cache Promise,
   pesan error Indonesia + tombol coba lagi.
2. `index.html` dan `harness-g1g3.html`: skrip data besar dan skrip game 6–9 dipindah
   ke pemuat malas berbasis rute; indikator muat ditampilkan di view tujuan.
3. `js/app.js`: `init()` tidak lagi mengandalkan keberadaan modul yang dimuat malas;
   setelah modul siap, `init()` dipanggil sekali lalu rute dirender ulang.
4. Ukur ulang total JavaScript awal (target ≤ 1,2 MB). Regresi: buka langsung dan
   refresh di `#/quiz`, `#/knowledge`, `#/advmath`, `#/memo`, `#/nusantara`,
   `#/refleks`, `#/kata`, `#/susun`, `#/piksel` tanpa error console; satu sesi tiap
   game 1–5 tetap bisa diselesaikan.

## Fase 3 — Aturan dan kebersihan (T4, T5)

1. `firestore.rules`: batas bawah/atas realistis per mode untuk `validRefleksRecord`,
   `validKataRecord`, `validSusunRecord`; dijelaskan di `docs/firebase-security-rules.md`.
2. Kunci harian diberi awalan (`refleks-`, `kata-`, `susun-`) dengan pembacaan yang
   tetap menerima kunci lama.
3. `tools/test-rules-boundaries.js` baru: data sah diterima, data di luar batas ditolak.
   Emulator Firebase dicek; bila tidak tersedia, dicatat belum terverifikasi.
4. Satukan `?v=` ke satu nomor build; hapus `driver-run.log` dan
   `tools/test-memo-browser-report.json`, daftarkan ke `.gitignore`; perbarui README.

## Fase 4 — Verifikasi fungsi

- Setiap baris matriks diuji nyata: Node untuk logika murni, browser otomatis untuk UI,
  dan dua klien `harness-g1g3.html` untuk roomonline G6–G8.
- `requestAnimationFrame` bila perlu di-shim untuk tab otomatis; baris yang bergantung
  pada waktu nyata tetap ditandai belum terverifikasi.
- Kegagalan diperbaiki pada akar masalahnya, lalu uji diulang; sebelum/sesudah dicatat.

## Fase 5 — Laporan

- `docs/laporan-perbaikan-game-6-9.md`: sebelum/sesudah T1–T5, ukuran JS awal, jumlah
  kata, daftar file, hasil seluruh tes, daftar pemeriksaan manusia.
- `docs/matriks-fungsi.md` lengkap, tanpa baris kosong.

## Asumsi

- Kamus Susun adalah satu-satunya sumber daftar valid Kata; tidak ada dependensi runtime
  Kata ke `susun-words.js` (keduanya dibakar menjadi array statis di `js/data/`).
- Batas skor rules dihitung dari rumul inti yang sudah ada dan diverifikasi dengan
  simulasi, bukan dari angka sewenang-wenang.
- Tidak ada perubahan aturan main G1–G5; hanya pemuat skrip yang boleh berubah.
- Toggle “Bonus Adik” Duel Refleks **tidak dibangun**: README menyatakan sudah dihapus,
  sementara daftar fitur prompt menyebutnya. Ini dicatat sebagai **Perlu keputusan
  pemilik**, bukan keputusan builder.
- Fase lanjutan Piksel (AI, ghost, cuaca, multiplayer, garasi, sprite stacking) tetap di
  luar lingkup.
