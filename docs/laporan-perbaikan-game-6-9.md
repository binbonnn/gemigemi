# Laporan perbaikan dan verifikasi Game 6–9

Dibuat setelah enam fase pengerjaan selesai, mengikuti `prompt-perbaikan-game-6-9.md`.
Verifikasi awal: 2026-11-29. Pembaruan audit UI/responsivitas G6–G9: 2026-11-30. Pembaruan audit kegunaan ponsel (hub dan G1–G9): 2026-11-30. Pembaruan perbaikan kedip input G7/G8: 2026-11-30. Semua angka di bawah berasal dari keluaran perintah yang benar-benar dijalankan; berkas buktinya ditautkan di setiap bagian.

**Ringkasan status:** temuan T1–T5 selesai; audit lanjutan 2026-11-30 menambah perbaikan navigasi hub, toggle tanpa gambar ulang, tata letak responsif, dan orientasi Piksel; audit ponsel menambah target sentuh ≥44 px, teks kontrol ≥12 px, atribut keyboard virtual, modal yang bisa digulir, gerbang G5, dan fokus panel F2; perbaikan kedip mengganti `renderPlay()` dengan pembaruan bertarget pada input G7/G8; 22/22 runner Node exit 0; lima runner browser selesai dengan 0 error dan 0 warning console. `firestore.rules` **tidak diubah** oleh ketiga audit dan sudah dipublish sebelumnya. Fitur yang tidak bisa dibuktikan otomatis ditandai **belum terverifikasi** dengan langkah manual di [`docs/matriks-fungsi.md`](matriks-fungsi.md).

> Pembaruan 2026-11-30: `firestore.rules` sudah dipublish ke Firebase tanpa error setelah `var` diganti `let` (`rules_version = '2'`). Audit UI G6–G9 tidak menyentuh rules, jadi **tidak ada aturan Firestore yang perlu di-update secara manual**. Pernyataan "belum dipublish" di bagian bawah mencatat kondisi saat laporan awal dibuat.

---

## 1. Ringkasan temuan T1–T5 (sebelum → sesudah)

| Temuan | Sebelum | Sesudah | Angka kunci |
|---|---|---|---|
| **T1** Kamus Tebak Kata hampir kosong | Jawaban 82 / 136 / 77 kata (4/5/6 huruf); tebakan valid 94 / 172 / 88; Misi Harian 5 huruf mengulang tiap 136 hari; jawaban berisi kata tugas dan `mouse` | `tools/build-kata-words.js` menghasilkan ulang `js/data/words.js` dari `GH.susunWords.kamus`; jawaban dikurasi, kata tugas/kasar/nama diri dibuang; target jumlah jadi syarat lulus `validate-words.js`; `kata-core.js` menguji 7 syarat baru | Jawaban **250 / 700 / 250**; valid **3.487 / 9.000 / 9.312**; 43/43 uji `test-kata-core.js` lulus; 365 hari berturut-turut tanpa pengulangan |
| **T2** Filter blokir Susun membuang kata sah | `w.indexOf(BLOCK[i]) >= 0` mencocokkan substring; `tai` menggugurkan `pantai`, `lantai`, `rantai`; 5 dari 123 kata umum hilang | Pencocokan **kata utuh**; dua daftar blokir terpisah (`blokir.valid` untuk validasi pemain, `blokir.kunci` untuk kata kunci rak); `js/data/susun-words.js` dibangun ulang | **43.966 → 44.138 kata (+172)**; **408** kata kunci 6–8 huruf; median rak 87 kata / skor 780 (target 35–90 dan 600–1.800); 30 contoh di [`docs/laporan-susun-kata.md`](laporan-susun-kata.md) |
| **T3** Beban JavaScript awal 3,68 MB | 41 skrip dimuat sekaligus, **3.859.169 byte** | Pemuat malas `GH.loader.load(urlList)` + `R.setPrepare`; bank G2/G3, core/data, dan seluruh G6–G9 dimuat saat rute dibuka; G1/G4/G5 tetap eager sesuai keputusan; versi cache disatukan | **28 skrip / 777.519 byte (0,74 MiB)** — 79,9% lebih kecil, jauh di bawah batas 1.258.291 byte; 15 pemeriksaan rute lulus, 0 error/warning |
| **T4** Rekor mudah dipalsukan, kunci harian tidak seragam | Validator rekor G6–G8 longgar; Refleks memakai kunci tanggal polos | `validRefleksRecord`, `validKataRecord`, `validSusunRecord` + helper mode di `firestore.rules`; payload `js/core/cloud.js` diselaraskan; kunci `refleks-`, `kata-`, `susun-`; `S.getDaily` menerima kunci lama Refleks | Rules **1.168 baris, 46 fungsi, 41 `match`, 141 `allow`**; **31/31** kasus batas lulus; emulator **belum terverifikasi** |
| **T5** Kebersihan proyek | Versi cache campur 33/36/37; `driver-run.log` dan `tools/test-memo-browser-report.json` masih ada; README usang | Versi disatukan, loader memakai `window.GH_LOAD_VERSION`; dua berkas dihapus dan dikecualikan (`*.log`, pola report); README diperbarui. Audit ponsel 2026-11-30 menaikkan versi bersama ke `?v=43`, lalu perbaikan kedip input ke `?v=44`, `GH_LOAD_VERSION = '44'`, dan `?v=stub-1796051400000` | `Test-Path` kedua berkas = `False`; semua skrip/stylesheet memakai satu angka build per halaman |

