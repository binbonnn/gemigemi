# Game Hub

Sembilan game edukasi dan hiburan dalam satu halaman statis:

- **Perkalian 1–10** (10/20/30 soal, timed & 60 detik)
- **Pengetahuan Dasar** (60 detik)
- **Perkalian Lanjutan** (10/20/30 soal)
- **Memo Mayhem** (6 mode, tantangan harian, papan global)
- **Nusantara Sirna** (solo, arena & senapati, papan mingguan)
- **Duel Refleks** (uji, harian, dan duel online dengan kartu taktis)
- **Tebak Kata Angkasa** (latihan, harian, ekspedisi, Balapan Sandi, dan Co-op Bergantian)
- **Susun Kata** (latihan bebas, harian, 30 level, kata panjang, Race Unik, dan Co-op daftar bersama)
- **Piksel Prix** (10 sirkuit panjang 2.400–3.400 px + pemilih sirkuit, arena latihan A1, fisika penuh, keyboard/sentuh, panel F2)

Duel tersedia lewat **room online** (kode 5 karakter) untuk G1–G4, Duel
Refleks, Balapan Sandi, dan Co-op Bergantian. Duel lokal sudah dihapus. Duel
online mewajibkan profil terdaftar; mode solo tetap bisa dimainkan tamu.

## Tampilan

Seluruh hub dan sembilan game memakai overlay glassmorphism dari
`css/glass.css` (dimuat terakhir): permukaan kaca buram, border transparan,
highlight inset, dan latar aurora. Gaya ini tidak mengubah gameplay, state,
atau aturan Firestore. Warna state gameplay sengaja dikecualikan agar tetap
terbaca, dan modal memakai animasi fade-only agar pas di landscape pendek.
Bukti pemasangan gaya ada di
[`docs/bukti-glassmorphism.md`](docs/bukti-glassmorphism.md).

Penyederhanaan UI 2026-12-02 memakai prinsip content-first dan progressive
disclosure: hub dan lobby game hanya menampilkan informasi yang dibutuhkan
untuk mulai bermain, sedangkan aturan detail, statistik teknis, dan setelan
lanjutan dipindah ke `<details>` atau dialog. Badge berulang, indeks/glow
kartu, panel rekor duplikat, kartu aturan duplikat, panel seed harian, toggle
debug G6, dan meter FPS G9 dihapus dari tampilan. Fitur, progres, profil,
papan skor, duel, dan penyimpanan tetap utuh.

Sejak 2026-12-03, state bermain G1–G9 memakai tata letak fit-to-screen
(`css/play-fit.css`, dimuat setelah CSS domain dan sebelum `css/glass.css`):
shell setinggi satu viewport, area bermain mendapat ruang terbesar, dan
kontrol utama tetap terlihat tanpa scroll halaman dari 320×568 sampai
1280×800. Lobby tetap bisa digulir, dan gerbang rotasi G5/G9 tetap berlaku.
Bukti: [`docs/bukti-single-screen.md`](docs/bukti-single-screen.md) — 72/72
kombinasi game × viewport LULUS; mode tamu juga 72/72 di
[`docs/bukti-single-screen-guest.md`](docs/bukti-single-screen-guest.md).

Sejak 2026-12-04, peringatan pemain tamu dibatasi ke lobby saja: banner tamu di
hub dan guest notice di beranda/lobby tiap game. Saat bermain, berganti
ronde/level, atau membuka menu di tengah permainan, guest alert dan tombol
“Buat Profil” di header tidak lagi tampil sehingga fokus bermain tetap bersih.
Sistem profil, penyimpanan progres, papan skor, timer/skor, dan notifikasi
gameplay (feedback jawaban, status, konfirmasi, hasil) tetap utuh. Bukti:
[`docs/bukti-guest-alert.md`](docs/bukti-guest-alert.md) — 19/19 LULUS.

## Penyimpanan

Firestore adalah **satu-satunya** tempat penyimpanan data user. Tidak ada
`localStorage` maupun `sessionStorage` untuk profil, skor, riwayat, atau
preferensi. Pemain tamu hanya menyimpan keadaan di memori tab dan tidak
menulis dokumen apa pun.

Data tersimpan di:

