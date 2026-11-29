# Piksel Prix — Rencana Arsitektur dan Asumsi

Dokumen ini ditulis **sebelum** kode game dibuat, sesuai catatan akhir Lampiran L4.
Lampiran L4 menggantikan PRD bila bertentangan. Urutan kerja mengikuti L4.6:
**A1 → (berhenti untuk penilaian rasa kemudi) → A2 → A3 → A4 → Fase B → Fase C**.
Tahap berikutnya baru dimulai setelah tahap sebelumnya lolos uji dan, untuk A1,
setelah pemilik memberi persetujuan rasa kemudi.

## 1. Lingkup tahap pertama (A1)

A1 menurut L4.6: mobil berupa **kotak sederhana** di arena datar dengan dinding,
**fisika penuh**, kontrol **keyboard dan sentuh**, **panel F2**, dan satu lingkaran
jalan sederhana berpermukaan **aspal dan rumput**. **Belum** ada sprite stacking,
checkpoint/lap, ghost, AI, garasi, cuaca, multiplayer, atau tekstur prosedural.

Tidak ada aset eksternal: semua gambar di canvas 2D, semua suara (bila ada) dari
WebAudio. UI bahasa Indonesia, mobile-first, tamu bisa bermain offline. Tidak ada
`localStorage`; preferensi F2 memakai konvensi hub (memori tab + Firestore untuk
profil terdaftar).

## 2. Modul yang ditambahkan

| File | Isi |
| --- | --- |
| `js/data/piksel-config.js` | `GH.pikselConfig`: **semua** konstanta L4.1 di satu objek `FISIKA`, pengali mobil L4.2, rumus tuning, palet inti L4.3, dan batas anggaran L4.4. Diekspor juga lewat `module.exports` untuk uji Node. |
| `js/data/piksel-core.js` | Mesin murni tanpa DOM/Firebase: `mulberry32`, `clamp`, `lap`, `steerRate`, `surfaceAt`, `stepCar`, `collideWall`, `tuningMultipliers`, `carStats`, `refLap`, `runTests`. Diekspor ke `GH.pikselCore` dan `module.exports`. |
| `js/game-piksel.js` | Orkestrasi layar, loop tetap 1/60 dengan akumulator + interpolasi render, input, kamera, gambar kotak dan arena, HUD minimum, panel F2, dan rute `piksel`. |
| `css/piksel.css` | Tema retro gelap, canvas 384×216 dengan skala bilangan bulat + letterbox, tombol sentuh besar, panel F2, `prefers-reduced-motion`, penanda buta warna. |
| `tools/test-pixsel-core.js` | Runner Node untuk `runTests()`: akselerasi 90% ≈1,8 s, rem ≈0,8 s, tiga contoh tuning L4.2 (termasuk 6/2/2/2), lengkung belok, redaman selip, pantulan dinding, dan batas kecepatan permukaan. |
| `docs/piksel-prix-rencana.md` | Dokumen ini. |
| `docs/laporan-piksel-a1.md` | Laporan hasil A1, termasuk hal yang perlu dinilai manusia. |

Perubahan integrasi di A1 (game lain **tidak** diubah selain yang disebut):
`index.html`, `harness-g1g3.html`, `js/app.js`, `js/core/store.js`, `css/tokens.css`,
`css/hub.css`, `README.md`. `js/core/net.js`, `js/core/cloud.js`, dan
`firestore.rules` baru disentuh di Fase C saat mode online dan papan skor global
dipakai; tidak ada kode mati yang tidak teruji di A1.

## 3. Kontrak inti (`piksel-core.js`)

- `stepCar(car, input, cfg, surf, dt)` murni: mengembalikan mobil baru. Urutan:
  arah belok (dengan peredam input 0,12 s) → kecepatan sudut menurut
  `steerRate(v)` → akselerasi gas/rem → batas kecepatan permukaan → dekomposisi
  kecepatan ke komponen maju/samping → redaman samping `exp(-k·dt)` →
  integrasi posisi. Nitro menaikkan akselerasi ×1,4 dan puncak ×1,25 serta
  menguras 35/s.
- `steerRate(v)` mengikuti L4.1 persis: 1,2 rad/s di bawah 15% puncak, 2,6
  rad/s di 50% puncak, 1,8 rad/s di 100% puncak, interpolasi linear di
  antaranya.
- `tuningMultipliers(nMesin, nBan, nRem, nTurbo)` mengikuti tabel L4.2;
  `3/3/3/3` menghasilkan tepat 1,0 untuk semua pengali. Rumus Ban
  `0,90 + 0,033n` dibulatkan ke dua angka desimal supaya cocok dengan contoh
  L4.2 (`n=2 → 0,97`, `n=3 → 1,00`).
- `collideWall(car, normal, cfg)` memantulkan komponen normal dengan
  koefisien 0,35 dan mengalikan kecepatan dengan 0,60, lalu menggeser mobil
  keluar dari dinding. Tidak ada kerusakan kendaraan.
