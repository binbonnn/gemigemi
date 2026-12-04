# agents.md — Engineering Guidelines & AI Rules

> Dokumen ini adalah panduan teknis persisten untuk pengembangan Game Hub / gemigemi.  
> Sumber kebenaran adalah kode di repo ini. Jika dokumen lain bertentangan, verifikasi ke kode lalu perbarui dokumen.

## 1. Tech Stack & Versi

| Lapisan | Teknologi | Catatan |
|---|---|---|
| Markup | HTML5 statis (`index.html`, `harness-g1g3.html`) | Tidak ada templating/build HTML. |
| Style | CSS3 vanilla, custom properties | Token di `css/tokens.css`; satu CSS per domain/game; `css/glass.css` sebagai overlay kaca terakhir. |
| Script | JavaScript klasik, IIFE, `window.GH` namespace | **Bukan** ES modules, **bukan** TypeScript, **bukan** bundler. |
| Runtime lokal | Node.js | Verifikasi terakhir memakai Node v24.21.0; repo tidak punya `package.json`. |
| Server dev | `tools/serve-static.js` | Node `http` + `fs`, default port `8123`. |
| Backend/data user | Firebase JS SDK compat **10.14.1** dari CDN gstatic | Dikonfigurasi di `js/core/firebase-config.js`; dimuat malas oleh `js/core/cloud.js`. |
| Database | Cloud Firestore | Satu-satunya penyimpanan data user permanen. |
| Auth | Firebase Auth anonim | Dipakai untuk profil terdaftar, room, memo, rekor, dan identitas cloud. |
| Font | Google Fonts: Baloo 2, Plus Jakarta Sans | Dimuat di `<head>` `index.html`. |
| Testing | Script Node custom + runner browser CDP/Puppeteer-style lokal | Tidak ada Jest/Vitest/Playwright config di repo. |

**Tidak ada:** `package.json`, lockfile, npm dependencies, bundler, transpiler, framework SPA, localStorage/sessionStorage untuk data user.

## 2. Struktur Direktori

