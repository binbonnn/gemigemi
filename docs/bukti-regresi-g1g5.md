# Bukti regresi browser G1–G5

Dihasilkan oleh `node tools/test-regresi-g1g5.js` dengan Edge headless + CDP pada 2026-12-04T16:36:44.521Z.
Setiap game dibuka dari tautan langsung `#/rute`, tombol mulai ditekan, satu sesi diselesaikan, lalu layar hasil diperiksa.
Harness memakai stub Firestore/Auth dan countdown instan; tidak ada penulisan ke produksi.

| Game | Rute | Mulai → selesai | Layar hasil | Ringkasan state | Error/warning console |
|---|---|---|---|---|---|
| Perkalian 1–10 | `#multiply` | LULUS | terlihat | {"screen":"result","count":10,"correct":10,"mistakes":0,"burned":0} | 0 |
| Pengetahuan Dasar | `#knowledge` | LULUS | terlihat | {"screen":"result","answered":1,"correct":1,"score":1} | 0 |
| Perkalian Lanjutan | `#advmath` | LULUS | terlihat | {"screen":"result","count":10,"correct":10,"mistakes":0,"burned":0} | 0 |
| Memo Mayhem | `#memo` | LULUS | terlihat | {"screen":"result","rounds":1} | 0 |
| Nusantara Sirna | `#nusantara` | LULUS | terlihat | {"screen":"result","victory":false,"rounds":0,"score":0} | 0 |

## Keterangan

- **Perkalian 1–10**: 10 jawaban dikirim. Hasil: Belum disimpanUji Pemain, waktumu 00:05Waktu murni tanpa penalti. 10 dari 10 soal benar dengan 0 kesalahan.Waktu aktual00:05Kesalahan0#1🏆 Kamu yang pertama di papan iniSimpan hasi.
- **Pengetahuan Dasar**: 1 jawaban dikirim. Hasil: Belum disimpan1,0 poinUji Pemain · 1 benar · akurasi 100% dalam 60 detik.Benar1Hint0Hangus0Terjawab1Streak terbaik1×Akurasi100%#1🏆 Kamu yang pertama di papan iniSimpan hasilmu unt.
- **Perkalian Lanjutan**: 10 jawaban dikirim. Hasil: Belum disimpanUji Pemain, waktumu 00:04Waktu aktual 00:04 + penalti 0 detik. 10 dari 10 soal benar.Waktu aktual00:04Penalti+0 dtkBenar10/10Hangus0Hint0#1🏆 Kamu yang pertama di pap.
- **Memo Mayhem**: 44 jawaban dikirim. Hasil: Selesai275 poinUji Pemain · Latihan · Mudah. 1 dari 1 ronde benar.Benar1Salah0Kombo terbaik1×Akurasi100%Hint0Mode latihan tidak disimpan.Main lagiDashboardPapan skorPeringkat lokal.
- **Nusantara Sirna**: kalah dipaksa jawaban dikirim. Hasil: Belum masuk papan skorSenapati gugur.Sen memimpin Pelataran Keraton Wirasana hingga pupuh 0. Skor disimpan setelah mencapai minimal pupuh 3.Skor0Pupuh tercapai0HP tersisa0 / 100Keb.

**Ringkasan:** LULUS — 5 game tanpa regresi dan 0 error/warning console..
