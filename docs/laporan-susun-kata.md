# Susun Kata — Laporan Kamus dan Simulasi

Dibuat otomatis oleh `tools/validate-susun-words.js`. Jalankan ulang setelah
mengedit `js/data/susun-words.js`.

## Jumlah kata

| Panjang | Jumlah |
| --- | ---: |
| 3 huruf | 1195 |
| 4 huruf | 3482 |
| 5 huruf | 8969 |
| 6 huruf | 9291 |
| 7 huruf | 10469 |
| 8 huruf | 10560 |
| **Total** | **43966** |

Kata kunci 6–8 huruf: **405** kata.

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

mano, duri, pers, pere, udik, usil, krah, leka, yolk, ulun, kial, dobo, dara, itam, apus, kala, saki, rapi, issi, ikuh, real, sten, kade, kuap, mera, uuhc, koki, jaro, taur, rasa, gudi, prsi, amit, grup, ajek, abor, baca, cika, tuli, gani, amot, beli, seti, spin, soka, kkgj, taha, bksn, rahu, jina

### 5 huruf (50 sampel)

ampuh, umpuk, sepak, rubel, kanaf, pipil, gundu, lepik, kapuk, abuja, aglet, jamda, kurok, abila, pahul, polah, kekal, barel, ritus, kover, rival, lorot, disko, gedat, manga, jobak, palsu, lokos, calir, diler, sulap, wafer, ascun, pamah, kopal, pugak, bular, semek, duvet, jarum, cerap, tasak, janji, askes, labuh, ironi, cinta, rijal, kuaci, siluk

### 6 huruf (50 sampel)

remedi, nisbah, aramba, tengik, rumpun, keluai, satire, gadget, miliar, pailan, gingsi, berapa, rotasi, persia, revisi, numbas, rantau, lektor, olakan, lamang, balkan, gencat, burori, kurium, monodi, strata, julung, timpal, kanjar, mualif, terada, deging, optika, pantar, bajawa, pelaif, akresi, mortir, binjas, sereat, toilet, kilera, butang, aliran, pektik, bahaya, genyot, sangli, mursal, andara

### 7 huruf (50 sampel)

pustaka, gangsal, pemesan, lembaga, penutup, identik, kacauan, bedegap, cokekan, takisme, lungkah, intrusi, jinjing, sangkut, paranim, harapan, wangkot, ujungan, gimbang, beroleh, aneroid, lempung, sirobok, solokan, bertepi, semeleh, kujarat, sukulen, tokalan, aerator, mutator, lozenge, jalaran, berotan, keretut, ambelau, zarafah, gerohok, elektif, bacaleg, nirguna, jinayah, melapur, otoskop, pengali, sekstet, serupih, perahap, mentung, optimal

### 8 huruf (50 sampel)

sejambar, menyurut, jelengar, bengkeng, ekbalium, pencarak, mukamuga, terbesar, pengeram, menakari, berderik, tergores, berkeruh, berpijah, teleseri, mengucil, caprakad, yeretuar, rangkang, maturasi, mangaruh, pelanjut, terhunus, takalami, menjajal, mengetip, tipograf, mengujut, turuwara, sepakbor, jerambah, berimbuh, memumpun, tribrata, gelumpai, sedenter, bergurau, saliwang, terpijak, menghaki, medialis, melesang, malaikat, manostat, merambah, preambul, termalas, menunduk, menyudip, mengedip

## Status validasi otomatis

- Lolos: bentuk a–z, panjang tepat, tanpa duplikat, tanpa kata blokir, kata kunci lengkap.