```text
.
├── AGENTS.md                  # Alias/riwayat pedoman; agents.md ini adalah panduan aktif.
├── agents.md                  # Pedoman engineering & aturan AI (file ini).
├── prd.md                     # Reverse-engineered PRD.
├── README.md                  # Ringkasan produk, cara jalan, verifikasi.
├── index.html                 # Shell utama: kartu hub, view game, urutan script/CSS, cache version.
├── harness-g1g3.html          # Harness browser test dengan stub Firestore/Auth.
├── firestore.rules            # Aturan keamanan Firestore (sudah dipublish 2026-11-30).
├── .gitignore
├── css/
│   ├── tokens.css             # Design tokens: warna, font, radius, shadow, z-index, motion.
│   ├── base.css               # Reset/base, focus-visible, reduced-motion, utilitas dasar.
│   ├── components.css         # Komponen bersama: tombol, modal, toast, notice, input, lb, dll.
│   ├── hub.css                # Tata letak beranda/hub.
│   ├── quiz.css               # G1-G3 kuis.
│   ├── memo.css               # G4 Memo Mayhem.
│   ├── nusantara.css          # G5 Nusantara Sirna.
│   ├── refleks.css            # G6 Duel Refleks.
│   ├── kata.css               # G7 Tebak Kata Angkasa.
│   ├── susun.css              # G8 Susun Kata.
│   ├── piksel.css             # G9 Piksel Prix.
│   ├── play-fit.css           # Fit-to-screen khusus state bermain, dimuat sebelum glass.css.
│   └── glass.css              # Overlay glassmorphism global, dimuat terakhir.
├── data/
│   └── nusantara/             # Data statis Nusantara: arenas/bosses/characters/commanders/economy/rounds/rules/synergies.json.
├── docs/                      # Matriks, bukti uji, laporan, panduan rules/firebase, dokumen audit.
├── js/
│   ├── app.js                 # Bootstrap, GAMES, route lazy map, hub, dialog global, init.
│   ├── core/
│   │   ├── util.js            # Helper umum: esc, clamp, uid, format, rng, storage-safe helpers, dll.
│   │   ├── store.js           # State in-memory, boards, daily prefix, prefs, skor, hidrasi/simpan Firestore.
│   │   ├── router.js          # Hash router, prepare hook, exit guard, render/cleanup view.
│   │   ├── loader.js          # Lazy script loader klasik, cache promise, versioned URL.
│   │   ├── cloud.js           # Firestore/Auth adapter, status, save/fetch, memo/ns helpers.
│   │   ├── firebase-config.js # Config Firebase web publik + opsi SDK.
│   │   ├── identity.js        # Identitas terpusat tamu/terdaftar/legacy; sumber UID/nama/avatar.
│   │   ├── profile-ui.js      # Dialog profil bersama (buat/aktifkan/edit).
│   │   ├── room.js            # Room duel G1-G4 (duels, knowledge_duels, advmath_duels, memo_duels).
│   │   ├── net.js             # NetAdapter generik untuk room pesan G6/G7/G8 (refleks/kata/susun).
│   │   ├── ui.js              # Toast, modal, confirm, leaderboard, empty state, confetti, avatar picker.
│   │   └── audio.js           # WebAudio SFX sintetis, tanpa asset audio.
│   ├── data/
│   │   ├── *-core.js          # Logika murni/domain, dapat diuji Node.
│   │   ├── ns-*.js            # Domain Nusantara Sirna.
│   │   ├── words.js           # Kamus G7 (hasil generator; jangan edit tangan).
│   │   ├── susun-words.js     # Kamus G8 (hasil generator; jangan edit tangan).
│   │   ├── knowledge.js       # Bank soal G2 (besar, lazy).
│   │   ├── advmath.js         # Generator/bank G3 (lazy).
│   │   └── piksel-config.js, piksel-tracks.js
│   └── game-*.js              # UI/game flow per game; daftar rute via R.register.
└── tools/                     # Server statis, validator, generator, simulator, test runner.
```

## 3. Konvensi & Pola Kode

### 3.1 Modul & Namespace
- Setiap file JS dibungkus IIFE: `(function () { 'use strict'; ... })();`
- Namespace global tunggal: `window.GH = window.GH || {};`
- Ekspor modul lewat `GH.<nama>`: `GH.util`, `GH.store`, `GH.router`, `GH.cloud`, `GH.kataCore`, `GH.gameKata`, dll.
- Jangan menambah global baru di luar `window.GH` kecuali sudah ada alasan kuat dan terdokumentasi.

### 3.2 Gaya Bahasa JS
- Gunakan `var` dan function expression/declaration gaya klasik; jangan `let/const/class/arrow` di kode aplikasi existing kecuali ada migrasi repo-wide yang disengaja (saat ini tidak).
- Indentasi 2 spasi untuk `js/core/` dan `js/game-*.js`; beberapa `js/data/*-core.js` memakai 4 spasi — **ikuti gaya file yang sedang diedit**.
- String UI dan komentar berbahasa Indonesia yang jelas.
- Hindari dependensi DOM/jaringan di `js/data/*-core.js`; file core harus bisa diuji dengan `require()`/Node.

### 3.3 Routing & Lazy Loading
- Route didefinisikan oleh `R.register(route, { render, enter, leave, isActive, confirmLeave })`.
- `ROUTE_SCRIPTS` di `js/app.js` memetakan route ke skrip yang dimuat malas lewat `GH.loader.load`.
- `MODULE_FOR_ROUTE` menentukan modul yang harus ada sebelum route dipakai.
- G1/G4/G5 tetap eager di `index.html`; jangan ubah tanpa alasan kuat dan uji regresi.
- Cache busting: naikkan `?v=` di `index.html`, `GH_LOAD_VERSION` di `js/core/loader.js`, dan `?v=stub-...` + `GH_LOAD_VERSION` di `harness-g1g3.html` bersamaan saat aset cache berubah.

