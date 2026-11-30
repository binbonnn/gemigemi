# Bukti uji Node (logika murni, aturan, dan ukuran)

Dihasilkan dengan menjalankan runner di bawah satu per satu pada 2026-11-29T21:33:17+07:00, lalu dijalankan ulang pada 2026-11-30 setelah audit UI G6–G9, setelah audit kegunaan ponsel, dan setelah perbaikan kedip input G7/G8. Hasil tetap 22/22 exit 0.
Semua perintah dijalankan dari akar proyek. `test-memo-browser.js` sengaja dikecualikan karena dikenal menggantung.

| Perintah | Exit | Ringkasan |
|---|---:|---|
| `node tools/validate-rules.js` | 0 | OK: struktur seimbang (1.168 baris, 46 fungsi, 41 `match`, 141 `allow`), semua `allow` di dalam `match` |
| `node tools/test-rules-boundaries.js` | 0 | Batas validator G6–G8: 31 lulus, 0 gagal. Penerjemah subset Rules, **bukan** Firebase Emulator |
| `node tools/validate-words.js` | 0 | VALIDASI LULUS — bentuk, duplikat, dan blokir baik; laporan 50 sampel per panjang ditulis ke `docs/laporan-kata.md` |
| `node tools/validate-susun-words.js` | 0 | Simulasi: median kata 87, median skor 780; validasi 0 gagal, 0 catatan; laporan ditulis ke `docs/laporan-susun-kata.md` |
| `node tools/simulate-racks.js` | 0 | Target L3.2: median kata 35–90, median skor 600–1800, waktu rak < 100 ms |
| `node tools/test-kata-core.js` | 0 | Ringkasan: 43 lulus, 0 gagal, 43 kasus (termasuk 7 uji T1 dan 365 hari tanpa pengulangan) |
| `node tools/test-refleks-core.js` | 0 | 20 kasus lulus — false start, kartu, WO, determinisme, `consistency([200,200,200]) = 0`, `rankTitle(190) = Kilat` |
| `node tools/test-susun-core.js` | 0 | Ringkasan akhir: 23 lulus, 0 gagal, 23 kasus |
| `node tools/test-piksel-core.js` | 0 | Ringkasan: 13 lulus, 0 gagal, 13 kasus |
| `node tools/test-piksel-tracks.js` | 0 | Ringkasan: 12 lulus, 0 gagal, 12 kasus |
| `node tools/measure-initial-js.js` | 0 | LULUS — 28 skrip awal, 777.519 byte (0,74 MiB), batas 1.258.291 byte |
| `node tools/test-memo-core.js` | 0 | OK — generator dan skor semua kind |
| `node tools/test-memo-cloud-stub.js` | 0 | OK — cloud adapter memakai UID rebuild, idempoten, dan tidak menyentuh produksi |
| `node tools/test-ns-core.js` | 0 | RINGKASAN 102 lulus, 0 gagal |
| `node tools/test-ns-boss.js` | 0 | RINGKASAN 24 lulus, 0 gagal |
| `node tools/test-ns-cloud-stub.js` | 0 | RINGKASAN 18 lulus, 0 gagal; tamu tidak menulis data permanen |
| `node tools/test-ns-data.js` | 0 | OK — 40 karakter, 16 sinergi, 8 komandan, 9 arena, 135 boss |
| `node tools/test-ns-fx.js` | 0 | RINGKASAN 114 lulus, 0 gagal |
| `node tools/test-ns-id.js` | 0 | RINGKASAN 33 lulus, 0 gagal |
| `node tools/test-ns-match.js` | 0 | RINGKASAN 43 lulus, 0 gagal |
| `node tools/test-ns-schema.js` | 0 | RINGKASAN 34 lulus, 0 gagal |
| `node tools/test-ns-upgrade.js` | 0 | RINGKASAN 24 lulus, 0 gagal |

**Ringkasan:** 22/22 runner exit 0; tidak ada yang gagal.

Catatan: `test-lazy-routes.js`, `test-regresi-g1g5.js`, `test-fitur-g6g9.js`, `test-mobile-usability.js`, dan `test-input-stabilitas.js` memakai browser dan dibuktikan terpisah di
`docs/bukti-t3-rute.md`, `docs/bukti-regresi-g1g5.md`, `docs/bukti-fitur-g6g9.md`, `docs/bukti-mobile-usability.md`, dan `docs/bukti-input-stabilitas.md`. Kelima runner browser bukan runner Node dan tidak termasuk 22/22 di atas.
