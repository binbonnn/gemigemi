# Matriks fungsi — Game 6–9 dan hub

Inventaris ini dibuat dengan menelusuri `js/game-*.js`, `index.html`, `js/app.js`, lalu dibuktikan dengan uji nyata. **Tidak ada baris yang dinyatakan berfungsi tanpa bukti.**

## Cara baca

- Status yang dipakai persis: **Berfungsi (dengan bukti)**, **Diperbaiki (sebelum dan sesudah)**, **Belum ada**, **Perlu keputusan pemilik**, **Belum terverifikasi (dengan alasan dan langkah uji manual)**.
- `B1` = [`docs/bukti-fitur-g6g9.md`](bukti-fitur-g6g9.md): 60 tombol beranda, 4 alur singkat, 4 navigasi hub, 4 toggle dua kali, 24 viewport, dan 2 orientasi Piksel; 0 error/warning console.
- `B2` = [`docs/bukti-regresi-g1g5.md`](bukti-regresi-g1g5.md): G1–G5 dibuka, dimulai, diselesaikan; 0 error/warning.
- `B3` = [`docs/bukti-t3-rute.md`](bukti-t3-rute.md): 9 rute dibuka langsung dan di-refresh; 0 error/warning.
- `B4` = [`docs/bukti-uji-node.md`](bukti-uji-node.md): 22 runner Node exit 0.
- `B5` = [`docs/laporan-kata.md`](laporan-kata.md), `B6` = [`docs/laporan-susun-kata.md`](laporan-susun-kata.md).
- `B7` = [`docs/firebase-security-rules.md`](firebase-security-rules.md): peta koleksi, batas G6–G8, status emulator.
- `B8` = [`docs/bukti-mobile-usability.md`](bukti-mobile-usability.md): 80 route×viewport pada 6 potret + 2 landscape, 1.488 kontrol, 0 target <44 px, 0 teks <12 px, 0 overflow, 0 input tanpa label; modal, gerbang G5, overlay G9, dan fokus F2 lulus.
- Nomor setelah `B1` adalah nomor baris tabel "Tombol beranda" di `B1` (# diambil dari `data-view`, bukan urutan absolut).
- Browser otomatis memakai `harness-g1g3.html?registered=1&shared=1` dengan stub Firestore/Auth. Untuk Duel Refleks, fokus tab diemulasi lewat CDP `Emulation.setFocusEmulationEnabled` agar `requestAnimationFrame` berjalan; tanpa itu tab headless ditandai `hidden` dan tidak ada frame. Baris yang bergantung pada dua klien/waktu nyata tetap ditandai belum terverifikasi.

---

## 1. Hub dan kegunaan lintas game

| Game | Layar | Elemen atau fitur | Lokasi kode | Langkah uji | Cara uji | Hasil | Bukti |
|---|---|---|---|---|---|---|---|
| Hub | Beranda | Kartu Duel Refleks (#06) membuka `#/refleks` | `index.html:285`, `js/app.js:230` | Klik kartu, cek `document.body.dataset.route` | Otomatis | **Berfungsi (dengan bukti)** | B3 `refleks`; B1 alur Refleks |
| Hub | Beranda | Kartu Tebak Kata (#07) membuka `#/kata` | `index.html:312` (kartu kata) | Klik kartu, cek rute | Otomatis | **Berfungsi (dengan bukti)** | B3 `kata`; B1 alur Kata |
| Hub | Beranda | Kartu Susun Kata (#08) membuka `#/susun` | `index.html:335` (kartu susun) | Klik kartu, cek rute | Otomatis | **Berfungsi (dengan bukti)** | B3 `susun`; B1 alur Susun |
| Hub | Beranda | Kartu Piksel Prix (#09) membuka `#/piksel` | `index.html:357` (kartu piksel) | Klik kartu, cek rute | Otomatis | **Berfungsi (dengan bukti)** | B3 `piksel`; B1 alur Piksel |
| Hub | Beranda | Filter kategori: Semua, Kuis, Memori, Strategi, Refleks, Kata, Susun, **Balapan** | `index.html:145–154`, `js/app.js:230–238` | Klik tiap chip, hitung kartu yang tampil | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Otomatis belum menguji filter. Manual: buka `/`, klik `Balapan`, pastikan hanya Piksel Prix (dan game balapan lain bila ada) tampil, lalu klik `Semua` |
| Hub | Beranda | Stat "jumlah game dimainkan / 9" | `js/app.js:119` | Mainkan satu sesi G6–G9, refresh hub, baca angka | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: selesaikan satu sesi di `#/refleks`, kembali ke hub, pastikan angka naik 1 dan tidak melebihi 9 |
| Hub | Beranda | Ikon aktivitas / riwayat sesi | `js/app.js:119` dan `S.recordActivity` di game | Buka panel aktivitas setelah sesi | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: selesaikan sesi Refleks, buka panel aktivitas, pastikan entri "Uji Reaksi T1" muncul |
| Hub | Beranda | Papan skor per game (stat kartu) | `js/app.js:39–94` | Baca `[data-stat=refleks\|kata\|susun\|piksel]` setelah sesi | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: selesaikan sesi, refresh hub, cek kartu menampilkan skor terbaik bukan "Belum dimainkan" |
| Hub | Beranda | Panduan/cara main tiap game | `js/app.js:777`, `js/app.js:829` | Buka dialog panduan hub | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: klik tombol panduan di beranda, pastikan teks G6–G9 terbaca dan tombol tutup bekerja |
| Hub | Semua game | Tombol kembali ke hub | `UI.gameHeader()` + handler `data-game-back` di `js/game-*.js` | Klik tombol kembali dari tiap rute | Otomatis | **Berfungsi (dengan bukti)** | B2 (G1–G5); B1 tabel "Tombol kembali ke hub": G6–G9 4/4 mencapai `data-view="hub"` dengan 0 log |
| Hub | Semua game | Mode tamu vs profil terdaftar; duel online menolak tamu | `js/core/room.js`, pesan "Profil diperlukan" di `js/game-refleks.js:1416` | Buka duel sebagai tamu, cek pesan | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: logout/profil tamu → buka `#/refleks` → Duel Online → Gabung kode; harus muncul pesan "Profil diperlukan" dan tidak ada dokumen room tertulis. Harness selalu `registered=1` |
| Hub | Beranda | Pemuat malas: skrip dimuat per rute, indikator muat tidak kosong | `js/core/loader.js`, `js/app.js:916–929` | Tautan langsung + refresh 9 rute | Otomatis | **Berfungsi (dengan bukti)** | B3 — 15 pemeriksaan, 0 error/warning; B4 `measure-initial-js.js` 28 skrip / 777.519 byte |
| Hub | Beranda | Gagal muat → pesan Indonesia + tombol `Coba lagi` | `js/core/loader.js` | Blokir satu URL skrip, amati pesan | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: di DevTools Network blokir `js/game-piksel.js`, buka `#/piksel`, pastikan pesan gagal dan tombol `Coba lagi` memuat ulang |
| Hub | Beranda | Header ringkas ≤430 px, panggung dekoratif disembunyikan di ponsel | `css/base.css`, `css/hub.css` | Ukur tinggi header pada 320×568 | Otomatis | **Diperbaiki (sebelum dan sesudah)** | B8 — 77 px → 65 px di 320 px; 0 overflow horizontal pada 8 viewport |
| Hub/G1–G9 | Semua rute | Target sentuh ≥44×44 CSS px dan teks kontrol ≥12 px | `css/base.css`, `css/components.css`, `css/quiz.css`, `css/memo.css`, `css/nusantara.css`, `css/kata.css`, `css/susun.css`, `css/piksel.css` | 80 kombinasi route×viewport | Otomatis | **Diperbaiki (sebelum dan sesudah)** | B8 — 1.488 kontrol terlihat, 0 target <44 px, 0 teks <12 px; `touch-action: manipulation` pada kontrol |
| Hub/G1–G9 | Semua rute | Atribut keyboard virtual pada input nama, kode room, dan usul kata | `js/core/profile-ui.js`, `js/game-{quiz,memo,nusantara,refleks,kata,susun}.js` | Inspeksi input terlihat | Otomatis | **Diperbaiki (sebelum dan sesudah)** | B8 — 0 input tanpa label; `inputmode`, `autocomplete`, dan `enterkeyhint` hadir; PIN tetap `inputmode="numeric"` |
| Hub | Dialog | Modal setelan tetap dalam layar, body bisa digulir, Tutup 46×46 px | `css/components.css` | 320×568 dan 844×390 | Otomatis | **Diperbaiki (sebelum dan sesudah)** | B8 tabel Modal.setelan — 2/2 LULUS |
| G5 | Beranda/Play | Gerbang ponsel "Layar terlalu kecil untuk G5" dengan tombol kembali ke hub | `css/nusantara.css`, `js/game-nusantara.js` | Klik tombol kembali dari gerbang pada ponsel | Otomatis | **Diperbaiki (sebelum dan sesudah)** | B8 — 2/2 tampak, tombol 137×44 px, klik memunculkan dialog keluar; sentuh fisik belum diuji |
| G9 | Balapan | Overlay potret dan pengembalian fokus panel F2 | `css/piksel.css`, `js/game-piksel.js` | Buka/tutup F2; bandingkan potret dan landscape | Otomatis | **Diperbaiki (sebelum dan sesudah)** | B8 — potret 2/2 tampil, landscape sengaja tersembunyi; fokus Tutup → pembuka 2/2 |

## 2. Duel Refleks (G6)

| Game | Layar | Elemen atau fitur | Lokasi kode | Langkah uji | Cara uji | Hasil | Bukti |
|---|---|---|---|---|---|---|---|
| G6 | Beranda | Toggle buta warna (header + chip) | `js/game-refleks.js` `header()` + `onClick()` | Klik kedua tombol dua kali | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: handler memanggil `renderHome()` sehingga sesi/duel yang jalan hilang. Sesudah: hanya `aria-pressed`/kelas yang diperbarui; header kini memuat `aria-pressed` sejak awal. B1 #1, #11 dan tabel "Toggle tanpa gambar ulang" — false→true→false, posisi stabil, console 0 |
| G6 | Beranda | Toggle getar (header + chip) | `js/game-refleks.js` `header()` + `onClick()` | Klik kedua tombol dua kali | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sama seperti buta warna; header kini memuat `aria-pressed` sejak awal. B1 #2, #12 |
| G6 | Beranda | Debug t0 | `js/game-refleks.js:468,1315` | Klik chip, cek status aktif | Otomatis | **Berfungsi (dengan bukti)** | B1 #13 |
| G6 | Beranda | Kalibrasi latensi (ikon + chip), 8 ketukan, offset ≤ 80 ms | `js/game-refleks.js:469,739–758` | Klik tombol kalibrasi | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: setelah ketukan ke-8 hanya toast, `guard` tetap aktif dan tidak ada layar selesai. Sesudah: layar "Kalibrasi selesai · Offset … ms" + `setGuard(false)` + tombol ulang/kembali (`:739–758`). B1 #3, #14 — layar 205 char, console 0. Delapan ketukan penuh belum dijalankan otomatis; lihat belum terverifikasi di bawah |
| G6 | Beranda | Tombol Uji Reaksi membuka pemilih T1–T4 | `js/game-refleks.js:477–486` | Klik `data-rf-mode=uji` | Otomatis | **Berfungsi (dengan bukti)** | B1 #6 — 257 char, console 0 |
| G6 | Uji | T1 Sinyal: 5 percobaan, hasil, rata-rata, ulangi | `js/game-refleks.js:490–565` | Uji → T1 → 5 tap hijau → Lihat hasil | Otomatis | **Berfungsi (dengan bukti)** | B1 alur Refleks: `tap=5`, "Uji Reaksi · T1 … Rata-rata 154 ms … Ulangi T1 Kembali" (contoh pada bukti terakhir), console 0 |
| G6 | Uji | T2 Target: umpan +150 ms, presisi | `js/game-refleks.js:203,325–338` | Main T2, kena umpan lalu target | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: Uji → T2, tekan umpan lebih dulu (harus "+150 ms"), lalu tekan target; cek catatan presisi dan hasil |
| G6 | Uji | T3 Go/No-Go: urutan stimulus, pengecoh +300 ms | `js/game-refleks.js:248,350–362,394–398` | Main T3 dengan pengecoh | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: Uji → T3, biarkan satu target terlewat, cek penalti 300 ms dan empat percobaan selesai |
| G6 | Uji | T4 Pilih Tepat: kotak palsu +250 ms, keyboard | `js/game-refleks.js:230–241,339–345,402–425` | Main T4, tekan kotak salah lalu benar | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Kode sudah diubah: `tabindex=0` untuk T4 (`:235`) dan handler Enter/Spasi pada kotak (`:402–425`); belum diuji browser. Manual: Uji → T4, tab ke kotak, tekan Enter saat kotak menyala, cek pilihan tercatat |
| G6 | Uji | False start dan penalti | `js/game-refleks.js:307–318`, `js/data/refleks-core.js` | Tekan sebelum sinyal | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: Uji → T1, tap saat "TUNGGU", cek catatan "Terlalu cepat" dan hasil tidak dihitung benar. Logika murni di B4 `test-refleks-core.js` |
| G6 | Beranda | Maraton 60 Detik: kombo, skor, akhir waktu | `js/game-refleks.js:590–644` | Klik mode maraton, tunggu/time-out | Otomatis sebagian + manual | **Berfungsi (dengan bukti)** | B1 #7 — tombol membuka layar 124 char, console 0. Sesi 60 detik penuh belum ditunggu; manual: biarkan 60 detik berakhir, cek skor ≤ 300000 dan layar hasil |
| G6 | Beranda | Harian: kunci `refleks-YYYYMMDD`, 7 percobaan, bagikan | `js/game-refleks.js:649–708` | Klik mode harian | Otomatis sebagian + manual | **Berfungsi (dengan bukti)** | B1 #8 — layar 112 char, console 0; kunci dan batas skor di B7 §2.6. Manual: selesaikan 7 percobaan, cek `S.markDaily('refleks-…')` dan tombol "Bagikan teks" |
| G6 | Beranda | Statistik & gelar reaksi per tantangan | `js/game-refleks.js:711–737` | Klik mode stat | Otomatis | **Berfungsi (dengan bukti)** | B1 #10 — 251 char, console 0; gelar di B4 `test-refleks-core.js` |
| G6 | Beranda | Duel Online: buat/gabung room, kode 5 karakter | `js/game-refleks.js:811–858` | Klik Duel Online, cek form | Otomatis sebagian | **Berfungsi (dengan bukti)** | B1 #9 — 254 char, console 0. Form tampil; siklus dua klien belum diuji (lihat belum terverifikasi) |
| G6 | Duel | Klasik / Campur / Taktis, Siap, hitung mundur | `js/game-refleks.js:832–838,928–937` | Dua klien buat + gabung + siap | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: dua tab `harness-g1g3.html?registered=1`, buat tiap format, gabung kode, tekan Siap di kedua tab, cek hitung mundur dan format tercantum |
| G6 | Duel | Kartu Perisai/Kabut/Gandakan/Pembatal, pemasangan 5 detik | `js/game-refleks.js:24–30,1017–1039` | Pasang kartu pada ronde Taktis | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: dua klien, ronde kartu, pilih tiap kartu, cek ikon terpakai dan efek pada hasil |
| G6 | Duel | Hasil tiap ronde, ronde penentu, rematch, keluar room, WO 20 detik | `js/game-refleks.js` `onLeave()`, `leaveRoom()`, `bindHost()` | Siklus dua klien + putus | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Kode sudah diperbaiki: `stopSession()` diikuti `bindHost()` dan `renderDuelHome({skipAutoJoin:true})`, sehingga tombol tidak mati dan tidak auto-rejoin. Manual: 20 ronde berturut-turut, bandingkan pemenang di kedua tab; lalu tutup satu tab dan tunggu 20 detik, cek WO; cek tombol Rematch dan Keluar |
| G6 | Duel | Tab disembunyikan saat ronde | `js/game-refleks.js:1385–1399` | Sembunyikan tab saat trial | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: saat ronde berjalan, pindah tab; pastikan percobaan dibatalkan/dihitung tidak menekan dan ada toast |
| G6 | Duel | Bonus Adik aktif/mati | — | Tidak ada tombol/kode | — | **Perlu keputusan pemilik** | README lama menyatakan fitur dihapus, daftar temuan menyebut aktif/mati. Tidak dibangun tanpa keputusan. Lihat laporan akhir §"Perlu keputusan pemilik" |

## 3. Tebak Kata Angkasa (G7)

| Game | Layar | Elemen atau fitur | Lokasi kode | Langkah uji | Cara uji | Hasil | Bukti |
|---|---|---|---|---|---|---|---|
| G7 | Beranda | Kembali ke hub | `js/game-kata.js` `shell()` + `onClick()` memakai `UI.gameHeader()` | Klik tombol `Hub` | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: `data-ka="home"` hanya memanggil `renderHome()`. Sesudah: `data-game-back` memanggil `R.go('hub')`; URL `#/kata?code=…` dibersihkan saat ke beranda game. B1 tabel "Tombol kembali ke hub" — LULUS, console 0 |
| G7 | Beranda | Misi Harian, sekali per hari, streak | `js/game-kata.js:245,462–499` | Klik mode harian | Otomatis sebagian | **Berfungsi (dengan bukti)** | B1 #1 — 194 char, console 0. Penandaan sekali/hari berlaku juga saat kalah (`:487–497`) — **Diperbaiki (sebelum dan sesudah)**: sebelumnya hanya saat menang; kode kini memanggil `S.markDaily('kata-…')` di kedua hasil, streak tetap hanya hari menang. Eksekusi kalah belum otomatis; manual: kalah di harian, refresh, cek tidak bisa main lagi |
| G7 | Beranda | Latihan Bebas + pilihan 4/5/6 huruf | `js/game-kata.js:246,255` | Klik latihan lalu 5 huruf, ketik jawaban, MASUK | Otomatis | **Berfungsi (dengan bukti)** | B1 #2, #8; alur Kata: entry `ABADI`, sesudah submit entry kosong dan 6 baris penilaian, console 0 |
| G7 | Beranda | Mode Sulit | `js/game-kata.js` `setChip()` | Klik chip Mode Sulit dua kali | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: `renderHome()` menggambar ulang seluruh layar. Sesudah: teks dan `aria-pressed` diperbarui in-place. B1 #10 + tabel "Toggle tanpa gambar ulang" — false→true→false, posisi stabil, console 0 |
| G7 | Beranda | Ekspedisi 5 sektor + modifier + Energi + Integritas | `js/game-kata.js:247,266–360,671–707` | Klik Ekspedisi, cek panel sektor | Otomatis sebagian | **Berfungsi (dengan bukti)** | B1 #3 — 318 char, console 0. Lima sektor penuh belum dimainkan; manual: selesaikan 5 sektor, cek skor/bonus rantai dan layar hasil |
| G7 | Ekspedisi | Modul Radar | `js/game-kata.js:352` | Klik modul Radar | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: Ekspedisi dengan Energi cukup, klik Radar, cek petunjuk muncul dan Energi berkurang |
| G7 | Ekspedisi | Modul Pemindai Kata | `js/game-kata.js:352` | Klik modul Pemindai | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Saat ini hanya memunculkan toast/Info (tidak mengungkap kata). Manual: klik Pemindai, cek toast dan Energi; bila diharapkan menampilkan kandidat kata, perlu keputusan desain |
| G7 | Ekspedisi | Modul Cadangan Bahan Bakar | `js/game-kata.js:352` | Klik modul Cadangan | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: klik saat Energi rendah, cek Energi bertambah dan modul tidak bisa dipakai dua kali |
| G7 | Main | Keyboard virtual (huruf, ⌫, MASUK) dan warna status | `js/game-kata.js` `keyboardHTML()`; `css/kata.css` `.ka-keyrow` | Ketik 5 huruf + MASUK | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: 10 tombol dipaksa satu baris `nowrap` dan mengecil ≈26 px di 320 px. Sesudah: baris membungkus dengan minimal 44 px. B1 alur Kata + 24 viewport — 0 overflow, console 0 |
| G7 | Main | Keyboard fisik (huruf, Backspace, Enter); Ctrl/Cmd/Alt tidak memicu | `js/game-kata.js:1507–1530` | Tekan huruf/Backspace/Enter | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Kode sudah memblokir Ctrl/Cmd/Alt dan Enter di `#kaKode`/`#kaUsul` (`:1507–1518`). Manual: tekan huruf, Backspace, Enter; lalu Ctrl+R harus tetap reload browser |
| G7 | Main | Kata tidak valid → goyang, tidak memakai percobaan | `js/game-kata.js:358–400` | Ketik kata bukan kamus | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: ketik `zzzzz`, cek papan goyang dan jumlah percobaan tidak berubah |
| G7 | Main | Laporkan kata | — | Cari tombol laporan | — | **Belum ada** | Tidak ada tombol/handler `lapor` di `js/game-kata.js`. Sesuai aturan, tidak dibangun diam-diam; lihat §"Belum ada" |
| G7 | Hasil | Bagikan hasil (grid emoji tanpa kata) | `js/game-kata.js:724,749` | Klik Bagikan hasil | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: selesaikan latihan, klik Bagikan, cek teks berisi emoji dan tidak membocorkan kata rahasia |
| G7 | Hasil | Tinjauan Informasi, statistik, pangkat pilot, lencana | `js/game-kata.js:759–798` | Klik Statistik & Lencana | Otomatis sebagian | **Berfungsi (dengan bukti)** | B1 #6 — 743 char, console 0; pangkat/lencana di B4 `test-kata-core.js` |
| G7 | Beranda | Buta warna | `js/game-kata.js` `setChip()` | Klik chip dua kali | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Kini hanya mengubah kelas pada `[data-ka-content]` dan `aria-pressed`, tanpa `renderHome()`. B1 #11 + tabel "Toggle tanpa gambar ulang", console 0 |
| G7 | Beranda | Reduced motion | `js/game-kata.js` (tidak ada toggle khusus) | Cari toggle | — | **Belum ada** | Tidak ada toggle reduced-motion di G7; sistem CSS dapat mengikuti preferensi OS tetapi tidak diuji. Lihat §"Belum ada" |
| G7 | Beranda | Balapan Sandi: buat/gabung room, 3 ronde, rematch | `js/game-kata.js:800–885,1170` | Klik Sandi, buat room | Otomatis sebagian | **Berfungsi (dengan bukti)** | B1 #4 — 246 char, console 0; form room tampil |
| G7 | Sandi | Papan lawan hanya warna sampai ronde selesai | `js/game-kata.js:1190` | Dua klien, bandingkan papan | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: dua tab, kirim tebakan di tab A, pastikan tab B hanya melihat kotak warna tanpa huruf sebelum pembeberan |
| G7 | Co-op | Giliran 45 detik, Usul maksimal 2, reaksi emoji, Sandi Diam, 3 kata berturut-turut, bintang | `js/game-kata.js:815,1202–1212,1474–1494` | Dua klien Co-op | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: dua tab, jalankan giliran, kirim 2 usul (pengirim ke-3 harus ditolak — kode `:1481–1489` sudah dibatasi), terima/abaikan usul, cek reaksi dan bintang |
| G7 | Room | `?code=` saat refresh dibuka sebagai Sandi, bukan Co-op | `js/game-kata.js:1395–1407` | Refresh URL `#/kata?code=…` | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Bug yang masih ada: mode Co-op tidak dipulihkan dari URL. Manual: buat Co-op, refresh, amati mode; bila perlu diperbaiki pada Fase C |

## 4. Susun Kata (G8)

| Game | Layar | Elemen atau fitur | Lokasi kode | Langkah uji | Cara uji | Hasil | Bukti |
|---|---|---|---|---|---|---|---|
| G8 | Beranda | Kembali ke hub | `js/game-susun.js` `shell()` + `onClick()` memakai `UI.gameHeader()` | Klik tombol `Hub` | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: `data-su="home"` hanya memanggil `renderHome()`. Sesudah: `data-game-back` memanggil `R.go('hub')`; URL `#/susun` dipulihkan. B1 tabel "Tombol kembali ke hub" — LULUS, console 0 |
| G8 | Beranda | Mode Bebas | `js/game-susun.js:285,397` | Klik Bebas, susun kata valid, Kirim | Otomatis | **Berfungsi (dengan bukti)** | B1 #1; alur Susun: kata `epo`, entry `EPO`, setelah Kirim "Skor10, Kata1, EPO +10 · Emas ×2!" (contoh pada bukti terakhir), console 0 |
| G8 | Beranda | Tantangan Harian | `js/game-susun.js:286` | Klik Harian | Otomatis | **Berfungsi (dengan bukti)** | B1 #2 — 266 char, console 0; kunci `susun-…` di B7 |
| G8 | Beranda | 30 Level, bintang 25/40/55%, aturan bertingkat | `js/game-susun.js:287,335` | Klik Level | Otomatis sebagian | **Berfungsi (dengan bukti)** | B1 #3 — 1249 char, console 0. 30 level penuh belum dimainkan; manual: buka level 1, cek ambang bintang dan level terkunci |
| G8 | Beranda | Kata Panjang 120 detik | `js/game-susun.js:288` | Klik Kata Panjang | Otomatis | **Berfungsi (dengan bukti)** | B1 #4 — 305 char, console 0 |
| G8 | Beranda | Race Unik (perlu profil) | `js/game-susun.js:289,1165–1200` | Klik Race Unik | Otomatis sebagian | **Berfungsi (dengan bukti)** | B1 #5 — 289 char, console 0. Dua klien belum diuji |
| G8 | Beranda | Co-op Bersama | `js/game-susun.js:290,1538–1665` | Klik Co-op | Otomatis sebagian | **Berfungsi (dengan bukti)** | B1 #6 — 413 char, console 0. Dua klien belum diuji |
| G8 | Beranda | Statistik, rekor, lencana, kata terpanjang, streak | `js/game-susun.js:291,356–390` | Klik Statistik | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: rekor Race tidak tampil dan `racePlayed/coopPlayed` tidak dihitung. Sesudah: `totalRonde()` menjumlahkan keduanya (`:134–137`), `renderStats()` memuat `susun:race` (`:358`), `racePlayed`/`coopPlayed` dicatat sekali per ronde (`:1803,2207`). B1 #7 — 429 char, console 0 |
| G8 | Beranda | Ukuran rak 6/7/8 huruf | `js/game-susun.js` `onClick()`; `css/susun.css` `.su-board` | Klik tiap ukuran | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: mengubah ukuran memanggil `renderHome()`. Sesudah: hanya `aria-pressed` yang diperbarui; rak memakai grid `auto-fit` dan kontrol sticky. B1 #8–#10 + 24 viewport — 0 overflow, console 0 |
| G8 | Beranda | Getar dan penanda buta warna | `js/game-susun.js` `syncColorBlind()` | Klik kedua toggle dua kali | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: `renderHome()` menggambar ulang rak. Sesudah: `aria-pressed` dan kelas `.is-colorblind` diperbarui in-place. B1 #11–#12 + tabel "Toggle tanpa gambar ulang", console 0 |
| G8 | Main | Ketuk ubin, Hapus, Acak, Kirim/Enter | `js/game-susun.js:592,650–656,1062–1070` | Susun kata valid lalu Kirim | Otomatis | **Berfungsi (dengan bukti)** | B1 alur Susun — 3 ubin diketuk, entry `EPO`, Kirim → "EPO +10 · Emas ×2!" (contoh pada bukti terakhir), console 0 |
| G8 | Main | Seret ubin ke entry (desktop + sentuh) | `js/game-susun.js:1076–1136,2329–2342` | Seret ubin keluar/masuk entry | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Kode sudah diubah: `dragend` membersihkan state (`:1112`) dan `drop` hanya menambah huruf bila dilepas di dalam entry (`:1092–1106`). Manual: seret ubin ke luar entry (tidak masuk), lalu ke dalam entry (masuk) |
| G8 | Main | Enter di kolom kode room | `js/game-susun.js:1062–1068` | Isi `#suKode`, tekan Enter | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: buka Race, isi kode 5 karakter, tekan Enter, cek bergabung |
| G8 | Main | Petunjuk maksimal 3, biaya 15, tidak di Harian/multiplayer kompetitif | `js/game-susun.js:653,749–771` | Klik Petunjuk 3× | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: Bebas, klik Petunjuk 3×, cke tombol ke-4 disabled dan biaya; lalu cek tidak tampil di Harian/Race |
| G8 | Main | Joker (Level 10+ dan opsi lobby Race); reset `ready` saat berubah | `js/game-susun.js:619,1212–1228` | Ubah Joker di lobby Race | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Kode sudah mengubah `ready` kedua kursi saat Joker ditoggle (`:1216–1228`). Manual: dua klien, siap beide, host ubah Joker, cek status siap kedua kursi kembali false |
| G8 | Main | Huruf Emas berpindah detik 30/60, kombo ×2, kata 3 huruf ke-9 = 50%, bonus kunci +50 | `js/game-susun.js:397–590,773–860`, B4 `test-susun-core.js` | Jalankan rak simulasi | Otomatis (logika) + manual | **Berfungsi (dengan bukti)** | B4 `test-susun-core.js` 23/23 dan `simulate-racks.js` median kata 87 / skor 780; B6. Perpindahan emas secara real-time belum diuji browser |
| G8 | Main | Pembeberan Unik/Bersama ×1,5 | `js/game-susun.js:2200–2230`, B4 `test-susun-core.js` | Dua klien Race | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: Race Unik, kata sama di kedua klien harus "Bersama", kata beda "Unik" ×1,5. Kode sudah menambah tombol "Usul kata" di hasil Race (`:2239`) |
| G8 | Hasil | Kata terpanjang, kata terlewat, persentase, bagikan, ronde baru | `js/game-susun.js:947–958` | Selesaikan ronde Bebas | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: habiskan 90 detik atau tekan selesai, cek tiga metrik dan tombol "Bagikan hasil"/"Ronde baru" |
| G8 | Hasil | Laporkan kata / Usul kata, daftar tinjauan di memori tab | `js/game-susun.js:389,646,947–949` | Klik Usul kata | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: klik Usul kata di hasil, isi kata, cek daftar tinjauan; refresh tab → daftar harus hilang (bukan localStorage) |
| G8 | Duel | Rematch Race/Co-op, keluar room, WO, tab disembunyikan | `js/game-susun.js:1221–1232,1330–1366` | Dua klien + putus | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: dua tab, rematch rak baru, keluar, tutup satu tab dan cek jeda/WO; pindah tab saat ronde |
| G8 | Main | Jeda solo | — | Cari tombol jeda di Bebas | — | **Belum ada** | Tidak ada tombol jeda solo; yang ada hanya jeda otomatis saat tab disembunyikan di mode online. Lihat §"Belum ada" |

## 5. Piksel Prix (G9)

| Game | Layar | Elemen atau fitur | Lokasi kode | Langkah uji | Cara uji | Hasil | Bukti |
|---|---|---|---|---|---|---|---|
| G9 | Beranda | Kembali ke hub / pemilih sirkuit | `js/game-piksel.js` `shell()` + `bind()` memakai `UI.gameHeader()` | Klik tombol `Hub` | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: `data-pk="home"` hanya memanggil `gotoHome()`. Sesudah: `data-game-back` memanggil `R.go('hub')`; URL `#/piksel` dipulihkan. B1 tabel "Tombol kembali ke hub" — LULUS, console 0 |
| G9 | Beranda | Mulai balapan (`drive`) | `js/game-piksel.js:199` | Klik drive | Otomatis | **Berfungsi (dengan bukti)** | B1 #1; alur Piksel masuk kanvas (`jeda=true`, `panel=true`, `json=2381`, `hasil=true`), console 0 |
| G9 | Beranda | Latihan A1 | `js/game-piksel.js:200` | Klik Latihan A1 | Otomatis | **Berfungsi (dengan bukti)** | B1 #2 — 1368 char, console 0 |
| G9 | Beranda | Pemilih 10 sirkuit + rekor/bintang per sirkuit | `js/game-piksel.js:168–184` | Klik tiap kartu sirkuit | Otomatis | **Berfungsi (dengan bukti)** | B1 #5–#14 — 10 kartu, `aria-pressed=true`, console 0; rekor memakai `S.getPikselPrefs().rekor` |
| G9 | Beranda | Gas Manual | `js/game-piksel.js` `bind()` | Klik toggle Gas Manual dua kali | Otomatis | **Diperbaiki (sebelum dan sesudah)** | Sebelum: handler memanggil `renderHome()` yang tidak ada di IIFE → `ReferenceError`. Sesudah: `aria-pressed` dan teks diperbarui in-place tanpa `paint()`. B1 #4 + tabel "Toggle tanpa gambar ulang" — mati→aktif→mati, posisi stabil, console 0 |
| G9 | Beranda | Setelan F2 (buka/tutup) | `js/game-piksel.js:201,461–492,870–873` | Klik Setelan F2, lalu Tutup | Otomatis | **Berfungsi (dengan bukti)** | B1 #3 (dialog terbuka) dan #15 (Tutup), console 0 |
| G9 | F2 | Terapkan konstanta / Terapkan tuning (maks 12 poin) / Kembalikan bawaan | `js/game-piksel.js:493–523` | Klik tiga tombol | Otomatis | **Berfungsi (dengan bukti)** | B1 #16–#18 — 2589/2572/2576 char, console 0; batas tuning di B4 `test-piksel-core.js` |
| G9 | F2 | Ekspor / Impor JSON | `js/game-piksel.js:524–539` | Ekspor lalu impor | Otomatis | **Berfungsi (dengan bukti)** | B1 #19 — JSON 2381 char; #20 tombol impor merespons, console 0 |
| G9 | Balapan | Keyboard W/↑, S/↓, A/←, D/→, Spasi, Shift, R, P, F2, Esc | `js/game-piksel.js:27–31,870–885` | Tekan tiap tombol saat balapan | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: balapan latihan, tekan tiap tombol; cek mobil bergerak, drift/nitro, reset +3 detik, jeda, F2 buka/tutup |
| G9 | Balapan | Sentuh: gas, kiri, kanan, rem, drift, nitro | `js/game-piksel.js:228–259,842–868` | Pointerdown pada tombol input | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: perangkat sentuh, tekan tiap tombol, cek `is-down` dan efek gerak; lepas jari, cek input berhenti |
| G9 | Balapan | HUD, lap, gerbang checkpoint per sirkuit | `js/game-piksel.js:639–745` | Balapkan satu sirkuit | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: latihan A1, lewati semua gerbang, cek nomor lap dan HUD bertambah; B4 `test-piksel-tracks.js` memverifikasi data 10 sirkuit |
| G9 | Balapan | Jeda tombol (`P`) dan layar hasil (`selesai`) | `js/game-piksel.js:243–249,402–444` | Jeda → lanjut → selesai | Otomatis | **Berfungsi (dengan bukti)** | B1 alur Piksel: `jeda=true`, tombol selesai → `.pk-result` tampil, console 0 |
| G9 | Balapan | Jeda otomatis saat tab disembunyikan | `js/game-piksel.js:888–895` | Sembunyikan tab saat balapan | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: balapan, pindah tab, kembali; cek layer jeda muncul dan input dibersihkan |
| G9 | Balapan | Penurunan resolusi otomatis bila fps rendah | `js/game-piksel.js:747–797` | Simulasikan fps rendah | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Kode belum divalidasi: pengukur `drawImage` tetap 0 karena render memakai `fillRect`, dan resolusi belum teramaturun lagi ke 384×216 saat uji. Manual: jalankan di perangkat lambat, amati HUD FPS dan ukuran canvas |
| G9 | Balapan | Rekor & setelan tersimpan di `user_data/{uid}` (tamu: memori tab) | `js/core/store.js`, B7 | Main + refresh | Manual | **Belum terverifikasi (dengan alasan dan langkah uji manual)** | Manual: user terdaftar selesaikan balapan, refresh, cek rekor; tamu refresh, cek rekor hilang dan tidak ada dokumen Firestore |
| G9 | Balapan | Orientasi landscape + overlay portrait | `js/game-piksel.js` `requestLandscape()`/`releaseLandscape()`/`driveHtml()`; `css/piksel.css` `.pk-rotate` | Buka latihan di portrait dan landscape | Otomatis | **Berfungsi (dengan bukti)** | Mengikuti pola G5: `screen.orientation.lock('landscape')` saat balapan dimulai, `unlock()` saat selesai/keluar, overlay `[data-pk-rotate]` bila lock tidak tersedia. B1 orientasi — portrait `grid`/landscape `none`, kanvas pas di stage, tombol lanjut bekerja, 0 log. Perangkat nyata tetap belum terverifikasi |

## 6. Belum ada

| Game | Fitur yang diklaim | Status | Keterangan / tindakan |
|---|---|---|---|
| G7 | Tombol "Laporkan kata" | **Belum ada** | Tidak ada tombol atau handler di `js/game-kata.js`. Fitur serupa ada di G8 (`data-su="lapor"` di `game-susun.js:646`). Butuh keputusan apakah ditambahkan ke G7 |
| G7 | Toggle reduced-motion khusus | **Belum ada** | Tidak ada toggle di UI G7; perilaku mengikuti CSS/preferensi OS bila ada |
| G8 | Jeda solo (tombol jeda di Bebas/Harian/Level) | **Belum ada** | Yang ada hanya jeda saat tab disembunyikan pada mode online |
| G6 | Bonus Adik aktif/mati | **Perlu keputusan pemilik** | Lihat bagian khusus di bawah (duplikat sengaja untuk inventaris G6) |
| G9 | Sprite stacking, ghost, slipstream, garasi, AI, cuaca, multiplayer | **Belum ada** | Sesuai prompt, di luar lingkup. Tidak dibangun |
| G9 | Kenaikan resolusi ke 384×216 lagi | **Belum ada** | Perilaku saat ini tidak kembali ke resolusi tersebut setelah penurunan otomatis |

## 7. Perlu keputusan pemilik

| Game | Butir | Status | Rincian |
|---|---|---|---|
| G6 | Bonus Adik Duel Refleks (aktif dan mati) | **Perlu keputusan pemilik** | README lama: "Toggle bonus adik sudah dihapus total". Daftar temuan prompt: "Bonus Adik (aktif dan mati)". Tidak ada kode/tombol. Pemilik perlu memilih: (a) tetap dihapus dan hapus dari daftar fitur, atau (b) dibangun ulang dengan aturan yang ditentukan |
| G7 | Pemindai Kata sebagai petunjuk nyata | **Perlu keputusan pemilik** | Saat ini only toast; bila harus menampilkan kandidat kata, itu mengubah aturan Ekspedisi |
| G8 | Jeda solo | **Perlu keputusan pemilik** | Menambah jeda mengubah aturan waktu 90/120 detik |
| G9 | Fase lanjutan Piksel | **Perlu keputusan pemilik** | Sprite stacking, ghost, slipstream, garasi, AI, cuaca, multiplayer — eksplisit di luar lingkup, menunggu penilaian rasa kemudi A1 |
| G6–G8 |Publish `firestore.rules` | **Berfungsi (dengan bukti)** | Dipublish ke Firebase pada 2026-11-30 tanpa error; validator lokal 31/31 lulus (bukan emulator) |

## 8. Belum terverifikasi — ringkasan dan langkah manual

Baris dengan status **Belum terverifikasi (dengan alasan dan langkah uji manual)** di atas sudah memuat langkahnya masing-masing. Ringkasan alasan:

1. **Multiplayer dua klien G6–G8** (buat/gabung/siap/hitung mundur/ronde/rematch/keluar/WO/20 ronde Refleks) — harness otomatis hanya satu klien terdaftar. Langkah: buka dua tab `harness-g1g3.html?registered=1&uid=<berbeda>&shared=1`, jalankan siklus, bandingkan hasil di kedua tab.
2. **Waktu nyata** (maraton 60 detik, harian 7 percobaan, jeda 90/120 detik, perpindahan Huruf Emas detik 30/60, giliran 45 detik, WO 20 detik) — uji otomatis mempercepat atau hanya membuka layar. Langkah: jalankan tanpa akselerasi dan amati.
3. **Input fisik/sentuh** (keyboard G7, G9; drag G8; tombol sentuh G9) — tata letak 24 viewport di B1 dan 80 route×viewport di B8 sudah diuji otomatis, tetapi event asli belum dikirim oleh runner; B8 memakai Edge headless dengan emulasi sentuh, bukan iOS Safari/Android Chrome atau perangkat ber-notch. Langkah: gunakan perangkat/keyboard nyata sesuai langkah di baris.
4. **Kualitas data kata** — validator lolos, tetapi ejaan/bakuan tetap perlu pembacaan manusia: 50 kata per panjang di `docs/laporan-kata.md` dan 30 kata yang kembali masuk di `docs/laporan-susun-kata.md`.
5. **Firebase Emulator** — tidak tersedia (`java` absent, `npm`/`npx` diblokir). Uji aturan lokal 31 kasus adalah penerjemah subset Rules, bukan emulator. Langkah: pasang JDK 11+ dan Firebase CLI, jalankan `firebase emulators:start --only firestore`, lalu jalankan skenario di `docs/firebase-security-rules.md` §5.
6. **Publish rules** — sudah dipublish ke Firebase pada 2026-11-30 dengan perintah eksplisit pemilik. Audit G6–G9 ini tidak mengubah `firestore.rules`, jadi tidak ada aturan baru yang perlu dipublish ulang.

---

## Ringkasan jumlah baris

| Kategori | Berfungsi | Diperbaiki | Belum ada | Perlu keputusan | Belum terverifikasi | Total |
|---|---:|---:|---:|---:|---:|---:|
| Hub (§1) | 6 | 6 | 0 | 0 | 6 | 18 |
| G6 (§2) | 7 | 3 | 0 | 1 | 8 | 19 |
| G7 (§3) | 5 | 4 | 2 | 0 | 9 | 20 |
| G8 (§4) | 8 | 4 | 1 | 0 | 8 | 21 |
| G9 (§5) | 8 | 2 | 0 | 0 | 6 | 16 |
| Bagian khusus (§6–§8, duplikat sengaja) | 1 | 0 | 4 | 5 | 6 | 16 |

Catatan penghitungan: baris G7 "Misi Harian" dihitung sebagai **Berfungsi** karena itu status di kolom Hasil; keterangan **Diperbaiki**-nya ada di kolom Bukti. Butir yang sama di §6–§8 sengaja diduplikasi untuk inventaris dan ringkasan manual, sehingga tidak dihitung ulang di tabel utama. §6 memuat 4 baris **Belum ada** + 1 **Perlu keputusan**; §7 memuat 4 **Perlu keputusan** + 1 **Berfungsi**; §8 memuat 6 butir **Belum terverifikasi**. Enam baris kegunaan ponsel ditambahkan ke §1 pada audit 2026-11-30 dan dibuktikan di B8. Tidak ada baris kosong; total entri unik di §1–§5 adalah 94 baris. Semua angka di atas dihitung dari tabel dan butir di dokumen ini.