### T1 — rincian

- Berkas baru: `tools/build-kata-words.js`; dihasilkan: `js/data/words.js`; penguat uji: `js/data/kata-core.js`, `tools/validate-words.js`.
- `js/data/words.js` tetap berformat `{jawaban:{4,5,6}, valid:{4,5,6}}`, semua huruf kecil, **tanpa dependensi runtime** ke `susun-words.js`. Runtime mengekspos `GH.words`; `GH.kataWords` dipertahankan sebagai alias.
- Daftar valid adalah seluruh kata 4/5/6 huruf dari kamus Susun setelah penyaringan blokir kata utuh. Semua jawaban ⊆ valid.
- Penyaringan jawaban: kata tugas/ganti, kata seru, singkatan, serapan asing belum baku, nama diri, dan kata kasar dibuang. `mouse` dan `kepada` tidak lagi masuk jawaban.
- Tujuh uji T1 di `runTests()`: jumlah minimal, asal dari kamus, subset valid, tanpa kata tugas, tanpa kata kasar/`mouse`, tanpa duplikat, dan `pickDailyWord` 5 huruf tidak mengulang dalam 365 hari.
- Bukti sampel 50 kata per panjang: [`docs/laporan-kata.md`](laporan-kata.md). Kualitas ejaan/makna tetap butuh pemeriksaan manusia — lihat §5.

### T2 — rincian

- `tools/build-susun-words.js` kini memakai pemeriksaan kata utuh dan dua daftar blokir. `anjing` dan `bodoh` **boleh diketik pemain** tetapi **tidak dipakai sebagai kata kunci rak**; makian sebenarnya tetap diblokir total.
- `pantai`, `lantai`, `rantai`, `bodoh`, `anjing` kembali ada di kamus validasi; tidak ada kata kunci rak yang mengandung entri blokir.
- `tools/validate-susun-words.js` menghasilkan laporan dengan 30 contoh kata yang kembali masuk; `tools/simulate-racks.js` tetap berada di dalam target L3.2.
- Konstanta nilai huruf dan pengali panjang **tidak diubah**; penyesuaian distribusi kata kunci memakai bobot 0,7 pada skor maksimum rak.

### T3 — rincian

- `js/core/loader.js` baru: menyisipkan `<script>`, mengembalikan `Promise<boolean>`, cache URL, serta pesan kegagalan berbahasa Indonesia dengan tombol **`Coba lagi`**.
- `R.setPrepare` dipakai supaya `R.start()` tidak jatuh ke hub sebelum skrip rute siap. `followPrepared(target, true)` memanggil `rollbackCurrent` saat navigasi dibatalkan.
- Masalah runtime yang ditemukan dan diperbaiki: `GH.words` tidak terekspos (diperbaiki di generator T1), serta prepare yang membatalkan navigasi.
- Indikator muat tidak kosong; direct link dan refresh di sembilan rute tanpa error console.
- Bukti: [`docs/bukti-t3-rute.md`](bukti-t3-rute.md); regresi G1–G5: [`docs/bukti-regresi-g1g5.md`](bukti-regresi-g1g5.md).

### T4 — rincian

Batas yang ditambahkan (semua diterapkan dengan mempertimbangkan mode yang benar-benar menulis rekor):