- `players/{uid}` — profil & statistik game
- `user_data/{uid}` — preferensi, riwayat sesi, penanda harian, papan pribadi
- `records_*`, `knowledge_records`, `advmath_records_*`, `refleks_records`,
  `refleks_daily`, `kata_records`, `kata_daily`, `susun_records`,
  `susun_daily` — rekor solo
- `multiply_duel_wins`, `knowledge_duel_wins`, `advmath_duel_wins`,
  `refleks_duel_wins`, `kata_duel_wins`, `susun_duel_wins` — kemenangan duel online
- `duels`, `knowledge_duels`, `advmath_duels`, `memo_duels`, `refleks_duels`,
  `kata_rooms`, `susun_rooms` — room duel online
- `memo_*`, `ns_*` — data Memo Mayhem & Nusantara Sirna

Aturan keamanan ada di [`firestore.rules`](firestore.rules). File tersebut
**sudah dipublish ke Firebase** pada 2026-11-30 setelah sintaks `let` untuk
`rules_version = '2'` diperbaiki. Uji batas lokal 31/31 lulus; Firebase
Emulator masih belum tersedia di lingkungan ini. Audit kegunaan ponsel
2026-11-30, perubahan glassmorphism 2026-12-01, tata letak single-screen
2026-12-03, dan aturan tampil guest alert 2026-12-04 **tidak mengubah aturan**,
jadi tidak ada rules yang perlu di-update secara manual.

## Menjalankan

Aplikasi ini statis. Sajikan folder ini lewat server HTTP statis apa pun, lalu
buka `index.html`. Contoh dengan Node:

```bash
npx serve .
```

Firebase SDK dimuat malas dari CDN saat koneksi dibutuhkan. Konfigurasi proyek
ada di `js/core/firebase-config.js`.

## Verifikasi lokal

```bash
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

Uji browser (membutuhkan server statis di `http://127.0.0.1:4173/` dan Edge;
runner-runner berikut memakai profil sementara dan stub Firestore/Auth, bukan
produksi):

```bash
node tools/test-lazy-routes.js      # direct link + refresh sembilan rute
node tools/test-regresi-g1g5.js     # satu sesi penuh G1–G5
node tools/test-fitur-g6g9.js       # tombol, hub, toggle, viewport, orientasi G6–G9
node tools/test-mobile-usability.js # target sentuh, teks, input, modal, G5, G9, F2
node tools/test-input-stabilitas.js # tidak ada gambar ulang saat mengetik di G7/G8
node tools/test-glassmorphism.js    # computed style kaca di 10 rute + modal 844×390
node tools/test-single-screen.js    # 9 game × 8 viewport, state bermain tanpa scroll
node tools/test-single-screen.js --guest  # sama, dengan identitas tamu
node tools/test-guest-alert.js      # guest alert hanya di hub + lobby, tidak saat bermain
```

`tools/test-fitur-g6g9.js` juga menguji tombol kembali ke hub, toggle dua kali
tanpa pergeseran posisi, 24 kombinasi viewport, dan portrait/landscape Piksel;
bukti lengkapnya ada di `docs/bukti-fitur-g6g9.md`. Runner ini memakan waktu
beberapa menit karena setiap viewport memuat ulang halaman.

`tools/test-guest-alert.js` membuka harness tanpa `registered=1`, memeriksa
banner tamu di hub, guest notice di sembilan lobby, lalu menjalankan alur asli
tiap game sampai state bermain aktif dan memastikan tidak ada guest notice,
banner hub, atau tombol “Buat Profil” header. `tools/test-single-screen.js`
menunggu font, animasi masuk, dan sampler `stableLayout` sebelum mengukur agar
hasil tidak flaky akibat reflow yang belum selesai.

`tools/test-mobile-usability.js` membuka 10 rute pada 320×568, 360×640,
375×667, 390×844, 412×915, 430×932, 667×375, dan 844×390 dengan DPR 2 serta
emulasi sentuh. Runner mengukur 80 kombinasi route×viewport, 1.488 kontrol
terlihat, 0 target di bawah 44×44 CSS px, 0 teks kontrol di bawah 12 px, 0
overflow horizontal, dan 0 input tanpa label. Modal setelan, gerbang ponsel G5,
overlay potret G9, dan pengembalian fokus panel F2 juga lulus. Bukti dan batas
yang tidak diuji ada di [`docs/bukti-mobile-usability.md`](docs/bukti-mobile-usability.md):
sentuh fisik, iOS Safari/Android Chrome, notches/rounded corners nyata, keyboard
virtual, dan alur dua klien masih perlu uji manual.

