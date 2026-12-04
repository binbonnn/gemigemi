# Bukti single-screen gameplay (tamu)

Dihasilkan oleh `node tools/test-single-screen.js --guest` dengan Edge headless + CDP pada 2026-12-04T16:29:18.189Z.

Mode identitas: **tamu** (tanpa profil terdaftar).

Runner memakai `harness-g1g3.html` (stub Firestore/Auth) dan menjalankan state bermain asli tiap game: G1–G3 kuis, G4 Memo, G5 battle, G6 arena, G7 papan kata, G8 papan susun, G9 kanvas mengemudi. Gerbang rotasi G5/G9 ditutup otomatis sebelum pengukuran.

## Ringkasan

- Total kombinasi game × viewport: **72**
- Lulus: **72**
- Gagal: **0**
- Viewport: 320×568, 360×640, 375×667, 390×844, 412×915, 430×932, 844×390, 1280×800

Ambang: `scrollWidth > lebar + 1` dan `scrollHeight > tinggi + 1` dianggap gagal. Kontrol interaktif yang terlihat juga harus berada di dalam viewport. Isi `.game-shell` yang melebihi tinggi shell dianggap terpotong.

## Matriks game × viewport

| Game | Viewport | scrollW / lebar | scrollH / tinggi | Kontrol luar | Shell terpotong | Status |
|---|---|---|---|---|---|---|
| G1 Perkalian 1–10 | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G2 Pengetahuan Dasar | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G3 Perkalian Lanjutan | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G4 Memo Mayhem | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G5 Nusantara Sirna | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G6 Duel Refleks | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G7 Tebak Kata Angkasa | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G8 Susun Kata | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G9 Piksel Prix | 320×568 | 320 / 320 | 568 / 568 | 0 | tidak | LULUS |
| G1 Perkalian 1–10 | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G2 Pengetahuan Dasar | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G3 Perkalian Lanjutan | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G4 Memo Mayhem | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G5 Nusantara Sirna | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G6 Duel Refleks | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G7 Tebak Kata Angkasa | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G8 Susun Kata | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G9 Piksel Prix | 360×640 | 360 / 360 | 640 / 640 | 0 | tidak | LULUS |
| G1 Perkalian 1–10 | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G2 Pengetahuan Dasar | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G3 Perkalian Lanjutan | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G4 Memo Mayhem | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G5 Nusantara Sirna | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G6 Duel Refleks | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G7 Tebak Kata Angkasa | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G8 Susun Kata | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G9 Piksel Prix | 375×667 | 375 / 375 | 667 / 667 | 0 | tidak | LULUS |
| G1 Perkalian 1–10 | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G2 Pengetahuan Dasar | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G3 Perkalian Lanjutan | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G4 Memo Mayhem | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G5 Nusantara Sirna | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G6 Duel Refleks | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G7 Tebak Kata Angkasa | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G8 Susun Kata | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G9 Piksel Prix | 390×844 | 390 / 390 | 844 / 844 | 0 | tidak | LULUS |
| G1 Perkalian 1–10 | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G2 Pengetahuan Dasar | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G3 Perkalian Lanjutan | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G4 Memo Mayhem | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G5 Nusantara Sirna | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G6 Duel Refleks | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G7 Tebak Kata Angkasa | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G8 Susun Kata | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G9 Piksel Prix | 412×915 | 412 / 412 | 915 / 915 | 0 | tidak | LULUS |
| G1 Perkalian 1–10 | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G2 Pengetahuan Dasar | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G3 Perkalian Lanjutan | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G4 Memo Mayhem | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G5 Nusantara Sirna | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G6 Duel Refleks | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G7 Tebak Kata Angkasa | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G8 Susun Kata | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G9 Piksel Prix | 430×932 | 430 / 430 | 932 / 932 | 0 | tidak | LULUS |
| G1 Perkalian 1–10 | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G2 Pengetahuan Dasar | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G3 Perkalian Lanjutan | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G4 Memo Mayhem | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G5 Nusantara Sirna | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G6 Duel Refleks | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G7 Tebak Kata Angkasa | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G8 Susun Kata | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G9 Piksel Prix | 844×390 | 844 / 844 | 390 / 390 | 0 | tidak | LULUS |
| G1 Perkalian 1–10 | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |
| G2 Pengetahuan Dasar | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |
| G3 Perkalian Lanjutan | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |
| G4 Memo Mayhem | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |
| G5 Nusantara Sirna | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |
| G6 Duel Refleks | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |
| G7 Tebak Kata Angkasa | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |
| G8 Susun Kata | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |
| G9 Piksel Prix | 1280×800 | 1280 / 1280 | 800 / 800 | 0 | tidak | LULUS |

## Temuan

- Tidak ada overflow atau kontrol keluar viewport.

### Wadah yang isinya terpotong

- 844×390 G2 Pengetahuan Dasar `.rapid-question` terpotong (236 > 227)
- 844×390 G6 Duel Refleks `.rf-arena` terpotong (126 > 124)
- 844×390 G8 Susun Kata `.su-found` terpotong (48 > 29)
- 1280×800 G6 Duel Refleks `.rf-arena` terpotong (126 > 124)

## Catatan

Uji ini mengukur geometri DOM di Edge headless dengan emulasi perangkat. Sentuh fisik, keyboard virtual nyata, notch/ safe-area perangkat asli, dan dua klien nyata belum tercakup. G5 dan G9 memang menampilkan gerbang rotasi di ponsel portrait; gerbang ditutup otomatis agar panggung bermain tetap terukur.
