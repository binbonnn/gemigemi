# Bukti fitur dan tombol G6–G9 (browser)

Dihasilkan oleh `node tools/test-fitur-g6g9.js` dengan Edge headless + CDP pada 2026-11-30T08:28:29.501Z.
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
| Duel Refleks | 8 | `rfMode:harian` | ◷Harian7 percobaan dari benih WIB yang sama untu | ya | 112 char | 0 | LULUS |
| Duel Refleks | 9 | `rfMode:duel` | ⚔Duel OnlineKlasik, Campur, atau Taktis dengan k | ya | 254 char | 0 | LULUS |
| Duel Refleks | 10 | `rfMode:stat` | ▤StatistikRekor per tantangan, konsistensi, dan  | ya | 251 char | 0 | LULUS |
| Duel Refleks | 11 | `rfToggle:colorBlind` | ◐ Buta warna | ya | 717 char | 0 | LULUS |
| Duel Refleks | 12 | `rfToggle:haptics` | ≋ Getar | ya | 717 char | 0 | LULUS |
| Duel Refleks | 13 | `rfToggle:debug` | ⌗ Debug t0 | ya | 717 char | 0 | LULUS |
| Duel Refleks | 14 | `calibrate` | ⌁ Kalibrasi | ya | 205 char | 0 | LULUS |
| Tebak Kata Angkasa | 2 | `` | ⚙ | ya | 622 char · dialog: SetelanSuara, gerak, dan penyimpanan×Efek suaraNada sintetis untuk jawaban, temb | 0 | LULUS |
| Tebak Kata Angkasa | 3 | `ka:harian` | ☀Misi HarianSatu kata untuk semua, sekali sehari | ya | 239 char | 0 | LULUS |
| Tebak Kata Angkasa | 4 | `ka:latihan` | ◇Latihan BebasKata acak, tanpa batas | ya | 228 char | 0 | LULUS |
| Tebak Kata Angkasa | 5 | `ka:ekspedisi` | ✧Ekspedisi5 sektor, modifier, dan Modul | ya | 356 char | 0 | LULUS |
| Tebak Kata Angkasa | 6 | `ka:sandi` | ⚡Balapan SandiDuel 3 ronde dengan kode room | ya | 291 char | 0 | LULUS |
| Tebak Kata Angkasa | 7 | `ka:coop` | ♡Co-op BergantianSatu papan, bergantian, 6 reaks | ya | 321 char | 0 | LULUS |
| Tebak Kata Angkasa | 8 | `ka:stats` | ▤Statistik & LencanaKadet · 0 kemenangan | ya | 788 char | 0 | LULUS |
| Tebak Kata Angkasa | 9 | `ka:panjang` | 4 huruf | ya | 622 char | 0 | LULUS |
| Tebak Kata Angkasa | 10 | `ka:panjang` | 5 huruf | ya | 622 char | 0 | LULUS |
| Tebak Kata Angkasa | 11 | `ka:panjang` | 6 huruf | ya | 622 char | 0 | LULUS |
| Tebak Kata Angkasa | 12 | `ka:hard` | Mati | ya | 623 char | 0 | LULUS |
| Tebak Kata Angkasa | 13 | `ka:colorblind` | Mati | ya | 623 char | 0 | LULUS |
| Tebak Kata Angkasa | 14 | `ka:keyboard` | Mati | ya | 623 char | 0 | LULUS |
| Susun Kata | 2 | `` | ⚙ | ya | 897 char · dialog: SetelanSuara, gerak, dan penyimpanan×Efek suaraNada sintetis untuk jawaban, temb | 0 | LULUS |
| Susun Kata | 3 | `su:mode` | ✦Latihan Bebas90 detik, rak 6–8 huruf, tanpa bat | ya | 298 char | 0 | LULUS |
| Susun Kata | 4 | `su:mode` | ◷Tantangan HarianRak sama untuk semua pemain, se | ya | 285 char | 0 | LULUS |
| Susun Kata | 5 | `su:mode` | ⬡30 LevelRak deterministik dan aturan bertingkat | ya | 1268 char | 0 | LULUS |
| Susun Kata | 6 | `su:mode` | ↗Kata Panjang120 detik, hanya kata 5+ huruf yang | ya | 324 char | 0 | LULUS |
| Susun Kata | 7 | `su:mode` | ⚔Race UnikTiga ronde, kata Unik ×1,5. Perlu prof | ya | 308 char | 0 | LULUS |
| Susun Kata | 8 | `su:mode` | ♟Co-op Bersama120 detik, satu daftar kata untuk  | ya | 432 char | 0 | LULUS |
| Susun Kata | 9 | `su:mode` | ◫StatistikRekor, lencana, kata terpanjang, dan s | ya | 448 char | 0 | LULUS |
| Susun Kata | 10 | `su:ukuran` | 6 huruf | ya | 897 char | 0 | LULUS |
| Susun Kata | 11 | `su:ukuran` | 7 huruf | ya | 897 char | 0 | LULUS |
| Susun Kata | 12 | `su:ukuran` | 8 huruf | ya | 897 char | 0 | LULUS |
| Susun Kata | 13 | `su:toggle` | Getar | ya | 897 char | 0 | LULUS |
| Susun Kata | 14 | `su:toggle` | Penanda buta warna | ya | 897 char | 0 | LULUS |
| Piksel Prix | 2 | `` | ⚙ | ya | 2541 char · dialog: SetelanSuara, gerak, dan penyimpanan×Efek suaraNada sintetis untuk jawaban, temb | 0 | LULUS |
| Piksel Prix | 3 | `pk:drive` | Mulai balapan → | ya | 1544 char | 0 | LULUS |
| Piksel Prix | 4 | `pk:latihan` | Latihan A1 | ya | 1532 char | 0 | LULUS |
| Piksel Prix | 5 | `pk:debug` | Setelan F2 | ya | 2558 char · dialog: Setelan kemudi (F2)TutupUbah angka lalu tekan Terapkan konstanta; untuk slider,  | 0 | LULUS |
| Piksel Prix | 6 | `pk:gas-manual` | Gas Manual: mati | ya | 2560 char | 0 | LULUS |
| Piksel Prix | 7 | `pk:pilih` | 1Sawah Terasering2400 px · 6 checkpoint · sawah★ | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 8 | `pk:pilih` | 2Pesisir Senja2550 px · 6 checkpoint · pesisir★☆ | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 9 | `pk:pilih` | 3Ladang Teh2600 px · 6 checkpoint · sawah★★☆☆Bel | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 10 | `pk:pilih` | 4Kota Lama2700 px · 7 checkpoint · kota★★☆☆Belum | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 11 | `pk:pilih` | 5Pelabuhan Kapal2750 px · 7 checkpoint · kota★★☆ | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 12 | `pk:pilih` | 6Kaldera Bromo2850 px · 7 checkpoint · bromo★★☆☆ | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 13 | `pk:pilih` | 7Pasar Malam2900 px · 8 checkpoint · kota★★★☆Bel | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 14 | `pk:pilih` | 8Hutan Hujan3000 px · 8 checkpoint · sawah★★★☆Be | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 15 | `pk:pilih` | 9Bukit Kopi3150 px · 8 checkpoint · bromo★★★☆Bel | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 16 | `pk:pilih` | 10Gurun Garam3400 px · 9 checkpoint · pesisir★★★ | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 17 | `pk:debug-tutup` | Tutup | ya | 2541 char | 0 | LULUS |
| Piksel Prix | 18 | `pk:debug-terapkan` | Terapkan konstanta | ya | 2601 char | 0 | LULUS |
| Piksel Prix | 19 | `pk:debug-tuning` | Terapkan tuning | ya | 2584 char | 0 | LULUS |
| Piksel Prix | 20 | `pk:debug-reset` | Kembalikan bawaan | ya | 2588 char | 0 | LULUS |
| Piksel Prix | 21 | `pk:debug-ekspor` | Ekspor JSON | ya | 2603 char | 0 | LULUS |
| Piksel Prix | 22 | `pk:debug-impor` | Impor JSON | ya | 2587 char | 0 | LULUS |

