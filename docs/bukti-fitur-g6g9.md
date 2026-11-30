# Bukti fitur dan tombol G6–G9 (browser)

Dihasilkan oleh `node tools/test-fitur-g6g9.js` dengan Edge headless + CDP pada 2026-11-29T14:37:59.132Z.
Setiap tombol beranda diklik dari halaman yang baru dimuat. Tabel alur memuat interaksi lanjutan di dalam game.
Harness `harness-g1g3.html?registered=1&shared=1` memakai stub Firestore/Auth; tidak ada penulisan produksi.

## Tombol beranda

| Game | # | Aksi | Teks tombol | Klik | Respons UI | Console | Status |
|---|---:|---|---|---|---|---|---|
| Duel Refleks | 1 | `rfToggle:colorBlind` | ◐ | ya | 717 char | 0 | LULUS |
| Duel Refleks | 2 | `rfToggle:haptics` | ≋ | ya | 717 char | 0 | LULUS |
| Duel Refleks | 3 | `calibrate` | ⌁ | ya | 205 char | 0 | LULUS |
| Duel Refleks | 5 | `` | ⚙ | ya | 717 char · dialog: SetelanSuara, gerak, dan penyimpanan×Efek suaraNada sintetis untuk jawaban, temb | 0 | LULUS |
| Duel Refleks | 6 | `rfMode:uji` | ◎Uji Reaksi5 percobaan dari satu tantangan. Rata | ya | 257 char | 0 | LULUS |
| Duel Refleks | 7 | `rfMode:maraton` | ∞Maraton 60 DetikKeempat tantangan bergilir. Kom | ya | 124 char | 0 | LULUS |
| Duel Refleks | 8 | `rfMode:harian` | ◷Harian7 percobaan dari benih WIB yang sama untu | ya | 110 char | 0 | LULUS |
| Duel Refleks | 9 | `rfMode:duel` | ⚔Duel OnlineKlasik, Campur, atau Taktis dengan k | ya | 254 char | 0 | LULUS |
| Duel Refleks | 10 | `rfMode:stat` | ▤StatistikRekor per tantangan, konsistensi, dan  | ya | 251 char | 0 | LULUS |
| Duel Refleks | 11 | `rfToggle:colorBlind` | ◐ Buta warna | ya | 717 char | 0 | LULUS |
| Duel Refleks | 12 | `rfToggle:haptics` | ≋ Getar | ya | 717 char | 0 | LULUS |
| Duel Refleks | 13 | `rfToggle:debug` | ⌗ Debug t0 | ya | 717 char | 0 | LULUS |
| Duel Refleks | 14 | `calibrate` | ⌁ Kalibrasi | ya | 205 char | 0 | LULUS |
| Tebak Kata Angkasa | 0 | `ka:home` | ← Beranda game | ya | 577 char | 0 | LULUS |
| Tebak Kata Angkasa | 1 | `ka:harian` | ☀Misi HarianSatu kata untuk semua, sekali sehari | ya | 194 char | 0 | LULUS |
| Tebak Kata Angkasa | 2 | `ka:latihan` | ◇Latihan BebasKata acak, tanpa batas | ya | 183 char | 0 | LULUS |
| Tebak Kata Angkasa | 3 | `ka:ekspedisi` | ✧Ekspedisi5 sektor, modifier, dan Modul | ya | 311 char | 0 | LULUS |
| Tebak Kata Angkasa | 4 | `ka:sandi` | ⚡Balapan SandiDuel 3 ronde dengan kode room | ya | 246 char | 0 | LULUS |
| Tebak Kata Angkasa | 5 | `ka:coop` | ♡Co-op BergantianSatu papan, bergantian, 6 reaks | ya | 276 char | 0 | LULUS |
| Tebak Kata Angkasa | 6 | `ka:stats` | ▤Statistik & LencanaKadet · 0 kemenangan | ya | 743 char | 0 | LULUS |
| Tebak Kata Angkasa | 7 | `ka:panjang` | 4 huruf | ya | 577 char | 0 | LULUS |
| Tebak Kata Angkasa | 8 | `ka:panjang` | 5 huruf | ya | 577 char | 0 | LULUS |
| Tebak Kata Angkasa | 9 | `ka:panjang` | 6 huruf | ya | 577 char | 0 | LULUS |
| Tebak Kata Angkasa | 10 | `ka:hard` | Mati | ya | 578 char | 0 | LULUS |
| Tebak Kata Angkasa | 11 | `ka:colorblind` | Mati | ya | 578 char | 0 | LULUS |
| Tebak Kata Angkasa | 12 | `ka:keyboard` | Mati | ya | 578 char | 0 | LULUS |
| Susun Kata | 0 | `su:home` | ← Beranda | ya | 878 char | 0 | LULUS |
| Susun Kata | 1 | `su:mode` | ✦Latihan Bebas90 detik, rak 6–8 huruf, tanpa bat | ya | 279 char | 0 | LULUS |
| Susun Kata | 2 | `su:mode` | ◷Tantangan HarianRak sama untuk semua pemain, se | ya | 266 char | 0 | LULUS |
| Susun Kata | 3 | `su:mode` | ⬡30 LevelRak deterministik dan aturan bertingkat | ya | 1249 char | 0 | LULUS |
| Susun Kata | 4 | `su:mode` | ↗Kata Panjang120 detik, hanya kata 5+ huruf yang | ya | 305 char | 0 | LULUS |
| Susun Kata | 5 | `su:mode` | ⚔Race UnikTiga ronde, kata Unik ×1,5. Perlu prof | ya | 289 char | 0 | LULUS |
| Susun Kata | 6 | `su:mode` | ♟Co-op Bersama120 detik, satu daftar kata untuk  | ya | 413 char | 0 | LULUS |
| Susun Kata | 7 | `su:mode` | ◫StatistikRekor, lencana, kata terpanjang, dan s | ya | 429 char | 0 | LULUS |
| Susun Kata | 8 | `su:ukuran` | 6 huruf | ya | 878 char | 0 | LULUS |
| Susun Kata | 9 | `su:ukuran` | 7 huruf | ya | 878 char | 0 | LULUS |
| Susun Kata | 10 | `su:ukuran` | 8 huruf | ya | 878 char | 0 | LULUS |
| Susun Kata | 11 | `su:toggle` | Getar | ya | 878 char | 0 | LULUS |
| Susun Kata | 12 | `su:toggle` | Penanda buta warna | ya | 878 char | 0 | LULUS |
| Piksel Prix | 0 | `pk:home` | ← Beranda | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 1 | `pk:drive` | Mulai balapan → | ya | 1380 char | 0 | LULUS |
| Piksel Prix | 2 | `pk:latihan` | Latihan A1 | ya | 1368 char | 0 | LULUS |
| Piksel Prix | 3 | `pk:debug` | Setelan F2 | ya | 2546 char · dialog: Setelan kemudi (F2)TutupUbah angka lalu tekan Terapkan konstanta; untuk slider,  | 0 | LULUS |
| Piksel Prix | 4 | `pk:gas-manual` | Gas Manual: mati | ya | 2548 char | 0 | LULUS |
| Piksel Prix | 5 | `pk:pilih` | 1Sawah Terasering2400 px · 6 checkpoint · sawah★ | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 6 | `pk:pilih` | 2Pesisir Senja2550 px · 6 checkpoint · pesisir★☆ | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 7 | `pk:pilih` | 3Ladang Teh2600 px · 6 checkpoint · sawah★★☆☆Bel | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 8 | `pk:pilih` | 4Kota Lama2700 px · 7 checkpoint · kota★★☆☆Belum | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 9 | `pk:pilih` | 5Pelabuhan Kapal2750 px · 7 checkpoint · kota★★☆ | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 10 | `pk:pilih` | 6Kaldera Bromo2850 px · 7 checkpoint · bromo★★☆☆ | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 11 | `pk:pilih` | 7Pasar Malam2900 px · 8 checkpoint · kota★★★☆Bel | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 12 | `pk:pilih` | 8Hutan Hujan3000 px · 8 checkpoint · sawah★★★☆Be | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 13 | `pk:pilih` | 9Bukit Kopi3150 px · 8 checkpoint · bromo★★★☆Bel | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 14 | `pk:pilih` | 10Gurun Garam3400 px · 9 checkpoint · pesisir★★★ | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 15 | `pk:debug-tutup` | Tutup | ya | 2529 char | 0 | LULUS |
| Piksel Prix | 16 | `pk:debug-terapkan` | Terapkan konstanta | ya | 2589 char | 0 | LULUS |
| Piksel Prix | 17 | `pk:debug-tuning` | Terapkan tuning | ya | 2572 char | 0 | LULUS |
| Piksel Prix | 18 | `pk:debug-reset` | Kembalikan bawaan | ya | 2576 char | 0 | LULUS |
| Piksel Prix | 19 | `pk:debug-ekspor` | Ekspor JSON | ya | 2591 char | 0 | LULUS |
| Piksel Prix | 20 | `pk:debug-impor` | Impor JSON | ya | 2575 char | 0 | LULUS |

