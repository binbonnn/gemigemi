# Bukti pengujian kegunaan ponsel (browser)

Dihasilkan oleh `node tools/test-mobile-usability.js` dengan Edge headless + CDP pada 2026-11-30T12:39:46.515Z.
Harness `harness-g1g3.html?registered=1&shared=1` memakai stub Firestore/Auth; tidak ada penulisan produksi.
Enam viewport potret dan dua landscape ponsel diuji dengan DPR 2 serta emulasi sentuh.

## Ringkasan

- Pemeriksaan route × viewport: **80**.
- Total kontrol terlihat: **1488**.
- Target sentuh di bawah 44×44 CSS px: **0**.
- Teks kontrol di bawah 12 px: **0**.
- Kontrol keluar layar (horizontal): **0**.
- Input terlihat tanpa label: **0**.
- Modal, gerbang G5, overlay G9, dan fokus F2: lihat tabel khusus.
- Ringkasan: **LULUS**.

## Detail route × viewport

| Viewport | Route | Kontrol | <44 px | <12 px | Overflow | Label input | Status |
|---|---|---:|---:|---:|---|---:|---|
| 320×568 | hub | 31 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | multiply | 14 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | knowledge | 8 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | advmath | 14 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | memo | 29 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | nusantara | 24 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | refleks | 16 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | kata | 16 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | susun | 16 | 0 | 0 | tidak | 0 | LULUS |
| 320×568 | piksel | 18 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | hub | 31 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | multiply | 14 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | knowledge | 8 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | advmath | 14 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | memo | 29 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | nusantara | 24 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | refleks | 16 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | kata | 16 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | susun | 16 | 0 | 0 | tidak | 0 | LULUS |
| 360×640 | piksel | 18 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | hub | 31 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | multiply | 14 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | knowledge | 8 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | advmath | 14 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | memo | 29 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | nusantara | 24 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | refleks | 16 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | kata | 16 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | susun | 16 | 0 | 0 | tidak | 0 | LULUS |
| 375×667 | piksel | 18 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | hub | 31 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | multiply | 14 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | knowledge | 8 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | advmath | 14 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | memo | 29 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | nusantara | 24 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | refleks | 16 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | kata | 16 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | susun | 16 | 0 | 0 | tidak | 0 | LULUS |
| 390×844 | piksel | 18 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | hub | 31 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | multiply | 14 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | knowledge | 8 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | advmath | 14 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | memo | 29 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | nusantara | 24 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | refleks | 16 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | kata | 16 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | susun | 16 | 0 | 0 | tidak | 0 | LULUS |
| 412×915 | piksel | 18 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | hub | 31 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | multiply | 14 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | knowledge | 8 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | advmath | 14 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | memo | 29 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | nusantara | 24 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | refleks | 16 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | kata | 16 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | susun | 16 | 0 | 0 | tidak | 0 | LULUS |
| 430×932 | piksel | 18 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | hub | 31 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | multiply | 14 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | knowledge | 8 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | advmath | 14 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | memo | 29 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | nusantara | 24 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | refleks | 16 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | kata | 16 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | susun | 16 | 0 | 0 | tidak | 0 | LULUS |
| 667×375 | piksel | 18 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | hub | 31 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | multiply | 14 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | knowledge | 8 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | advmath | 14 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | memo | 29 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | nusantara | 24 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | refleks | 16 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | kata | 16 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | susun | 16 | 0 | 0 | tidak | 0 | LULUS |
| 844×390 | piksel | 18 | 0 | 0 | tidak | 0 | LULUS |

## Modal.setelan

| Viewport | Dalam layar | Body bisa digulir | Tombol Tutup | Status |
|---|---|---|---|---|
| 320×568 | true | true | 46×46 | LULUS |
| 844×390 | true | true | 46×46 | LULUS |

## Gerbang G5 (layar terlalu kecil)

| Viewport | Tampak | Judul | Tombol kembali | Ukuran | Klik memunculkan dialog/hub | Status |
|---|---|---|---|---|---|---|
| 320×568 | true | Layar terlalu kecil untuk G5 | true | 137×44 | dialog: Keluar dari Nusantara Sirna? | LULUS |
| 844×390 | true | Layar terlalu kecil untuk G5 | true | 137×44 | dialog: Keluar dari Nusantara Sirna? | LULUS |

## Overlay landscape G9

Overlay wajib tampil di potret; di landscape yang didukung overlay sengaja disembunyikan.

| Viewport | Diharapkan | Tampak | Tombol | Tombol <44 px | Dismiss bekerja | Status |
|---|---|---|---:|---:|---|---|
| 320×568 | tampil | true | 2 | 0 | true | LULUS |
| 844×390 | tersembunyi | false | 2 | 2 | true | LULUS |

## Fokus panel F2

| Viewport | Fokus ke Tutup saat dibuka | Panel tertutup | Fokus kembali ke pembuka | Status |
|---|---|---|---|---|
| 320×568 | true | true | true | LULUS |
| 844×390 | true | true | true | LULUS |

Catatan: sentuh fisik, notches/rounded corners nyata, keyboard virtual, dan alur dua klien tidak diuji otomatis.