### 3.4 State & Data
- `GH.store` adalah state in-memory selama tab terbuka.
- Data user permanen hanya ke Firestore melalui `GH.cloud`; tamu tidak menulis dokumen permanen.
- Gunakan helper normalisasi/validasi yang sudah ada (`cleanName`, `clampInt`, `truncate`, dsb.) saat menulis payload cloud.
- Board key, daily prefix, dan prefs harus didaftarkan di `store.js` saat menambah mode/game.

### 3.5 UI & Keamanan Render
- Escape semua teks user/dinamis dengan `U.esc()` sebelum masuk HTML string.
- Gunakan komponen bersama dari `GH.ui` bila cocok: `toast`, `modal`, `confirm`, `alert`, `leaderboard`, `emptyState`.
- Pastikan kontrol punya label/`aria-label`, status penting bisa diumumkan (`aria-live`), dan fokus terlihat.
- Jangan pakai `eval`, `innerHTML` dengan data mentah tak-escaped, atau pola yang melewati sanitasi sederhana proyek.

### 3.6 CSS & Responsivitas
- Pakai token dari `css/tokens.css`; hindari hardcode warna/spasi bila token sudah ada.
- Pertahankan `:focus-visible` dan `prefers-reduced-motion`.
- Target sentuh minimal 44x44 px pada kontrol interaktif utama.
- Hindari overflow horizontal; periksa layout mobile portrait/landscape untuk perubahan UI.
- Gunakan `dvh/svh` dan safe-area seperlunya, mengikuti pola yang sudah ada.
- `css/glass.css` adalah overlay kaca global yang dimuat terakhir; jangan ubah selector gameplay/state di CSS domain saat mengubah gaya kaca.
- Permukaan kaca memakai `backdrop-filter` + border transparan; warna state gameplay (`is-correct`, `is-filled`, `is-lit`, dll.) sengaja dikecualikan agar tetap terbaca.
- Modal memakai animasi `fade-only` agar geometri final stabil di landscape pendek; jangan kembalikan animasi `modalIn` yang menggeser DIM.
- Sertakan fallback `forced-colors` dan `prefers-reduced-motion` bila menambah efek kaca baru.

### 3.7 Error Handling & Logging
- Tangani kegagalan cloud/network dengan pesan Indonesia yang bisa dipahami user.
- Gunakan `GH.cloud.describeError()`/`U.niceError()` bila relevan.
- Jangan menambah `console.log` di jalur produksi. `console.warn/error` hanya untuk kasus error nyata yang berguna.
- Jangan menelan error kritis diam-diam tanpa mempengaruhi state UI yang aman.

## 4. Perintah Penting

Jalankan dari root repo: `C:\Users\USER\OneDrive\Dokumen\Default Project`.

### Server lokal
```powershell
node tools/serve-static.js 4173
```
Default port `8123` jika argumen tidak diberi.

### Uji Node (tanpa browser)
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

### Uji browser (butuh server `http://127.0.0.1:4173/` dan Edge/Chrome path yang didukung runner)
```powershell
node tools/test-lazy-routes.js
node tools/test-regresi-g1g5.js
node tools/test-fitur-g6g9.js
node tools/test-mobile-usability.js
node tools/test-memo-browser.js
node tools/test-input-stabilitas.js
node tools/test-glassmorphism.js
node tools/test-single-screen.js
node tools/test-single-screen.js --guest
node tools/test-guest-alert.js
```