| Game | Mode | Batas utama |
|---|---|---|
| Refleks | `uji-T1..T4` | `avg >= 100 ms` bila ada percobaan benar; `correct` 3–5; `score <= 9000` |
| Refleks | maraton | `correct <= 100`; `score <= 300000` |
| Refleks | harian | `correct = 7`; `score <= 31500` |
| Refleks | semua | `consistency` 0–10000 |
| Kata | latihan/solo | `score <= 200`; `percobaan` 0–7; `panjang` 0–6 |
| Kata | Ekspedisi | `score <= 2000`; `sektor` 0–5; `panjang` 0–6 |
| Susun | semua | `kata` 0–500; `bintang` 0–3; solo `score <= 5000`; Race/Co-op `score <= 10000` |

Dasar angka: 2.000 rak simulasi memberi maksimum 2.526 poin dan 311 kata, sehingga batas 5.000/10.000 tidak memblokir permainan sah.
`S.markDaily` kini memakai awalan per game; `S.getDaily` masih menerima kunci lama Refleks tanpa awalan.
Skenario emulator dan penjelasan tiap batas ada di [`docs/firebase-security-rules.md`](firebase-security-rules.md) §2.6 dan §5.

### T5 — rincian

`driver-run.log` dan `tools/test-memo-browser-report.json` sudah dihapus; `.gitignore` memuat `*.log` dan pola report tersebut. `README.md` kini mencantumkan daftar game, daftar lengkap runner Node dan tiga runner browser, penyimpanan Firestore-only, loader malas, dan status rules yang sudah dipublish.

---

## 2. Temuan fungsi G6–G9 yang diperbaiki saat verifikasi

| Game | Sebelum | Sesudah | Bukti |
|---|---|---|---|
| Refleks | Toggle buta warna/getar tidak memiliki `aria-pressed` awal dan handler memanggil `renderHome()`, menggugurkan sesi/duel yang sedang berjalan | Header memuat `aria-pressed` sejak awal; handler hanya mengubah `aria-pressed` dan kelas, tanpa menggambar ulang layar | [`docs/matriks-fungsi.md`](matriks-fungsi.md) G6; B1 #1, #2, #11, #12 dan tabel toggle |
| Refleks | Kalibrasi ketukan ke-8 hanya toast, `guard` tetap aktif | Layar "Kalibrasi selesai · Offset … ms" + `setGuard(false)` + ulang/kembali | B1 #3, #14 |
| Refleks | Kotak T4 tidak bisa difokus via keyboard | `tabindex=0` dan handler Enter/Spasi pada kotak | Matriks G6 (baris T4); uji manual masih tertunda |
| Refleks | Keluar room/rematch menghentikan sesi, tetapi listener tidak dipasang ulang dan room bisa auto-rejoin | `stopSession()` diikuti `bindHost()` dan `renderDuelHome({ skipAutoJoin: true })` | Matriks G6 (baris hasil duel); siklus dua klien tetap belum terverifikasi |
| Refleks | Target/decoy T2 bisa keluar dari area pada lebar kecil | Posisi dibatasi `clamp(pad, pct, calc(100% - pad))` mengikuti diameter target | `js/game-refleks.js` `posT2()`; B1 24 viewport |
| Kata | Guard tidak memblokir Ctrl/Cmd/Alt; Enter di `#kaKode`/`#kaUsul` tidak ditangani; kalah di harian tidak menandai hari | Guard memblokir modifier; Enter ditangani; `S.markDaily` dipanggil baik menang maupun kalah (streak tetap hanya hari menang) | Matriks G7; B1 #1 |
| Kata | Pengirim bisa mengirim lebih dari 2 usul per giliran | Dibatasi 2 usul per giliran | Matriks G7 (baris Co-op) |
| Kata | Tombol `← Beranda game` hanya kembali ke beranda game dan menyisakan `?code=` di URL | `UI.gameHeader()` memakai `data-game-back → R.go('hub')`; URL dibersihkan saat ke beranda game | B1 tabel "Tombol kembali ke hub" — LULUS |
| Kata | Chip Mode Sulit, buta warna, keyboard, dan Diam menggambar ulang seluruh beranda | `setChip()` memperbarui teks/`aria-pressed`/kelas in-place | B1 #8, #10, #11 dan tabel toggle — posisi stabil |
| Kata | Sepuluh tombol keyboard dipaksa satu baris sehingga mengecil ≈26 px di lebar 320 px | `.ka-keyrow` membungkus dengan tombol minimal 44 px | `css/kata.css`; B1 24 viewport — 0 overflow |
| Susun | Drop ubin diterima walau dilepas di luar entry; `dragend` tidak membersihkan state | Drop hanya di dalam entry; `dragend` membersihkan state | Matriks G8 (baris seret) |
| Susun | Statistik tidak memuat `susun:race`; `racePlayed`/`coopPlayed` tidak dihitung; placeholder kode 8 huruf; Joker Race tidak mereset `ready`; Enter di `#suKode` tidak ditangani; hasil Race tanpa "Usul kata" | Semua diperbaiki; placeholder 5 huruf; Joker mereset kesiapan kedua kursi | B1 #7; matriks G8 |
| Susun | Tombol `← Beranda` hanya menuju beranda game | `UI.gameHeader()` + `data-game-back → R.go('hub')`; URL `#/susun` dipulihkan | B1 tabel "Tombol kembali ke hub" — LULUS |
| Susun | Ukuran rak serta toggle getar/buta warna menggambar ulang rak | Hanya `aria-pressed` yang diubah; `syncColorBlind()` memperbarui kelas; rak memakai grid `auto-fit` dan kontrol sticky | B1 #8–#12, tabel toggle, dan 24 viewport |
| Susun | Tidak ada jeda solo | Tetap **Belum ada** — butuh keputusan pemilik karena mengubah aturan waktu | Matriks §6–7 |
| Piksel | Tombol Gas Manual memanggil `renderHome()` yang tidak ada di IIFE → `ReferenceError` | `aria-pressed` dan teks diperbarui in-place tanpa `paint()` | B1 #4 dan tabel toggle — mati→aktif→mati, 0 error |
| Piksel | Tombol `← Beranda` hanya menuju pemilih sirkuit | `UI.gameHeader()` + `data-game-back → R.go('hub')`; URL `#/piksel` dipulihkan | B1 tabel "Tombol kembali ke hub" — LULUS |
| Piksel | Kanvas tidak mengikuti ukuran stage, kontrol tidak membungkus, tinggi memakai satuan tetap | `100dvh`, stage dibatasi, kanvas 100% dalam stage, kontrol wrap | B1 24 viewport — 0 overflow |
| Piksel | Belum ada kunci landscape/overlay portrait seperti G5 | `requestLandscape()`/`releaseLandscape()` + overlay `[data-pk-rotate]` saat kunci tidak tersedia | B1 orientasi — portrait `grid`, landscape `none`, 0 log; perangkat nyata tetap belum terverifikasi |
| G6–G9 | Teks tombol berkedip/bergeser saat ditekan; safe-area belum seragam | Status `:active`/`:focus-visible` tanpa pergeseran tata letak, `prefers-reduced-motion` dipertahankan, safe-area kiri/kanan pada `.game-wrap` dan backdrop modal | B1 60 tombol + 24 viewport — 0 error/warning |

