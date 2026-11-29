# Susun Kata (Anagram Race) — Rencana Arsitektur

Dokumen ini ditulis **sebelum** kode game dibuat, sesuai Lampiran L3. Lampiran
L3 menggantikan PRD bila bertentangan (skor final, bintang, Huruf Emas berpindah,
batas kata 3 huruf, Joker Level 10+/lobby Race, rematch memakai rak baru).
Urutan kerja: **A → B → C → D → E**; tahap berikutnya baru dimulai setelah tahap
sebelumnya lolos uji.

## 1. Modul yang ditambahkan

| File | Isi |
| --- | --- |
| `js/data/susun-words.js` | `GH.susunWords = { kata:[3..8], kunci:[6..8], indeks }`. Semua huruf kecil `a–z`. `kata` adalah kamus validasi; `kunci` minimal 400 kata 6–8 huruf untuk generator. `indeks` berupa `sig -> [kata]` (sig = huruf terurut) agar sub-kata dicari tanpa memindai seluruh kamus. **Perlu verifikasi manusia.** |
| `js/data/susun-core.js` | Mesin murni tanpa DOM/Firebase: `mulberry32`, `hashSeed`, `wibDateKey`, `dailySeed`, `letterValues`, `LENGTH_MULT`, `scoreWord`, `rackScoreMaximum`, `subwordsOf`, `generateRack`, `goldSchedule`, `comboMultiplier`, `shortWordFactor`, `levelConfig`, `starThresholds`, `verifyRaceWords`, `finalizeRace`, `runTests`. Diekspor ke `GH.susunCore` dan `module.exports`. |
| `js/game-susun.js` | Mesin layar, state, render, input (ketuk/ketik/seret), timer, serta orkestrasi jaringan. Mendaftar route `susun` lewat `R.register`. |
| `css/susun.css` | Tema hangat meja kayu + ubin krem, rak minimal 56 px di zona ibu jari, reduce-motion, penanda buta warna (ikon + pola), animasi terbang/goyang/kilau. |
| `tools/test-susun-core.js` | Runner Node untuk `runTests()` (enam baris tabel L3.1 + kasus kombo/3-huruf/Unik-Bersama/gold generator). |
| `tools/simulate-racks.js` | 1.000 rak 7 huruf: median jumlah kata, median skor maksimum, persentase rak dengan >1 kata kunci, rata-rata waktu pembuatan. |
| `tools/validate-susun-words.js` | Validasi bentuk/panjang/duplikat/blokir, cek minimal kata kunci, dan 50 sampel kata acak per panjang ke laporan. |
| `docs/laporan-susun-kata.md` | Jumlah kata, hasil simulasi, dan daftar kata yang perlu diverifikasi manusia. |

Perubahan integrasi (game lain **tidak** diubah selain yang disebut):
`index.html`, `harness-g1g3.html`, `js/app.js`, `js/core/store.js`,
`js/core/cloud.js`, `js/core/net.js` (hanya menambah adapter),
`firestore.rules`, `css/tokens.css`, `css/hub.css`, `README.md`.

## 2. Kontrak inti (`susun-core.js`)

- `scoreWord({kata, huruf, emas, kombo, keyword, shortIndex})` murni:
  `floor(nilaiHuruf × pengaliPanjang × (emas ? 2 : 1) × kombo × (shortIndex >= 8 ? 0.5 : 1)) + (keyword ? 50 : 0)`.
  Pembulatan **sekali di akhir**; bonus +50 tidak dikalikan (L3.1).
- `finalizeRace(words, kataUnik)` murni: `floor(skor × 1,5)` untuk kata Unik,
  bonus kata kunci tetap tidak dikalikan. Kata Bersama memakai skor utuh.
