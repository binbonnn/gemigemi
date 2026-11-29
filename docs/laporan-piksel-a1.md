# Piksel Prix — Laporan A1

Status: **A1 selesai di kode dan lolos uji otomatis + uji browser lokal. Berhenti di sini untuk penilaian rasa kemudi pemilik.** A2 belum dimulai.

## 1. Yang dibangun di A1

Sesuai Lampiran L4.6: arena datar berbentuk cincin (aspal + rumput + dinding), mobil kotak, fisika penuh, keyboard dan sentuh, kamera mengikuti, panel F2, HUD minimum, dan integrasi ke hub. Belum ada sprite stacking, checkpoint/lap, AI, ghost, cuaca, tekstur prosedural, garasi, atau multiplayer.

## 2. Daftar perubahan

### File baru
- `js/data/piksel-config.js` — satu-satunya sumber konstanta L4.1–L4.4, palet L4.3, batas anggaran L4.4, `defaults()`, dan ekspor Node.
- `js/data/piksel-core.js` — fisika/geometri murni: `steerRate`, `tuningMultipliers`, `validateTuning`, `carStats`, `surfaceAt`, `freshCar`, `stepCar`, `collideWall`, `kecepatan`, `refLap`, `mulberry32`, `runTests`.
- `js/game-piksel.js` — rute `piksel`, state, loop tetap 1/60 + interpolasi, input keyboard/sentuh, kamera, render canvas 384×216, HUD, panel F2, dan layar home/drive/result.
- `css/piksel.css` — tema retro, canvas `pixelated`, tombol sentuh, panel F2, kartu hub, `prefers-reduced-motion`.
- `tools/test-piksel-core.js` — runner Node untuk 13 uji inti.
- `docs/piksel-prix-rencana.md` — rencana arsitektur + asumsi (ditulis sebelum kode).
- `docs/laporan-piksel-a1.md` — laporan ini.

### File yang diubah (hanya integrasi; game lain tidak diubah)
- `index.html` — stylesheet/script baru, kartu ke-09, view `#view-piksel`, filter “Balapan”, metadata “Sembilan dunia”, cache `?v=33`.
- `harness-g1g3.html` — sama seperti produksi dengan cache `?v=stub-1796047600000`.
- `js/app.js` — registry `piksel`, stat kartu, board group `piksel:*`, ikon aktivitas, teks “delapan” → “sembilan”, boot `GH.piksel.init()`.
- `js/core/store.js` — board `piksel:trial/grandprix/quick/daily/race`, default preferensi F2, hidrasi cloud, `getPikselPrefs`/`setPikselPrefs`.
- `css/tokens.css` — token `--g9`, `--g9-2`, `--g9-soft`, dan `[data-theme="piksel"]`.
- `css/hub.css` — `--card-accent` untuk `.game-card--piksel`.
- `README.md` — daftar game, uji, catatan integrasi A1.
- `firestore.rules`, `js/core/net.js`, `js/core/cloud.js` — **tidak disentuh**; perlu untuk Fase C.

## 3. Hasil uji

### Otomatis
- `node --check` untuk semua JS baru/terubah: lolos.
- `node tools/test-piksel-core.js`: **13 lulus, 0 gagal, 13 kasus**. Meliputi akselerasi 90% ≈1,8 s, rem ≈0,8 s, tiga contoh tuning L4.2 (3/3/3/3, 6/2/2/2, 1/1/1/1), lengkung belok 1,2/2,6/1,8 rad/s, redaman selip `exp(-9·dt)`, batas rumput 55%/70%, pantulan dinding, nitro +25% dan kuras 35/s, `refLap = panjang/72`, RNG deterministik.
- `node tools/validate-rules.js`: OK (struktur aturan tidak berubah).