`tools/test-input-stabilitas.js` membuktikan perbaikan kedip saat mengetik di
G7 dan G8. Runner menempel referensi header, papan, keyboard, entri, dan ubin,
lalu menekan lima huruf serta Backspace (G7) atau memilih tiga ubin serta
Backspace (G8). Identitas simpul tetap sama; G7 juga mencatat 0 mutasi
`childList` pada anak langsung konten. Hasil 11 langkah LULUS, console 0, di
[`docs/bukti-input-stabilitas.md`](docs/bukti-input-stabilitas.md). Keyboard
fisik dan sentuh nyata tetap belum terverifikasi.

`tools/test-glassmorphism.js` memeriksa computed style pada 10 rute dan modal
844×390. Hasilnya: 10/10 rute punya latar gradien, header buram, dan elemen
dengan `backdrop-filter: blur()`; modal memakai animasi `fadeIn`, tetap dalam
layar, bisa digulir, dengan tombol Tutup 46 px; konsol 0 error/warning. Bukti
ada di [`docs/bukti-glassmorphism.md`](docs/bukti-glassmorphism.md). Ini adalah
bukti pemasangan gaya, **bukan** penilaian estetika visual; screenshot lokal
dipakai untuk tinjauan manual dan tidak disimpan di repo.

`tools/test-rules-boundaries.js` menjalankan 31 kasus batas rekor G6–G8 dengan
menerjemahkan subset sintaks Rules; ini **bukan** Firebase Emulator (Java/CLI
tidak tersedia). `tools/test-lazy-routes.js` membuka sembilan rute lewat browser
kepala dan memeriksa console; `tools/measure-initial-js.js` mengukur ukuran skrip
awal. Ketiganya ditulis di [`docs/bukti-uji-node.md`](docs/bukti-uji-node.md)
dan [`docs/bukti-t3-rute.md`](docs/bukti-t3-rute.md). Ringkasan seluruh hasil ada
di [`docs/laporan-perbaikan-game-6-9.md`](docs/laporan-perbaikan-game-6-9.md).

`tools/test-kata-core.js` menjalankan tabel Lampiran L1.3 lewat `GH.kata.runTests()`.
`tools/validate-words.js` memeriksa bentuk, duplikat, dan kata terblokir, lalu
menulis sampel 50 kata per panjang ke [`docs/laporan-kata.md`](docs/laporan-kata.md).

`tools/test-susun-core.js` menjalankan enam baris tabel Lampiran L3.1 plus uji
generator, kombo, dan verifikasi Unik/Bersama. `tools/simulate-racks.js` menguji
1.000 rak terhadap target L3.2. `tools/validate-susun-words.js` menulis
[`docs/laporan-susun-kata.md`](docs/laporan-susun-kata.md) berisi jumlah kata,
hasil simulasi, dan 50 sampel kata per panjang.

`tools/test-piksel-core.js` menjalankan 13 uji fisika A1 (akselerasi 90% ≈1,8 s,
rem ≈0,8 s, rumus tuning L4.2, lengkung belok, redaman selip, dinding, nitro,
dan RNG). Rencana dan asumsinya ada di
[`docs/piksel-prix-rencana.md`](docs/piksel-prix-rencana.md).

`harness-g1g3.html` memakai stub Firestore/Auth di browser (tanpa menulis data
produksi) untuk uji alur terdaftar/tamu. Tambahkan `?registered=1&shared=1`
untuk menguji Balapan Sandi dan Co-op Bergantian dari dua tab.

## Daftar kata

Daftar jawaban dan tebakan ada di `js/data/words.js` untuk kata 4, 5, dan 6
huruf (3.487 / 9.000 / 9.312 kata valid). Runtime mengekspos `GH.words`;
`GH.kataWords` tetap ada sebagai alias. **Daftar ini masih perlu diverifikasi
manusia** untuk ejaan, kelayakan sebagai kata Indonesia, dan pengucapan sebelum
dipakai produksi. Detailnya ada di `docs/laporan-kata.md`.