B1 = [`docs/bukti-fitur-g6g9.md`](bukti-fitur-g6g9.md): 60 tombol beranda diklik satu per satu dari halaman yang baru dimuat, 4 alur singkat, 4 navigasi kembali ke hub, 4 toggle dua kali tanpa pergeseran posisi, 24 kombinasi viewport, dan 2 orientasi Piksel; 0 error/warning console. Runner memakai CDP `Emulation.setFocusEmulationEnabled` karena tab headless yang tidak fokus ditandai `document.hidden = true` sehingga `requestAnimationFrame` tidak berjalan; ini **bukan** pengganti sementara `requestAnimationFrame`, melainkan pengaturan fokus browser. Baris yang bergantung pada waktu nyata tetap ditandai belum terverifikasi di matriks.

---

## 2A. Audit kegunaan ponsel 2026-11-30

Runner baru `tools/test-mobile-usability.js` membuka 10 rute (hub, G1–G9) pada 320×568, 360×640, 375×667, 390×844, 412×915, 430×932, 667×375, dan 844×390 dengan DPR 2 serta emulasi sentuh. Bukti lengkap: [`docs/bukti-mobile-usability.md`](bukti-mobile-usability.md).

| Area | Sebelum | Sesudah | Angka kunci |
|---|---|---|---|
| Header beranda | 77 px di 320 px; panggung dekoratif memakan ruang | Hero ringkas ≤430 px, panggung disembunyikan, tombol dan stat lebih dekat | 65 px di 320 px; 0 overflow |
| Target sentuh | Beberapa tombol sekunder 30–42 px; teks kontrol sampai 11 px | `.btn--sm`, `.segmented__btn`, `.modal__close`, `.back-btn`, `.mini-tab`, tombol G8/G9, dan `.text-btn` minimal 44 px; teks kontrol ≥12 px | 1.488 kontrol, 0 <44 px, 0 <12 px |
| Form dan keyboard virtual | Input kode/usul/nama tanpa `inputmode`, `autocomplete`, atau `enterkeyhint` | Atribut ditambahkan; PIN tetap numerik; label tetap tersedia | 0 input tanpa label |
| Modal | Tutup 44 px dan body berisiko terpotong di landscape pendek | Tutup 46×46 px, `max-height` memakai `dvh`, safe-area kiri/kanan/atas/bawah | 2/2 viewport LULUS |
| G5 Nusantara Sirna | Overlay hanya menyarankan landscape; panggung 1280×720 tetap menyusut di ponsel | Gerbang ponsel "Layar terlalu kecil untuk G5" dengan tombol kembali ke hub; tetap ada opsi lanjut | 2/2 gerbang tampak, tombol 137×44 px, klik → dialog keluar |
| G9 Piksel Prix | Overlay potret tidak membedakan landscape yang didukung; panel F2 tidak mengembalikan fokus | Overlay sengaja tampil di potret dan tersembunyi di landscape; fokus pindah ke Tutup lalu kembali ke pembuka | Potret 2/2, landscape 2/2, fokus 2/2 |