## Alur singkat per game

| Game | Rangkaian klik | Bukti state/UI | Console | Status |
|---|---|---|---|---|
| Duel Refleks | uji → T1 → 5 tap arena → Lihat hasil | {"klik":"uji → T1 → 5 tap arena → Lihat hasil","tap":5,"hasil":"Uji Reaksi · T1KilatRata-rata154 msTerbaik113 msMedian160 msKonsistensi22.4 ms12345Ulangi T1Kembali"} | 0 | LULUS |
| Tebak Kata Angkasa | latihan → 5 huruf → MASUK | {"klik":"latihan → 5 huruf → MASUK","kata":"abadi","sebelum":{"entry":"ABADI","baris":6},"sesudah":{"entry":"","baris":6,"teks":"←Hub🚀Tebak Kata AngkasaGame 07 · kata, roket, dan angkasa⚙Latihan BebasOrbitkan kata rahasia🚀1/6 peluncurana○b×a×d×i○Ketik 5 hurufQWERTYUI○OPA○SD×FG"}} | 0 | LULUS |
| Susun Kata | bebas → ubin kata valid → Kirim | {"klik":"bebas → ubin kata valid → Kirim","kata":"epo","sebelum":"EPO","sesudah":{"stats":["Skor10","Sisa waktu1:30","Kata1"],"catatan":"EPO +10 · Emas ×2!"}} | 0 | LULUS |
| Piksel Prix | pilih → drive → jeda → reset → F2 → ekspor → selesai | {"klik":"pilih → drive → jeda → reset → F2 → ekspor → selesai","terpilih":"true","jeda":true,"panel":true,"json":2381,"hasil":true} | 0 | LULUS |

