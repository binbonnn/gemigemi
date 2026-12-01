# Bukti glassmorphism (browser)

Dihasilkan oleh `node tools/test-glassmorphism.js` dengan Edge headless + CDP pada 2026-12-01T09:02:40.224Z.
Harness `harness-g1g3.html?registered=1&shared=1` memakai stub Firestore/Auth; tidak ada penulisan produksi.
Bukti ini memeriksa **pemasangan gaya kaca** (computed style), bukan penilaian estetika visual.

## Ringkasan

- Versi pemuat: `stub-1796051400003`.
- Overlay kaca terpasang di 10/10 rute; latar bergradien dan header buram di semua rute.
- Modal landscape pendek memakai animasi `fadeIn`, tetap dalam layar, bisa digulir, tombol Tutup ≥44 px.
- Pengecualian state gameplay, reduced-motion, dan forced-colors hadir di sumber CSS.
- Ringkasan: **LULUS**.

## Detail per rute

| Rute | Label | Siap | Elemen dengan `backdrop-filter: blur()` | Header buram | Latar gradien | Sheen tombol | Error/warning console |
|---|---|---|---:|---|---|---|---:|
| `#/hub` | Beranda | LULUS | 30 | ya | ya | ya | 0 |
| `#/multiply` | Perkalian 1–10 | LULUS | 12 | ya | ya | ya | 0 |
| `#/knowledge` | Pengetahuan Dasar | LULUS | 13 | ya | ya | ya | 0 |
| `#/advmath` | Perkalian Lanjutan | LULUS | 12 | ya | ya | ya | 0 |
| `#/memo` | Memo Mayhem | LULUS | 13 | ya | ya | ya | 0 |
| `#/nusantara` | Nusantara Sirna | LULUS | 18 | ya | ya | ya | 0 |
| `#/refleks` | Duel Refleks | LULUS | 5 | ya | ya | ya | 0 |
| `#/kata` | Tebak Kata Angkasa | LULUS | 5 | ya | ya | ya | 0 |
| `#/susun` | Susun Kata | LULUS | 2 | ya | ya | ya | 0 |
| `#/piksel` | Piksel Prix | LULUS | 5 | ya | ya | ya | 0 |

Contoh permukaan yang teramati: .site-head → blur(20px) saturate(1.5); .panel → blur(18px) saturate(1.45).

## Modal 844×390

| Animasi | Backdrop blur | Dalam layar | Body bisa digulir | Tutup (px) | Hasil |
|---|---|---|---|---:|---|
| `fadeIn` | ya | ya | ya | 46 | LULUS |

## Pemeriksaan sumber `css/glass.css`

| Aspek | Hasil |
|---|---|
| token kaca | ada |
| blur + saturate | ada |
| pengecualian state gameplay | ada |
| animasi modal fade-only | ada |
| reduced-motion | ada |
| forced-colors fallback | ada |

**Batas bukti:** runner ini tidak menilai rasa/kecantikan desain, tidak memakai perangkat sentuh fisik,
iOS Safari/Android Chrome nyata, notched device, keyboard virtual nyata, atau alur dua klien nyata.
