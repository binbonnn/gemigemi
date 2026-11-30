# Rencana integrasi — Duel Refleks (Game 6)

Dokumen ini ditulis sebelum kode, sesuai Prompt Builder. Lampiran L2 menggantikan PRD bila bertentangan.

## Identitas

- `id` / route / view: `refleks`
- Nama: **Duel Refleks**
- Tema: neon gelap, aksen `--g6` (cyan + amber), kontras tinggi, area tap besar.
- Kategori hub: baru, `refleks` (filter "Refleks").
- Papan: `refleks:solo`, `refleks:daily`, `refleks:duel`.
- Koleksi Firestore baru: `refleks_records` (solo), `refleks_daily` (harian), `refleks_duels` (room).

## Modul

| Berkas | Isi |
| --- | --- |
| `js/data/refleks-core.js` | Logika murni tanpa DOM/Firebase: `mulberry32`, `wibDateKey`, `dailySeed`, `makeChallenge`, `effectiveTime`, `scoreTrial`, `consistency`, `handicap`, `rankTitle`, `resolveRound`, `runTests`. Diekspor ke `GH.refleksCore` dan `module.exports`. |
| `js/core/net.js` | `GH.net` NetAdapter berbasis Firestore: `createRoom()`, `joinRoom(kode)`, `send(tipe,data)`, `on(tipe,fn)`, `onLeave(fn)`, `ping()`. Kode 5 karakter (`U.roomCode`), pembuat = host. Tidak mengubah `GH.room` G1–G4. |
| `js/game-refleks.js` | Host game: `GH.refleks.init()` mendaftar route lewat `R.register('refleks', …)`. UI beranda, Uji Reaksi, Maraton, Harian, Duel Online, Statistik, kalibrasi. |
| `css/refleks.css` | Tema dan arena neon, stimulus, bar hasil, kartu taktik, responsive/ reduced motion. |
| `tools/test-refleks-core.js` | Uji otomatis tabel L2.2 dan kasus penilaian waktu. |

## State

- `state` host: `{layar, mode, challenge, indeks,sampel, skor, kombo, kartu, room, lawan, ronde, waktuMulai}`.
- Preferensi (suara getar, kalibrasi offset, mode buta warna, debug) disimpan lewat `S.setRefleksPrefs()` → `user_data/{uid}`; tamu hanya memori tab. Fitur handicap/“bonus adik” sengaja dihapus sesuai permintaan pemilik; pembantu murni `K.handicap` tetap ada karena diwajibkan tabel uji L2.2.
- Skor/rekor masuk `S.addScore()` → `GH.cloud.saveScore` + `saveGameStat('refleks')`. Kemenangan duel masuk `S.addDuelWin('refleks', …)` → `refleks_duel_wins`.
- Refresh solo: state ronde disimpan di memori tab dan dipulihkan bila tab belum ditutup. Refresh multiplayer: `GH.net.joinRoom(kode)` mengembalikan pemain ke room yang sama.

## Pesan jaringan (`refleks_duels`)

`create` → dokumen `{v:1, code, host:{uid,name,avatar}, guest:null, status:'waiting', mode, seed, round:0, cards:{}, messages:[], startedAt, finishedAt, winner, last, createdAt}`.

Tipe pesan: `ready`, `card`, `start` (jenis + jeda D dari benih host), `result` (hanya `{ms, falseStart, missed, penalty, precisionBonus}`), `round-end`, `rematch`, `leave`, `ping`. Stimulus dijadwalkan tiap klien setelah `start`; pengukuran memakai `requestAnimationFrame` + `pointerdown`.

## Asumsi

1. Hub melarang `localStorage`/`sessionStorage`; statistik memakai konvensi hub (Firestore + memori tamu), bukan kunci `hub:refleks:stats` di PRD. Ini keputusan integrasi, bukan aturan game.
2. Duel online mensyaratkan profil terdaftar, mengikuti aturan `GH.room` yang ada. Tamu tetap bisa bermain semua mode solo offline.
3. Firestore rules untuk koleksi baru ditulis eksplisit sebelum `match /{document=**}` deny-all dan divalidasi dengan `tools/validate-rules.js`; aturan sudah dipublish ke Firebase pada 2026-11-30.
4. Harian memakai benih tanggal WIB (`Asia/Jakarta`) dan Kalibrasi latensi opsional disimpan sebagai offset maksimal 80 ms.
5. Ronde 1 dan ronde penentu tanpa kartu (L2.1 butir 3).

## Urutan pengerjaan

Fase 1 (4 tantangan + Uji Reaksi + Maraton + statistik + gelar) → Fase 2 (Duel Klasik/Campur, rematch, riwayat) → Fase 3 (Taktis, Bonus Adik, Harian, kalibrasi) → uji Kriteria Selesai 2.9 dan Definition of Done 0.5.