- `generateRack(seed, ukuran, opsi)` mengambil satu kata kunci dari daftar,
  mengacak huruf (urutan tidak sama dengan kata kunci), menolak pengulangan
  kata kunci dalam 100 rak terakhir (dipegang pemanggil), lalu menghitung
  semua sub-kata lewat `indeks`. Syarat diterima: minimal 18/25/35 kata valid
  untuk 6/7/8 huruf; vokal 2–4 (rak 6/7) atau 3–4 (rak 8); ada kata kunci;
  Huruf Emas awal dipakai minimal 5 kata.
- `goldSchedule(seed, ukuran)` → emas awal + daftar pasangan indeks pada detik
  30 dan 60. Urutan berasal dari benih, sehingga identik di dua tab.
- `verifyRaceWords(daftarA, daftarB, kamus)` menandai tiap kata sebagai
  `unik`, `bersama`, atau `ditolak` (kata di luar kamus). Pembeberan memakai
  ini; kata lawan **tidak pernah** dikirim selama ronde.
- Bintang Level/Harian/Co-op: 25% / 40% / 55% dari `rackScoreMaximum`.

## 3. State (host `js/game-susun.js`)

```
state = {
  layar, mode, ukuran, seed, rak:[{huruf, emas, joker}], kataKunci,
  kataValid:[], kataSaya:[], skor, kombo, comboAt, short3, goldTick,
  sisaMs, mulaiMs, hint:{sisa, petunjuk}, selesai, hasilTerakhir,
  harian:{dateKey, dimainkan}, level:{nomor, bintang},
  jaringan:{room, seat, ronde, lawan, skorLawan, jumlahLawan, diam,
            finalize:{kataSaya,kataLawan,label}, rematchKode}
}
```

- Preferensi/statistik: `S.setSusunPrefs()` / `S.getSusunPrefs()` →
  `user_data/{uid}`; tamu hanya memori tab. Tidak ada `localStorage`.
- Rekor: `S.addScore('susun:bebas'|'susun:harian'|'susun:level'|
  'susun:panjang'|'susun:race'|'susun:coop', …)`.
- Refresh solo: state dan sisa waktu dipulihkan dari memori tab bila tab belum
  ditutup. Refresh multiplayer: `joinRoom(kode)` mengembalikan pemain ke ronde
  berjalan beserta daftar katanya.

## 4. Pesan jaringan (`susun_rooms`)

Adapter baru `GH.susunNet = makeAdapter('susun_rooms')` memakai API yang sama
dengan `GH.net` / `GH.kataNet`; koleksi berbeda supaya room game lain aman.
`NET.send` memancarkan echo ke pengirim, jadi semua handler memakai `isSelf(d)`.

| Tipe | Arah | Data | Catatan |
| --- | --- | --- | --- |
| `siap` |双方 | `{epoch, joker}` | host mengumpulkan ready; opsi Joker harus sama |
| `mulai` | host → guest | `{epoch, ronde, seed, rak, kataKunci, emasJadwal, durasiMs}` | rak sama; seed acak host, bukan tanggal |
| `progres` |双方 | `{epoch, ronde, skorDasar, jumlahKata}` | **tanpa daftar kata** |
| `emas` | host → guest | `{epoch, ronde, tick, indeks}` | berpindah di detik 30/60 |
| `selesai` |双方 | `{epoch, ronde, kata:[], skorDasar}` | dikirim saat timer habis; host tunggu ≤3 detik |
| `beber` | host → guest | `{epoch, ronde, label:[{kata, pemilik, status, skorAkhir}]}` | host menghitung, tiap klien memvalidasi ulang |
| `lanjut` | host → guest | `{epoch, ronde}` | ronde berikutnya / hasil akhir |
| `coop_tambah` |双方 | `{epoch, kata, skorDasar}` | langsung ditandai di layar pasangan |
| `jeda` / `lanjut_jeda` |双方 | `{epoch}` | Co-op dijeda saat lawan putus |
| `rematch` |双方 | `{kodeBaru}` | rak & kata kunci baru |
| `reaksi` |双方 | `{epoch, emoji}` | reaksi cepat tanpa chat |

