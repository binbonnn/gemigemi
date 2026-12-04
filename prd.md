# PRD — Game Hub / gemigemi (Reverse-Engineered)

> Dokumen ini merangkum spesifikasi produk berdasarkan kondisi codebase saat ini.  
> Status fitur mengikuti implementasi dan bukti yang ada; item yang belum terverifikasi ditandai eksplisit.

## 1. Overview & Tujuan Produk

**Nama produk di repo:** `gemigemi` (nama tampil lama di beberapa tempat masih "Game Hub").  
**Bentuk produk:** aplikasi web statis satu repo berisi kumpulan game edukasi/hiburan ringan yang berjalan di browser.

### Tujuan utama
- Menyediakan **satu ruang main** dengan beberapa game pendek yang bisa dimainkan langsung dari browser.
- Mendukung **mode solo/tamu** tanpa penyimpanan permanen, dan **profil terdaftar** untuk menyimpan progres/skor/preferensi secara cloud.
- Menyediakan **kompetisi ringan** lewat papan skor, tantangan harian, dan duel/room online pada game tertentu.

### Target pengguna
- Pemain kasual yang ingin game cepat di desktop/mobile browser.
- Pengguna yang ingin melatih hafalan, aritmatika, kosakata, refleks, dan kontrol sederhana.
- Pemain yang ingin membandingkan skor atau bermain duel dengan kode room.

### Nilai produk
- Tanpa instalasi/build untuk pengguna akhir; cukup buka halaman statis.
- Progres terdaftar tersinkron lewat Firestore.
- UI Indonesia, ringan, dan dapat dipakai di berbagai ukuran layar.
- Presentasi content-first: layar utama hanya memuat informasi untuk mulai bermain; aturan detail, statistik teknis, dan setelan lanjutan memakai progressive disclosure (`<details>`/dialog) agar beban kognitif rendah di ponsel.

## 2. Inventaris Fitur Saat Ini

## 2.1 Hub / Beranda

**Route:** `hub` (`index.html` view `[data-view="hub"]`, logika di `js/app.js`).

**User flow**
1. Pengguna membuka aplikasi dan melihat header, status cloud, profil ringkas, dan grid kartu game.
2. Pengguna memfilter kartu berdasarkan kategori (`Semua`, `Edukasi`, `Kata & Memori`, `Refleks & Strategi`, `Aksi`).
3. Pengguna memilih kartu game untuk masuk route terkait.
4. Pengguna dapat membuka profil, melihat skor/aktivitas terbaru, atau mengelola preferensi global.

**Logika bisnis / aturan**
- Total game aktif: **9** (`GAMES` di `js/app.js`).
- Kartu game punya `data-game` dan `data-category`; filter mengubah visibilitas.
- Status cloud ditampilkan dari `GH.cloud.getStatus()`.
- Pemain tamu bisa bermain mode solo; fitur yang butuh identitas permanen/room menolak tamu dengan pesan/profil dialog.
- Data aktivitas/insight ditarik dari `GH.store`.

**Acceptance criteria**
- Hub menampilkan 9 kartu game.
- Filter kategori menyembunyikan/menampilkan kartu yang sesuai.
- Navigasi ke game memakai router hash dan lazy load bila diperlukan.
- Status cloud/profil tidak menyebabkan error saat offline/tamu.

## 2.2 Identitas, Profil, dan Penyimpanan

**Modul:** `js/core/identity.js`, `js/core/profile-ui.js`, `js/core/cloud.js`, `js/core/store.js`.

**User flow**
1. Pengguna awalnya tamu.
2. Pengguna membuka dialog profil dari hub/game.
3. Pengguna membuat profil (nama + avatar) atau mengedit profil terdaftar.
4. Data lokal memori disinkronkan ke Firestore untuk UID terdaftar.

**Logika bisnis / aturan**
- Identitas terpusat: `guest`, `legacy`, `registered`, `loading`, `error`.
- Nama divalidasi oleh util profil (`U.nameValid`/clean name); avatar dibatasi string pendek.
- Profil terdaftar memakai Firebase Auth anonim + dokumen `players/{uid}`.
- `user_data/{uid}` menyimpan state hub/progres/preferensi/papan pribadi untuk pemain terdaftar.
- Tamu: state hanya di memori tab; tidak menulis dokumen permanen.
- `GH.store.resetAll()` menghapus data cloud terkait profil terdaftar sebelum sign-out/reset lokal.

**Acceptance criteria**
- Tamu dapat bermain mode solo yang diizinkan.
- Pembuatan profil menghasilkan identitas terdaftar dan UID.
- Perubahan nama/avatar tercermin di hub/game tanpa refresh manual.
- Tidak ada pemakaian localStorage/sessionStorage untuk data user.

