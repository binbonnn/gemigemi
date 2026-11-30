# Susun Kata — Laporan Kamus dan Simulasi

Dibuat otomatis oleh `tools/validate-susun-words.js`. Jalankan ulang setelah
mengedit `js/data/susun-words.js`.

## Jumlah kata

| Panjang | Jumlah |
| --- | ---: |
| 3 huruf | 1195 |
| 4 huruf | 3489 |
| 5 huruf | 9006 |
| 6 huruf | 9321 |
| 7 huruf | 10504 |
| 8 huruf | 10623 |
| **Total** | **44138** |

Kata kunci 6–8 huruf: **408** kata.

Kamus validasi dan kata kunci rak memakai daftar blokir terpisah. Pencocokan
blokir memakai kata utuh, sehingga `pantai`, `lantai`, dan `rantai` tidak
lagi gugur karena mengandung `tai`. `anjing` dan `bodoh` boleh diketik,
tetapi tidak dipakai sebagai kata kunci rak. Makian sebenarnya tetap diblokir.

30 contoh kata yang kembali masuk kamus setelah perbaikan T2:

anjing, babi, bantai, bodoh, detail, gaya, gayung, gontai, hantai, intai, lantai, monyet, pantai, partai, petai, rantai, retail, santai, satai, saweran, setang, taifun, taipan, teratai, untai, untaian, berantai, bergaya, beruntai, berbabil

Sumber data: daftar entri KBBI yang disaring lewat
`tools/build-susun-words.js` menjadi huruf `a–z`, panjang 3–8, tanpa duplikat
dan tanpa kata blokir. Lima kata kunci ditambahkan dari kurasi builder
(printer, temukan, ketiga, lainnya, website).

## Hasil simulasi 1.000 rak 7 huruf

| Metrik | Nilai | Target L3.2 |
| --- | ---: | --- |
| Median kata valid per rak | 87 | 35–90 |
| Median skor maksimum rak | 780 | 600–1800 |

Waktu pembuatan satu rak dan persentase rak dengan lebih dari satu kata
kunci tercantat di keluaran `node tools/simulate-racks.js`. Tidak ada konstanta
nilai huruf atau pengali panjang yang diubah; penyesuaian dilakukan dengan
memberi bobot 0,7 pada pemilihan kata kunci menurut skor maksimum raknya.

## Daftar yang perlu diverifikasi manusia

**Seluruh kata** di `js/data/susun-words.js` berasal dari daftar otomatis dan
wajib diperiksa kembali untuk ejaan baku, kelayakan kata, dan ketiadaan kata
kasar/SARA yang lolos dari daftar blokir. Validator hanya memeriksa bentuk,
panjang, duplikat, dan kata blokir yang dikenal.

Berikut 50 kata acak per panjang sebagai sampel pemeriksaan cepat:

### 3 huruf (50 sampel)

kfr, tap, kah, lid, mam, tip, kim, dtw, usi, kbh, hal, atf, eru, jip, wai, lut, bek, ijo, kpd, vip, sli, dim, dub, bot, rum, tmt, jaz, rob, age, ude, aga, fit, ces, cek, fhi, lob, ara, wna, mlm, iga, pus, atc, kib, bon, aja, upm, pkb, ani, cur, bui

### 4 huruf (50 sampel)

mano, duru, pers, peri, udet, usik, krae, leka, yolk, ulos, kial, dojo, dari, issn, arab, kaku, saku, rapu, isra, ikkt, reba, step, kada, kuap, mere, uuhc, koki, jari, taup, rase, gude, pruf, amit, grip, ajen, abor, baca, cika, tule, gano, amot, beli, setu, spmb, soke, kkgj, tahi, bksn, raib, jila

### 5 huruf (50 sampel)

ampul, umpil, sepam, rubik, kamla, pipet, gumba, lepek, kapok, abuja, agogo, jamak, kurdi, abila, pahar, pokta, kejen, baren, riung, kotai, riwan, lopor, disup, gebot, mando, jisim, palka, lokek, calir, diler, sulbi, wafel, asean, palun, konte, pueyd, bulan, semen, duwet, jarak, cerap, tasai, janah, askot, laban, ipung, cinta, rikuh, kroma, simai

### 6 huruf (50 sampel)

rempah, nituro, ararut, tengar, rumung, keluak, satori, gadron, milyar, pakang, gintir, berapi, rubela, persil, riadah, nuriah, ranyah, lelabi, oliman, lamban, balkas, gencet, busami, kursif, montit, stovia, jumawa, timbus, kanjal, muasal, teraan, deiyai, orasio, pantek, bajing, pelaku, akresi, mosaik, binmas, sereat, todolo, kiloan, butulu, aliyah, pelabi, bahela, gepeng, sangsi, murung, andaru

### 7 huruf (50 sampel)

pustaka, gangsar, pemeras, lembata, penusuk, idealis, kabumuh, bedegap, cokelat, takigen, lungkum, intikad, jingkik, sanglir, paramen, harakah, wangkot, ujungan, giliran, beroleh, aneroid, lemukat, sirkuit, solider, bertepi, semejak, kukuran, suksesi, tokalan, aeolian, mutamad, luangan, jalalah, berotak, keriaan, ambelau, zarafah, gerogot, elektro, bacaleg, niobium, jimakir, melarah, otorita, pengaku, seksama, serupih, perahan, menuami, optimal

### 8 huruf (50 sampel)

sejarawi, menyusup, jembrana, bengkong, ekliptis, pencegah, mukjizat, terberat, pengereh, menambat, berderis, tergolek, berkeruh, berpijar, telerang, mengudap, carancam, yeretuar, rangking, megabita, manortor, pelaspas, terhirup, takakrab, menjamah, mengetsa, tipiring, mengular, turunani, sepandri, jerempak, berimbas, memusiki, trembesi, gembleng, sedingin, bergurah, salumpit, terpetik, menghias, megibung, melincam, mamodali, marathon, merambut, predator, termahal, menunjam, menyukat, mengedub

## Status validasi otomatis

- Lolos: bentuk a–z, panjang tepat, tanpa duplikat, tanpa kata blokir, kata kunci lengkap.
