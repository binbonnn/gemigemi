# AGENTS.md

## 1. Ringkasan proyek

Situs statis gemigemi berisi sembilan game: G1–G3 kuis, G4 Memo Mayhem, G5 Nusantara Sirna, G6 Duel Refleks, G7 Tebak Kata Angkasa, G8 Susun Kata, G9 Piksel Prix.
Tumpukannya HTML, CSS, JavaScript klasik ber-IIFE dengan namespace `window.GH`, Firebase SDK compat dari CDN, dan Firestore sebagai satu-satunya penyimpanan user.
Tidak ada `package.json`, build step, ES modules, atau dependensi npm baru. Server lokal: `node tools/serve-static.js [port]`.
Nama repo sudah `gemigemi`, tetapi `index.html`, `README.md`, dan komentar kode masih memakai "Game Hub"; penamaan belum diganti.

## 2. Perintah

Jalankan semua perintah dari akar repo. Server lokal di terminal terpisah; nilai bawaan port adalah `8123` (`tools/serve-static.js:8`).

```powershell
node tools/serve-static.js 4173
```

Uji Node (exit 0 saat verifikasi terakhir):

```powershell
node tools/validate-rules.js
node tools/test-rules-boundaries.js
node tools/validate-words.js
node tools/validate-susun-words.js
node tools/simulate-racks.js
node tools/test-kata-core.js
node tools/test-refleks-core.js
node tools/test-susun-core.js
node tools/test-piksel-core.js
node tools/test-piksel-tracks.js
node tools/measure-initial-js.js
node tools/test-memo-core.js
node tools/test-memo-cloud-stub.js
node tools/test-ns-core.js
node tools/test-ns-boss.js
node tools/test-ns-cloud-stub.js
node tools/test-ns-data.js
node tools/test-ns-fx.js
node tools/test-ns-id.js
node tools/test-ns-match.js
node tools/test-ns-schema.js
node tools/test-ns-upgrade.js
```

Uji browser (butuh server di `http://127.0.0.1:4173/` dan Edge/Chrome):

```powershell
node tools/test-lazy-routes.js
node tools/test-regresi-g1g5.js
node tools/test-fitur-g6g9.js
node tools/test-mobile-usability.js
node tools/test-memo-browser.js
```

Ketika dijalankan pada 2026-11-30: empat runner pertama lulus; `test-memo-browser.js` tidak selesai dalam 90 detik dan dihentikan (bagian 10). Kelima skrip menulis jalur Edge secara keras ke `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`, jadi belum lintas platform. `test-mobile-usability.js` memeriksa enam viewport potret dan dua landscape dengan DPR 2 serta emulasi sentuh; buktinya di `docs/bukti-mobile-usability.md`. Runner keenam `tools/test-input-stabilitas.js` membuktikan ketikan G7/G8 tidak mengganti simpul utama; buktinya di `docs/bukti-input-stabilitas.md`.

Hasil `node tools/measure-initial-js.js`: 28 skrip awal, 777.519 byte (0,74 MiB), batas 1.258.291 byte.

## 3. Peta repo

| Jalur | Fungsi |
|---|---|
| `index.html` | Kartu, view, filter, stylesheet, skrip awal, `?v=44` |
| `harness-g1g3.html` | Stub Firestore/Auth untuk uji browser, `?v=stub-1796051400000` |
| `js/app.js` | `ROUTE_SCRIPTS`, `MODULE_FOR_ROUTE`, `GAMES`, `ACTIVITY_ICONS`, hub, dialog global |
| `js/core/` | `util`, `store`, `router`, `loader`, `cloud`, `identity`, `room`, `net`, UI |
| `js/data/` | Logika murni `*-core.js` dan data besar; aman diuji dari Node |
| `js/data/ns-*.js` | Rangkaian Nusantara Sirna (`core`, `battle`, `match`, `view`, dll.) |
| `js/game-*.js` | UI game dan pendaftaran rute `R.register` |
| `css/` | `tokens.css`, `base.css`, `components.css`, `hub.css`, dan CSS per game |
| `tools/` | Server statis, validator, generator, dan runner uji |
| `docs/` | Laporan, matriks status, dan bukti; mengikuti kode, bukan menggantikannya |
| `firestore.rules` | Aturan Firestore; sudah dipublish ke Firebase (2026-11-30) |
| `README.md` | Ringkasan proyek dan daftar verifikasi lokal |

## 4. Aturan keras