## 2.3 Game 1 — Perkalian 1–10

**Route:** `multiply` (`js/game-quiz.js`, `css/quiz.css`, data/logika kuis di core/data terkait).

**Mode utama**
- Solo: 10/20/30 soal.
- Mode timed/60 detik sesuai implementasi kuis G1-G3.
- Duel online via room (kode).

**Aturan utama**
- Soal perkalian 1–10.
- Skor/waktu/kesalahan dicatat sesuai board `multiply:*`.
- Duel online butuh profil terdaftar.

**Acceptance criteria**
- Pemain bisa memilih mode, menjawab soal, melihat hasil.
- Skor terdaftar dapat tersimpan ke Firestore.
- Room duel mengikuti status waiting/countdown/playing/finished.

## 2.4 Game 2 — Pengetahuan Dasar

**Route:** `knowledge` (`js/game-quiz.js`, `js/data/knowledge.js` lazy).

**Mode utama**
- Solo 60 detik.
- Duel online.

**Aturan utama**
- Bank soal dimuat malas.
- Skor memperhitungkan benar/hint/burned sesuai aturan store/cloud.
- Papan: `knowledge`, `knowledge:duel`.

**Acceptance criteria**
- Soal tampil setelah data dimuat.
- Hint/burned mempengaruhi hasil sesuai implementasi.
- Hasil dapat disimpan untuk profil terdaftar.

## 2.5 Game 3 — Perkalian Lanjutan

**Route:** `advmath` (`js/game-quiz.js`, `js/data/advmath.js` lazy).

**Mode utama**
- Solo 10/20/30 soal.
- Duel online.

**Aturan utama**
- Papan `advmath:10/20/30` dan `advmath:duel`.
- Aturan waktu/kesalahan/hint/burned mengikuti board comparator.

**Acceptance criteria**
- Mode jumlah soal berfungsi.
- Skor masuk ke board yang benar.
- Lazy load advmath tidak memblokir hub awal.

## 2.6 Game 4 — Memo Mayhem

**Route:** `memo` (`js/game-memo.js`, `js/data/memo-*.js`, `css/memo.css`).

**Mode utama**
- 6 mode permainan memo.
- Tantangan harian.
- Papan global.
- Riwayat/profil memo.

**Aturan utama**
- Identitas memo terikat identitas hub/profil terdaftar.
- Simpan sesi memakai `sid` idempoten; anti-duplikat.
- Board key harian/standar dibentuk oleh `memoData`.
- Tamu bisa main terbatas, tetapi penyimpanan permanen/global mengikuti aturan profil/cloud.

**Acceptance criteria**
- Mode dapat dipilih dan dimainkan.
- Hasil sesi menghitung skor/akurasi/combo sesuai core.
- Papan/riwayat memuat dari cloud saat tersedia.

## 2.7 Game 5 — Nusantara Sirna

**Route:** `ns` (`js/game-ns.js`, `js/data/ns-*.js`, `data/nusantara/*.json`, `css/ns.css`).

**Mode utama**
- Solo.
- Arena/senapati/duel/party/coop sesuai implementasi NS.
- Papan mingguan/mode.

**Aturan utama**
- Data statis NS dimuat dari `data/nusantara/*.json`.
- Identitas NS memakai proof terikat UID terdaftar; tamu ditolak untuk aksi permanen.
- Skor/match memiliki validasi mode, round, matchId, dan batas minimum.
- Room NS memakai koleksi `ns_rooms`.

**Acceptance criteria**
- Aset/data NS dapat dimuat.
- Registrasi/login/proof NS berjalan untuk profil terdaftar.
- Skor valid tercatat; skor tidak valid ditolak/di-skip.

## 2.8 Game 6 — Duel Refleks

**Route:** `refleks` (`js/game-refleks.js`, `js/data/refleks-core.js`, `css/refleks.css`).

**Mode utama**
- Uji.
- Harian.
- Maraton.
- Duel online (room/kode).

**Aturan utama**
- Skor/refleks dihitung di core; UI menangani timer/input/kartu.
- Papan: `refleks:solo`, `refleks:daily`, `refleks:duel`.
- Duel online lewat `GH.net` koleksi `refleks_duels`.

**Acceptance criteria**
- Mode dapat dimulai, dimainkan, dan menampilkan hasil.
- Skor harian/solo masuk board yang sesuai.
- Keluar room membersihkan listener/state room dengan benar.

