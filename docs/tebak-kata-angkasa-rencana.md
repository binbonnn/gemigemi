# Tebak Kata Angkasa — Rencana Arsitektur

Dokumen ini ditulis sebelum implementasi, sesuai Lampiran L1 (baris 535). Lampiran L1
menggantikan PRD bila bertentangan. Urutan kerja: A → B → C → D → E, satu tahap
lulus uji dulu sebelum tahap berikutnya.

## 1. Modul

| File | Isi |
| --- | --- |
| `js/data/words.js` | `GH.words = { jawaban:{4,5,6}, valid:{4,5,6} }`, semua huruf kecil. Daftar dibuat dari kosakata sehari-hari yang dikenal builder; **wajib diverifikasi manusia** (L1.2). |
| `js/data/kata-core.js` | Logika murni tanpa DOM/Firebase: `mulberry32`, `hashSeed`, `wibDateKey`, `dailySeed`, `gradeGuess`, `isValidGuess`, `pickWord`, `pickDailyWord`, `makeExpedition`, `scoreSector`, `chainBonus`, `reviewCandidates`, `efficiencyLabel`, `rankStars`, `rankPilot`, `runTests`. Diekspor ke `GH.kataCore` dan `module.exports`. |
| `js/game-kata.js` | Mesin layar + state + render papan/keyboard + orkestrasi jaringan. Mendaftar route `kata` lewat `R.register`. |
| `css/kata.css` | Tema gelap kosmik teal/amber, grid tile, animasi flip 3D, ikon buta warna, reduced-motion. |
| `tools/validate-words.js` | Validator L1.2 + 50 kata sampel acak per panjang. Bisa dijalankan ulang setelah daftar diedit. |
| `tools/test-kata-core.js` | Runner Node untuk `runTests()` (tabel L1.3 + kasus tambahan). |
| `docs/laporan-kata.md` | Hasil validasi, jumlah kata, 50 sampel per panjang, dan catatan verifikasi manusia. |

Perubahan integrasi (game lain tidak diubah selain yang disebut di sini):
`index.html`, `harness-g1g3.html`, `js/app.js`, `js/core/store.js`, `js/core/cloud.js`,
`js/core/net.js` (dijadikan pabrik adapter agar adapter kata memakai koleksi sendiri;
`GH.net` untuk Duel Refleks tetap mengarah ke `refleks_duels`), `firestore.rules`,
`css/tokens.css`, `css/hub.css`, `README.md`.

## 2. Kontrak inti (`kata-core.js`)

- `gradeGuess(rahasia, tebakan)` → larik status `H` (Orbit Tepat), `K` (Orbit Lain),
  `A` (Kosong). Dua tahap: tandai semua `H`, kurangi sisa huruf rahasia, baru tandai `K`
  dari kiri ke kanan. Berlaku untuk huruf ganda dan tiga huruf sama.
- Kunci harian memakai `wibDateKey()` (Asia/Jakarta) → `dailySeed()`. Pilihan kata
  deterministik dan melewati kata yang sudah dipakai dalam 365 hari terakhir.
- `makeExpedition(seed, words)` → 5 sektor, masing-masing tepat satu modifier dari
  {Sinyal Lemah, Gravitasi Nol, Waktu Kritis, Kata Kembar, Sektor Tenang} tanpa pengulangan.
- `scoreSector()` mengikuti rumus: sukses `100 + 25×sisa + (Waktu Kritis ? detikSisa/2 : 0)
  − 10×modul`; gagal `0` (Integritas berkurang 1, rantai putus, +1 Energi hiburan).
  Bonus rantai sektor ke-3/4/5 berturut-turut: +10%/+20%/+30%.
- `reviewCandidates()` menghitung jumlah jawaban yang masih cocok dengan seluruh
  petunjuk sebelum dan sesudah tiap tebakan; efisiensi: Tajam ≥70%, Boros <30%,
 selain itu Cukup. Hanya dipanggil setelah game selesai.

## 3. State (host `js/game-kata.js`)

```
state = {
  layar, mode, panjang, maxTries, kata, tebakan:[], status:{}, hard,
  mulaiMs, selesai, hasilTerakhir,
  harian: { dateKey, dimainkan },
  ekspedisi: { sektor, integritas, energi, modifier, skor, rantai, modulTerpakai, deadlineMs },
  jaringan: { room, seat, ronde, lawan, papanLawan, progress, skor, giliran, usul, reaksi }
}
```

- Preferensi: `S.setKataPrefs()` / `S.getKataPrefs()` → `user_data/{uid}`; tamu hanya memori tab.
- Rekor: `S.addScore('kata:solo'|'kata:daily'|'kata:ekspedisi'|'kata:duel'|'kata:coop', …)`.
- Statistik dan lencana disimpan di `kata.stats` / `kata.badges` lewat prefs yang sama
  (hub belum punya sistem XP/lencana lintas game; ini tidak menambah XP ke game lain).
- Refresh solo: state disimpan di memori tab dan dipulihkan bila tab belum ditutup.
  Refresh multiplayer: `GH.kataNet.joinRoom(kode)` mengembalikan pemain ke room.