1. Firestore adalah satu-satunya penyimpanan data user. Jangan memakai `localStorage` atau `sessionStorage`; tamu hanya menyimpan keadaan di memori tab dan tidak menulis dokumen permanen.
2. Jangan menambah ES modules, build step, library, atau dependensi npm. Pakai `<script>` klasik dan IIFE `window.GH`.
3. Jangan publish `firestore.rules` tanpa perintah eksplisit pemilik. Koleksi baru wajib punya aturan eksplisit dan uji batas; `match /{document=**}` di akhir menolak sisanya.
4. Escape teks dari pengguna dengan `U.esc` sebelum masuk ke HTML. Jangan memakai `eval`.
5. Semua teks UI berbahasa Indonesia.
6. Jangan mengubah gameplay G1–G5 kecuali diminta; yang boleh berubah adalah loader. Uji regresi G1–G5 wajib lulus.
7. Jangan melemahkan atau menghapus tes agar lulus. Perbaiki kode, atau laporkan kegagalan apa adanya.
8. Jangan mengedit tangan berkas hasil generator (`js/data/words.js`, `js/data/susun-words.js`, dan sejenisnya). Ubah generator lalu jalankan validator.
9. Naikkan `?v=` dan `window.GH_LOAD_VERSION` di `index.html`, `?v=stub-…` dan `window.GH_LOAD_VERSION` di `harness-g1g3.html`, serta fallback di `js/core/loader.js` bersamaan saat aset yang di-cache berubah.
10. Jangan membangun item yang masih menunggu keputusan pemilik (bagian 9).

## 5. Menambah atau mengubah game

1. Tambah kartu di `index.html`: `<button class="game-card ..." data-game="id" data-category="...">`, view `data-view="id"`, stylesheet `css/<id>.css?v=44`, dan filter kategori bila perlu. Pastikan jumlah kartu tetap sembilan.
2. Buat `css/<id>.css` memakai token dari `css/tokens.css`.
3. Pisahkan logika murni di `js/data/<id>-core.js` (tanpa DOM/jaringan, bisa diuji Node) dari UI di `js/game-<id>.js`.
4. Daftarkan skrip di `ROUTE_SCRIPTS` dan `MODULE_FOR_ROUTE` (`js/app.js:17-25`). G1, G4, G5 tetap eager.
5. Tambah entri `GAMES` (`js/app.js:28`), ikon di `ACTIVITY_ICONS` (`js/app.js:139`), dan pastikan stat beranda memakai `/ 9` (`js/app.js:119`).
6. Daftarkan rute dengan `R.register('id', {...})` di `js/game-<id>.js` (contoh `js/game-kata.js:1538`, `js/game-piksel.js:903`); `hub` ada di `js/app.js:942`.
7. Tambah board di `BOARDS` (`js/core/store.js:72`), awalan harian di `DAILY_PREFIXES` (`js/core/store.js:509`) bila ada mode harian, serta preferensi di state.
8. Bila ada duel online, buat adaptor di `js/core/net.js` memakai `makeAdapter` (`js/core/net.js:16`) dan eksport `GH.<id>Net` (`js/core/net.js:287-289`). `js/core/room.js:96` menolak tamu.
9. Tambah koleksi dan validasi di `firestore.rules`; jangan melemahkan aturan yang ada. Dokumentasikan di `docs/firebase-security-rules.md`.
10. Tambah runner di `tools/test-<id>-*.js`, lalu daftarkan di README bagian "Verifikasi lokal" dan `docs/bukti-uji-node.md`.
11. Perbarui `docs/matriks-fungsi.md` dengan status dan bukti; tandai "Belum terverifikasi (dengan alasan dan langkah uji manual)" bila perlu.
12. Perbarui README bila daftar game, penyimpanan, atau versi cache berubah.
13. Jalankan ulang uji Node, regresi G1–G5, lazy routes, dan fitur G6–G9 sebelum menyatakan selesai.
14. Pastikan `node tools/measure-initial-js.js` tetap di bawah 1.258.291 byte.

## 6. Pengujian dan bukti