Host otoritatif untuk seed, jadwal emas, pembeberan, dan skor akhir. Timer
dijalankan lokal dari pesan `mulai`. Final multiplayer wajib menetapkan
`state.layar='result'` supaya tidak tertimpa render ronde.

## 5. Kamus dan generator

- `kata` disusun dari kosakata sehari-hari yang dikenal builder, diperluas
  dengan bentuk imbuhan Indonesia yang lazim (`me-`, `ber-`, `-an`, `-kan`,
  `-i`) hanya bila bentuknya umum. Target 30.000 kata **tidak dijamin**;
  jumlahriil dilaporkan dan seluruh daftar ditandai perlu verifikasi manusia.
- `kunci` berisi kata 6–8 huruf umum, tanpa kata kasar/SARA. Generator menolak
  kata kunci yang menghasilkan terlalu sedikit sub-kata sehingga 200 rak uji
  tetap layak.
- `sig` (huruf terurut) dihitung sekali saat modul dimuat, sehingga
  `subwordsOf(rak)` cukup menjelajah 2^n kombinasi (n ≤ 8) dan lookup indeks.

## 6. Asumsi

1. Kamus buatan builder tidak bisa dijamin baku. Validator memeriksa bentuk,
   panjang, duplikat, dan daftar blokir; **ejaan/kelayakan tetap diverifikasi
   manusia**. Kekurangan dari target 30.000 kata dicatat di laporan akhir.
2. Skor maksimum rak untuk bintang = jumlah skor semua kata valid tanpa
   Huruf Emas, tanpa kombo, tanpa Joker, tetapi **termasuk** bonus kata kunci
   +50. Ini memberi ambang 25/40/55% yang dapat dicapai manusia.
3. Kata 3 huruf ke-9 dalam satu ronde bernilai 50% (L3.1.5). Batas ini
   dihitung per pemain, bukan per rak; kata yang ditolak tidak menambah hitungan.
4. Petunjuk mengungkap huruf pertama + panjang satu kata belum ditemukan,
   biaya 15 poin, maksimal 3 kali; dimatikan di Harian dan Race.
5. Huruf Emas berpindah di detik 30 dan 60 berdasarkan `elapsed` ronde lokal;
   penilaian memakai posisi emas **saat Kirim** (L3.1.3).
6. Joker aktif di Level 10 ke atas dan di Race hanya bila dua pemain
   mencentangnya di lobby. Pemain memilih huruf pengganti sebelum Kirim;
   dua pengganti berbeda dihitung terpisah hanya bila susunannya berbeda.
7. Multiplayer Race/Co-op mewajibkan profil terdaftar, mengikuti konvensi
   Duel Refleks dan Tebak Kata. Tamu bisa memainkan semua mode solo offline.
8. Mode "Bebas" memakai rak baru setiap ronde tanpa akhir; rekor tersimpan
   memakai `susun:bebas`. Level memakai 30 konfigurasi deterministik.
9. Tantangan Kata Panjang memakai durasi 120 detik dan hanya menghitung kata
   ≥5 huruf; kata pendek tetap boleh diketik tetapi tidak skor.
10. Race memakai 3 ronde, Co-op 120 detik per ronde dengan target bintang
    gabungan. Rematch Race/Co-op memakai seed baru (L3.1.8).

## 7. Urutan tahap dan uji

- **A** — `susun-words.js`, `susun-core.js`, `generateRack`, `scoreWord`,
  input ketuk/ketik/seret, Hapus/Acak/Kirim, skor, Latihan Bebas,
  `tools/test-susun-core.js`, `tools/simulate-racks.js`.
- **B** — Harian deterministik + sekali per hari, 30 Level + bintang,
  Tantangan Kata Panjang, statistik/lencana, `S.addScore`.
- **C** — Huruf Emas berpindah, Joker, kombo, Petunjuk, batas 3 huruf,
  hasil akhir (kata terpanjang + 5 kata terlewat).
