# Bukti stabilitas input G7/G8 (browser)

Dihasilkan oleh `node tools/test-input-stabilitas.js` dengan Edge headless + CDP pada 2026-12-01T08:48:41.465Z.
Setiap langkah memeriksa identitas simpul DOM yang sama (header, papan, keyboard, entri, dan ubin), bukan hanya teks yang tampak.
G7 juga menghitung mutasi `childList` pada anak langsung konten: harus 0 saat mengetik dan backspace.
Harness `harness-g1g3.html?registered=1&shared=1` memakai stub Firestore/Auth; tidak ada penulisan produksi.

| Game | Aksi | Entri diharapkan | Entri tampak | Simpul hilang | Ubin berubah | Mutasi childList | Console | Status |
|---|---|---|---|---:|---:|---:|---|---|
| Tebak Kata Angkasa | ketik k | K | K | 0 | 0 | 0 | 0 | LULUS |
| Tebak Kata Angkasa | ketik a | KA | KA | 0 | 0 | 0 | 0 | LULUS |
| Tebak Kata Angkasa | ketik m | KAM | KAM | 0 | 0 | 0 | 0 | LULUS |
| Tebak Kata Angkasa | ketik a | KAMA | KAMA | 0 | 0 | 0 | 0 | LULUS |
| Tebak Kata Angkasa | ketik r | KAMAR | KAMAR | 0 | 0 | 0 | 0 | LULUS |
| Tebak Kata Angkasa | backspace | KAMA | KAMA | 0 | 0 | 0 | 0 | LULUS |
| Tebak Kata Angkasa | backspace | KAM | KAM | 0 | 0 | 0 | 0 | LULUS |
| Susun Kata | ubin 0 | A | A | 0 | 0 | 0 | 0 | LULUS |
| Susun Kata | ubin 1 | AA | AA | 0 | 0 | 0 | 0 | LULUS |
| Susun Kata | ubin 2 | AAK | AAK | 0 | 0 | 0 | 0 | LULUS |
| Susun Kata | backspace | AA | AA | 0 | 0 | 0 | 0 | LULUS |

**Ringkasan:** LULUS — 2 game, 11 langkah input tanpa penggantian simpul utama, tanpa mutasi `childList` di G7, dan tanpa error/warning console..

Catatan: bukti ini memakai event keyboard sintetis dan klik DOM di Edge headless. Sentuh fisik dan keyboard virtual nyata belum diuji.