## Alur singkat per game

| Game | Rangkaian klik | Bukti state/UI | Console | Status |
|---|---|---|---|---|
| Duel Refleks | uji → T1 → 5 tap arena → Lihat hasil | {"klik":"uji → T1 → 5 tap arena → Lihat hasil","tap":5,"hasil":"Uji Reaksi · T1ElangRata-rata192 msTerbaik145 msMedian199 msKonsistensi24.5 ms12345Ulangi T1Kembali"} | 0 | LULUS |
| Tebak Kata Angkasa | latihan → 5 huruf → MASUK | {"klik":"latihan → 5 huruf → MASUK","kata":"abadi","sebelum":{"entry":"ABADI","baris":6},"sesudah":{"entry":"","baris":6,"teks":"← Beranda gameLatihan BebasOrbitkan kata rahasia🚀1/6 peluncurana×b×a×d○i●Ketik 5 hurufQWERTYUI●OPA×SD○FGHJKLMASUKZXCVB×NM⌫● Orbit Tepat · ○ Orbit Lai"}} | 0 | LULUS |
| Susun Kata | bebas → ubin kata valid → Kirim | {"klik":"bebas → ubin kata valid → Kirim","kata":"acc","sebelum":"ACC","sesudah":{"stats":["Skor7","Sisa waktu1:30","Kata1"],"catatan":"ACC +7"}} | 0 | LULUS |
| Piksel Prix | pilih → drive → jeda → reset → F2 → ekspor → selesai | {"klik":"pilih → drive → jeda → reset → F2 → ekspor → selesai","terpilih":"true","jeda":true,"panel":true,"json":2381,"hasil":true} | 0 | LULUS |

**Ringkasan:** LULUS — 60 tombol beranda dan 4 alur singkat tanpa error/warning console..

Catatan: alur duel online dua pemain, rematch, dan WO belum dijalankan otomatis; lihat matriks untuk statusnya.