B8 = bukti tersebut di atas. B8 memakai Edge headless + CDP, **bukan** perangkat fisik. Sentuh nyata, iOS Safari/Android Chrome, notches/rounded corners, keyboard virtual yang sebenarnya, dan alur dua klien tetap **belum terverifikasi** serta memiliki langkah manual di [`docs/matriks-fungsi.md`](matriks-fungsi.md) §8. `firestore.rules` tidak disentuh, sehingga tidak ada aturan yang perlu di-update manual.

---

## 2B. Perbaikan kedip input G7/G8 2026-11-30

| Area | Sebelum | Sesudah | Angka kunci |
|---|---|---|---|
| G7 mengetik huruf / Backspace | `typeLetter()` dan `backspace()` memanggil `renderPlay()`, yang mengganti seluruh `innerHTML` konten; papan, keyboard, dan animasi ubin dibuat ulang setiap ketukan | `refreshTyping()` mengubah hanya huruf pada baris aktif serta teks `.ka-entry__word` dan `.ka-entry__hint` | B9 — 7/7 langkah LULUS, 0 simpul utama berganti, 0 mutasi `childList` langsung pada konten |
| G8 memilih ubin / Hapus / Joker | `tambahHuruf()`, `hapus()`, dan aksi `joker` memanggil `renderPlay()`; seluruh ronde, papan, dan kontrol digambar ulang | `refreshEntry()` memperbarui entri, kelas `.su-tile`, status tombol, catatan, dan pilihan Joker secara in-place | B9 — 4/4 langkah LULUS, 0 ubin berganti, console 0 |
| Versi cache | `?v=43` / `'43'` / `stub-1796051000000` | `?v=44` / `'44'` / `stub-1796051400000` di `index.html`, `js/core/loader.js`, dan `harness-g1g3.html` | 3/3 tempat sinkron |

Runner baru `tools/test-input-stabilitas.js` menempel referensi header, papan, keyboard, entri, dan ubin sebelum interaksi, lalu membandingkan identitasnya setelah setiap langkah. B9 = [`docs/bukti-input-stabilitas.md`](bukti-input-stabilitas.md). Event yang dikirim masih `KeyboardEvent` sintetis dan klik DOM di Edge headless; keyboard fisik, sentuh nyata, dan emulasi keyboard virtual belum terverifikasi. `firestore.rules` tidak berubah, jadi **tidak ada aturan Firestore yang perlu di-update manual**.

---

## 3. Daftar file

**Ditambahkan:** `js/core/loader.js`, `tools/build-kata-words.js`, `tools/measure-initial-js.js`, `tools/test-rules-boundaries.js`, `tools/test-lazy-routes.js`, `tools/test-regresi-g1g5.js`, `tools/test-fitur-g6g9.js`, `tools/test-mobile-usability.js`, `tools/test-input-stabilitas.js`, `docs/rencana-perbaikan-game-6-9.md`, `docs/matriks-fungsi.md`, `docs/bukti-t3-rute.md`, `docs/bukti-regresi-g1g5.md`, `docs/bukti-fitur-g6g9.md`, `docs/bukti-mobile-usability.md`, `docs/bukti-input-stabilitas.md`, `docs/bukti-uji-node.md`, laporan ini.