## 2.9 Game 7 — Tebak Kata Angkasa

**Route:** `kata` (`js/game-kata.js`, `js/data/kata-core.js`, `js/data/words.js`, `css/kata.css`).

**Mode utama**
- Latihan bebas.
- Harian.
- Ekspedisi.
- Balapan Sandi (duel).
- Co-op Bergantian.

**Aturan utama**
- Penilaian huruf: Hijau/Orbit Tepat, Kuning/Orbit Lain, Abu/Kosong; huruf ganda dua tahap.
- Kata 4-6 huruf, percobaan bergantung panjang/mode.
- Harian berbasis WIB/date key.
- Input keyboard fisik/virtual harus memperbarui state tanpa kedip penuh (perbaikan terbaru memakai `refreshTyping()`).
- Kamus besar `words.js` hasil generator; validasi lewat `tools/validate-words.js`.

**Acceptance criteria**
- Tebakan divalidasi dan diberi feedback warna/status.
- Mode harian konsisten dengan tanggal WIB.
- Input ketik/hapus/backspace tidak me-remount seluruh layar play.
- Papan/refleks hasil tersimpan untuk profil terdaftar.

## 2.10 Game 8 — Susun Kata

**Route:** `susun` (`js/game-susun.js`, `js/data/susun-core.js`, `js/data/susun-words.js`, `css/susun.css`).

**Mode utama**
- Latihan bebas.
- Harian.
- Kampanye 30 level.
- Kata panjang.
- Race Unik.
- Co-op daftar bersama.

**Aturan utama**
- Validasi kata memakai kamus `susun-words.js`.
- Skor/bintang ditentukan core; batas 90/120 detik sesuai mode existing.
- Input susun memakai pembaruan bertarget (`refreshEntry()`) untuk menghindari kedip.
- Race/Co-op online memakai `GH.susunNet`.

**Acceptance criteria**
- Pemain dapat membentuk kata dari rak huruf.
- Kata valid/invalid mendapat feedback.
- Mode campaign/harian/race memiliki papan/mode label yang benar.
- Input tidak mengganti seluruh DOM play saat ketik/hapus/joker.

## 2.11 Game 9 — Piksel Prix

**Route:** `piksel` (`js/game-piksel.js`, `js/data/piksel-*.js`, `css/piksel.css`).

**Mode utama**
- Arena latihan A1.
- 10 sirkuit, pemilih sirkuit.
- Panel F2/debug.
- Kontrol keyboard dan sentuh.

**Aturan utama**
- Rekor/setelan Piksel disimpan di `user_data/{uid}.piksel` untuk profil terdaftar; tamu hanya memori.
- Belum ada rekor global Firestore khusus Piksel.
- Fase lanjut (ghost, slipstream, AI, cuaca, multiplayer, dll.) belum diimplementasikan kecuali yang sudah ada di kode.

**Acceptance criteria**
- Kanvas/game loop berjalan di route Piksel.
- Kontrol sentuh/keyboard merespons.
- Rekor lokal sesi/tamu dan cloud profil terdaftar berperilaku sesuai aturan penyimpanan.

## 3. Model Data & State

## 3.1 State global (in-memory)

`GH.store.state` berisi:
- `version`
- `profile`: `uid`, `name`, `avatar`, `bgColor`, `createdAt`, `migratedAt`, `scoresPosted`
- `boards`: papan skor per board key
- `duels`: kemenangan duel per game
- `prefs`: preferensi global dan per game
- `stats`: ringkasan main
- `recents`: aktivitas terbaru
- `nsProfile`, `nsHistory`, `nsMatches`: data Nusantara lokal state

## 3.2 Board keys utama

Didefinisikan di `store.js`:
- Kuis: `multiply:10/20/30`, `multiply:duel`, `knowledge`, `knowledge:duel`, `advmath:10/20/30`, `advmath:duel`
- Memo: `memo`, `memo:daily`
- NS: `nusantara:solo/duel/party/coop/week`
- Refleks: `refleks:solo`, `refleks:daily`, `refleks:duel`
- Kata: `kata:solo`, `kata:daily`, `kata:ekspedisi`, `kata:duel`
- Susun: `susun:bebas/harian/level/panjang/race/coop/duel`

## 3.3 Firestore (konseptual)