Runner pengukuran geometri (`test-fitur-g6g9.js`) menunggu `document.fonts.ready`
sebelum mengukur posisi toggle, agar font yang datang belakangan tidak
menghasilkan gagal palsu. `tools/test-single-screen.js` juga menunggu font siap,
animasi masuk (260 ms), dan sampler `stableLayout` (posisi elemen bermain diam
minimal 2 sampel) selesai sebelum mengukur, lalu memeriksa scroll halaman,
kontrol di luar viewport, dan isi shell yang terpotong pada 9 game × 8 viewport.
Varian `--guest` memakai harness tanpa profil dan menulis bukti terpisah;
`tools/test-guest-alert.js` memeriksa banner hub, guest notice lobby, dan
ketiadaan guest alert/tombol profil header di state bermain aktif.

### Verifikasi cepat file JS yang diubah
```powershell
node --check js/path/file.js
```

## 5. Guardrails (Larangan Keras)

1. **Jangan ubah kode aplikasi saat tugas hanya dokumentasi/audit**, kecuali diminta eksplisit.
2. **Firestore adalah satu-satunya penyimpanan data user.** Jangan tambah `localStorage`/`sessionStorage` untuk data pemain.
3. **Jangan tambah dependency/npm/build step/ES module.** Pertahankan arsitektur skrip statis.
4. **Jangan ubah gameplay G1-G5** tanpa permintaan eksplisit. Perbaikan loader/UI harus lulus regresi G1-G5.
5. **Jangan publish Firestore rules** tanpa perintah eksplisit pemilik. Laporkan jika rules perlu update manual.
6. **Jangan edit hasil generator secara manual** (`words.js`, `susun-words.js`, dll.). Perbaiki generator + jalankan validator.
7. **Jangan lemahkan tes** agar lulus. Perbaiki akar masalah atau laporkan blocker apa adanya.
8. **Jangan hapus aksesibilitas/performa yang sudah ada**: skip link, `lang="id"`, `aria-live`, focus-visible, reduced-motion, lazy loading data besar.
9. **Jangan klaim terverifikasi** untuk hal yang belum diuji (dua klien nyata, sentuh fisik, keyboard virtual nyata, browser/device tertentu).
10. **Patuhi keputusan produk yang sudah ditetapkan.** Jangan buat fitur yang ditolak/ditunda tanpa instruksi baru pemilik. Keputusan aktif: Bonus Adik G6 **ditolak total**; Pemindai Kata G7 **tidak boleh menampilkan daftar kandidat/bocoran** (maks. metrik non-spoiler di latihan jika diminta); jeda solo G8 **tidak boleh mengubah timer/skor resmi**; fase lanjut Piksel **ditunda sampai rasa kemudi A1 solid**.

## 6. AI Workflow SOP

Setiap tugas baru wajib mengikuti urutan ini:

1. **Baca konteks dulu**
   - Baca `agents.md`, `README.md`, dan file yang relevan dengan tugas.
   - Untuk perubahan game: baca `js/game-*.js`, `js/data/*-core.js`, CSS terkait, route di `js/app.js`, store/cloud/rules bila menyentuh data.
2. **Petakan dampak**
   - Identifikasi apakah perubahan menyentuh UI, state, cloud, rules, cache version, atau generator.
   - Cek risiko regresi G1-G5, lazy loading, dan anggaran JS awal.
3. **Buat rencana kecil yang bisa diverifikasi**
   - Tentukan file yang akan diubah.
   - Tentukan tes/validator yang relevan.
4. **Implementasi minimal dan konsisten**
   - Ikuti pola file existing.
   - Pisahkan logika murni dari UI bila memungkinkan.
   - Jangan sentuh area di luar scope.
5. **Verifikasi**
   - Jalankan `node --check` untuk JS yang diubah.
   - Jalankan uji Node relevan; jalankan browser test relevan jika perubahan UI/flow.
   - Jika ada tes menggantung/diblokir lingkungan, laporkan faktanya dengan alasan.
6. **Update dokumen/bukti**
   - Perbarui `agents.md`/`AGENTS.md` bila ada perubahan proses, struktur, aturan, atau status penting.
   - Perbarui `README.md`, `docs/matriks-fungsi.md`, bukti, atau laporan bila perilaku/coverage berubah.
   - Naikkan versi cache bila aset yang di-cache berubah.