- Jalankan perintah di bagian 2 dari akar repo. Nyatakan "lulus" hanya bila exit code 0 dan ringkasan menunjukkan 0 gagal.
- Uji browser memakai `harness-g1g3.html?registered=1&shared=1`, profil sementara, dan stub Firestore/Auth; jangan mengarahkan ke data produksi.
- `tools/test-mobile-usability.js` mengukur target sentuh, teks kontrol, overflow, label/input, modal, gerbang G5, overlay G9, dan fokus panel F2 pada 8 viewport; buktinya `docs/bukti-mobile-usability.md`. Hasil otomatis tidak menggantikan uji sentuh fisik, keyboard virtual, atau perangkat ber-notch.
- `tools/test-rules-boundaries.js` menerjemahkan subset sintaks Rules ke JavaScript; ini bukan Firebase Emulator.
- Runner browser menimpa `docs/bukti-*.md` dengan timestamp. Periksa `git status --short`; kembalikan berkas bila perubahan hanya berupa cap waktu.
- Setiap perubahan perilaku wajib memperbarui dokumen terkait: README, `docs/matriks-fungsi.md`, dan laporan yang bersangkutan di `docs/`.
- Jangan mengklaim alur dua klien, waktu nyata, atau input fisik/sentuh sebagai terverifikasi otomatis; lihat bagian 8 `docs/matriks-fungsi.md`.
- Sebelum selesai, jalankan `git status --short` dan pastikan hanya berkas yang disengaja berubah.

## 7. Gaya kode

- Bungkus setiap file dengan `(function () { 'use strict'; var GH = window.GH = window.GH || {}; ... })();`.
- Pakai `var` dan function expression, bukan `let`/`const`/`class` atau arrow function.
- Inden dua spasi di `js/core/` dan `js/game-*.js`; beberapa `js/data/*-core.js` memakai empat spasi — ikuti berkas yang disunting.
- Ekspor API lewat `GH.<modul>`; jangan menambah variabel global lain.
- Komentar dan pesan kesalahan berbahasa Indonesia.
- Pisahkan logika murni dari UI; `js/data/*-core.js` tidak boleh bergantung pada DOM atau jaringan.
- Jangan menambah `console.log` di jalur produksi.

## 8. Aksesibilitas dan performa

- `index.html:2` memakai `lang="id"`; `index.html:25` memakai skip-link. Pertahankan keduanya.
- Status penting memakai `aria-live="polite"` (`index.html:66`, `index.html:469`).
- `:focus-visible` ada di `css/base.css:33`; `prefers-reduced-motion` ada di `css/base.css:293` dan CSS game. Jangan hapus.
- Dukung keyboard (`keydown`) dan sentuh/pointer (`touchstart`, `pointerdown`) mengikuti pola game yang ada.
- Data besar (`knowledge.js`, `advmath.js`, `words.js`, `susun-words.js`) dimuat malas lewat `GH.loader.load`; jangan memindahkannya ke skrip awal.
- Anggaran muat awal: 1,2 MB desimal = 1.258.291 byte. Hasil terakhir 777.519 byte.
- `?v=44` di `index.html`, `GH_LOAD_VERSION = '44'` di `js/core/loader.js`, dan `?v=stub-1796051400000` di `harness-g1g3.html` naik bersamaan.

## 9. Batasan dan keputusan menunggu pemilik

- Bonus Adik Duel Refleks: tidak ada tombol/kode; README lama menyatakan dihapus, daftar temuan menyebut aktif/mati. Tidak dibangun tanpa keputusan.
- Pemindai Kata di Ekspedisi G7: saat ini hanya toast; menampilkan kandidat kata mengubah aturan Ekspedisi.
- Jeda solo Susun Kata: menambah jeda mengubah batas waktu 90/120 detik.
- Fase lanjut Piksel (sprite stacking, ghost, slipstream, garasi, AI, cuaca, multiplayer): tidak dibangun; Fase A1 menunggu penilaian rasa kemudi.
- "Laporkan kata" di G7 dan toggle reduced-motion di G7 berstatus **Belum ada** di `docs/matriks-fungsi.md`, bukan menunggu keputusan. Jangan ditambah tanpa permintaan.
- Alur dua klien, waktu nyata, input fisik/sentuh, dan kualitas ejaan kata berstatus **Belum terverifikasi**; langkah manual ada di `docs/matriks-fungsi.md` bagian 8.

## 10. Masalah yang diketahui