Koleksi utama yang dipakai codebase/rules:
- **Profil:** `players/{uid}`, `players/{uid}/gameStats/{gameId}`
- **User data hub:** `user_data/{uid}`
- **Rekor kuis:** `records_10/20/30`, `knowledge_records`, `advmath_records_10/20/30`
- **Duel wins:** `multiply_duel_wins`, `knowledge_duel_wins`, `advmath_duel_wins`, `refleks_duel_wins`, `kata_duel_wins`, `susun_duel_wins`
- **Room G1-G4:** `duels`, `knowledge_duels`, `advmath_duels`, `memo_duels`
- **Memo:** `memo_names`, `memo_profiles`, `memo_profiles/{pid}/sessions`, `memo_boards/{boardKey}/entries`
- **NS:** `ns_players`, `ns_secrets`, `ns_scores`, `ns_profiles`, `ns_rooms`
- **Refleks:** `refleks_records`, `refleks_daily`, `refleks_duels`
- **Kata/Susun:** `kata_records`, `kata_daily`, `kata_rooms`, `susun_records`, `susun_daily`, `susun_rooms`

> Catatan: detail bentuk/validator aturan ada di `firestore.rules` dan `docs/firebase-security-rules.md`. Jangan asumsikan koleksi baru aman sebelum rules eksplisit ditambah dan dipublish.

## 3.4 Data statis

- `data/nusantara/*.json`: aturan, karakter, boss, arena, ekonomi, ronde, sinergi, commander.
- `js/data/words.js`, `js/data/susun-words.js`: kamus besar hasil generator.
- `js/data/knowledge.js`, `advmath.js`: bank/generator soal.

## 4. Kebutuhan UI/UX & Responsivitas

## 4.1 Visual & bahasa
- Bahasa UI: **Indonesia**.
- Tone visual: playful/arcade-modern, dark neon, font display Baloo 2 + body Plus Jakarta Sans.
- Token warna/radius/shadow/motion terpusat di `css/tokens.css`.
- Sejak 2026-12-01: seluruh UI memakai overlay glassmorphism dari `css/glass.css`
  yang dimuat terakhir. Permukaan kaca memakai blur/saturate, border transparan,
  inset highlight, dan latar aurora tanpa mengubah gameplay, state, atau rules.

## 4.2 Aksesibilitas
- `html lang="id"`.
- Skip link ke konten utama.
- `:focus-visible` wajib terlihat.
- `aria-live="polite"` untuk status penting.
- Dukungan `prefers-reduced-motion`.
- Kontrol interaktif memiliki target sentuh yang layak (audit ponsel menargetkan minimal 44px).

## 4.3 Responsivitas
- Layout mendukung desktop dan ponsel.
- Audit ponsel mencakup 6 viewport potret + 2 landscape, DPR 2, emulasi sentuh.
- Sejak 2026-12-03, state bermain G1–G9 wajib fit-to-screen: tanpa scroll
  halaman, area bermain terbesar, kontrol utama terlihat, teks tetap terbaca,
  dan target sentuh tetap nyaman. Lobby tetap boleh menggulir. Bukti
  `docs/bukti-single-screen.md`: 72/72 kombinasi game × viewport LULUS.
- Game tertentu memiliki perilaku khusus: G5 gerbang/orientasi, G9 overlay potret/landscape.
- Modal harus bisa digulir pada layar kecil; safe-area dipertimbangkan. Animasi
  modal bersifat fade-only agar geometri final stabil pada landscape pendek.
- Warna state gameplay (benar/salah/terisi/terang/dll.) dikecualikan dari
  overlay kaca supaya tetap terbaca; fallback `forced-colors` disediakan.

## 4.4 Performa
- JS awal dibatasi: budget 1.258.291 byte; hasil terakhir 777.519 byte.
- Data besar dan game non-eager dimuat malas.
- Hindari render penuh yang tidak perlu pada input cepat (G7/G8 sudah diperbaiki dengan update bertarget).

## 5. Out-of-Scope & Roadmap

## 5.1 Out-of-scope saat ini / belum diimplementasikan
- Build modern (Vite/Webpack), TypeScript, ES module migration, package manager.
- Penyimpanan user via localStorage/sessionStorage/IndexedDB sebagai sumber kebenaran.
- Backend custom selain Firebase/Firestore/Auth yang sudah dipakai.
- Fitur Piksel lanjut: sprite stacking penuh, ghost, slipstream, garasi, AI, cuaca, multiplayer.
- Klaim verifikasi perangkat fisik/sentuh nyata, iOS Safari/Android Chrome nyata, notched devices nyata, keyboard virtual nyata.