7. **Laporan akhir**
   - Sebut file yang diubah, verifikasi yang dijalankan, hasil, risiko/residual, dan apakah ada rules Firestore yang perlu update manual.
   - Jangan push ke remote selain yang diminta user; untuk repo ini ikuti instruksi push `gemigemi main` bila diminta.

## 7. Fakta Operasional Penting

- **Cache version saat ini:** `index.html` `?v=50`, `js/core/loader.js` `GH_LOAD_VERSION = '50'`, `harness-g1g3.html` `?v=stub-1796402552594`.
- **Gaya UI saat ini:** glassmorphism lewat `css/glass.css` (dimuat terakhir). Bukti computed style di `docs/bukti-glassmorphism.md`: 10/10 rute LULUS dan modal 844×390 LULUS; penilaian estetika visual belum diotomatisasi.
- **Penyederhanaan UI 2026-12-02:** hub dan lobby G1–G9 dirapikan dengan prinsip content-first + progressive disclosure. Yang dihapus hanya presentasi berulang/teknis (badge hero, indeks/glow kartu, panel rekor duplikat, kartu aturan duplikat, panel seed harian, toggle debug G6, meter FPS G9, banner profil aktif di hub). Fitur, progres, papan skor, profil, duel, dan penyimpanan tetap utuh; aturan detail dipindah ke `<details>`/dialog. Bukti regresi: `test-lazy-routes`, `test-regresi-g1g5`, `test-fitur-g6g9`, `test-mobile-usability`, `test-input-stabilitas`, `test-glassmorphism` semua LULUS.
- **Single-screen gameplay 2026-12-03:** state bermain G1–G9 memakai lapisan `css/play-fit.css` (dimuat setelah CSS domain, sebelum `glass.css`) agar shell setinggi satu viewport, area bermain terbesar, dan kontrol utama terlihat tanpa scroll pada 320×568–1280×800. Lobby tetap bisa digulir; gerbang rotasi G5/G9 tetap. Bukti `docs/bukti-single-screen.md`: 72/72 kombinasi LULUS; mode tamu `docs/bukti-single-screen-guest.md`: 72/72 LULUS. G5 tetap memakai panggung tetap 1280×720 yang diskalakan, jadi gameplay portrait G5 masih ditunda.
- **Guest alert 2026-12-04:** peringatan tamu hanya tampil di banner hub (tanpa profil) dan guest notice pada lobby tiap game. `UI.gameHeader()` hanya merender tombol “Buat Profil”/guest notice bila opsi `guestNotice` aktif; state bermain aktif, pergantian ronde/level, dan menu saat bermain tidak menampilkan guest alert. G6/G7/G8/G9 memakai opt-in pada beranda/lobby masing-masing; G5 identity panel memakai petunjuk netral. Notifikasi gameplay (feedback jawaban, status, konfirmasi, hasil) tetap utuh. Bukti `docs/bukti-guest-alert.md`: 19/19 LULUS.
- **Anggaran JS awal:** 1.258.291 byte; hasil terakhir 777.519 byte dari 28 skrip awal.
- **Remote push yang diminta:** `gemigemi https://github.com/binbonnn/gemigemi.git`, branch `main`.
- **Rules Firestore:** sudah dipublish 2026-11-30; perubahan gaya kaca, penyederhanaan UI, tata letak single-screen, dan aturan tampil guest alert tidak mengubah rules dan tidak memerlukan update manual.
- **Known gaps:** `test-memo-browser.js` diketahui bisa menggantung; runner browser punya path Edge hardcoded; deteksi tumpang-tindih/teks terpotong otomatis masih terbatas; beberapa verifikasi fisik/device nyata (sentuh, iOS/Android, notch, keyboard virtual, dua klien) belum dilakukan.