**Diubah pada fase T1–T5:** `README.md`, `index.html`, `harness-g1g3.html`, `css/components.css`, `js/app.js`, `js/core/{router,store,cloud}.js`, `js/data/{words,kata-core,susun-words}.js`, `js/game-{refleks,kata,susun,piksel}.js`, `tools/{build-susun-words,validate-susun-words,validate-words}.js`, `docs/firebase-security-rules.md`, `docs/laporan-kata.md`, `docs/laporan-susun-kata.md`, **`firestore.rules` (diubah pada fase T4 dan sudah dipublish 2026-11-30)**.

**Diubah pada audit lanjutan 2026-11-30:** `AGENTS.md`, `README.md`, `harness-g1g3.html`, `index.html`, `js/core/loader.js`, `js/game-{refleks,kata,susun,piksel}.js`, `css/{base,components,kata,piksel,quiz,refleks,susun}.css`, `tools/test-fitur-g6g9.js`, `docs/{bukti-fitur-g6g9,bukti-regresi-g1g5,bukti-t3-rute,bukti-uji-node,matriks-fungsi}.md`, dan laporan ini.

**Diubah pada audit kegunaan ponsel 2026-11-30:** `AGENTS.md`, `README.md`, `harness-g1g3.html`, `index.html`, `js/core/{loader,profile-ui,ui}.js`, `js/game-{quiz,memo,nusantara,refleks,kata,susun,piksel}.js`, `css/{base,components,hub,kata,memo,nusantara,piksel,quiz,susun}.css`, `tools/test-mobile-usability.js`, `docs/{bukti-uji-node,matriks-fungsi}.md`, dan laporan ini. **`firestore.rules` tidak diubah** oleh kedua audit; tidak ada rules yang perlu di-update manual.

**Diubah pada perbaikan kedip input 2026-11-30:** `AGENTS.md`, `README.md`, `index.html`, `harness-g1g3.html`, `js/core/loader.js`, `js/game-{kata,susun}.js`, `tools/test-input-stabilitas.js`, `docs/{bukti-input-stabilitas,bukti-fitur-g6g9,bukti-mobile-usability,bukti-regresi-g1g5,bukti-t3-rute,matriks-fungsi}.md`, dan laporan ini. **`firestore.rules` tidak diubah**; tidak ada rules yang perlu di-update manual.

**Dihapus:** `driver-run.log`, `tools/test-memo-browser-report.json`.

---

## 4. Hasil seluruh uji

| Kelompok | Perintah | Hasil | Bukti |
|---|---|---|---|
| Node | 22 runner: `validate-rules`, `test-rules-boundaries`, `validate-words`, `validate-susun-words`, `simulate-racks`, `test-kata-core`, `test-refleks-core`, `test-susun-core`, `test-piksel-core`, `test-piksel-tracks`, `measure-initial-js`, `test-memo-core`, `test-memo-cloud-stub`, 9× `test-ns-*` | **22/22 exit 0**; `validate-rules` 1.168 baris/46 fungsi/41 match/141 allow; batas 31/31; `kata-core` 43/43; `susun-core` 23/23; `piksel-core` 13/13; `piksel-tracks` 12/12; JS awal 777.519 byte | [`docs/bukti-uji-node.md`](bukti-uji-node.md) |
| Browser — rute | `node tools/test-lazy-routes.js` | 15 pemeriksaan lulus; 0 error/warning | [`docs/bukti-t3-rute.md`](bukti-t3-rute.md) |
| Browser — G1–G5 | `node tools/test-regresi-g1g5.js` | Perkalian 10/10; Pengetahuan Dasar 1 sesi; Perkalian Lanjutan 10/10; Memo 1 ronde; Nusantara kalah dipaksa; 0 error/warning | [`docs/bukti-regresi-g1g5.md`](bukti-regresi-g1g5.md) |
| Browser — G6–G9 | `node tools/test-fitur-g6g9.js` | `total gagal=0` untuk tombol, alur, kembali ke hub, toggle, viewport, dan orientasi; 60 tombol beranda, 4 alur, 4 navigasi hub, 4 toggle, 24 viewport, 2 orientasi; 0 error/warning console. Runner memuat ulang halaman per viewport sehingga memakan waktu lebih dari 5 menit | [`docs/bukti-fitur-g6g9.md`](bukti-fitur-g6g9.md) |
| Browser — ponsel | `node tools/test-mobile-usability.js` | 80 route×viewport, 1.488 kontrol, 0 target <44 px, 0 teks <12 px, 0 overflow, 0 input tanpa label; modal, gerbang G5, overlay G9, dan fokus F2 lulus | [`docs/bukti-mobile-usability.md`](bukti-mobile-usability.md) |
| Browser — stabilitas input | `node tools/test-input-stabilitas.js` | G7 7/7 dan G8 4/4 langkah LULUS; 0 simpul utama berganti, 0 mutasi `childList` langsung di G7, 0 error/warning console | [`docs/bukti-input-stabilitas.md`](bukti-input-stabilitas.md) |
| `node --check` | Berkas JS yang diubah pada audit lanjutan (`js/game-refleks.js`, `js/game-piksel.js`, `tools/test-fitur-g6g9.js`), runner ponsel, `js/game-{kata,susun}.js`, dan `tools/test-input-stabilitas.js` | Lolos | — |