## 4. Pesan jaringan (`kata_rooms`)

Adapter `GH.kataNet` memakai API yang sama dengan `GH.net`
(`createRoom/joinRoom/send/on/onLeave/ping`), dibuat oleh pabrik `makeNetAdapter(coll)`
di `js/core/net.js`. Koleksi berbeda supaya room Duel Refleks tidak berubah.

| Tipe | Arah | Data | Catatan |
| --- | --- | --- | --- |
| `siap` |双方 | `{epoch}` | both ready |
| `kata` | host → guest | `{epoch, ronde, kata}` | L1.5: kata dipilih host, **tidak** dari benih harian |
| `tebakan` |双方 | `{epoch, ronde, status[], progress, selesai}` | **hanya status warna**, tidak pernah huruf tebakan untuk papan lawan |
| `selesai` |双方 | `{epoch, ronde, skor, detik}` | layar hasil sementara, kata belum dibuka |
| `lanjut` | host → guest | `{epoch, ronde}` | ronde berikutnya / hasil akhir |
| `giliran` | host → guest | `{epoch, giliran, deadlineMs, kata}` | Co-op: bergantian 45 detik |
| `ketik` |双方 | `{epoch, teks}` | pratinjau huruf yang sedang diketik |
| `usul` |非giliran → giliran | `{epoch, id, kata}` | maksimal 2 per giliran; mati di Sandi Diam |
| `terima`/`abaikan` | giliran | `{epoch, id}` | |
| `reaksi` |非giliran | `{epoch, emoji}` | 6 emoji cepat, tanpa chat teks |
| `jeda`/`lanjut_jeda` |双方 | `{epoch}` | Co-op dijeda bila lawan putus |
| `rematch` |双方 | `{kodeBaru}` | seperti pola Duel Refleks |

Aturan Kriteria 1.10 "papan lawan hanya warna": pesan `tebakan` tidak memuat field
`kata`/`teks`; UI papan lawan merender kotak berstatus tanpa menampilkan huruf.

## 5. Asumsi

1. Hub belum memiliki sistem XP/lencana lintas game. Lencana dan Pangkat Pilot dibuat
   **khusus game ini** di `kata.stats`/`kata.badges`; tidak mengubah skor game lain.
   Jika pemilik menginginkan XP bersama, itu integrasi terpisah.
2. Daftar kata dari pengetahuan builder tidak bisa dijamin baku. Validator memeriksa
   bentuk, duplikat, dan blokir; **ejaan/kelayakan tetap perlu dicek manusia**.
   Target 700/250/250 jawaban dan 5.000/2.000/2.000 tebakan belum tercapai oleh
   daftar kurasi awal; laporan akhir menyebut angka sebenarnya dan menandai kekurangan.
3. "Arti singkat jika tersedia" tidak dibuat kamus; bila tidak ada, layar hasil
   menampilkan kata tanpa arti (tidak mengarang definisi).
4. Modus Sulit memakai aturan Wordle standar: huruf yang sudah `H`/`K` wajib
   dipakai; Sinyal Lemah mematikan Mode Sulit hanya untuk sektor itu (L1.1.3).
5. Energi hiburan dari sektor gagal (+1) tidak mengubah batas simpanan 8.
6. Waktu Kritis: batas 120 detik per sektor; bila habis, sektor dianggap gagal
   (Integritas −1). Bonus skor = `floor(sisaDetik / 2)`.
7. Sandi Diam bukan mode terpisah di daftar mode; ini adalah varian Co-op yang
   diminta L1.1.4. Usul dimatikan di varian ini. Saya menyediakan toggle
   "Sandi Diam" di lobby Co-op.
8. Balapan Sandi dan Co-op mewajibkan profil terdaftar, mengikuti konvensi duel online
   yang sudah ada di hub. Tamu tetap bisa memainkan semua mode solo.
9. Kata multiplayer dikirim host lewat jaringan (L1.1.5), jadi dua tab dalam uji
   memakai `?registered=1&shared=1` pada harness stub-cloud.

## 6. Urutan tahap dan uji

- **A** — `gradeGuess` + tabel L1.3 (20 kasus duplikat), papan, keyboard virtual/fisik,
  `words.js`, `validate-words.js`, Latihan Bebas.
- **B** — Misi Harian deterministik + sekali per hari + bagikan grid emoji, statistik,
  lencana, Pangkat Pilot.
- **C** — Ekspedisi: Integritas 3, Energi 3/8, lima modifier, tiga Modul, skor + rantai.
- **D** — Balapan Sandi: 3 ronde, papan lawan warna saja, timer 4 menit, rematch.
- **E** — Co-op Bergantian: giliran 45 detik, ketikan langsung, 6 reaksi emoji, Usul
  maksimal 2, Tinjauan Informasi setelah game, animasi/suara/aksesibilitas.

Setiap tahap diuji dengan `node tools/test-kata-core.js`, `node --check`, dan browser
stub-cloud sebelum lanjut.
