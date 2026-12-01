# Bukti T3 — tautan langsung dan refresh semua rute

Dihasilkan oleh `node tools/test-lazy-routes.js` memakai Edge headless + CDP
terhadap `harness-g1g3.html` pada `http://127.0.0.1:4173/` pada 2026-12-01T09:02:59.857Z.
Log console tipe `error`/`warning` dan exception dikumpulkan per rute.

| Rute | Label | Tautan langsung | Panjang teks | # skrip di DOM | Skrip malas termuat | Error/warning console |
|---|---|---:|---:|---:|---|---|
| `#/hub` | Beranda | LULUS | 2669 | 32 | — | 0 |
| `#/multiply` | Perkalian 1–10 | LULUS | 1407 | 32 | — | 0 |
| `#/knowledge` | Pengetahuan Dasar | LULUS | 1649 | 33 | — | 0 |
| `#/advmath` | Perkalian Lanjutan | LULUS | 1554 | 34 | — | 0 |
| `#/memo` | Memo Mayhem | LULUS | 1536 | 34 | — | 0 |
| `#/nusantara` | Nusantara Sirna | LULUS | 2113 | 34 | — | 0 |
| `#/refleks` | Duel Refleks | LULUS | 717 | 36 | — | 0 |
| `#/kata` | Tebak Kata Angkasa | LULUS | 622 | 39 | — | 0 |
| `#/susun` | Susun Kata | LULUS | 897 | 42 | — | 0 |
| `#/piksel` | Piksel Prix | LULUS | 2541 | 46 | — | 0 |

## Refresh halaman saat berada di rute

| Rute | Refresh | Error/warning console |
|---|---|---|
| `#/refleks` | LULUS | 0 |
| `#/kata` | LULUS | 0 |
| `#/susun` | LULUS | 0 |
| `#/piksel` | LULUS | 0 |
| `#/multiply` | LULUS | 0 |

**Ringkasan:** LULUS — 15 pemeriksaan bersih.

Versi pemuat: `stub-1796051400003`.