### Browser (`harness-g1g3.html#/piksel` dan `index.html#/piksel`)
- Tidak ada console error saat memuat route maupun setelah masuk ke layar mengemudi.
- Tombol sentuh gas otomatis aktif; daftar tombol: kiri, kanan, rem, drift, nitro (gas muncul saat “Gas Manual” aktif).
- Akselerasi teramati: **103 px/s pada ~1,7 s** (target 108 px/s pada 1,8 s), kecepatan tertinggi ~111 px/s.
- Rem menurunkan kecepatan dan melanjutkan ke mundur sesuai aturan (setelah berhenti, laju negatif muncul).
- Belok keyboard mengubah `theta` dan `omega` (≈−1,19 rad/s saat penuh kiri).
- Rumput membatasi kecepatan tepat **66 px/s** = 55% dari 120 px/s (uji integrasi dengan permukaan dipaksa rumput).
- Dinding memantulkan: mobil terdorong ke dalam, kecepatan turun, posisi dibatasi di garis dinding.
- Drift menaikkan `slipDerajat` dan mengisi nitro (~6 unit dalam 0,8 s); HUD nitro menyusut saat Shift ditekan.
- Kamera mengikuti mobil dengan look-ahead (~24 px, terlihat dari selisih kamera–mobil).
- Reset (R) menambah penalti tepat **3 s**; jeda (P) membekukan waktu; `visibilitychange` menjeda saat tab tersembunyi.
- Pointer down/up pada tombol kiri mengubah `input.kiri` `true → false`.
- Auto-turun resolusi: dengan ambang FPS dipaksa 100 (simulasi beban rendah), resolusi berpindah **384×216 → 320×180** setelah 3 s, kanvas dan posisi dunia ikut bergeser.
- Panel F2: 50 field numerik, “Terapkan konstanta” mengubah konfigurasi aktif + tersimpan, ekspor JSON berisi nilai terubah, impor JSON mengganti nilai, “Terapkan tuning” menerima 6/2/2/2 (total 12) dan menghasilkan pengali `puncak 1,06 / grip 0,97 / rem 0,96`, reset mengembalikan bawaan.
- Layar hasil menampilkan jarak, waktu, kecepatan tertinggi, dan jumlah tabrakan; statistik sesi bertambah di preferensi (memori tamu / Firestore untuk profil terdaftar).
- Kartu hub “Piksel Prix” muncul, filter “Balapan” hanya menampilkan kartu itu, dan label stat “Belum ada rekor” (A4 belum menyimpan rekor).

Catatan lingkungan: `requestAnimationFrame` tidak menyala di tab browser otomatis yang tidak benar-benar difokuskan jendela desktopnya. Untuk verifikasi, `requestAnimationFrame` disubstitusi sementara di dalam tab dengan `setTimeout(..., 16)`; kode produksi tetap memakai `requestAnimationFrame` asli. Alur loop dan interpolasi perlu dicek sekali lagi di browser sungguhan.

## 4. Perbaikan yang ditemukan saat verifikasi browser

1. `[data-pk-content]` belum ada → `paint()` gagal menggambar ulang layar. Ditambahkan.
2. `defaults()` memakai kunci `mobil` untuk string pilihan, menimpa peta spesifikasi mobil → `carStats()` error. Dipisah menjadi `mobil` (peta) dan `mobilId`.
3. `defaults()` memakai kunci `tuning` untuk nilai pemain, menimpa aturan batas tuning → pengali menjadi `NaN`. Aturan dipindah ke `aturanTuning`.
4. Gas otomatis menimpa tombol rem → menekan S justru menambah kecepatan. Rem kini lebih prioritas.
5. Slider tuning belum punya tombol penerapan → ditambah “Terapkan tuning”.
6. Penurunan resolusi menggeser kanvas tanpa menggeser dunia → mobil bisa keluar trek. Posisi mobil, `prev`, dan kamera ikut digeser.
7. Tabrakan dihitung per frame saat mobil menempel dinding → angka hasil membengkak. Dihitung per peristiwa.

## 5. Yang wajib diverifikasi manusia

- **Rasa kemudi (paling penting, sesuai L4.6):** apakah akselerasi 1,8 s, rem 0,8 s, lengkung belok, drift/rem tangan, dan kamera terasa menyenangkan di tangan manusia. Ini tidak bisa dinyatakan “pas” oleh builder.
- Apakah gas otomatis (bawaan) terasa lebih nyaman daripada Gas Manual di layar sentuh, dan apakah ukuran tombol cukup untuk jempol.
- FPS 60 fps pada HP kelas menengah serta perilaku auto-turun 320×180 pada perangkat sungguhan.
- Keterbacaan HUD dan warna pada layar 320 px, termasuk bagi pemain buta warna (garis tengah putus-putus sudah disiapkan).
- Konstanta F2 yang dirasa pas harus disalin manual ke `js/data/piksel-config.js` bila ingin menjadi nilai bawaan permanen (preferensi saat ini hanya hidup di memori tab / Firestore profil).
- Verifikasi dua perangkat fisik, aturan Firestore publish, dan kualitas kamus Susun Kata tetap menjadi catatan proyek yang belum selesai.

## 6. Langkah berikutnya

Menunggu penilaian pemilik terhadap rasa kemudi. **A2 (trek spline Sawah Terasering + checkpoint/lap) baru dikerjakan setelah A1 disetujui.**