## 5.2 Keputusan pemilik (diperbarui 2026-12-01)
- **Bonus Adik Duel Refleks (G6): DITOLAK.** Jangan gunakan Bonus Adik sama sekali. Tidak ada implementasi, UI, aturan, atau dokumentasi yang memperkenalkan bonus ini.
- **Pemindai Kata G7 menampilkan kandidat: JANGAN tampilkan daftar kandidat.** Pemindai Kata tetap bantuan terbatas/non-spoiler. Default aman: toast/status saja. Jika nanti dikembangkan, hanya boleh menampilkan metrik non-spoiler (mis. jumlah kecocokan) di mode latihan, **tidak pernah** menampilkan daftar kata kandidat dan **tidak pernah** memberi bocoran di Ekspedisi/harian/kompetitif.
- **Jeda solo Susun Kata (G8): JANGAN ubah timer/skor resmi.** Batas waktu 90/120 detik tetap apa adanya. Tidak ada jeda otomatis. Jika jeda manual ditambahkan di masa depan, harus eksplisit, hanya mode latihan/non-papan, dan tidak boleh mempengaruhi skor/waktu papan, tantangan harian, kampanye, Race, atau Co-op.
- **Fase lanjut Piksel: TUNDA sampai rasa kemudi A1 solid.** Jangan tambah ghost, slipstream, garasi, AI, cuaca, atau multiplayer sebelum Fase A1 (rasa kemudi/fisika/kontrol) dinilai memadai. Prioritas roadmap Piksel adalah polish A1, bukan ekspansi fitur.
- **Glassmorphism 2026-12-01: DITERAPKAN ke seluruh UI.** `css/glass.css` menjadi stylesheet terakhir. Perubahan ini hanya kosmetik/visual; dilarang mengubah aturan game, state, Firestore rules, atau menambah dependency/build step. Bukti struktural ada di `docs/bukti-glassmorphism.md`.
- **Penyederhanaan UI 2026-12-02: DITERAPKAN.** Hub dan lobby G1–G9 dirapikan dengan content-first + progressive disclosure. Badge berulang, indeks/glow kartu, panel rekor duplikat, kartu aturan duplikat, panel seed harian, toggle debug G6, meter FPS G9, dan banner profil aktif di hub dihapus dari presentasi. Aturan detail/setelan lanjutan dipindah ke `<details>`/dialog. Fitur, progres, profil, papan skor, duel, dan penyimpanan tidak berubah; tidak ada perubahan Firestore rules. Bukti regresi browser ada di `docs/bukti-*.md`.
- **Single-screen gameplay 2026-12-03: DITERAPKAN.** State bermain G1–G9 memakai lapisan `css/play-fit.css` agar satu layar penuh tanpa scroll halaman, dengan area bermain terbesar dan kontrol utama selalu terlihat. Lobby tetap menggulir. Mekanik, kontrol, skor, timer, progres, profil, papan skor, duel, dan Firestore tidak berubah. G5 tetap memakai panggung tetap 1280×720 yang diskalakan (gameplay portrait G5 masih ditunda), dan gerbang rotasi G5/G9 dipertahankan. Bukti `docs/bukti-single-screen.md`: 72/72 kombinasi LULUS.

## 5.3 Item belum ada (bukan keputusan pemilik, tapi belum diminta/diimplementasikan)
- "Laporkan kata" di G7.
- Toggle reduced-motion khusus G7.

## 5.4 Risiko & hutang teknis diketahui
- Penamaan produk belum konsisten: repo `gemigemi`, UI/title lama masih "Game Hub".
- `test-memo-browser.js` bisa menggantung >90 detik.
- Runner browser hardcode path Edge Windows.
- `firestore.rules` besar (1.168 baris) dan butuh kehati-hatian tinggi saat perubahan.
- Aturan Firestore hanya divalidasi oleh validator lokal dan penerjemah subset; Firebase Emulator belum dijalankan di lingkungan ini.
- `console.log` masih ada di fungsi `runTests()` beberapa file core (bukan jalur produksi normal).
- Bukti glassmorphism bersifat struktural (computed style + geometri modal), bukan penilaian estetika visual otomatis; tinjauan rasa/kecantikan masih manual.

## 5.5 Roadmap pengembangan yang aman (disarankan)
1. **Konsistensi dokumentasi/naming**: putuskan strategi rename "Game Hub" -> "gemigemi" secara bertahap.
2. **Stabilitas test browser**: perbaiki `test-memo-browser.js` hang dan buat path browser lebih portabel.
3. **Hardening rules**: tambah uji emulator saat Java/Firebase CLI tersedia; pecah dokumentasi rules per domain.
4. **A11y/mobile nyata**: uji perangkat fisik, keyboard virtual, Safari/Chrome mobile.
5. **Fitur game baru** hanya setelah keputusan pemilik dan pembaruan PRD/agents/matriks/rules terkait.