## Tombol kembali ke hub

| Game | Tombol ada | Klik | Hub tercapai | Console | Status |
|---|---|---|---|---|---|
| Duel Refleks | ya | ya | ya | 0 | LULUS |
| Tebak Kata Angkasa | ya | ya | ya | 0 | LULUS |
| Susun Kata | ya | ya | ya | 0 | LULUS |
| Piksel Prix | ya | ya | ya | 0 | LULUS |

## Toggle tanpa gambar ulang

| Game | Toggle | Awal | Sesudah klik 1 | Sesudah klik 2 | Posisi stabil | Console | Status |
|---|---|---|---|---|---|---|---|
| Mode buta warna | Mode buta warna | false · ◐ | true · ◐ | false · ◐ | ya | 0 | LULUS |
| Mode Sulit | Mode Sulit | false · Mati | true · Aktif | false · Mati | ya | 0 | LULUS |
| Penanda buta warna | Penanda buta warna | false · Penanda buta warna | true · Penanda buta warna | false · Penanda buta warna | ya | 0 | LULUS |
| Gas Manual | Gas Manual | false · Gas Manual: mati | true · Gas Manual: aktif | false · Gas Manual: mati | ya | 0 | LULUS |

## Responsivitas viewport

| Game | Viewport | Lebar/scroll | Tombol | Batas tombol | Status |
|---|---|---|---|---|---|
| Duel Refleks | 320×720 | 320/320 | 15 | 14…316 | LULUS |
| Duel Refleks | 375×812 | 375/375 | 15 | 14…361 | LULUS |
| Duel Refleks | 430×932 | 430/430 | 15 | 15…415 | LULUS |
| Duel Refleks | 768×1024 | 768/768 | 15 | 27…741 | LULUS |
| Duel Refleks | 1024×768 | 1024/1009 | 15 | 90…919 | LULUS |
| Duel Refleks | 1440×900 | 1440/1425 | 15 | 303…1123 | LULUS |
| Tebak Kata Angkasa | 320×720 | 320/320 | 15 | 14…306 | LULUS |
| Tebak Kata Angkasa | 375×812 | 375/375 | 15 | 14…361 | LULUS |
| Tebak Kata Angkasa | 430×932 | 430/430 | 15 | 15…415 | LULUS |
| Tebak Kata Angkasa | 768×1024 | 768/768 | 15 | 27…741 | LULUS |
| Tebak Kata Angkasa | 1024×768 | 1024/1024 | 15 | 36…988 | LULUS |
| Tebak Kata Angkasa | 1440×900 | 1440/1425 | 15 | 133…1293 | LULUS |
| Susun Kata | 320×720 | 320/320 | 15 | 14…306 | LULUS |
| Susun Kata | 375×812 | 375/375 | 15 | 14…361 | LULUS |
| Susun Kata | 430×932 | 430/430 | 15 | 15…415 | LULUS |
| Susun Kata | 768×1024 | 768/768 | 15 | 27…741 | LULUS |
| Susun Kata | 1024×768 | 1024/1024 | 15 | 36…988 | LULUS |
| Susun Kata | 1440×900 | 1440/1440 | 15 | 140…1300 | LULUS |
| Piksel Prix | 320×720 | 320/320 | 23 | 30…290 | LULUS |
| Piksel Prix | 375×812 | 375/375 | 23 | 30…345 | LULUS |
| Piksel Prix | 430×932 | 430/430 | 23 | 31…399 | LULUS |
| Piksel Prix | 768×1024 | 768/753 | 23 | 33…720 | LULUS |
| Piksel Prix | 1024×768 | 1024/1009 | 23 | 48…962 | LULUS |
| Piksel Prix | 1440×900 | 1440/1425 | 23 | 256…1170 | LULUS |

## Orientasi Piksel Prix

| Mode | Overlay | Kanvas | Stage | Muat | Tutup overlay | Console | Status |
|---|---|---|---|---|---|---|---|
| portrait | grid | 356x200 | 358x201 | ya | ya | 0 | LULUS |
| landscape | none | 428x241 | 430x242 | ya | — | 0 | LULUS |

**Ringkasan:** LULUS — 60 tombol beranda, 4 alur singkat, 4 navigasi hub, 4 toggle, 24 viewport, dan 2 orientasi tanpa error/warning console..

Catatan: alur duel online dua pemain, rematch, dan WO belum dijalankan otomatis; lihat matriks untuk statusnya.
