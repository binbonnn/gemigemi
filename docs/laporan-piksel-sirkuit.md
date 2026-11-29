# Piksel Prix — laporan 10 sirkuit dan pemilih sirkuit

## Lingkup

Permintaan pemilik: sepuluh sirkuit yang panjang, dan pemain bisa memilih sirkuit
mana yang akan dibalapi. Ini dikerjakan sebagai perluasan sebagian A2 tanpa
menyentuh AI, ghost, cuaca, multiplayer, kualifikasi, atau papan global.

Perubahan yang dibuat putaran ini:

- `js/data/piksel-tracks.js` (baru): 10 sirkuit spline Catmull-Rom tertutup
  plus arena latihan A1, panjang terukur, gerbang checkpoint, `surfaceAt`,
  `collideWall`, `startCar`, `nearest`, dan uji mandiri.
- `js/game-piksel.js`: pemilih sirkuit di beranda, tombol “Latihan A1”, HUD
  nama sirkuit dan lap, hitung 3 lap lewat checkpoint berurutan, rekor per
  sirkuit, dan render trek generik. F2 dipertahankan.
- `js/core/store.js`: default/hidrasi `trackId`, `rekor`, dan statistik
  `balapan`/`jarakBalapan` di preferensi hub (Firestore untuk profil,
  memori untuk tamu). Tidak ada `localStorage`.
- `css/piksel.css`: gaya kartu pemilih sirkuit.
- `index.html`, `harness-g1g3.html`: memuat `piksel-tracks.js` sebelum
  `game-piksel.js`; versi cache naik ke `?v=36` / `?v=stub-1796047600003`.
- `tools/test-piksel-tracks.js` (baru), `README.md`,
  `docs/piksel-prix-rencana.md`, dan laporan ini.

Game lain tidak diubah kecuali integrasi umum lewat `store.js` dan tag script.

## Daftar sirkuit

| # | ID | Nama | Panjang | Checkpoint | Kesulitan |
|---|----|------|--------:|-----------:|----------:|
| 1 | `sawah` | Sawah Terasering | 2400 px | 6 | 1 |
| 2 | `pesisir` | Pesisir Senja | 2550 px | 6 | 1 |
| 3 | `teh` | Ladang Teh | 2600 px | 6 | 2 |
| 4 | `kota` | Kota Lama | 2700 px | 7 | 2 |
| 5 | `pelabuhan` | Pelabuhan Kapal | 2750 px | 7 | 2 |
| 6 | `bromo` | Kaldera Bromo | 2850 px | 7 | 2 |
| 7 | `pasar` | Pasar Malam | 2900 px | 8 | 3 |
| 8 | `hutan` | Hutan Hujan | 3000 px | 8 | 3 |
| 9 | `kopi` | Bukit Kopi | 3150 px | 8 | 3 |
| 10 | `garam` | Gurun Garam | 3400 px | 9 | 4 |

Arena latihan A1 tetap tersedia dan tidak ikut daftar pemilih balapan.

## Verifikasi otomatis

- `node tools/test-piksel-tracks.js`: **12 lulus, 0 gagal, 12 kasus.**
- `node tools/test-piksel-core.js`: **13 lulus, 0 gagal, 13 kasus.**
- `node tools/validate-rules.js`: OK (1137 baris, 43 fungsi, 141 allow).
- `node --check` untuk `game-piksel.js`, `piksel-tracks.js`, dan `store.js`: lolos.

Dua cacat ditemukan dan diperbaiki selama integrasi:

1. Penulisan `s` sample menimpa `samples[0].s` dengan panjang penuh, sehingga
   mobil di garis start terbaca sebagai sudah berada di akhir lintasan dan
   checkpoint langsung terlewat. Sekarang `s[0] = 0` dan sample terakhir
   berada tepat sebelum garis start; uji regresi ditambahkan.
2. Tombol “Mulai balapan” memakai trek sesi sebelumnya, bukan pilihan baru di
   kartu. Sekarang tombol beranda selalu memakai `trackId` dari preferensi;
   tombol “Ulangi sirkuit” di layar hasil memakai trek yang baru saja selesai.

## Verifikasi browser

Di `harness-g1g3.html#/piksel` dan `index.html#/piksel`:

- Sepuluh kartu tampil dengan nama, panjang, jumlah checkpoint, kesulitan,
  dan status rekor.
- Pilih kartu → klik “Mulai balapan” → `trackId`, nama HUD, panjang, dan
  checkpoint sesuai kartu untuk kesepuluh sirkuit.
- Uji tiga lap penuh dengan menelusuri gerbang berurutan: lap naik 1→2→3,
  balapan selesai, rekor tersimpan, dan kartu menampilkan “Rekor …”.
- “Latihan A1” tetap masuk arena lama, tidak menampilkan HUD lap, tidak
  mengubah sirkuit yang dipilih, dan menambah `stats.sesiA1`.
- Panel F2 terbuka lewat tombol maupun event `keydown` F2; empat slider,
  50 field konstanta, ekspor/impor, dan terapan tuning 6/2/2/2 berfungsi.
- Tidak ada pesan error konsol.

Catatan alat: `browser.press('F2')` tidak diteruskan ke halaman oleh harness
browser, jadi verifikasi F2 keyboard memakai `KeyboardEvent` langsung di tab.
`requestAnimationFrame` juga di-shim ke `setTimeout` di tab saat pengujian
karena jendela desktop tidak fokus; kode produksi tetap memakai rAF asli.

## Yang masih perlu diverifikasi manusia

1. **Rasa kemudi A1** belum dinilai pemilik. Ini tetap menjadi gerbang sebelum
   A2 penuh dikerjakan. Coba akselerasi, rem, belok, drift, nitro, dan tabrakan
   dinding; setel lewat F2 bila perlu, lalu catat angka akhirnya.
2. Rasa mengemudi di sirkuit panjang: apakah tikungan, checkpoint, dan
   panjang 2400–3400 px terasa menyenangkan di keyboard dan layar sentuh.
3. Keterbacaan HUD dan kartu sirkuit pada layar 320 px serta performa 60 fps
   di HP menengah belum diukur.

Fase B dan Fase C, termasuk AI/ghost, cuaca, multiplayer online, dan papan
global Piksel Prix, sengaja belum dikerjakan.