- `surfaceAt(x, y, trek)` mengembalikan `aspal`, `rumput`, atau `dinding`
  untuk trek lingkaran A1. `k` redaman samping aspal 9, rumput 5; rem tangan
  memakai 2,5; hujan (Fase C) mengalikan `k` dengan 0,75.
- `refLap(panjangTrek)` = `panjang / 72` (L4.5), dipakai uji kewarasan di A4.

### Penyelarasan angka L4.1 dan L4.7

Redaman 0,6/s diterapkan **hanya saat gas dilepas** (sesuai bunyi "saat lepas
gas"). Jika redaman diterapkan terus-menerus, kecepatan tunak menjadi
60/0,6 = 100 px/s dan bertentangan dengan puncak 120 px/s di L4.1. Dengan
redaman hanya saat lepas gas: 0,9 × 120 = 108 px/s tercapai dalam
108/60 = **1,8 s**; rem 150 px/s² menghentikan 120 px/s dalam **0,8 s**.
Kedua angka L4.7 terpenuhi persis. Ini tercatat sebagai asumsi, bukan perubahan
aturan.

## 4. State dan loop

```
state = {
  layar: 'home'|'drive'|'debug',
  mobil: {x,y,theta,vx,vy,omega,nitro,steer,permukaan,udara},
  input: {gas,rem,kiri,kanan,drift,nitro,manual},
  kamera: {x,y}, trek: {cx,cy,r,lebar,rDalam,rLuar,panjang},
  waktu: {akumulator, sebelum, fps, drawCalls},
  prefs: {tuning, mobil, warna, gasManual, bantuan, config},
  jeda: false, hasilA1: null
}
```

- `requestAnimationFrame` → `dt = min(0,1, (now - sebelum)/1000)` →
  akumulator → `stepCar(..., 1/60)` berulang → render dengan interpolasi
  `alpha = akumulator / (1/60)`. Tab tersembunyi menjeda loop dan
  mengosongkan akumulator saat kembali.
- Resolusi internal tetap **384×216**, diskalakan bilangan bulat ke canvas
  tampilan; sisa ruang menjadi letterbox. Posisi dunia dibulatkan ke piksel
  sebelum `drawImage`/`fillRect` agar tepi tidak buram.
- Kamera utara di atas, mengikuti mobil dengan peredaman 0,15 s dan
  *look-ahead* 24 px ke arah gerak.
- HUD A1 minimum: kecepatan (px/s), bar nitro, permukaan, FPS, dan jumlah
  `drawImage` per frame (dibaca panel F2). HUD lengkap ada di A4.

## 5. Input

- Keyboard: W/↑ gas, S/↓ rem+mundur, A/D atau ←/→ belok, Spasi rem tangan,
  Shift nitro, R reset ke titik terdekat di jalan (+3 s penalti), P jeda.
- Sentuh: dua tombol belok kiri/kanan besar di kiri bawah; Rem, Drift, dan
  Nitro di kanan bawah. **Gas otomatis aktif secara default**, dengan toggle
  "Gas Manual" yang menambah tombol Gas. `touch-action: none` pada area bermain;
  sentuhan kedua diabaikan.
- `pointerdown`/`pointerup`, bukan `click`, untuk kontrol berkendara.
- Gamepad, gyro, kamera berputar, dan ban aus ditunda ke Fase C.

## 6. Panel F2

Panel F2 menampilkan seluruh `FISIKA` dari `config.js` sebagai input angka,
slider tuning empat arah, tombol **terapkan langsung**, **reset**, dan
**ekspor/impor JSON** lewat textarea (tanpa unduh berkas eksternal). Juga
menampilkan FPS dan `drawImage` per frame. Perubahan disimpan lewat
`S.setPikselPrefs()` (memori tab; Firestore hanya untuk profil terdaftar).
Tombol F2 dan tombol di panel punya label untuk pembaca layar.

## 7. Asumsi

1. A1 **berhenti untuk penilaian pemilik** sesuai L4.6. "Rasa kemudi pas" tidak
   dapat dinyatakan oleh builder; laporan A1 meminta penilaian manusia.
2. Redaman 0,6/s hanya saat lepas gas (lihat §3) agar L4.1 dan L4.7 konsisten.
3. Mobil A1 adalah kotak berputar, bukan sprite stacking. Rotasi 32 sudut dan
   cache offscreen baru di A3. Ini menyusul L4.6, bukan penggantian teknis.
4. Trek A1 adalah satu lingkaran konsentris: garis tengah radius 150 px, lebar
   jalan 64 px (dalam rentang 56–72 px L4.1), dinding luar 12 px di luar rumput.
   Panjang ≈942 px, di bawah rentang L4.1, karena A1 belum memakai spline;
   rentang 2.200–3.600 px dipenuhi trek spline di A2.
5. Nitro sudah dihitung di A1 ("fisika penuh"), tetapi sumber *slipstream*,
   pad booster, dan lap bersih baru bisa diuji saat A2/B karena objek dan
   checkpoint belum ada. A1 menguji isi nitro dari drift.
6. Tabrakan antar mobil tidak ada di v1 online (keputusan sadar L4.15).
7. Multiplayer, trek harian, cuaca, garasi, AI, dan papan global bukan bagian
   A1. Kartu hub sudah muncul, tetapi label statistik memakai "Belum ada rekor"
   sampai A4 menyimpan rekor Time Trial.
8. Preferensi F2 dan konfigurasi pemain mengikuti konvensi hub: Firestore +
   memori tamu, **bukan** `localStorage`. Ghost baru disimpan di A4 memakai
   format ringkas 20 Hz L4.5.
9. Handicap/Bantuan Adik, mode "Mobil Sama", dan lobby online dikerjakan di Fase
   C; konstantanya sudah disiapkan di `config.js` sejak A1.
10. Anggaran 500 `drawImage`/frame dan auto-turun ke 320×180 bila fps <50 selama
    3 s diterapkan sejak A1, meski A1 belum mencapai beban terberat.
11. Semua pernyataan 'lolos' di laporan A1 berasal dari uji otomatis dan uji
    browser lokal; performa 60 fps pada HP menengah tetap perlu diverifikasi
    manusia.

## 8. Urutan tahap dan uji

- **A1** — `config.js`, `core.js`, loop, fisika, input keyboard/sentuh, arena
  lingkaran + dinding, kotak mobil, kamera, F2, HUD minimum, integrasi hub,
  `tools/test-pixsel-core.js`. **Berhenti untuk penilaian rasa kemudi.**
- **A2** — trek Sawah Terasering dari spline Catmull-Rom, checkpoint, hitung
  lap, kerb, tabrakan dinding sesuai trek; uji kewarasan bot awal.
- **A3** — resolusi piksel penuh, tekstur prosedural, sprite stacking 10 lapis
  dengan cache 32 sudut, pergeseran radial, bayangan, partikel, bekas ban.
- **A4** — HUD lengkap, ghost 20 Hz, Time Trial 3 lap, audio dasar WebAudio,
  uji kewarasan trek, dan laporan akhir Fase A.
- **Fase B** — AI tiga tingkat, Grand Prix, empat trek, garasi/tuning, koin,
  nitro lengkap, hazard, Balap Cepat.
- **Fase C** — multiplayer klien-otoritatif, trek harian, cuaca/malam, Bantuan
  Adik, gamepad, kamera berputar, ban aus, gyro.

Uji tiap tahap: `node --check` untuk semua js, `node tools/test-pixsel-core.js`,
lalu uji browser manual pada harness; mulai Fase C ditambah uji dua tab.

## 9. Perluasan: 10 sirkuit dan pemilih sirkuit (permintaan pemilik)

Permintaan: sepuluh sirkuit yang **panjang**, dan pemain bisa memilih sirkuit mana yang akan dibalapi. Ini mengambil sebagian A2 (spline Catmull-Rom, checkpoint, hitung lap) tanpa menyentuh AI, ghost, cuaca, multiplayer, atau papan global.

- Modul baru `js/data/piksel-tracks.js`: definisi 10 sirkuit + arena latihan A1, generator titik berbentuk harmonik tertutup, sampling spline Catmull-Rom, panjang terukur, checkpoint, `surfaceAt`, `collideWall`, dan `runTests`.
- Setiap sirkuit diskalakan otomatis ke panjang target **2.400–3.400 px** (masuk rentang L4.1 2.200–3.600 px jauh di atas cincin latihan ~942 px). Jadi “panjang” di sini adalah panjang lintasan dunia, bukan durasi balapan.
- Lapang jalan 64 px, dinding 12 px, dan checking 6–9 gerbang per sirkuit. Tiga lap per balapan.
- UI: kartu pemilih sirkuit di beranda (nama, panjang, kesulitan, rekor terbaik), tombol "Latihan A1" tetap tersedia sebagai arena lama, dan HUD menampilkan nama sirkuit + lap.
- Rekor terbaik per sirkuit disimpan di preferensi hub (`user_data` untuk profil terdaftar, memori untuk tamu), **bukan** `localStorage`.
- `js/data/piksel-core.js` tidak dihapus; fungsi cincin A1 tetap dipakai arena latihan dan uji inti. Sirkuit memakai fungsi geometri baru.
- Belum ada pit, kualifikasi, grid start, atau variasi cuaca per sirkuit.

## 10. Daftar hal yang perlu diverifikasi manusia

- **Rasa kemudi** di A1: akselerasi, rem, belok, drift, dan kamera.
- Palet dan keterbacaan piksel di A3 pada layar 320 px dan HP sungguhan.
- 60 fps di HP kelas menengah dan perilaku auto-turun resolusi.
- Dua perangkat fisik untuk multiplayer di Fase C.
- Semua konstanta F2 yang sudah disetel pemilik perlu disalin ke `config.js`
  bila ingin menjadi nilai bawaan permanen.