- **D** — Race 3 ronde, progres tanpa kata, pembeberan Unik/Bersama,
  skor akhir ×1,5, validasi ulang lawan, rematch, WO.
- **E** — Co-op daftar bersama, jeda, reaksi, animasi/suara/aksesibilitas,
  integrasi akhir hub dan laporan.

Setiap tahap diuji dengan `node --check`, `node tools/test-susun-core.js`,
`node tools/simulate-racks.js`, dan (mulai D) dua tab pada harness stub-cloud.

## 8. Tahap E — rincian sebelum implementasi

### 8.1 Co-op daftar bersama

- Room tetap `susun_rooms`, `mode:'coop'`, satu rak dan satu daftar kata untuk
  dua pemain. Durasi 120 detik; Joker dan Petunjuk dimatikan.
- Setiap kata yang dikirim hanya dihitung sekali. Pesan `coop_tambah` membawa
  `{epoch, kata, skorDasar, keyword, pemilik}`; penerima menandai kata itu di
  daftar bersama tanpa mengubah skor. Skor dicatat sekali oleh pengirim.
- Host menyimpan agregat `skor`, `jumlahKata`, dan `pemilikKata` di dokumen room.
  Bintang gabungan memakai `skorTotal / (2 × rack.skorMaks)` dengan ambang
  25/40/55% (L3.1.2), bukan ambang per pemain.
- Hasil Co-op menampilkan skor gabungan, jumlah kata bersama, kata terpanjang,
  dan lima kata terlewat bernilai tertinggi. Rekor memakai `susun:coop`.

### 8.2 Jeda, reaksi, dan polesan

- `jeda` dikirim bila lawan putus saat ronde berjalan; deadline dihentikan dan
  disimpan sebagai `sisaMs`. `lanjut_jeda` dari host memulai ulang timer dengan
  sisa waktu tersebut. Race tetap memakai WO 3 detik seperti Tahap D.
- Enam reaksi emoji tetap (👏 🔥 💡 😮 😄 🤔) dikirim sebagai `reaksi`, tanpa
  chat teks. Pesan ditampilkan melayang dekat panel pasangan dan diumumkan lewat
  `aria-live` ringkas.
- Animasi ubin/kilau/goyang sudah ada; penutup E memastikan `prefers-reduced-motion`
  dan `data-reduced-motion` mematikan animasi baru, tombol reaksi memiliki label
  yang jelas, dan area kata bersama dapat dibaca pembaca layar.

### 8.3 Tinjauan kata

- "Laporkan kata" muncul pada pesan kata ditolak: menyimpan `{jenis:'laporan',
  kata, alasan, rak}` ke daftar tinjauan dalam memori tab.
- "Usul kata" tersedia di layar hasil/statistik: menyimpan `{jenis:'usul', kata,
  konteks}` ke daftar yang sama. Daftar ditampilkan di Statistik sebagai
  "Kata untuk ditinjau".
- Konvensi hub dipertahankan: tidak memakai `localStorage`; daftar tinjauan
  hanya hidup di memori tab dan wajib disalin manual oleh pemilik untuk audit.

### 8.4 Asumsi tambahan

1. Karena RpD tidak menentukan bintang Co-op secara eksplisit, bintang gabungan
   memakai dua kali skor maksimum rak agar kedua pemain berkontribusi.
2. Co-op tidak memakai Joker/Petunjuk supaya satu daftar kata dan satu skor
   bersama tidak memerlukan sinkronisasi biaya atau pilihan huruf pengganti.
3. Reaksi dibatasi satu pesan per 350 ms per tab agar animasi tidak menumpuk.
4. Jeda Co-op tidak mengganti WO Race; mekanika WO sudah diuji di Tahap D.
5. Daftar tinjauan kata sengaja tidak ditulis ke Firestore karena PRD meminta
   "daftar lokal", sementara konvensi hub melarang `localStorage`.