Catatan: `tools/test-memo-browser.js` sengaja tidak dimasukkan dalam loop karena dikenal menggantung; depot sudah memiliki bukti regresi Memo lewat `test-regresi-g1g5.js` dan `test-memo-core.js`. Runner browser kini membersihkan profil Edge sementara di `finally` (`fs.rmSync`) — sebelumnya profil leftover mencapai ratusan MB dan memenuhi disk saat pengujian berulang.

---

## 5. Daftar untuk dicek manusia

### 5.1 Sampel kata (wajib dibaca)

- **50 kata jawaban per panjang (4/5/6 huruf):** [`docs/laporan-kata.md`](laporan-kata.md), bagian "50 sampel jawaban". Validator hanya menjamin bentuk, keberadaan di kamus, dan tidak ada duplikat/blokir; ejaan baku dan makna tetap perlu pembacaan manusia.
- Pemeriksaan terakhir menemukan pengisi KBBI yang masih borderline pada sampel seperti `newton`, `tonga`, `hyang`, `sumba` (6/5 huruf). Kata tugas dan nama negara yang terdeteksi (`kepada`, `bosnia`, `zambia`, `guinea`, `panama`, `mesir`) sudah dibuang dari jawaban. Bila pemilik ingin daftar lebih ketat, tambahkan entri ke `TIDAK_JAWABAN` di `tools/build-kata-words.js`, jalankan ulang builder + `validate-words` + `test-kata-core`.
- **30 kata yang kembali masuk kamus Susun:** [`docs/laporan-susun-kata.md`](laporan-susun-kata.md), bagian "30 contoh kata". Perlu dicek terutama `anjing`, `babi`, `bodoh`, `monyet`, `saweran`, `berbabil` — sesuai T2 kata tersebut **boleh diketik pemain** tetapi tidak boleh menjadi kata kunci rak; pemilik perlu mengonfirmasi batas toleransi ini.
- **50 sampel acak per panjang kamus Susun:** bagian akhir `docs/laporan-susun-kata.md`.

### 5.2 Semua baris "Belum terverifikasi"

Lengkap dengan alasan dan langkah uji manual ada di [`docs/matriks-fungsi.md`](matriks-fungsi.md) §8. Ringkasannya:

1. **Multiplayer dua klien G6–G8** — Refleks (buat/gabung/Siap/hitung mundur/Klasik/Campur/Taktis/kartu/20 ronde/rematch/WO 20 detik/tab tersembunyi), Balapan Sandi (papan lawan hanya warna), Co-op Kata (giliran 45 detik, 2 usul, Sandi Diam, 3 kata berturut-turut), Race dan Co-op Susun (Joker, Unik/Bersama ×1,5, rematch, WO). Langkah: dua tab `harness-g1g3.html?registered=1&uid=<berbeda>&shared=1`, jalankan siklus penuh dan bandingkan hasil kedua tab.
2. **Waktu nyata** — maraton 60 detik; harian 7 percobaan; giliran 45 detik; 90/120 detik Susun; Huruf Emas berpindah di detik 30/60; WO 20 detik. Langkah: jalankan tanpa akselerasi dan amati.
3. **Input fisik/sentuh** — keyboard G7 (huruf, Backspace, Enter, Ctrl+R), keyboard G9 (W/A/S/D/panah/Spasi/Shift/R/P/F2/Esc), tombol sentuh G9, drag ubin G8, Enter di `#suKode`. B8 sudah mengukur ukuran kontrol dan emulasi sentuh di Edge headless, tetapi bukan event sentuh nyata, iOS Safari/Android Chrome, notches/rounded corners, atau keyboard virtual yang sebenarnya. Langkah: perangkat/keyboard nyata sesuai baris matriks.
4. **Uji produktif/stub** — mode tamu menolak duel online tanpa menulis dokumen; rekor tersimpan di Firestore untuk user terdaftar dan hilang saat refresh untuk tamu; filter kategori hub; stat "games played / 9"; panel aktivitas; dialog panduan; gagal muat skrip → `Coba lagi`. Langkah ada di baris masing-masing.
5. **Firebase Emulator** — tidak tersedia di lingkungan ini (`java` absent; `npm`/`npx` diblokir ExecutionPolicy PowerShell). 31 kasus `test-rules-boundaries.js` memakai penerjemah subset Rules, **bukan emulator**. Langkah: pasang JDK 11+ dan Firebase CLI, jalankan `firebase emulators:start --only firestore`, lalu skenario di `docs/firebase-security-rules.md` §5.
6. **Publish `firestore.rules`** — sudah dipublish ke Firebase pada 2026-11-30 dengan perintah eksplisit pemilik. Audit UI G6–G9 dan audit kegunaan ponsel tidak mengubah rules, jadi tidak ada pembaruan manual yang diperlukan.

### 5.3 Perlu keputusan pemilik

| Butir | Mengapa perlu keputusan |
|---|---|
| **Bonus Adik Duel Refleks (aktif/mati)** | README lama menyatakan toggle dihapus total; daftar temuan prompt menyebut aktif dan mati. Tidak ada tombol/kode. Pilih: tetap dihapus (dan hapus dari daftar fitur) atau dibangun ulang dengan aturan yang ditentukan. |
| Pemindai Kata G7 sebagai petunjuk nyata | Sekarang hanya toast; mengungkap kandidat kata mengubah aturan Ekspedisi. |
| Jeda solo Susun | Menambah tombol jeda mengubah aturan waktu 90/120 detik. |
| Fase lanjut Piksel (sprite stacking, ghost, slipstream, garasi, AI, cuaca, multiplayer) | Eksplisit di luar lingkup; menunggu penilaian rasa kemudi A1. |
| Publishing `firestore.rules` | Sudah dipublish 2026-11-30 dengan perintah eksplisit pemilik. Audit lanjutan tidak mengubah rules; tidak ada tindakan manual. |

### 5.4 Belum ada (tidak dibangun diam-diam)

Tombol "Laporkan kata" dan toggle reduced-motion di G7; jeda solo di G8; resolusi Piksel yang naik lagi ke 384×216 setelah penurunan otomatis; dan seluruh fase lanjut Piksel di atas. Detail di matriks §6.

---

## 6. Cara menjalankan

Aplikasi statis: sajikan folder proyek lewat server HTTP statis, lalu buka `index.html`.

```bash
# dari akar proyek
npx serve .            # atau server statis lain
# buka http://localhost:3000/
```

Untuk uji browser otomatis, jalankan server di `http://127.0.0.1:4173/` dan Edge terpasang, lalu:

```bash
node tools/test-lazy-routes.js
node tools/test-regresi-g1g5.js
node tools/test-fitur-g6g9.js
```

Daftar lengkap 22 perintah Node dan tiga perintah browser ada di README bagian "Verifikasi lokal"; ringkasan hasilnya ada di [`docs/bukti-uji-node.md`](bukti-uji-node.md). Semua uji browser memakai `harness-g1g3.html?registered=1&uid=uji-…&shared=1` dengan stub Firestore/Auth dan tidak menulis data produksi.

---

## 7. Batasan yang dinyatakan terbuka

- Tidak ada bukti otomatis untuk alur dua klien; matriks menandainya **belum terverifikasi** dan tidak menyatakannya berfungsi.
- Tidak ada pengujian Firebase Emulator; rules sudah dipublish ke Firebase pada 2026-11-30 tanpa error.
- Kualitas ejaan/makna kata tetap perlu pemeriksaan manusia meskipun validator lulus.
- Perubahan audit 2026-11-30 dikirim ke `gemigemi main`; `firestore.rules` ikut ter-commit di `89903a6` setelah perbaikan sintaks dan tidak disentuh oleh audit UI G6–G9.