Kamus Susun Kata ada di `js/data/susun-words.js` (44.138 kata, 408 kata kunci).
**Seluruh daftar ini wajib diverifikasi manusia** untuk ejaan KBBI, kelayakan
kata, dan kata yang tidak pantas. Daftar sampel dan asal datanya ada di
`docs/laporan-susun-kata.md`.

## Perubahan integrasi game baru

- Duel Refleks: `js/game-refleks.js`, `js/data/refleks-core.js`,
  `css/refleks.css`, `js/core/net.js`, koleksi `refleks_*`, kartu/view `refleks`,
  dan entri papan skor/filter/panduan. **Bonus Adik tidak dipakai sama sekali** sesuai keputusan pemilik 2026-12-01; tidak ada tombol, UI, atau aturan untuk fitur itu.
- Tebak Kata Angkasa: `js/game-kata.js`, `js/data/kata-core.js`,
  `js/data/words.js`, `css/kata.css`, token `--g7`, adapter `GH.kataNet`
  (`kata_rooms`), koleksi `kata_*`, kartu/view `kata`, filter “Kata”,
  papan skor, statistik kartu, dan panduan.
- `js/core/store.js`: board `kata:solo`, `kata:daily`, `kata:ekspedisi`,
  `kata:duel`; preferensi dan statistik kata ikut `user_data` tamu/terdaftar.
- `js/core/cloud.js`: payload dan normalisasi rekor `kind: 'kata'`.
- `firestore.rules`: validasi rekor, kemenangan, dan room kata. **Sudah dipublish.**
- Susun Kata: `js/game-susun.js`, `js/data/susun-words.js`,
  `js/data/susun-core.js`, `css/susun.css`, token `--g8`, adapter `GH.susunNet`
  (`susun_rooms`), koleksi `susun_*`, kartu/view `susun`, filter “Susun”,
  papan skor, dan panduan. Tahap A (Latihan Bebas) dan Tahap B (Harian WIB
  sekali per hari, 30 Level dengan Joker mulai level 10, Kata Panjang,
  statistik, dan lencana) sudah aktif; Race Unik dan Co-op Bersama juga sudah
  tersedia dengan profil terdaftar.
- `js/core/store.js`: board `susun:*` dan preferensi/statistik `susun` di
  `user_data` (tetap tanpa `localStorage`).
- `js/core/cloud.js`: payload dan normalisasi rekor `kind: 'susun'`.
- `firestore.rules`: validasi rekor, kemenangan, dan room susun. **Sudah dipublish.**
- `index.html` dan `harness-g1g3.html`: stylesheet, kartu, view, dan script baru;
  versi cache dinaikkan (`?v=48`, `?v=stub-1796051400048`), dengan
  `css/glass.css` sebagai stylesheet terakhir.
- `js/core/loader.js`, `js/core/router.js`, dan `js/app.js`: G2/G3 malas memuat
  bank soal dan G6–G9 lengkap dengan core/data saat rute dibuka. `index.html`
  hanya memuat 28 skrip / 777.519 byte (0,74 MiB) sebelum interaksi; gagal muat
  menampilkan pesan Indonesia dengan tombol `Coba lagi`.
- Penanda harian G6–G8 memakai awalan `refleks-`, `kata-`, dan `susun-`.
  `S.getDaily()` masih menerima kunci lama G6 tanpa awalan. Batas rekor dan
  label mode G6–G8 ada di [`docs/firebase-security-rules.md`](docs/firebase-security-rules.md);
  rules **sudah dipublish**.
- Piksel Prix A1 + 10 sirkuit: `js/data/piksel-config.js`,
  `js/data/piksel-core.js`, `js/data/piksel-tracks.js`, `js/game-piksel.js`,
  `css/piksel.css`, token `--g9`, kartu/view `piksel`, filter “Balapan”, board
  `piksel:*`, dan preferensi F2 di `user_data`. Uji: `node tools/test-piksel-core.js`
  dan `node tools/test-piksel-tracks.js`. Rekor sirkuit ditampilkan pada kartu
  hub dari preferensi profil; papan global `piksel:*` sengaja belum tersedia
  sampai Fase C. Fase A1 **tetap berhenti untuk penilaian rasa kemudi** sebelum
  A2 penuh dikerjakan.