- Penamaan belum diganti: repo `gemigemi`, tetapi `index.html:7-8`, `README.md:1`, dan komentar kode masih memakai "Game Hub".
- `firestore.rules` sekarang 1.168 baris dan sudah ter-commit di `89903a6`; tidak diubah oleh audit ponsel ini.
- Runner batas rules lulus 31/31 pada aturan yang sekarang ada di HEAD; pesan lama "Fungsi aturan tidak ditemukan: validRefleksMode" tidak muncul lagi.
- Node yang dipakai saat verifikasi adalah v24.21.0 (`node --version`), bukan v22 seperti catatan audit lama.
- `console.log` masih ada di dalam `runTests()` pada `js/data/kata-core.js`, `piksel-core.js`, `piksel-tracks.js`, `refleks-core.js`, dan `susun-core.js`; di luar fungsi uji tidak ditemukan.
- `node tools/test-memo-browser.js` tidak menghasilkan output dan tidak selesai dalam 90 detik meskipun server 4173 aktif; proses dihentikan manual.
- Jalur Edge ditulis keras di runner browser; belum diverifikasi di Chrome atau sistem non-Windows.
- Firebase Emulator tidak tersedia di lingkungan ini (`java` absence, `npm`/`npx` diblokir), sehingga uji aturan hanya memakai penerjemah lokal.
- README tidak mencantumkan `tools/test-memo-browser.js`; runner tetap didokumentasikan di atas dengan statusnya apa adanya.
- Audit G6–G9 2026-11-30: versi cache naik ke `?v=41` / `GH_LOAD_VERSION = '41'` / `stub-1796047600006`. Tombol `data-game-back` G7–G9 kini memakai `UI.gameHeader()` dan `R.go('hub')`; toggle G7/G8/G9 diperbarui in-place; G6 memasang ulang listener setelah keluar room; target T2 dibatasi dengan `clamp()`.
- Layout G7 keyboard dibungkus dengan tombol minimal 44 px, rak G8 memakai grid fleksibel dan kontrol sticky, G9 memakai `dvh`, kontrol wrap, kanvas 100% dalam stage, serta overlay landscape `[data-pk-rotate]` mengikuti pola G5. Safe-area kiri/kanan ditambahkan ke `.game-wrap` dan backdrop modal.
- Bukti audit: `docs/bukti-fitur-g6g9.md` (60 tombol, 4 alur, 4 navigasi hub, 4 toggle, 24 viewport, 2 orientasi; 0 error/warning), 22/22 runner Node exit 0, 3 runner browser lulus. `firestore.rules` tidak diubah, jadi tidak perlu pembaruan aturan manual.
- Dokumen yang ikut diperbarui pada audit ini: `docs/matriks-fungsi.md` (ringkasan 88 entri unik §1–§5), `docs/laporan-perbaikan-game-6-9.md`, `docs/bukti-uji-node.md`, dan tiga bukti browser. Angka contoh di matriks mengikuti bukti browser terakhir (`138 ms`, `AAN +3`).
- `node tools/test-fitur-g6g9.js` sekarang memuat ulang halaman untuk 24 viewport dan dapat memakan waktu lebih dari 5 menit; jangan dihentikan sebelum ringkasan muncul.
- Audit kegunaan ponsel 2026-11-30: versi cache naik ke `?v=43` / `GH_LOAD_VERSION = '43'` / `stub-1796051000000`. Perbaikan mencakup header beranda ringkas di ≤430 px, target sentuh minimal 44 px, teks kontrol ≥12 px, `touch-action: manipulation`, atribut keyboard virtual pada input, modal yang bisa digulir, gerbang G5 untuk ponsel, overlay potret G9, dan pengembalian fokus panel F2.
- Bukti audit ponsel: `docs/bukti-mobile-usability.md` — 80 route×viewport, 1.488 kontrol terlihat, 0 target <44 px, 0 teks <12 px, 0 overflow horizontal, 0 input tanpa label; modal, gerbang G5, overlay G9, dan fokus F2 lulus. `tools/test-mobile-usability.js` ditambahkan ke README dan matriks sebagai B8.
- Sentuh fisik, iOS Safari/Android Chrome, notches/rounded corners nyata, keyboard virtual, dan alur dua klien tetap **belum terverifikasi**; bukti CDP hanya memakai Edge headless dengan emulasi sentuh.
- `firestore.rules` tidak berubah pada audit ponsel ini; tidak ada aturan Firestore yang perlu di-update manual.
- Perbaikan kedip input G7/G8 2026-11-30: `typeLetter()`/`backspace()` di `js/game-kata.js` dan `tambahHuruf()`/`hapus()`/pemilihan joker di `js/game-susun.js` kini memanggil pembaruan bertarget (`refreshTyping()` / `refreshEntry()`), bukan `renderPlay()` yang mengganti seluruh `innerHTML`. Versi cache naik ke `?v=44` / `GH_LOAD_VERSION = '44'` / `stub-1796051400000`. Bukti: `docs/bukti-input-stabilitas.md` — 11 langkah LULUS, 0 simpul utama berganti, 0 mutasi `childList` langsung di G7, console 0. Aturan Firestore tidak berubah; tidak ada rules yang perlu di-update manual.
