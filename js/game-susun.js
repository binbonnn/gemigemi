/* =========================================================
   Game Hub · Susun Kata — mesin layar dan orkestrasi.
   Tahap A: Latihan Bebas, input ketuk/ketik/seret, skor,
   Huruf Emas, kombo, dan hasil ronde.
   Tahap B: Misi Harian, 30 Level, Kata Panjang, statistik,
   dan lencana. Tahap C: Petunjuk. Tahap D: Race Unik. Tahap E: Co-op, jeda, reaksi, dan tinjauan kata.
   ========================================================= */
(function () {
  'use strict';

  var GH = window.GH = window.GH || {};
  var U = GH.util;
  var A = GH.audio;
  var S = GH.store;
  var R = GH.router;
  var UI = GH.ui;
  var C = GH.susunCore;
  var W = GH.susunWords;
  var NET = GH.susunNet;
  var API = GH.susun = {};

  var host = null;
  var cleanups = [];
  var timers = [];
  var state = null;
  var recentKeywords = [];
  var tinjauan = [];
  var drag = null;

  var LABEL_MODE = {
    bebas: 'Latihan Bebas', harian: 'Tantangan Harian', level: 'Kampanye',
    panjang: 'Kata Panjang', race: 'Race Unik', coop: 'Co-op Bersama'
  };

  function $(sel, root) { return (root || host || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || host || document).querySelectorAll(sel)); }
  function esc(v) { return U.esc(v); }
  function num(v, fallback) { var n = Number(v); return isFinite(n) ? n : (fallback || 0); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, num(v, lo))); }
  function clock(ms) {
    var s = Math.max(0, Math.ceil(num(ms, 0) / 1000));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function registered() {
    return !!(GH.identity && typeof GH.identity.isRegistered === 'function' && GH.identity.isRegistered());
  }
  function myUid() {
    return GH.identity && typeof GH.identity.getUid === 'function' ? GH.identity.getUid() : null;
  }
  function isSelf(d) { return !!(d && d.from && d.from === myUid()); }
  function seatName(seat) { return seat === 'host' ? 'Tuan rumah' : 'Tamu'; }
  function otherSeat() { return state && state.net && state.net.seat === 'host' ? 'guest' : 'host'; }
  function seatOf(uid) {
    var snap = NET && NET.snapshot ? NET.snapshot() : null;
    if (!snap || !uid) return null;
    if (snap.host && snap.host.uid === uid) return 'host';
    if (snap.guest && snap.guest.uid === uid) return 'guest';
    return null;
  }
  function fail(err) {
    UI.toast({ type: 'warning', title: 'Jaringan', msg: (err && err.message) || 'Permintaan gagal.', duration: 3200 });
  }
  function prefs() { return S.getSusunPrefs ? S.getSusunPrefs() : {}; }
  function putPrefs(patch) { if (S.setSusunPrefs) S.setSusunPrefs(patch); }
  function stats() {
    var p = prefs();
    p.stats = p.stats || {};
    return p.stats;
  }
  function putStats(patch) {
    var p = prefs();
    p.stats = Object.assign(stats(), patch || {});
    putPrefs({ stats: p.stats });
  }
  function sfx(name) { if (A && typeof A[name] === 'function') A[name](); }
  function haptic(ms) {
    if (!prefs().haptics || !navigator.vibrate) return;
    try { navigator.vibrate(ms || 18); } catch (e) { /* abaikan */ }
  }
  function track(fn) { cleanups.push(fn); return fn; }
  function later(ms, fn) {
    var id = setTimeout(function () {
      var i = timers.indexOf(cancel);
      if (i >= 0) timers.splice(i, 1);
      fn();
    }, ms);
    function cancel() { clearTimeout(id); }
    timers.push(cancel);
    return cancel;
  }
  function clearTimers() { timers.slice().forEach(function (fn) { fn(); }); timers = []; }
  function setGuard(on) {
    if (!R.setGuard || !R.clearGuard) return;
    if (on) R.setGuard({
      active: true,
      title: 'Keluar dari Susun Kata?',
      body: 'Ronde yang sedang berjalan akan dihentikan dan tidak disimpan.'
    });
    else R.clearGuard();
  }

  function content() { return $('[data-su-content]'); }
  function syncColorBlind() {
    var shellEl = $('.su-shell', host);
    if (shellEl) shellEl.classList.toggle('is-colorblind', !!prefs().colorBlind);
  }
  function paint(html) {
    var box = content();
    if (!box) return;
    box.innerHTML = html;
    syncColorBlind();
  }
  function jokerPickButtons() {
    return 'abcdefghijklmnopqrstuvwxyz'.split('').map(function (ch) {
      return '<button type="button" data-su="joker" data-v="' + ch + '" aria-pressed="' + (state.jokerHuruf === ch) + '">' +
        esc(ch.toUpperCase()) + '</button>';
    }).join('');
  }
  /** Perbarui entri, ubin, dan tombol saat mengetik tanpa menggambar ulang seluruh layar. */
  function refreshEntry() {
    var box = content();
    if (!box || !state.rack) return;
    var entry = box.querySelector('[data-su-entry]');
    if (entry) {
      entry.innerHTML = entryHTML();
      entry.classList.toggle('is-drop', !!(drag && drag.over));
    }
    var tiles = box.querySelectorAll('[data-su-board] .su-tile');
    for (var i = 0; i < tiles.length; i++) {
      tiles[i].classList.toggle('is-selected', state.pilih.indexOf(i) >= 0);
    }
    var jokerBox = box.querySelector('.su-jokerpick');
    var butuhJoker = state.jokerIdx >= 0 && state.pilih.indexOf(state.jokerIdx) >= 0;
    if (butuhJoker) {
      if (!jokerBox && entry) {
        jokerBox = document.createElement('div');
        jokerBox.className = 'su-jokerpick';
        jokerBox.innerHTML = '<span>Huruf pengganti Joker:</span>' + jokerPickButtons();
        entry.parentNode.insertBefore(jokerBox, entry.nextSibling);
      }
      if (jokerBox) {
        var buttons = jokerBox.querySelectorAll('[data-su="joker"]');
        for (var j = 0; j < buttons.length; j++) {
          buttons[j].setAttribute('aria-pressed', String(state.jokerHuruf === buttons[j].getAttribute('data-v')));
        }
      }
    } else if (jokerBox) {
      jokerBox.parentNode.removeChild(jokerBox);
    }
    var note = box.querySelector('.su-note');
    if (note) {
      note.textContent = state.pesan || '';
      note.className = 'su-note' + (state.pesanTipe ? ' ' + state.pesanTipe : '');
    }
    var lapor = box.querySelector('.su-report');
    if (lapor && !state.pesanAksi) lapor.parentNode.removeChild(lapor);
    var hapus = box.querySelector('[data-su="hapus"]');
    if (hapus) hapus.disabled = !(state.input && !state.jeda);
    var kirim = box.querySelector('[data-su="kirim"]');
    if (kirim) kirim.disabled = !(state.input.length >= 3 && !state.jeda);
  }
  function shell(inner) {
    return UI.gameHeader({
      glyph: '🧩',
      title: 'Susun Kata',
      subtitle: 'Game 08 · susun huruf jadi kata',
      backLabel: 'Hub'
    }) + inner;
  }

  function freshState() {
    return {
      layar: 'home', mode: 'bebas', ukuran: 7,
      dateKey: '', level: 0, cfg: null, minPanjang: 3, wajib: '',
      rack: null, mulaiMs: 0, durasiMs: 90000, sisaMs: 90000,
      input: '', pilih: [], jokerHuruf: '', jokerIdx: -1,
      skor: 0, streak: 0, short3: 0, kataSaya: [],
      seed: 0, bisaPetunjuk: true, hint: { sisa: 3, list: [] },
      emasSekarang: [], jadwalEmas: [], emasTick: -1,
      selesai: false, playing: false, shake: false,
      pesan: '', pesanTipe: '', hasil: null, goldFlash: -1,
      net: null, kataPasangan: [], reaksi: [], lastReaksi: 0,
      jeda: false, pesanAksi: null, hasilCoopDicatat: false
    };
  }

  /* ---------------- Statistik & lencana ---------------- */
  function totalRonde(st) {
    return num(st.bebasPlayed, 0) + Object.keys(st.harian || {}).length +
      num(st.levelPlayed, 0) + num(st.panjangPlayed, 0) +
      num(st.racePlayed, 0) + num(st.coopPlayed, 0);
  }

  function harianStreak(st) {
    var keys = Object.keys(st.harian || {}).sort().reverse();
    if (!keys.length) return 0;
    var kemarin = new Date();
    kemarin.setUTCDate(kemarin.getUTCDate() - 1);
    if (keys[0] !== C.wibDateKey() && keys[0] !== C.wibDateKey(kemarin)) return 0;
    var cursor = new Date(keys[0].slice(0, 4) + '-' + keys[0].slice(4, 6) + '-' + keys[0].slice(6, 8) + 'T12:00:00Z');
    var streak = 0;
    keys.forEach(function (key) {
      if (C.wibDateKey(cursor) !== key) return;
      streak++;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    });
    return streak;
  }

  var BADGES = [
    { id: 'pertama', icon: '✦', nama: 'Langkah Pertama', cek: function (st) { return totalRonde(st) >= 1; } },
    { id: 'seratus', icon: '◈', nama: 'Pemburu Kata', cek: function (st) { return num(st.totalKata, 0) >= 100; } },
    { id: 'panjang8', icon: '↗', nama: 'Delapan Huruf', cek: function (st) { return (st.longest || '').length >= 8; } },
    { id: 'kunci', icon: '⚿', nama: 'Pembuka Kunci', cek: function (st) { return num(st.keywordCount, 0) >= 10; } },
    { id: 'harian7', icon: '◷', nama: 'Disiplin Harian', cek: function (st) { return harianStreak(st) >= 7; } },
    { id: 'level30', icon: '♛', nama: 'Taklukan Kampanye', cek: function (st) { return num(st.levelCleared, 0) >= 30; } },
    { id: 'skor1000', icon: '★', nama: 'Skor Seribu', cek: function (st) {
      return num(st.bebasBest, 0) >= 1000 || num(st.panjangBest, 0) >= 1000 ||
        num(st.harianBest, 0) >= 1000;
    } }
  ];

  function refreshBadges(st) {
    var punya = Array.isArray(st.badges) ? st.badges.slice() : [];
    BADGES.forEach(function (badge) {
      if (punya.indexOf(badge.id) < 0 && badge.cek(st)) punya.push(badge.id);
    });
    st.badges = punya;
    return punya;
  }

  /* ---------------- Tinjauan kata (memori tab, tanpa localStorage) ---------------- */
  function catatTinjauan(entry) {
    tinjauan.push(Object.assign({ waktu: Date.now() }, entry || {}));
    if (tinjauan.length > 100) tinjauan.shift();
    UI.toast({
      type: 'success', title: 'Dicatat untuk tinjauan',
      msg: (entry && entry.kata || 'Kata').toUpperCase() + ' tersimpan di daftar tinjauan tab ini.'
    });
    if (state && state.layar === 'stats') renderStats();
  }

  function tinjauanHTML() {
    if (!tinjauan.length) return '<p class="su-empty">Belum ada kata yang dilaporkan atau diusulkan.</p>';
    return '<ul class="su-tinjauan">' + tinjauan.slice().reverse().map(function (item) {
      return '<li><span class="su-tinjauan__tag su-tinjauan__tag--' + esc(item.jenis) + '">' +
        esc(item.jenis === 'usul' ? 'Usul' : 'Laporan') + '</span>' +
        '<strong>' + esc(String(item.kata || '').toUpperCase()) + '</strong>' +
        '<small>' + esc(item.jenis === 'usul' ? (item.konteks || 'Usulan pemain') : (item.alasan || 'Dilaporkan')) + '</small></li>';
    }).join('') + '</ul><p class="su-note">Daftar ini hanya ada di memori tab. Salin manual sebelum menutup tab.</p>';
  }

  function bukaUsul(konteks) {
    UI.modal({
      title: 'Usul kata',
      subtitle: 'Usulan kata Indonesia yang menurutmu layak masuk kamus.',
      body: '<label class="su-formlabel">Kata (3–8 huruf a–z)' +
        '<input id="suUsulInput" maxlength="8" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="text" enterkeyhint="done" placeholder="misalnya nusa"></label>' +
        '<p class="su-note" id="suUsulError" aria-live="polite">Disimpan di daftar tinjauan tab ini, bukan di localStorage.</p>',
      actions: [
        { label: 'Batal', value: null },
        { label: 'Simpan usulan', value: 'simpan', onClick: function (modal) {
          var input = modal.querySelector('#suUsulInput');
          var kata = String(input && input.value || '').trim().toLowerCase();
          var err = modal.querySelector('#suUsulError');
          if (!/^[a-z]{3,8}$/.test(kata)) {
            if (err) err.textContent = 'Gunakan 3–8 huruf a–z tanpa spasi.';
            return false;
          }
          catatTinjauan({ jenis: 'usul', kata: kata, konteks: konteks || '' });
        } }
      ]
    });
  }

  function laporKata() {
    var a = state && state.pesanAksi;
    if (!a || !state.rack) return;
    UI.modal({
      title: 'Laporkan kata',
      subtitle: 'Bantu kurasi kamus Susun Kata.',
      body: '<p>Kata: <strong>' + esc(String(a.kata || '').toUpperCase()) + '</strong></p>' +
        '<label class="su-formlabel">Alasan<select id="suLaporAlasan">' +
          '<option value="' + esc(a.alasan || 'tidak valid') + '">' + esc(a.alasan || 'tidak valid') + '</option>' +
          '<option value="ejaan KBBI berbeda">Ejaan KBBI berbeda</option>' +
          '<option value="kata tidak pantas">Kata tidak pantas</option>' +
          '<option value="seharusnya valid">Seharusnya valid</option>' +
          '<option value="lainnya">Lainnya</option>' +
        '</select></label>',
      actions: [
        { label: 'Batal', value: null },
        { label: 'Kirim laporan', value: 'simpan', onClick: function (modal) {
          var select = modal.querySelector('#suLaporAlasan');
          catatTinjauan({
            jenis: 'laporan', kata: a.kata,
            alasan: String(select && select.value || a.alasan || 'tidak valid'),
            rak: state.rack.huruf.join('')
          });
          state.pesanAksi = null;
        } }
      ]
    });
  }

  function salinTinjauan() {
    var text = tinjauan.map(function (item) {
      return (item.jenis === 'usul' ? 'USUL' : 'LAPORAN') + ' · ' + item.kata + ' · ' +
        (item.jenis === 'usul' ? (item.konteks || '') : (item.alasan || ''));
    }).join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        UI.toast({ type: 'success', title: 'Daftar tinjauan disalin', msg: text.split('\n').length + ' entri.' });
      }, function () { UI.modal({ title: 'Daftar tinjauan', body: '<pre>' + esc(text) + '</pre>' }); });
    } else {
      UI.modal({ title: 'Daftar tinjauan', body: '<pre>' + esc(text) + '</pre>' });
    }
  }

  /* ---------------- Beranda ---------------- */
  function renderHome() {
    if (!state) state = freshState();
    if (state.net && NET && ['lobby', 'play', 'wait'].indexOf(state.layar) >= 0 && NET.patch) {
      NET.patch({ status: 'abandoned', leftBy: myUid() }).catch(function () {});
    }
    if (state.net && NET && typeof NET.close === 'function') NET.close();
    state.net = null;
    state.layar = 'home';
    state.playing = false;
    clearTimers();
    setGuard(false);
    try { history.replaceState(null, '', '#/susun'); } catch (e) { /* abaikan */ }
    var st = stats();
    var hariIni = C.wibDateKey();
    var harian = (st.harian || {})[hariIni];
    var levelTertinggi = 0;
    Object.keys(st.level || {}).forEach(function (n) {
      if (num(st.level[n], 0) > 0) levelTertinggi = Math.max(levelTertinggi, num(n, 0));
    });
    var modes = [
      { id: 'bebas', icon: '✦', name: 'Latihan Bebas', desc: '90 detik, rak 6–8 huruf, tanpa batas. Skor terbaik masuk papan.', cls: '' },
      { id: 'harian', icon: '◷', name: 'Tantangan Harian', desc: harian ? 'Sudah dimainkan hari ini · lihat hasilmu.' : 'Rak sama untuk semua pemain, sekali per hari WIB.', cls: 'su-mode--daily' },
      { id: 'level', icon: '⬡', name: '30 Level', desc: 'Rak deterministik dan aturan bertingkat. Tertinggi: ' + levelTertinggi + '/30.', cls: 'su-mode--level' },
      { id: 'panjang', icon: '↗', name: 'Kata Panjang', desc: '120 detik, hanya kata 5+ huruf yang dihitung.', cls: 'su-mode--long' },
      { id: 'race', icon: '⚔', name: 'Race Unik', desc: 'Tiga ronde, kata Unik ×1,5. Perlu profil terdaftar.', cls: 'su-mode--duel' },
      { id: 'coop', icon: '♟', name: 'Co-op Bersama', desc: '120 detik, satu daftar kata untuk berdua. Perlu profil terdaftar.', cls: 'su-mode--coop' },
      { id: 'stats', icon: '◫', name: 'Statistik', desc: 'Rekor, lencana, kata terpanjang, dan streak harian.', cls: 'su-mode--stats' }
    ];
    paint(shell(
      '<section class="su-hero">' +
        '<span class="eyebrow">Anagram Race</span>' +
        '<h2>Susun kata sebelum raknya dingin.</h2>' +
        '<p>Tujuh ubin, 90 detik. Setiap kata memakai nilai huruf dan pengali panjang; kata kunci yang memakai semua huruf memberi bonus 50. Huruf Emas berpindah di detik 30 dan 60.</p>' +
      '</section>' +
      '<div class="su-modes">' + modes.map(function (m) {
        return '<button class="su-mode ' + m.cls + '" type="button" data-su="mode" data-v="' + m.id + '"' + (m.off ? ' disabled' : '') + '>' +
          '<span class="su-mode__icon" aria-hidden="true">' + m.icon + '</span>' +
          '<strong>' + esc(m.name) + '</strong><small>' + esc(m.desc) + '</small></button>';
      }).join('') + '</div>' +
      '<section class="su-settings">' +
        '<div class="su-settings__group"><span class="su-settings__label">Ukuran rak (Bebas & Panjang)</span>' +
          [6, 7, 8].map(function (n) {
            return '<button class="su-toggle" type="button" data-su="ukuran" data-v="' + n + '" aria-pressed="' + (state.ukuran === n) + '">' + n + ' huruf</button>';
          }).join('') +
        '</div>' +
        '<div class="su-settings__group">' +
          '<button class="su-toggle" type="button" data-su="toggle" data-v="haptics" aria-pressed="' + (!!prefs().haptics) + '">Getar</button>' +
          '<button class="su-toggle" type="button" data-su="toggle" data-v="colorBlind" aria-pressed="' + (!!prefs().colorBlind) + '">Penanda buta warna</button>' +
        '</div>' +
      '</section>' +
      '<p class="su-note">Ronde selesai: ' + totalRonde(st) + ' · Skor terbaik Bebas: ' + (st.bebasBest || 0) +
        ' · Streak harian: ' + harianStreak(st) + ' · Lencana: ' + (st.badges || []).length + '/' + BADGES.length +
        ' · Kata terpanjang: ' + esc(st.longest || '—') + '</p>'
    ));
  }

  /* ---------------- Kampanye 30 level ---------------- */
  function renderLevels() {
    var st = stats();
    var terbaik = st.level || {};
    var tertinggi = 0;
    Object.keys(terbaik).forEach(function (n) {
      if (num(terbaik[n], 0) > 0) tertinggi = Math.max(tertinggi, num(n, 0));
    });
    var cells = [];
    for (var n = 1; n <= 30; n++) {
      var cfg = C.levelConfig(n);
      var bintang = num(terbaik[n], 0);
      var terkunci = n > 1 && !num(terbaik[n - 1], 0);
      cells.push('<button class="su-level' + (terkunci ? ' su-level--locked' : '') + '" type="button"' +
        (terkunci ? ' disabled' : '') + ' data-su="level" data-v="' + n + '">' +
        '<span class="su-level__no">' + n + '</span>' +
        '<span class="su-level__stars">' + '★'.repeat(bintang) + '☆'.repeat(3 - bintang) + '</span>' +
        '<small>' + cfg.ukuran + ' huruf · ' + cfg.durasi + ' dtk' + (cfg.joker ? ' · Joker' : '') +
        (cfg.minPanjang > 3 ? ' · min ' + cfg.minPanjang : '') +
        (cfg.wajib ? ' · wajib ' + esc(cfg.wajib.toUpperCase()) : '') + '</small>' +
        '</button>');
    }
    state.layar = 'levels';
    paint(shell(
      '<section class="su-result">' +
        '<span class="eyebrow">Kampanye</span>' +
        '<h2>Tiga puluh rak menanti.</h2>' +
        '<p class="su-note">Level terbuka berikutnya setelah level sebelumnya mendapat minimal satu bintang. Bintang: 25% / 40% / 55% dari skor maksimum rak.</p>' +
        '<div class="su-levels">' + cells.join('') + '</div>' +
        '<div class="su-actions"><button type="button" data-su="back">← Kembali</button></div>' +
      '</section>'
    ));
  }

  /* ---------------- Statistik ---------------- */
  function renderStats() {
    var st = stats();
    var keys = ['susun:bebas', 'susun:harian', 'susun:level', 'susun:panjang', 'susun:race', 'susun:coop'];
    var rows = keys.map(function (key) {
      var best = S.bestScore ? S.bestScore(key) : null;
      return '<div><span>' + esc(LABEL_MODE[key.split(':')[1]] || key) + '</span><strong>' +
        (best ? U.formatNumber(best.score) : '—') + '</strong></div>';
    }).join('');
    var badges = BADGES.map(function (badge) {
      var punya = (st.badges || []).indexOf(badge.id) >= 0;
      return '<div class="su-badge' + (punya ? ' su-badge--earned' : '') + '" title="' + esc(badge.nama) + '">' +
        '<span aria-hidden="true">' + badge.icon + '</span><small>' + esc(badge.nama) + '</small></div>';
    }).join('');
    state.layar = 'stats';
    paint(shell(
      '<section class="su-stats">' +
        '<span class="eyebrow">Catatan pemain</span>' +
        '<h2>Statistik Susun Kata</h2>' +
        '<div class="su-result__grid">' +
          '<div><span>Total ronde</span><strong>' + totalRonde(st) + '</strong></div>' +
          '<div><span>Total kata</span><strong>' + num(st.totalKata, 0) + '</strong></div>' +
          '<div><span>Kata terpanjang</span><strong>' + esc((st.longest || '—').toUpperCase()) + '</strong></div>' +
          '<div><span>Streak harian</span><strong>' + harianStreak(st) + '</strong></div>' +
          '<div><span>Level selesai</span><strong>' + Object.keys(st.level || {}).filter(function (n) { return num(st.level[n], 0) > 0; }).length + '/30</strong></div>' +
          '<div><span>Total XP</span><strong>' + U.formatNumber(num(st.xp, 0)) + '</strong></div>' +
        '</div>' +
        '<h3>Rekor setiap mode</h3>' +
        '<div class="su-result__grid">' + rows + '</div>' +
        '<h3>Lencana</h3>' +
        '<div class="su-badges">' + badges + '</div>' +
        '<h3>Kata untuk ditinjau</h3>' + tinjauanHTML() +
        '<div class="su-actions">' +
          (tinjauan.length ? '<button type="button" data-su="tinjau-salin">Salin daftar tinjauan</button>' : '') +
          '<button type="button" data-su="usul">Usul kata</button>' +
          '<button type="button" data-su="back">← Kembali</button>' +
        '</div>' +
      '</section>'
    ));
  }

  /* ---------------- Ronde ---------------- */
  function startRound(opts) {
    opts = opts || {};
    clearTimers();
    var mode = opts.mode || state.mode || 'bebas';
    var ukuran = clamp(prefs().ukuran || 7, 6, 8);
    var durasiMs = 90000;
    var seed = C.hashSeed('susun-bebas-' + Date.now() + '-' + Math.random().toString(36).slice(2));
    var cfg = null, dateKey = '', level = 0, minPanjang = 3, wajib = '';

    if (mode === 'harian') {
      dateKey = C.wibDateKey();
      var sudah = (stats().harian || {})[dateKey];
      // T4: kunci lama memakai tanggal polos; terima lewat awalan "susun-".
      if (!sudah && S.getDaily) {
        var penanda = S.getDaily('susun-' + dateKey);
        if (penanda) {
          sudah = {
            skor: num(penanda.score, 0), kata: num(penanda.kata, 0), persen: 0,
            bintang: 0, terlewat: [], total: 0, tanggal: dateKey
          };
        }
      }
      if (sudah) {
        UI.toast({ type: 'info', title: 'Misi harian sudah dimainkan', msg: 'Kamu bisa melihat hasilnya besok.' });
        state.mode = mode;
        state.dateKey = dateKey;
        state.hasil = Object.assign({ mode: 'harian', dateKey: dateKey }, sudah);
        state.layar = 'result';
        renderResult();
        return;
      }
      ukuran = 7;
      seed = C.dailySeed(dateKey, ukuran);
    } else if (mode === 'level') {
      level = clamp(opts.level || 1, 1, 30);
      if (level > 1 && !num((stats().level || {})[level - 1], 0)) {
        UI.toast({ type: 'warning', title: 'Level terkunci', msg: 'Selesaikan level ' + (level - 1) + ' dulu.' });
        return;
      }
      cfg = C.levelConfig(level);
      ukuran = cfg.ukuran;
      seed = cfg.seed;
      durasiMs = cfg.durasi * 1000;
      minPanjang = cfg.minPanjang;
      wajib = cfg.wajib || '';
    } else if (mode === 'panjang') {
      durasiMs = 120000;
      seed = C.hashSeed('susun-panjang-' + Date.now() + '-' + Math.random().toString(36).slice(2));
    } else {
      mode = 'bebas';
    }

    var rack = C.generateRack(seed, ukuran, { recent: recentKeywords });
    if (!rack) {
      UI.toast({ type: 'warning', title: 'Rak gagal dibuat', msg: 'Coba ukuran rak lain.' });
      return;
    }
    recentKeywords.push(rack.kataKunci);
    if (recentKeywords.length > 100) recentKeywords.shift();

    if (cfg && cfg.joker) {
      var rngJoker = C.mulberry32((seed ^ 0x9e3779b9) >>> 0);
      var jokerIdx = rngJoker.int(ukuran);
      while (rack.emas.indexOf(jokerIdx) >= 0) jokerIdx = (jokerIdx + 1) % ukuran;
      rack.huruf[jokerIdx] = '?';
      rack.kataValid = C.subwordsOf(rack.huruf);
      rack.skorMaks = C.rackScoreMaximum({ huruf: rack.huruf, kataKunci: rack.kataKunci, kataValid: rack.kataValid });
    } else if (mode === 'panjang') {
      rack.kataValid = rack.kataValid.filter(function (word) { return word.length >= 5; });
      rack.skorMaks = C.rackScoreMaximum({ huruf: rack.huruf, kataKunci: rack.kataKunci, kataValid: rack.kataValid });
    }

    state.mode = mode;
    state.dateKey = dateKey;
    state.level = level;
    state.cfg = cfg;
    state.minPanjang = minPanjang;
    state.wajib = wajib;
    state.ukuran = ukuran;
    state.rack = rack;
    state.jokerIdx = cfg && cfg.joker ? rack.huruf.indexOf('?') : -1;
    state.emasSekarang = rack.emas.slice();
    state.jadwalEmas = C.goldSchedule(seed, ukuran, rack.emas);
    state.emasTick = -1;
    state.input = '';
    state.pilih = [];
    state.jokerHuruf = '';
    state.skor = 0;
    state.streak = 0;
    state.short3 = 0;
    state.kataSaya = [];
    state.seed = seed;
    state.bisaPetunjuk = mode !== 'harian' && mode !== 'race';
    state.hint = { sisa: 3, list: [] };
    state.durasiMs = durasiMs;
    state.sisaMs = durasiMs;
    state.mulaiMs = Date.now();
    state.selesai = false;
    state.playing = true;
    state.shake = false;
    state.goldFlash = -1;
    state.pesan = 'Susun kata dari rak di bawah, lalu tekan Kirim.';
    state.pesanTipe = '';
    state.layar = 'play';
    state.hasil = null;
    setGuard(true);
    renderPlay();
    startTimer();
  }

  function startTimer() {
    var deadline = state.mulaiMs + state.durasiMs;
    var id = setInterval(function () {
      if (!state || !state.playing || state.layar !== 'play') {
        clearInterval(id);
        return;
      }
      state.sisaMs = Math.max(0, deadline - Date.now());
      var elapsed = state.durasiMs - state.sisaMs;
      $$('[data-su-time]').forEach(function (el) {
        el.textContent = clock(state.sisaMs);
        el.classList.toggle('is-warning', state.sisaMs <= 10000);
      });
      var tick = -1;
      state.jadwalEmas.forEach(function (item, idx) {
        if (elapsed >= item.detik * 1000) tick = idx;
      });
      if (tick > state.emasTick) {
        state.emasTick = tick;
        state.emasSekarang = state.jadwalEmas[tick].indeks.slice();
        state.goldFlash = tick;
        renderPlay();
        later(750, function () {
          if (state && state.goldFlash === tick) { state.goldFlash = -1; renderPlay(); }
        });
        UI.toast({
          type: 'info',
          title: 'Huruf Emas berpindah',
          msg: 'Sekarang ubin ke-' + state.emasSekarang.map(function (i) { return i + 1; }).join(', ') + ' bernilai ganda.',
          duration: 2400
        });
        haptic(30);
      }
      if (state.sisaMs <= 0) {
        clearInterval(id);
        finishRound();
      }
    }, 200);
    timers.push(function () { clearInterval(id); });
  }

  function foundHTML() {
    if (!state.kataSaya.length) return '<p class="su-empty">Belum ada kata. Coba yang pendek dulu.</p>';
    var groups = {};
    state.kataSaya.forEach(function (item) {
      var key = item.abaikan ? 'Tidak dihitung' : (item.keyword ? 'Kata kunci' : (item.emas ? 'Huruf Emas' : 'Kata ditemukan'));
      (groups[key] = groups[key] || []).push(item);
    });
    return Object.keys(groups).map(function (label) {
      return '<div class="su-found__group"><span class="su-found__label">' + esc(label) + '</span>' +
        groups[label].map(function (item) {
          var cls = item.keyword ? 'su-chip--keyword' : (item.emas ? 'su-chip--repeat' : '');
          return '<span class="su-chip ' + cls + '">' + esc(item.kata.toUpperCase()) + ' <small>+' + item.skor + '</small></span>';
        }).join('') + '</div>';
    }).join('');
  }

  function hintHTML() {
    if (!state.bisaPetunjuk || !state.hint.list.length) return '';
    var ditemukan = state.kataSaya.map(function (x) { return x.kata; });
    return '<div class="su-hints" aria-label="Petunjuk yang sudah dibuka">' +
      state.hint.list.map(function (h, idx) {
        var sudah = ditemukan.indexOf(h.kata) >= 0;
        return '<span class="su-hint' + (sudah ? ' is-found' : '') + '">' +
          '<small>#' + (idx + 1) + '</small> Huruf awal <strong>' + esc(h.awal.toUpperCase()) +
          '</strong> · <strong>' + h.panjang + '</strong> huruf' + (sudah ? ' ✓' : '') + '</span>';
      }).join('') + '</div>';
  }

  function entryHTML() {
    if (!state.input) return '<span class="su-entry__empty">Ketik huruf atau ketuk ubin</span>';
    return state.pilih.map(function (idx) {
      var isJoker = state.rack.huruf[idx] === '?';
      var ch = isJoker ? (state.jokerHuruf || '?') : state.rack.huruf[idx];
      return '<span class="su-slot' + (isJoker ? ' su-slot--joker' : '') + '">' + esc(ch.toUpperCase()) + '</span>';
    }).join('');
  }

  function boardHTML() {
    return state.rack.huruf.map(function (ch, idx) {
      var picked = state.pilih.indexOf(idx) >= 0;
      var gold = state.emasSekarang.indexOf(idx) >= 0;
      var cls = 'su-tile' + (picked ? ' is-selected' : '') +
        (gold ? ' su-tile--gold' + (state.goldFlash >= 0 ? ' is-moved' : '') : '') +
        (ch === '?' ? ' su-tile--joker' : '');
      return '<button type="button" class="' + cls + '" data-su="tile" data-v="' + idx + '"' +
        ' draggable="true" data-su-drag="' + idx + '" aria-label="Ubin ' + esc(ch.toUpperCase()) + (gold ? ', emas' : '') + '\">' +
        esc(ch.toUpperCase()) + '</button>';
    }).join('');
  }

  function renderPlay(optionalNote, sideHTML) {
    if (!state || !state.rack) return;
    var note = optionalNote || state.pesan;
    var tipe = optionalNote ? (state.pesanTipe || '') : state.pesanTipe;
    var side = sideHTML == null
      ? (state.mode === 'race' ? raceSideHTML() : (state.mode === 'coop' ? coopSideHTML() : ''))
      : sideHTML;
    var progress = Math.max(0, Math.min(100, ((state.durasiMs - state.sisaMs) / state.durasiMs) * 100));
    var comboPct = Math.min(100, (state.streak / 5) * 100);
    var emasLabel = state.emasSekarang.length
      ? state.emasSekarang.map(function (i) { return (i + 1); }).join(', ') : '—';
    var aturan = [];
    if (state.mode === 'level') aturan.push('Level ' + state.level);
    if (state.mode === 'panjang') aturan.push('Minimal 5 huruf dihitung');
    if (state.minPanjang > 3) aturan.push('Minimal ' + state.minPanjang + ' huruf');
    if (state.wajib) aturan.push('Wajib memuat ' + state.wajib.toUpperCase());
    if (state.jokerIdx >= 0) aturan.push('Joker aktif');
    var jokerPick = '';
    if (state.jokerIdx >= 0 && state.pilih.indexOf(state.jokerIdx) >= 0) {
      jokerPick = '<div class="su-jokerpick"><span>Huruf pengganti Joker:</span>' +
        jokerPickButtons() + '</div>';
    }
    paint(shell(
      '<section class="su-playhead">' +
        '<div class="su-stat"><span>Skor</span><strong>' + state.skor + '</strong></div>' +
        '<div class="su-stat su-stat--time"><span>Sisa waktu</span><strong data-su-time class="' + (state.sisaMs <= 10000 ? 'is-warning' : '') + '\">' + clock(state.sisaMs) + '</strong></div>' +
        '<div class="su-stat"><span>Kata</span><strong>' +
          (state.mode === 'coop'
            ? state.kataSaya.length + (state.kataPasangan || []).length
            : state.kataSaya.filter(function (x) { return !x.abaikan; }).length) + '</strong></div>' +
      '</section>' +
      '<div class="su-bars">' +
        '<div class="su-barlabel"><span>' + esc(LABEL_MODE[state.mode] || 'Bermain') + (aturan.length ? ' · ' + esc(aturan.join(' · ')) : '') + '</span><span>Emas: ubin ' + emasLabel + '</span></div>' +
        '<div class="su-bar"><i style="width:' + progress.toFixed(1) + '%"></i></div>' +
        '<div class="su-barlabel"><span>Kombo ×' + C.comboMultiplier(state.streak).toFixed(1) + '</span><span>3 huruf: ' + Math.min(state.short3, 8) + '/8</span></div>' +
        '<div class="su-bar su-bar--combo"><i style="width:' + comboPct.toFixed(1) + '%"></i></div>' +
      '</div>' +
      (side || '') +
      '<section class="su-found"><div class="su-found__title"><span>Kata ditemukan</span><span>Kunci: ' + esc(state.rack.kataKunci.toUpperCase()) + '</span></div>' + foundHTML() + '</section>' +
      hintHTML() +
      '<div class="su-entry' + (drag && drag.over ? ' is-drop' : '') + '" data-su-entry>' + entryHTML() + '</div>' +
      jokerPick +
      '<p class="su-note ' + tipe + '" aria-live="polite">' + esc(note) + '</p>' +
      (state.pesanAksi
        ? '<div class="su-report"><span>Kata ditolak menurut kamus?</span>' +
          '<button type="button" data-su="lapor">Laporkan kata</button></div>'
        : '') +
      '<div class="su-board' + (state.shake ? ' is-shake' : '') + '" data-su-board>' + boardHTML() + '</div>' +
      '<div class="su-controls">' +
        '<button type="button" data-su="hapus"' + (state.input && !state.jeda ? '' : ' disabled') + '>Hapus</button>' +
        '<button type="button" data-su="acak"' + (state.jeda ? ' disabled' : '') + '>Acak</button>' +
        (state.bisaPetunjuk
          ? '<button type="button" class="su-hint-btn" data-su="petunjuk"' +
            (state.hint.sisa > 0 && state.skor >= 15 && !state.jeda ? '' : ' disabled') + '>Petunjuk −15 · ' + state.hint.sisa + '</button>'
          : '') +
        '<button type="button" class="su-primary" data-su="kirim"' +
          (state.input.length >= 3 && !state.jeda ? '' : ' disabled') + '>Kirim ↵</button>' +
      '</div>'
    ));
  }

  /* ---------------- Input ---------------- */
  function cariUbin(ch) {
    for (var i = 0; i < state.rack.huruf.length; i++) {
      if (state.pilih.indexOf(i) < 0 && state.rack.huruf[i] === ch) return i;
    }
    return -1;
  }

  function tambahHuruf(ch, idx) {
    if (!state || !state.playing || state.layar !== 'play') return;
    var letter = String(ch || '').toLowerCase().charAt(0);
    if (!letter || !/[a-z?]/.test(letter)) return;
    if (idx == null) idx = cariUbin(letter);
    if (idx < 0 && state.rack.huruf.indexOf('?') >= 0 && letter !== '?') {
      idx = state.rack.huruf.indexOf('?');
      state.jokerHuruf = letter;
    }
    if (idx < 0 || state.pilih.indexOf(idx) >= 0) return;
    state.pilih.push(idx);
    var ubin = state.rack.huruf[idx];
    state.input += (ubin === '?' ? (state.jokerHuruf || '?') : ubin);
    state.pesan = '';
    state.pesanTipe = '';
    state.pesanAksi = null;
    refreshEntry();
    haptic(8);
  }

  function hapus() {
    if (!state || !state.pilih.length) return;
    var idx = state.pilih.pop();
    state.input = state.input.slice(0, -1);
    if (state.rack.huruf[idx] === '?' && !state.pilih.some(function (i) { return state.rack.huruf[i] === '?'; })) state.jokerHuruf = '';
    refreshEntry();
  }

  function acak() {
    if (!state || !state.rack) return;
    var emasLama = state.emasSekarang.slice();
    var rng = C.mulberry32(Date.now());
    var pasangan = state.rack.huruf.map(function (ch, i) { return { ch: ch, i: i }; });
    var diacak = rng.shuffle(pasangan);
    state.rack.huruf = diacak.map(function (x) { return x.ch; });
    var peta = {};
    diacak.forEach(function (x, pos) { peta[x.i] = pos; });
    state.emasSekarang = emasLama.map(function (i) { return peta[i]; });
    state.jadwalEmas.forEach(function (item) {
      item.indeks = item.indeks.map(function (i) { return peta[i]; });
    });
    state.jokerIdx = state.rack.huruf.indexOf('?');
    state.pilih = [];
    state.input = '';
    state.jokerHuruf = '';
    state.pesan = 'Ubin diacak ulang. Posisi Huruf Emas ikut berpindah.';
    state.pesanTipe = '';
    renderPlay();
    sfx('tick');
  }

  function floatScore(rect, skor) {
    if (!rect) return;
    var el = document.createElement('div');
    el.className = 'su-float';
    el.textContent = '+' + skor;
    el.style.left = Math.round(rect.left + rect.width / 2) + 'px';
    el.style.top = Math.round(rect.top) + 'px';
    document.body.appendChild(el);
    later(950, function () { if (el.parentNode) el.parentNode.removeChild(el); });
  }

  function tolakKata(kata, alasan, label) {
    state.streak = 0;
    state.shake = true;
    state.pesan = kata.toUpperCase() + ' ' + (label || alasan) + '. Kombo terputus, skor tidak berkurang.';
    state.pesanTipe = 'su-note--bad';
    state.pesanAksi = { kata: kata, alasan: alasan || label || 'tidak valid' };
    state.input = '';
    state.pilih = [];
    state.jokerHuruf = '';
    renderPlay();
    sfx('wrong');
    haptic(30);
    later(380, function () {
      if (state && state.shake) { state.shake = false; renderPlay(); }
    });
  }

  function bukaPetunjuk() {
    if (!state || !state.playing || state.layar !== 'play' || !state.bisaPetunjuk) return;
    if (state.hint.sisa <= 0 || state.skor < 15) return;
    var pilihan = C.pilihPetunjuk(state.rack, state.kataSaya.map(function (x) { return x.kata; }), {
      seed: state.seed,
      sudah: state.hint.list.map(function (h) { return h.kata; })
    });
    if (!pilihan) {
      state.pesan = 'Tidak ada kata baru yang bisa diberi petunjuk.';
      state.pesanTipe = '';
      renderPlay();
      return;
    }
    state.hint.list.push(pilihan);
    state.hint.sisa -= 1;
    state.skor -= 15;
    state.pesan = 'Petunjuk: huruf awal ' + pilihan.awal.toUpperCase() + ', ' +
      pilihan.panjang + ' huruf. Biaya 15 poin, tersisa ' + state.hint.sisa + '.';
    state.pesanTipe = 'su-note--good';
    renderPlay();
    sfx('tick');
    haptic(14);
  }

  function kirim() {
    if (!state || !state.playing || state.input.length < 3) return;
    var kata = state.input.toLowerCase();
    var cek = C.checkWord(kata, state.rack.huruf, { jokerHuruf: state.jokerHuruf });
    var sudah = state.kataSaya.some(function (item) { return item.kata === kata; }) ||
      (state.mode === 'coop' && (state.kataPasangan || []).some(function (item) { return item.kata === kata; }));
    state.pesanAksi = null;
    var entryEl = $('[data-su-entry]');
    var rect = entryEl && entryEl.getBoundingClientRect ? entryEl.getBoundingClientRect() : null;

    if (state.jokerIdx >= 0 && state.pilih.indexOf(state.jokerIdx) >= 0 && !state.jokerHuruf) {
      state.pesan = 'Pilih huruf pengganti Joker dulu.';
      state.pesanTipe = 'su-note--bad';
      renderPlay();
      return;
    }

    if (sudah) {
      state.pesan = kata.toUpperCase() + ' sudah ditemukan. Tidak menambah skor.';
      state.pesanTipe = 'su-note--good';
      state.input = '';
      state.pilih = [];
      state.jokerHuruf = '';
      renderPlay();
      return;
    }
    if (!cek.ok) {
      var alasan = {
        kamus: 'tidak ada di kamus',
        huruf: 'huruf tidak tersedia di rak',
        panjang: 'minimal 3 huruf',
        joker: 'huruf pengganti Joker tidak cocok'
      };
      tolakKata(kata, cek.reason, alasan[cek.reason] || 'tidak valid');
      return;
    }
    if (state.minPanjang > 3 && kata.length < state.minPanjang) {
      tolakKata(kata, 'pendek', 'kurang dari ' + state.minPanjang + ' huruf di level ini');
      return;
    }
    if (state.wajib && kata.indexOf(state.wajib) < 0) {
      tolakKata(kata, 'wajib', 'tidak memuat huruf ' + state.wajib.toUpperCase());
      return;
    }

    var abaikan = state.mode === 'panjang' && kata.length < 5;
    var hurufDipakai = state.pilih.map(function (i) { return state.rack.huruf[i]; });
    var emas = state.pilih.some(function (i) { return state.emasSekarang.indexOf(i) >= 0; });
    var keyword = kata === state.rack.kataKunci;
    var skor = abaikan ? 0 : C.scoreWord({
      kata: kata,
      huruf: hurufDipakai,
      emas: emas,
      kombo: C.comboMultiplier(state.streak),
      keyword: keyword,
      shortIndex: kata.length === 3 ? state.short3 : 0
    });
    var entry = {
      kata: kata, skor: skor, emas: emas, keyword: keyword, abaikan: abaikan,
      waktu: Date.now(), pemilik: state.net ? state.net.seat : null
    };
    state.kataSaya.push(entry);
    state.input = '';
    state.pilih = [];
    state.jokerHuruf = '';
    if (state.mode === 'coop') {
      coopRehitung();
      kirimCoopTambah(entry);
    }

    if (abaikan) {
      state.pesan = kata.toUpperCase() + ' tercatat, tetapi tidak dihitung di mode Kata Panjang.';
      state.pesanTipe = '';
      renderPlay();
      return;
    }

    if (state.mode !== 'coop') state.skor += skor;
    state.streak += 1;
    if (kata.length === 3) state.short3 += 1;
    if (state.mode === 'race') kirimProgres();
    state.pesan = kata.toUpperCase() + ' +' + skor + (keyword ? ' · kata kunci!' : (emas ? ' · Emas ×2!' : ''));
    state.pesanTipe = 'su-note--good';
    renderPlay();
    floatScore(rect, skor);
    sfx('correct');
    haptic(12);
  }

  /* ---------------- Hasil ronde ---------------- */
  function finishRound() {
    if (!state || state.selesai) return;
    state.selesai = true;
    state.playing = false;
    clearTimers();
    setGuard(false);
    var maks = num(state.rack.skorMaks, 1);
    var bintang = C.rankStars(state.skor, maks);
    var dihitung = state.kataSaya.filter(function (x) { return !x.abaikan; });
    var totalKataValid = Math.max(1, state.rack.kataValid.length);
    var persen = Math.min(100, Math.round(dihitung.length / totalKataValid * 100));
    var terlewat = C.kataTerlewat(state.rack, dihitung.map(function (x) { return x.kata; }), 5);
    var terpanjang = dihitung.slice().sort(function (a, b) { return b.kata.length - a.kata.length || b.skor - a.skor; })[0];
    var st = stats();
    var mode = state.mode;

    st.totalKata = num(st.totalKata, 0) + dihitung.length;
    st.xp = num(st.xp, 0) + state.skor;
    dihitung.forEach(function (item) { if (item.keyword) st.keywordCount = num(st.keywordCount, 0) + 1; });
    if (terpanjang && (!st.longest || terpanjang.kata.length > st.longest.length)) st.longest = terpanjang.kata;

    var label = LABEL_MODE[mode] || 'Latihan';
    var boardKey = 'susun:' + mode;
    if (mode === 'harian') {
      st.harian = st.harian || {};
      st.harian[state.dateKey] = {
        skor: state.skor, kata: dihitung.length, persen: persen, bintang: bintang,
        terpanjang: terpanjang ? terpanjang.kata : '—', tanggal: state.dateKey,
        total: state.rack.kataValid.length, maks: maks, terlewat: terlewat
      };
      st.harianBest = Math.max(num(st.harianBest, 0), state.skor);
      if (S.markDaily) S.markDaily('susun-' + state.dateKey, state.skor);
      label += ' · ' + state.dateKey;
    } else if (mode === 'level') {
      st.level = st.level || {};
      st.level[state.level] = Math.max(num(st.level[state.level], 0), bintang);
      st.levelPlayed = num(st.levelPlayed, 0) + 1;
      st.levelCleared = Object.keys(st.level).filter(function (n) { return num(st.level[n], 0) > 0; }).length;
      label += ' · Level ' + state.level;
      boardKey = 'susun:level';
    } else if (mode === 'panjang') {
      st.panjangPlayed = num(st.panjangPlayed, 0) + 1;
      st.panjangBest = Math.max(num(st.panjangBest, 0), state.skor);
    } else {
      st.bebasPlayed = num(st.bebasPlayed, 0) + 1;
      st.bebasBest = Math.max(num(st.bebasBest, 0), state.skor);
    }

    var dates = st.dates || [];
    var keyTanggal = mode === 'harian' ? state.dateKey : C.wibDateKey();
    if (dates.indexOf(keyTanggal) < 0) dates.push(keyTanggal);
    st.dates = dates.slice(-90);
    refreshBadges(st);
    putStats(st);

    S.addScore(boardKey, {
      score: state.skor,
      kata: dihitung.length,
      bintang: bintang,
      meta: { label: label, bintang: bintang, kata: dihitung.length, persen: persen }
    });
    S.recordActivity({
      game: 'susun',
      label: label,
      value: state.skor + ' poin · ' + dihitung.length + ' kata · ' + bintang + ' bintang'
    });

    state.hasil = {
      mode: mode, skor: state.skor, bintang: bintang, maks: maks,
      kata: dihitung.length, total: state.rack.kataValid.length, persen: persen,
      terpanjang: terpanjang ? terpanjang.kata : '—', terlewat: terlewat,
      level: state.level, dateKey: state.dateKey
    };
    state.layar = 'result';
    renderResult();
    sfx('win');
  }

  function renderResult() {
    var h = state.hasil || {};
    var bintang = num(h.bintang, 0);
    var total = num(h.total, 0);
    var mode = h.mode || state.mode || 'bebas';
    var lanjutLevel = mode === 'level' && num(h.level, 0) < 30 && num(h.bintang, 0) > 0;
    var actions = '<button type="button" data-su="home">Kembali ke beranda</button>' +
      '<button type="button" data-su="share">Bagikan hasil</button>' +
      '<button type="button" data-su="usul">Usul kata</button>';
    if (mode !== 'harian') {
      actions = '<button class="su-primary" type="button" data-su="again">Ronde baru</button>' + actions;
    }
    if (lanjutLevel) {
      actions = '<button class="su-primary" type="button" data-su="level" data-v="' + (num(h.level, 0) + 1) + '">Level berikutnya</button>' + actions;
    }
    paint(shell(
      '<section class="su-result">' +
        '<span class="eyebrow">Ronde selesai</span>' +
        '<h2>' + (bintang === 3 ? 'Rak taklukan!' : (bintang ? 'Hasil yang solid.' : 'Masih ada kata tersembunyi.')) + '</h2>' +
        '<div class="su-stars" aria-label="' + bintang + ' dari 3 bintang">' +
          '★★★'.slice(0, bintang) + '☆☆☆'.slice(0, 3 - bintang) + '</div>' +
        '<p class="su-note">' + esc(LABEL_MODE[mode] || 'Ronde') + (mode === 'level' ? ' · Level ' + h.level : '') +
          (total ? ' · Kamu menemukan ' + num(h.kata, 0) + ' dari ' + total + ' kata (' + num(h.persen, 0) + '%)'
            : ' · ' + num(h.kata, 0) + ' kata ditemukan') + '</p>' +
        '<div class="su-result__grid">' +
          '<div><span>Skor</span><strong>' + h.skor + '</strong></div>' +
          '<div><span>Kata ditemukan</span><strong>' + h.kata + '</strong></div>' +
          '<div><span>Kata terpanjang</span><strong>' + esc(h.terpanjang || '—').toUpperCase() + '</strong></div>' +
          '<div><span>Skor maksimum rak</span><strong>' + (h.maks != null ? h.maks : '—') + '</strong></div>' +
        '</div>' +
        '<h3>Kata terlewat terbaik</h3>' +
        ((h.terlewat && h.terlewat.length)
          ? '<div class="su-found__group">' + h.terlewat.map(function (item) {
              return '<span class="su-chip">' + esc(item.kata.toUpperCase()) + ' <small>+' + item.skor + '</small></span>';
            }).join('') + '</div>'
          : '<p class="su-empty">Semua kata sudah kamu temukan.</p>') +
        '<div class="su-actions">' + actions + '</div>' +
      '</section>'
    ));
  }

  function shareText() {
    var h = state.hasil || {};
    var mode = h.mode || state.mode || 'bebas';
    return 'Susun Kata · ' + (LABEL_MODE[mode] || mode) + ' — ' + h.skor + ' poin, ' + h.kata + ' kata, ' +
      h.bintang + '/3 bintang' + (num(h.total, 0) ? ', ' + num(h.persen, 0) + '% kata ditemukan' : '') +
      '. Kata terpanjang: ' + (h.terpanjang || '—');
  }

  /* ---------------- Event ---------------- */
  function onClick(e) {
    var back = e.target.closest ? e.target.closest('[data-game-back]') : null;
    if (back && host.contains(back)) { e.preventDefault(); R.go('hub'); return; }
    var sound = e.target.closest ? e.target.closest('[data-sound-toggle]') : null;
    if (sound && host.contains(sound)) { e.preventDefault(); if (UI.toggleSound) UI.toggleSound(); return; }
    var btn = e.target.closest ? e.target.closest('[data-su]') : null;
    if (!btn || btn.disabled) return;
    var action = btn.dataset.su;
    var value = btn.dataset.v;
    if (action === 'home') return renderHome();
    if (action === 'back') return renderHome();
    if (action === 'stats') return renderStats();
    if (action === 'level' && !state.playing) return startRound({ mode: 'level', level: num(value, 1) });
    if (action === 'mode') {
      if (value === 'bebas' || value === 'harian' || value === 'panjang') return startRound({ mode: value });
      if (value === 'level') return renderLevels();
      if (value === 'stats') return renderStats();
      if (value === 'race') return renderRaceEntry();
      if (value === 'coop') return renderCoopEntry();
      return;
    }
    if (action === 'ukuran') {
      state.ukuran = clamp(value, 6, 8);
      putPrefs({ ukuran: state.ukuran });
      Array.prototype.forEach.call(document.querySelectorAll('[data-su="ukuran"]'), function (el) {
        el.setAttribute('aria-pressed', String(Number(el.dataset.v) === state.ukuran));
      });
      return;
    }
    if (action === 'toggle') {
      var patch = {};
      var next = !prefs()[value];
      patch[value] = next;
      putPrefs(patch);
      btn.setAttribute('aria-pressed', String(next));
      if (value === 'colorBlind') syncColorBlind();
      return;
    }
    if (action === 'tile') { tambahHuruf(state.rack.huruf[num(value, 0)], num(value, 0)); return; }
    if (action === 'joker') {
      if (!state || state.jokerIdx < 0 || !value) return;
      state.jokerHuruf = String(value).toLowerCase().charAt(0);
      var pos = state.input.indexOf('?');
      if (pos >= 0) state.input = state.input.slice(0, pos) + state.jokerHuruf + state.input.slice(pos + 1);
      else if (state.input.length < state.pilih.length) state.input += state.jokerHuruf;
      state.pesan = '';
      state.pesanTipe = '';
      refreshEntry();
      return;
    }
    if (action === 'hapus') { hapus(); return; }
    if (action === 'acak') { acak(); return; }
    if (action === 'petunjuk') { bukaPetunjuk(); return; }
    if (action === 'kirim') { kirim(); return; }
    if (action === 'net-buat') { createRaceRoom(); return; }
    if (action === 'net-gabung') { joinRaceRoom(); return; }
    if (action === 'net-siap') { netReady(); return; }
    if (action === 'net-joker') { toggleNetJoker(); return; }
    if (action === 'net-lanjut') { lanjutRace(); return; }
    if (action === 'net-rematch') { netRematchClick(); return; }
    if (action === 'reaksi') { kirimReaksi(value); return; }
    if (action === 'coop-lanjut') { lanjutCoop(); return; }
    if (action === 'coop-ulang') { return renderCoopEntry(); }
    if (action === 'lapor') { laporKata(); return; }
    if (action === 'usul') { bukaUsul(LABEL_MODE[state && state.mode] || ''); return; }
    if (action === 'tinjau-salin') { salinTinjauan(); return; }
    if (action === 'again') { return startRound({ mode: state.mode, level: state.level }); }
    if (action === 'share') {
      var text = shareText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          UI.toast({ type: 'success', title: 'Hasil disalin', msg: text });
        }, function () { UI.modal({ title: 'Bagikan hasil', body: '<pre>' + esc(text) + '</pre>', actions: [{ label: 'Tutup', value: null }] }); });
      } else {
        UI.modal({ title: 'Bagikan hasil', body: '<pre>' + esc(text) + '</pre>', actions: [{ label: 'Tutup', value: null }] });
      }
    }
  }

  function onKey(e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'suKode') {
      e.preventDefault();
      joinRaceRoom();
      return;
    }
    if (!state || state.layar !== 'play' || !state.playing) return;
    var tag = (e.target && e.target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Backspace') { e.preventDefault(); hapus(); return; }
    if (e.key === 'Enter') { e.preventDefault(); kirim(); return; }
    if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); tambahHuruf(e.key.toLowerCase()); }
  }

  function onDragStart(e) {
    // Pointer drag dipakai di layar sentuh; dragstart native dipakai di desktop.
    if (drag && drag.pointer) return;
    var tile = e.target.closest ? e.target.closest('[data-su-drag]') : null;
    if (!tile) return;
    drag = { idx: num(tile.dataset.suDrag, 0), over: false, x: e.clientX, y: e.clientY };
    if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', tile.textContent.trim()); }
  }

  function overEntry(x, y) {
    var entry = $('[data-su-entry]');
    if (!entry) return false;
    var r = entry.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function onDragOver(e) {
    if (!drag) return;
    drag.over = overEntry(e.clientX, e.clientY);
    var entry = $('[data-su-entry]');
    if (entry) entry.classList.toggle('is-drop', drag.over);
    if (drag.over && e.preventDefault) e.preventDefault();
  }

  function onDrop(e) {
    if (!drag) return;
    var masuk = overEntry(e.clientX, e.clientY);
    if (masuk && e.preventDefault) e.preventDefault();
    var idx = drag.idx;
    drag = null;
    var entry = $('[data-su-entry]');
    if (entry) entry.classList.remove('is-drop');
    // Sama seperti drag sentuh: ubin hanya masuk bila dilepas di dalam entry.
    if (masuk && state && state.playing) tambahHuruf(state.rack.huruf[idx], idx);
  }

  function onDragEnd() {
    drag = null;
    var entry = $('[data-su-entry]');
    if (entry) entry.classList.remove('is-drop');
  }

  function onPointerDown(e) {
    var tile = e.target.closest ? e.target.closest('[data-su-tile], .su-tile') : null;
    if (!tile || !state || !state.playing || e.pointerType !== 'touch') return;
    var btn = tile.closest('[data-su="tile"]');
    if (!btn) return;
    drag = { idx: num(btn.dataset.v, 0), over: false, x: e.clientX, y: e.clientY, pointer: true };
  }
  function onPointerMove(e) {
    if (!drag || !drag.pointer || !e.buttons) return;
    drag.over = overEntry(e.clientX, e.clientY);
    var entry = $('[data-su-entry]');
    if (entry) entry.classList.toggle('is-drop', drag.over);
  }
  function onPointerUp(e) {
    if (!drag || !drag.pointer) { drag = null; return; }
    var idx = drag.idx, over = drag.over || overEntry(e.clientX, e.clientY);
    var moved = Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 12;
    drag = null;
    var entry = $('[data-su-entry]');
    if (entry) entry.classList.remove('is-drop');
    if (over && moved && state && state.playing) tambahHuruf(state.rack.huruf[idx], idx);
  }

  /* ---------------- Multiplayer: Race Unik ---------------- */
  function raceExtra(epoch) {
    return {
      game: 'susun', phase: 'lobby', epoch: epoch, ronde: 0, joker: false,
      rak: null, jadwal: null, mulaiMs: 0, durasiMs: 90000,
      progres: { host: { skor: 0, kata: 0 }, guest: { skor: 0, kata: 0 } },
      skor: { host: 0, guest: 0 }, selesai: {}, beber: null, hasil: null
    };
  }

  function coopExtra(epoch) {
    return {
      game: 'susun', mode: 'coop', phase: 'lobby', epoch: epoch, ronde: 0,
      rak: null, jadwal: null, mulaiMs: 0, durasiMs: 120000,
      skor: { host: 0, guest: 0 }, jumlahKata: 0,
      kataCoop: { host: [], guest: [] }, reaksi: [], jeda: null, hasil: null
    };
  }

  function renderCoopEntry() {
    state.mode = 'coop';
    state.layar = 'netcoop';
    state.playing = false;
    clearTimers();
    setGuard(false);
    paint(shell(
      '<section class="su-lobby">' +
        '<span class="eyebrow">Multiplayer</span>' +
        '<h2>Co-op Bersama, satu rak untuk berdua.</h2>' +
        '<p class="su-note">120 detik. Kata yang ditemukan salah satu langsung tercoret di daftar bersama dan tidak bisa dihitung ulang. Skor gabungan mencapai bintang pada 25% / 40% / 55% dari dua kali skor maksimum rak. Joker dan Petunjuk tidak tersedia di mode ini. Jika lawan putus, ronde dijeda sampai tuan rumah melanjutkan.</p>' +
        (registered()
          ? '<div class="su-lobby__actions">' +
              '<button class="su-primary" type="button" data-su="net-buat">Buat room</button>' +
              '<label class="su-kode">Kode room <input id="suKode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" enterkeyhint="go" placeholder="ABCDE"></label>' +
              '<button type="button" data-su="net-gabung">Gabung</button>' +
            '</div>'
          : '<p class="su-note su-note--bad">Mode online memerlukan profil terdaftar. Buat profil di beranda Game Hub dulu; semua mode solo tetap bisa dimainkan sebagai tamu.</p>') +
        '<div class="su-actions"><button type="button" data-su="back">← Kembali</button></div>' +
      '</section>'
    ));
  }

  function renderRaceEntry() {
    state.mode = 'race';
    state.layar = 'netrace';
    state.playing = false;
    clearTimers();
    setGuard(false);
    paint(shell(
      '<section class="su-lobby">' +
        '<span class="eyebrow">Multiplayer</span>' +
        '<h2>Race Unik, tiga ronde.</h2>' +
        '<p class="su-note">Kata yang sama dengan lawan disebut <strong>Bersama</strong> dan tidak mendapat pengali ×1,5. Kata Unik tetap memakai skor akhir ×1,5; bonus kata kunci tidak dikalikan. Kata lawan baru terlihat saat pembeberan.</p>' +
        (registered()
          ? '<div class="su-lobby__actions">' +
              '<button class="su-primary" type="button" data-su="net-buat">Buat room</button>' +
              '<label class="su-kode">Kode room <input id="suKode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" enterkeyhint="go" placeholder="ABCDE"></label>' +
              '<button type="button" data-su="net-gabung">Gabung</button>' +
            '</div>'
          : '<p class="su-note su-note--bad">Mode online memerlukan profil terdaftar. Buat profil di beranda Game Hub dulu; semua mode solo tetap bisa dimainkan sebagai tamu.</p>') +
        '<div class="su-actions"><button type="button" data-su="back">← Kembali</button></div>' +
      '</section>'
    ));
  }

  function netReady() {
    var self = state && state.net;
    if (!self || !NET || self.ready) return;
    self.ready = true;
    var patch = {};
    patch[self.seat + '.ready'] = true;
    NET.patch(patch).catch(fail);
    NET.send('siap', { epoch: self.epoch, joker: self.joker }).catch(function () {});
    renderLobby(self.code);
  }

  function toggleNetJoker() {
    var self = state && state.net;
    if (!self || self.seat !== 'host' || !NET) return;
    self.joker = !self.joker;
    self.ready = false;
    // Mengubah opsi membatalkan status siap kedua kursi, agar ronde tidak
    // dimulai dengan kesepakatan Joker lama.
    var patch = { joker: self.joker };
    patch[self.seat + '.ready'] = false;
    patch[otherSeat() + '.ready'] = false;
    NET.patch(patch).catch(fail);
    NET.send('siap', { epoch: self.epoch, joker: self.joker, siap: false }).catch(function () {});
    renderLobby(self.code);
  }

  function netRematchClick() {
    var self = state && state.net;
    if (!self) return;
    if (self.seat === 'host') return buatRematch();
    if (NET) NET.send('rematch-request', { epoch: self.epoch }).catch(fail);
    renderWait('Menunggu tuan rumah menyiapkan rematch…');
  }

  function buatObjekNet(mode, code, seat, epoch, doc) {
    doc = doc || {};
    var obj = {
      code: code, seat: seat, epoch: epoch, attached: false, started: false, ready: false,
      mode: mode, ronde: num(doc.ronde, 0), joker: !!doc.joker,
      lastProgres: 0, progresTerakhir: null, progresTimer: null
    };
    obj.skor = Object.assign({ host: 0, guest: 0 }, doc.skor || {});
    if (mode === 'coop') {
      obj.kataCoop = {
        host: (doc.kataCoop && doc.kataCoop.host || []).slice(),
        guest: (doc.kataCoop && doc.kataCoop.guest || []).slice()
      };
      obj.reaksi = (doc.reaksi || []).slice();
      obj.jeda = doc.jeda || null;
      obj.hasil = doc.hasil || null;
    } else {
      obj.lawan = { skor: 0, kata: 0 };
      obj.selesai = doc.selesai || {};
      obj.beber = doc.beber || null;
      obj.wo = false;
    }
    return obj;
  }

  function createRaceRoom() {
    if (!registered() || !NET) return;
    var epoch = Date.now();
    var mode = state.mode === 'coop' ? 'coop' : 'race';
    var extra = mode === 'coop' ? coopExtra(epoch) : raceExtra(epoch);
    NET.createRoom({ mode: mode, extra: extra }).then(function (res) {
      state.mode = mode;
      state.net = buatObjekNet(mode, res.code, res.seat, epoch, extra);
      attachNet();
      renderLobby(res.code);
    }).catch(fail);
  }

  function joinRaceRoom() {
    if (!registered() || !NET) return;
    var input = $('#suKode');
    var code = String(input && input.value || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(code)) {
      UI.toast({ type: 'warning', title: 'Kode salah', msg: 'Kode room harus 5 karakter.' });
      return;
    }
    NET.joinRoom(code).then(function (res) {
      var doc = res.snapshot || {};
      var mode = doc.mode === 'coop' || state.mode === 'coop' ? 'coop' : 'race';
      state.mode = mode;
      state.net = buatObjekNet(mode, res.code, res.seat, num(doc.epoch, Date.now()), doc);
      attachNet();
      renderLobby(code);
      if (mode === 'coop' && doc.phase === 'result' && doc.hasil) {
        tampilkanHasilCoop(doc.hasil, true);
      } else if (doc.phase === 'play' && doc.rak) {
        if (mode === 'coop') {
          setupCoopRound({
            epoch: state.net.epoch, rak: doc.rak, jadwal: doc.jadwal || [],
            durasiMs: num(doc.durasiMs, 120000), mulaiMs: num(doc.mulaiMs, Date.now()),
            skor: doc.skor, kataCoop: doc.kataCoop, jeda: doc.jeda
          });
        } else if (doc.ronde) {
          setupRaceRound({
            epoch: state.net.epoch, ronde: num(doc.ronde, 1), rak: doc.rak,
            jadwal: doc.jadwal || [], durasiMs: num(doc.durasiMs, 90000),
            mulaiMs: num(doc.mulaiMs, Date.now()), joker: !!doc.joker
          });
        }
      }
    }).catch(fail);
  }

  function renderCoopLobby(code) {
    if (!state || !state.net) return;
    var self = state.net;
    var doc = NET && NET.snapshot ? NET.snapshot() : {};
    var hostReady = !!(doc.host && doc.host.ready);
    var guestReady = !!(doc.guest && doc.guest.ready);
    var akuSiap = !!self.ready || (self.seat === 'host' ? hostReady : guestReady);
    state.layar = 'lobby';
    paint(shell(
      '<section class="su-lobby">' +
        '<span class="eyebrow">Co-op Bersama</span>' +
        '<h2>Kode room: <strong class="su-code">' + esc(code) + '</strong></h2>' +
        '<p class="su-note">Bagikan kode ini ke pasangan. Kamu menjadi <strong>' + esc(seatName(self.seat)) +
          '</strong>. Ronde 120 detik dimulai setelah dua pemain siap.</p>' +
        '<div class="su-lobby__seats">' +
          '<div><strong>Tuan rumah</strong><span>' + (hostReady ? 'Siap ✓' : 'Menunggu') + '</span></div>' +
          '<div><strong>Tamu</strong><span>' + (doc.guest ? (guestReady ? 'Siap ✓' : 'Menunggu') : 'Belum bergabung') + '</span></div>' +
        '</div>' +
        '<p class="su-note">Satu daftar kata untuk berdua: kata yang sudah diketik siapa pun tidak dihitung ulang. Tanpa Joker dan tanpa Petunjuk.</p>' +
        '<div class="su-lobby__actions">' +
          '<button class="su-primary" type="button" data-su="net-siap"' + (akuSiap ? ' disabled' : '') + '>' +
            (akuSiap ? 'Sudah siap' : 'Siap bermain') + '</button>' +
          '<button type="button" data-su="back">Keluar room</button>' +
        '</div>' +
      '</section>'
    ));
  }

  function renderLobby(code) {
    if (!state || !state.net) return;
    if (state.net.mode === 'coop') return renderCoopLobby(code);
    var self = state.net;
    var doc = NET && NET.snapshot ? NET.snapshot() : {};
    var hostReady = !!(doc.host && doc.host.ready);
    var guestReady = !!(doc.guest && doc.guest.ready);
    var akuSiap = !!self.ready || (self.seat === 'host' ? hostReady : guestReady);
    var joker = self.seat === 'host' ? self.joker : !!doc.joker;
    state.layar = 'lobby';
    paint(shell(
      '<section class="su-lobby">' +
        '<span class="eyebrow">Race Unik</span>' +
        '<h2>Kode room: <strong class="su-code">' + esc(code) + '</strong></h2>' +
        '<p class="su-note">Bagikan kode ini ke pasangan. Kamu menjadi <strong>' + esc(seatName(self.seat)) + '</strong>. Ronde dimulai setelah dua pemain siap.</p>' +
        '<div class="su-lobby__seats">' +
          '<div><strong>Tuan rumah</strong><span>' + (hostReady ? 'Siap ✓' : 'Menunggu') + '</span></div>' +
          '<div><strong>Tamu</strong><span>' + (doc.guest ? (guestReady ? 'Siap ✓' : 'Menunggu') : 'Belum bergabung') + '</span></div>' +
        '</div>' +
        (self.seat === 'host'
          ? '<button class="su-toggle" type="button" data-su="net-joker" aria-pressed="' + (!!joker) + '">Joker ' + (joker ? 'aktif' : 'nonaktif') + '</button>'
          : '<p class="su-note">Joker di room ini: <strong>' + (joker ? 'aktif' : 'nonaktif') + '</strong>. Siap berarti menyetujui aturan ini.</p>') +
        '<div class="su-lobby__actions">' +
          '<button class="su-primary" type="button" data-su="net-siap"' + (akuSiap ? ' disabled' : '') + '>' + (akuSiap ? 'Sudah siap' : 'Siap bermain') + '</button>' +
          '<button type="button" data-su="back">Keluar room</button>' +
        '</div>' +
      '</section>'
    ));
  }

  function attachNet() {
    var self = state.net;
    if (!self || self.attached || !NET) return;
    self.attached = true;
    track(NET.on('doc', function (doc) {
      if (!doc || !state || state.layar === 'home' || !state.net) return;
      if (self.mode === 'coop' && self.coopPutus && doc.status === 'play') self.coopPutus = false;
      if (state.layar === 'lobby') {
        if (doc.joker != null && self.seat !== 'host') self.joker = !!doc.joker;
        renderLobby(self.code);
        if (self.seat === 'host' && !self.started && doc.host && doc.host.ready && doc.guest && doc.guest.ready) {
          self.started = true;
          if (self.mode === 'coop') startCoopMatch();
          else {
            self.joker = !!doc.joker;
            startRaceMatch();
          }
        }
      } else if (self.mode === 'coop' && state.layar === 'play' && doc.jeda && !state.jeda) {
        terapkanJeda({ sisaMs: num(doc.jeda.sisaMs, state.sisaMs) });
      } else if (doc.status === 'abandoned' || !doc.guest) {
        onNetLeave();
      }
    }));
    track(NET.on('siap', function () {
      if (state && state.layar === 'lobby' && state.net) renderLobby(state.net.code);
    }));
    track(NET.on('mulai', function (d) {
      if (!state || !state.net || d.epoch !== state.net.epoch) return;
      if (state.net.mode === 'coop' || d.mode === 'coop') setupCoopRound(d);
      else setupRaceRound(d);
    }));
    track(NET.on('progres', function (d) {
      if (!state || !state.net || d.epoch !== state.net.epoch || isSelf(d)) return;
      state.net.lawan = { skor: num(d.skorDasar, 0), kata: num(d.jumlahKata, 0) };
      if (state.layar === 'play') renderPlay();
    }));
    track(NET.on('emas', function (d) {
      if (!state || !state.net || d.epoch !== state.net.epoch || isSelf(d)) return;
      pakaiEmas(num(d.tick, 0), Array.isArray(d.indeks) ? d.indeks : []);
    }));
    track(NET.on('selesai', function (d) {
      if (!state || !state.net || d.epoch !== state.net.epoch || isSelf(d)) return;
      var seat = seatOf(d.from);
      if (!seat) return;
      state.net.selesai[seat] = { kata: Array.isArray(d.kata) ? d.kata : [], skorDasar: num(d.skorDasar, 0) };
      if (state.net.seat === 'host' && state.net.selesai.host && state.net.selesai.guest) resolveRaceRound();
      else if (state.layar === 'wait') renderWait();
    }));
    track(NET.on('beber', function (d) {
      if (!state || !state.net || d.epoch !== state.net.epoch || isSelf(d)) return;
      state.net.beber = d;
      state.net.skor = Object.assign({ host: 0, guest: 0 }, d.skor || {});
      tampilkanBeber(d);
    }));
    track(NET.on('lanjut', function (d) {
      if (!state || !state.net || d.epoch !== state.net.epoch || isSelf(d)) return;
      if (d.final) tampilkanAkhir(state.net.beber || d);
      else renderWait('Ronde berikutnya segera dimulai…');
    }));
    track(NET.on('coop_tambah', function (d) {
      if (!state || !state.net || state.net.mode !== 'coop' || d.epoch !== state.net.epoch || isSelf(d)) return;
      terimaCoopTambah(d);
    }));
    track(NET.on('reaksi', function (d) {
      if (!state || !state.net || state.net.mode !== 'coop' || d.epoch !== state.net.epoch || isSelf(d)) return;
      terimaReaksi(d);
    }));
    track(NET.on('jeda', function (d) {
      if (!state || !state.net || state.net.mode !== 'coop' || d.epoch !== state.net.epoch || isSelf(d)) return;
      terapkanJeda(d);
    }));
    track(NET.on('lanjut_jeda', function (d) {
      if (!state || !state.net || state.net.mode !== 'coop' || d.epoch !== state.net.epoch || isSelf(d)) return;
      terapkanLanjutJeda(d);
    }));
    track(NET.on('coop_hasil', function (d) {
      if (!state || !state.net || state.net.mode !== 'coop' || d.epoch !== state.net.epoch || isSelf(d)) return;
      state.net.hasil = d;
      tampilkanHasilCoop(d, true);
    }));
    track(NET.on('rematch-request', function (d) {
      if (!state || !state.net || !d || state.net.seat !== 'host' || state.layar !== 'result') return;
      buatRematch();
    }));
    track(NET.on('rematch', function (d) {
      if (!state || !state.net || !d || !d.code || isSelf(d)) return;
      masukRematch(d.code, num(d.epoch, Date.now()));
    }));
    track(NET.onLeave(function () { onNetLeave(); }));
  }

  function startRaceMatch() {
    var self = state.net;
    self.skor = { host: 0, guest: 0 };
    self.selesai = {};
    self.totalKata = { host: 0, guest: 0 };
    self.beber = null;
    self.wo = false;
    NET.patch({ phase: 'play', ronde: 1, skor: self.skor, selesai: {}, beber: null }).catch(function () {});
    kirimMulai(1);
  }

  function kirimMulai(ronde) {
    var self = state.net;
    if (!self || self.seat !== 'host') return;
    self.ronde = ronde;
    var seed = C.hashSeed('susun-race-' + self.epoch + '-' + ronde + '-' + Math.random().toString(36).slice(2));
    var rak = C.generateRack(seed, 7, { recent: recentKeywords });
    if (!rak) { fail(new Error('Rak Race gagal dibuat.')); return; }
    recentKeywords.push(rak.kataKunci);
    if (recentKeywords.length > 100) recentKeywords.shift();
    if (self.joker) {
      var rng = C.mulberry32((seed ^ 0x9e3779b9) >>> 0);
      var idx = rng.int(rak.huruf.length);
      while (rak.emas.indexOf(idx) >= 0) idx = (idx + 1) % rak.huruf.length;
      rak.huruf[idx] = '?';
      rak.kataValid = C.subwordsOf(rak.huruf);
      rak.skorMaks = C.rackScoreMaximum({ huruf: rak.huruf, kataKunci: rak.kataKunci, kataValid: rak.kataValid });
    }
    var jadwal = C.goldSchedule(seed, 7, rak.emas);
    var payload = {
      epoch: self.epoch, ronde: ronde, seed: seed, rak: rak, jadwal: jadwal,
      durasiMs: 90000, joker: !!self.joker, mulaiMs: Date.now() + 900
    };
    NET.send('mulai', payload).catch(fail);
    NET.patch({
      phase: 'play', ronde: ronde, rak: rak, jadwal: jadwal, durasiMs: payload.durasiMs,
      mulaiMs: payload.mulaiMs, joker: !!self.joker,
      progres: { host: { skor: 0, kata: 0 }, guest: { skor: 0, kata: 0 } },
      selesai: {}, beber: null
    }).catch(function () {});
    setupRaceRound(payload);
  }

  /* ---------------- Multiplayer: Co-op daftar bersama ---------------- */
  var EMOJI_REAKSI = ['👏', '🔥', '💡', '😮', '😄', '🤔'];

  function coopRehitung() {
    var self = state && state.net;
    if (!self || self.mode !== 'coop') return;
    var saya = state.kataSaya || [];
    var pasangan = state.kataPasangan || [];
    saya.forEach(function (x) { x.pemilik = self.seat; });
    pasangan.forEach(function (x) { x.pemilik = otherSeat(); });
    self.kataCoop = {
      host: (self.seat === 'host' ? saya : pasangan).slice(),
      guest: (self.seat === 'host' ? pasangan : saya).slice()
    };
    function jumlah(daftar) {
      return daftar.reduce(function (total, x) { return total + num(x.skor, 0); }, 0);
    }
    self.skor = { host: jumlah(self.kataCoop.host), guest: jumlah(self.kataCoop.guest) };
    state.skor = num(self.skor.host, 0) + num(self.skor.guest, 0);
  }

  function startCoopMatch() {
    var self = state && state.net;
    if (!self || self.seat !== 'host' || !NET) return;
    coopRehitung();
    NET.patch({
      phase: 'play', ronde: 1, skor: self.skor, jumlahKata: 0,
      kataCoop: self.kataCoop, jeda: null, hasil: null
    }).catch(function () {});
    kirimMulaiCoop();
  }

  function kirimMulaiCoop() {
    var self = state && state.net;
    if (!self || self.seat !== 'host' || !NET) return;
    var seed = C.hashSeed('susun-coop-' + self.epoch + '-' + Math.random().toString(36).slice(2));
    var rak = C.generateRack(seed, 7, { recent: recentKeywords });
    if (!rak) { fail(new Error('Rak Co-op gagal dibuat.')); return; }
    recentKeywords.push(rak.kataKunci);
    if (recentKeywords.length > 100) recentKeywords.shift();
    var payload = {
      epoch: self.epoch, mode: 'coop', ronde: 1, seed: seed, rak: rak,
      jadwal: C.goldSchedule(seed, 7, rak.emas), durasiMs: 120000,
      mulaiMs: Date.now() + 900, joker: false,
      skor: Object.assign({}, self.skor), kataCoop: JSON.parse(JSON.stringify(self.kataCoop))
    };
    NET.send('mulai', payload).catch(fail);
    NET.patch({
      phase: 'play', ronde: 1, rak: rak, jadwal: payload.jadwal, durasiMs: payload.durasiMs,
      mulaiMs: payload.mulaiMs, joker: false, skor: payload.skor,
      kataCoop: payload.kataCoop, jumlahKata: 0, jeda: null, hasil: null
    }).catch(function () {});
    setupCoopRound(payload);
  }

  function setupCoopRound(d) {
    if (!state || !state.net || !d || d.epoch !== state.net.epoch || !d.rak) return;
    var self = state.net;
    clearTimers();
    state.mode = 'coop';
    state.layar = 'play';
    state.playing = true;
    state.selesai = false;
    state.jeda = false;
    state.hasilCoopDicatat = false;
    state.rack = d.rak;
    state.jadwalEmas = Array.isArray(d.jadwal) ? d.jadwal : [];
    state.emasSekarang = (d.rak.emas || []).slice();
    state.emasTick = -1;
    state.goldFlash = -1;
    state.durasiMs = num(d.durasiMs, 120000);
    state.mulaiMs = num(d.mulaiMs, Date.now());
    state.sisaMs = Math.max(0, state.mulaiMs + state.durasiMs - Date.now());
    state.input = '';
    state.pilih = [];
    state.jokerHuruf = '';
    state.jokerIdx = -1;
    state.streak = 0;
    state.short3 = 0;
    state.minPanjang = 3;
    state.wajib = '';
    state.cfg = null;
    state.bisaPetunjuk = false;
    state.hint = { sisa: 0, list: [] };
    state.seed = num(d.seed, 0);
    state.hasil = null;
    state.pesan = 'Satu daftar kata untuk berdua. Kata yang sudah ditemukan tidak dihitung ulang.';
    state.pesanTipe = '';
    state.pesanAksi = null;
    state.kataSaya = (d.kataCoop && d.kataCoop[self.seat] || []).slice();
    state.kataPasangan = (d.kataCoop && d.kataCoop[otherSeat()] || []).slice();
    state.reaksi = (d.reaksi || []).slice();
    state.lastReaksi = 0;
    coopRehitung();
    if (d.jeda) {
      terapkanJeda(d.jeda);
    } else {
      setGuard(true);
      renderPlay();
      startCoopTimer();
    }
  }

  function kirimCoopTambah(entry) {
    var self = state && state.net;
    if (!self || self.mode !== 'coop' || !NET) return;
    NET.send('coop_tambah', {
      epoch: self.epoch, kata: entry.kata, skor: entry.skor,
      emas: !!entry.emas, keyword: !!entry.keyword,
      waktu: entry.waktu, pemilik: self.seat
    }).catch(function () {});
    if (self.seat === 'host') {
      NET.patch({
        skor: self.skor, jumlahKata: self.kataCoop.host.length + self.kataCoop.guest.length,
        kataCoop: self.kataCoop
      }).catch(function () {});
    }
  }

  function menangEntri(a, b) {
    return num(a.waktu, 0) < num(b.waktu, 0) ||
      (num(a.waktu, 0) === num(b.waktu, 0) && a.pemilik === 'host');
  }

  function terimaCoopTambah(d) {
    var self = state && state.net;
    if (!self || state.mode !== 'coop' || state.layar !== 'play') return;
    var seat = seatOf(d.from) || d.pemilik;
    if (!seat || seat === self.seat) return;
    var kata = String(d.kata || '').toLowerCase();
    var entri = {
      kata: kata, skor: num(d.skor, 0), emas: !!d.emas, keyword: !!d.keyword,
      waktu: num(d.waktu, Date.now()), pemilik: seat
    };
    var saya = -1;
    state.kataSaya.forEach(function (x, i) { if (x.kata === kata) saya = i; });
    if (saya >= 0) {
      if (!menangEntri(entri, state.kataSaya[saya])) return;
      state.kataSaya.splice(saya, 1);
      state.kataPasangan.push(entri);
      state.pesan = kata.toUpperCase() + ' sudah lebih dulu dikirim ' + seatName(seat) + '. Skor disesuaikan.';
    } else {
      if (state.kataPasangan.some(function (x) { return x.kata === kata; })) return;
      state.kataPasangan.push(entri);
      state.pesan = seatName(seat) + ' menemukan ' + kata.toUpperCase() + ' +' + entri.skor + '.';
    }
    state.pesanTipe = 'su-note--good';
    state.pesanAksi = null;
    coopRehitung();
    if (self.seat === 'host') {
      NET.patch({
        skor: self.skor, jumlahKata: self.kataCoop.host.length + self.kataCoop.guest.length,
        kataCoop: self.kataCoop
      }).catch(function () {});
    }
    renderPlay();
    sfx('tick');
  }

  function kirimReaksi(emoji) {
    var self = state && state.net;
    if (!self || state.mode !== 'coop' || state.layar !== 'play' || !state.playing || state.jeda) return;
    if (EMOJI_REAKSI.indexOf(emoji) < 0) return;
    var sekarang = Date.now();
    if (sekarang - num(state.lastReaksi, 0) < 350) return;
    state.lastReaksi = sekarang;
    state.reaksi = (state.reaksi || []).concat([{ emoji: emoji, pemilik: self.seat, waktu: sekarang }]).slice(-6);
    NET.send('reaksi', { epoch: self.epoch, emoji: emoji, waktu: sekarang, pemilik: self.seat }).catch(function () {});
    renderPlay();
    sfx('tick');
  }

  function terimaReaksi(d) {
    var self = state && state.net;
    if (!self || state.layar !== 'play') return;
    var seat = seatOf(d.from) || d.pemilik;
    if (!seat || seat === self.seat || EMOJI_REAKSI.indexOf(d.emoji) < 0) return;
    state.reaksi = (state.reaksi || []).concat([{
      emoji: d.emoji, pemilik: seat, waktu: num(d.waktu, Date.now())
    }]).slice(-6);
    renderPlay();
  }

  function coopSideHTML() {
    var self = state && state.net;
    if (!self) return '';
    var semua = state.kataSaya.concat(state.kataPasangan).slice().sort(function (a, b) {
      return num(a.waktu, 0) - num(b.waktu, 0);
    });
    var chips = semua.slice(-12).reverse().map(function (x) {
      var klas = 'su-chip' + (x.pemilik === self.seat ? ' su-chip--self' : ' su-chip--partner');
      return '<span class="' + klas + '" title="' + esc(seatName(x.pemilik)) + '">' +
        esc(String(x.kata || '').toUpperCase()) + ' <small>+' + num(x.skor, 0) + '</small></span>';
    }).join('');
    var reaksi = (state.reaksi || []).slice(-4).map(function (r) {
      return '<span class="su-reaksi__item" title="' + esc(seatName(r.pemilik)) + '">' +
        esc(r.emoji) + '</span>';
    }).join('');
    var terakhir = (state.reaksi || []).slice(-1)[0];
    var pengumuman = terakhir ? esc(seatName(terakhir.pemilik)) + ' mengirim ' + esc(terakhir.emoji) : '';
    var tombol = EMOJI_REAKSI.map(function (emoji) {
      return '<button type="button" data-su="reaksi" data-v="' + esc(emoji) + '"' +
        (state.jeda ? ' disabled' : '') + ' aria-label="Kirim reaksi ' + esc(emoji) + '">' +
        esc(emoji) + '</button>';
    }).join('');
    return '<div class="su-coop" aria-label="Daftar kata bersama">' +
      '<div class="su-coop__head"><span>Daftar bersama</span><strong>' + semua.length + ' kata</strong></div>' +
      '<div class="su-coop__skor"><span>Kontribusi kamu</span><strong>' + num(self.skor[self.seat], 0) +
        '</strong><span>Bersama</span><strong>' + state.skor + '</strong></div>' +
      '<div class="su-coop__kata">' + (chips || '<span class="su-empty">Belum ada kata.</span>') + '</div>' +
      '<div class="su-coop__reaksi" aria-live="polite"><span>' + pengumuman + '</span>' + reaksi + '</div>' +
      '<div class="su-coop__emoji">' + tombol + '</div>' +
      (state.jeda
        ? '<div class="su-coop__jeda"><strong>Ronde dijeda.</strong><span>' +
          esc(seatName(otherSeat())) + ' terputus. Sisa waktu ' + clock(state.sisaMs) + '.</span>' +
          (self.seat === 'host'
            ? '<button type="button" data-su="coop-lanjut">Lanjutkan ronde</button>'
            : '<span>Menunggu tuan rumah melanjutkan…</span>') + '</div>'
        : '') +
      '</div>';
  }

  function terapkanJeda(d) {
    var self = state && state.net;
    if (!self || self.mode !== 'coop' || !state.playing || state.jeda || state.layar !== 'play') return;
    state.sisaMs = clamp(d && d.sisaMs != null ? d.sisaMs : state.sisaMs, 0, state.durasiMs);
    state.jeda = true;
    state.playing = false;
    clearTimers();
    renderPlay();
    UI.toast({ type: 'info', title: 'Ronde dijeda', msg: 'Lawan terputus. Waktu berhenti sementara.' });
  }

  function lanjutCoop() {
    var self = state && state.net;
    if (!self || self.mode !== 'coop' || self.seat !== 'host' || !state.jeda) return;
    var sisa = state.sisaMs;
    state.jeda = false;
    state.playing = true;
    state.mulaiMs = Date.now() - (state.durasiMs - sisa);
    NET.send('lanjut_jeda', { epoch: self.epoch, sisaMs: sisa }).catch(function () {});
    NET.patch({ jeda: null, mulaiMs: state.mulaiMs, status: 'play' }).catch(function () {});
    renderPlay();
    startCoopTimer();
  }

  function terapkanLanjutJeda(d) {
    var self = state && state.net;
    if (!self || self.mode !== 'coop' || !state.jeda || state.layar !== 'play') return;
    state.sisaMs = clamp(d && d.sisaMs != null ? d.sisaMs : state.sisaMs, 0, state.durasiMs);
    state.jeda = false;
    state.playing = true;
    state.mulaiMs = Date.now() - (state.durasiMs - state.sisaMs);
    renderPlay();
    startCoopTimer();
  }

  function selesaiCoopRound() {
    var self = state && state.net;
    if (!self || state.selesai || state.mode !== 'coop' || state.jeda) return;
    state.selesai = true;
    state.playing = false;
    clearTimers();
    setGuard(false);
    coopRehitung();
    var semua = state.kataSaya.concat(state.kataPasangan);
    var terpanjang = semua.slice().sort(function (a, b) {
      return String(b.kata || '').length - String(a.kata || '').length ||
        num(b.skor, 0) - num(a.skor, 0) ||
        String(a.kata || '').localeCompare(String(b.kata || ''));
    })[0];
    var maks = num(state.rack.skorMaks, 1);
    var payload = {
      epoch: self.epoch, skor: Object.assign({}, self.skor),
      skorTotal: state.skor, kata: semua.length, bintang: C.rankStars(state.skor, 2 * maks),
      maks: maks, kunci: state.rack.kataKunci,
      kataCoop: JSON.parse(JSON.stringify(self.kataCoop)),
      terpanjang: terpanjang ? terpanjang.kata : '—',
      terlewat: C.kataTerlewat(state.rack, semua.map(function (x) { return x.kata; }), 5)
    };
    // Tuan rumah otoritatif; tamu menunggu hasil final darinya.
    if (self.seat === 'host') tampilkanHasilCoop(payload, false);
    else renderWait('Ronde selesai. Menunggu hasil tuan rumah…');
  }

  function tampilkanHasilCoop(payload, dariJaringan) {
    var self = state && state.net;
    if (!self || !payload) return;
    clearTimers();
    state.playing = false;
    state.layar = 'result';
    state.jeda = false;
    setGuard(false);
    self.hasil = payload;
    state.hasil = {
      mode: 'coop', skor: num(payload.skorTotal, 0), kata: num(payload.kata, 0),
      bintang: num(payload.bintang, 0), terpanjang: payload.terpanjang,
      total: 0, persen: 0
    };
    if (!dariJaringan) {
      NET.patch({ phase: 'result', hasil: payload, skor: self.skor, jeda: null }).catch(function () {});
      NET.send('coop_hasil', payload).catch(function () {});
    }
    if (!state.hasilCoopDicatat) {
      state.hasilCoopDicatat = true;
      var st = stats();
      var kataAku = ((payload.kataCoop && payload.kataCoop[self.seat]) || []).length;
      var skorAku = num(payload.skor && payload.skor[self.seat], 0);
      st.coopPlayed = num(st.coopPlayed, 0) + 1;
      st.coopBest = Math.max(num(st.coopBest, 0), skorAku);
      st.xp = num(st.xp, 0) + skorAku;
      st.totalKata = num(st.totalKata, 0) + kataAku;
      refreshBadges(st);
      putStats(st);
      S.addScore('susun:coop', {
        score: num(payload.skorTotal, 0), kata: num(payload.kata, 0),
        meta: {
          label: 'Co-op Bersama', bintang: num(payload.bintang, 0),
          kata: num(payload.kata, 0), kontribusi: skorAku
        }
      });
      S.recordActivity({
        game: 'susun', label: 'Co-op Bersama',
        value: payload.skorTotal + ' poin · ' + payload.kata + ' kata · ' + payload.bintang + ' bintang'
      });
    }
    var bintang = num(payload.bintang, 0);
    var terlewat = Array.isArray(payload.terlewat) ? payload.terlewat : [];
    paint(shell(
      '<section class="su-result">' +
        '<span class="eyebrow">Co-op selesai</span>' +
        '<h2>' + (bintang === 3 ? 'Rak taklukan bersama!' : (bintang ? 'Hasil bersama yang solid.' : 'Masih ada kata tersembunyi.')) + '</h2>' +
        '<div class="su-stars" aria-label="' + bintang + ' dari 3 bintang">' +
          '★★★'.slice(0, bintang) + '☆☆☆'.slice(0, 3 - bintang) + '</div>' +
        '<p class="su-note">Kunci: ' + esc(String(payload.kunci || '').toUpperCase()) +
          ' · Bintang dari ' + esc(num(payload.skorTotal, 0)) + ' / ' + (2 * num(payload.maks, 0)) + ' poin.</p>' +
        '<div class="su-result__grid">' +
          '<div><span>Skor gabungan</span><strong>' + num(payload.skorTotal, 0) + '</strong></div>' +
          '<div><span>Kata bersama</span><strong>' + num(payload.kata, 0) + '</strong></div>' +
          '<div><span>Kata terpanjang</span><strong>' + esc(String(payload.terpanjang || '—').toUpperCase()) + '</strong></div>' +
          '<div><span>Kontribusi kamu</span><strong>' + num(payload.skor && payload.skor[self.seat], 0) + '</strong></div>' +
        '</div>' +
        '<h3>Kata terlewat terbaik</h3>' +
        (terlewat.length
          ? '<div class="su-found__group">' + terlewat.map(function (item) {
              return '<span class="su-chip">' + esc(String(item.kata || '').toUpperCase()) +
                ' <small>+' + num(item.skor, 0) + '</small></span>';
            }).join('') + '</div>'
          : '<p class="su-empty">Semua kata sudah ditemukan.</p>') +
        '<div class="su-actions">' +
          '<button class="su-primary" type="button" data-su="coop-ulang">Main lagi</button>' +
          '<button type="button" data-su="usul">Usul kata</button>' +
          '<button type="button" data-su="home">Kembali ke beranda</button>' +
        '</div>' +
      '</section>'
    ));
    sfx('win');
  }

  function startCoopTimer() {
    var deadline = state.mulaiMs + state.durasiMs;
    var id = setInterval(function () {
      if (!state || !state.playing || state.layar !== 'play' || state.mode !== 'coop' || state.jeda) {
        clearInterval(id);
        return;
      }
      state.sisaMs = Math.max(0, deadline - Date.now());
      $$('[data-su-time]').forEach(function (el) {
        el.textContent = clock(state.sisaMs);
        el.classList.toggle('is-warning', state.sisaMs <= 10000);
      });
      var elapsed = state.durasiMs - state.sisaMs;
      var tick = -1;
      state.jadwalEmas.forEach(function (item, idx) { if (elapsed >= item.detik * 1000) tick = idx; });
      if (tick > state.emasTick) {
        var indeks = state.jadwalEmas[tick].indeks.slice();
        pakaiEmas(tick, indeks);
        if (state.net && state.net.seat === 'host') {
          NET.send('emas', { epoch: state.net.epoch, ronde: 1, tick: tick, indeks: indeks }).catch(function () {});
        }
        haptic(30);
      }
      if (state.sisaMs <= 0) {
        clearInterval(id);
        selesaiCoopRound();
      }
    }, 200);
    timers.push(function () { clearInterval(id); });
  }

  function setupRaceRound(d) {
    if (!state || !state.net || !d || d.epoch !== state.net.epoch || !d.rak) return;
    var self = state.net;
    clearTimers();
    self.ronde = num(d.ronde, 1);
    self.lawan = { skor: 0, kata: 0 };
    self.selesai = {};
    self.beber = null;
    self.wo = false;
    self.lastProgres = 0;
    state.mode = 'race';
    state.layar = 'play';
    state.playing = true;
    state.selesai = false;
    state.rack = d.rak;
    state.jadwalEmas = Array.isArray(d.jadwal) ? d.jadwal : [];
    state.emasSekarang = (d.rak.emas || []).slice();
    state.emasTick = -1;
    state.goldFlash = -1;
    state.durasiMs = num(d.durasiMs, 90000);
    state.mulaiMs = num(d.mulaiMs, Date.now());
    state.sisaMs = state.durasiMs;
    state.input = '';
    state.pilih = [];
    state.jokerHuruf = '';
    state.jokerIdx = state.rack.huruf.indexOf('?');
    state.skor = 0;
    state.streak = 0;
    state.short3 = 0;
    state.kataSaya = [];
    state.minPanjang = 3;
    state.wajib = '';
    state.cfg = null;
    state.bisaPetunjuk = false;
    state.hint = { sisa: 0, list: [] };
    state.seed = num(d.seed, 0);
    state.pesan = 'Ronde ' + self.ronde + ' dari 3. Kata yang sama dengan lawan menjadi Bersama.';
    state.pesanTipe = '';
    state.hasil = null;
    setGuard(true);
    renderPlay();
    startRaceTimer();
  }

  function pakaiEmas(tick, indeks) {
    if (!state || !state.playing || state.layar !== 'play') return;
    state.emasTick = tick;
    state.emasSekarang = indeks.slice();
    state.goldFlash = tick;
    renderPlay();
    UI.toast({
      type: 'info', title: 'Huruf Emas berpindah',
      msg: 'Sekarang ubin ke-' + indeks.map(function (i) { return i + 1; }).join(', ') + ' bernilai ganda.',
      duration: 2400
    });
    later(750, function () {
      if (state && state.goldFlash === tick) { state.goldFlash = -1; renderPlay(); }
    });
  }

  function startRaceTimer() {
    var deadline = state.mulaiMs + state.durasiMs;
    var id = setInterval(function () {
      if (!state || !state.playing || state.layar !== 'play' || state.mode !== 'race') {
        clearInterval(id);
        return;
      }
      state.sisaMs = Math.max(0, deadline - Date.now());
      $$('[data-su-time]').forEach(function (el) {
        el.textContent = clock(state.sisaMs);
        el.classList.toggle('is-warning', state.sisaMs <= 10000);
      });
      var elapsed = state.durasiMs - state.sisaMs;
      var tick = -1;
      state.jadwalEmas.forEach(function (item, idx) { if (elapsed >= item.detik * 1000) tick = idx; });
      if (tick > state.emasTick) {
        var indeks = state.jadwalEmas[tick].indeks.slice();
        pakaiEmas(tick, indeks);
        if (state.net && state.net.seat === 'host') {
          NET.send('emas', {
            epoch: state.net.epoch, ronde: state.net.ronde, tick: tick, indeks: indeks
          }).catch(function () {});
        }
        haptic(30);
      }
      if (state.sisaMs <= 0) {
        clearInterval(id);
        selesaiRaceRound();
      }
    }, 200);
    timers.push(function () { clearInterval(id); });
  }

  function raceSideHTML() {
    if (!state || !state.net || state.mode !== 'race') return '';
    var self = state.net;
    var lawan = seatName(otherSeat());
    return '<div class="su-rival">' +
      '<div class="su-rival__head"><span>Ronde ' + num(self.ronde, 1) + ' / 3</span><span>' + esc(lawan) + '</span></div>' +
      '<div class="su-rival__row"><span>Skor kamu</span><strong>' + state.skor + '</strong></div>' +
      '<div class="su-rival__row"><span>Progres ' + esc(lawan) + '</span><strong>' +
        num(self.lawan.kata, 0) + ' kata · ' + num(self.lawan.skor, 0) + ' poin</strong></div>' +
      '<p class="su-rival__note">Daftar kata lawan dirahasiakan sampai pembeberan.</p>' +
    '</div>';
  }

  function kirimProgres() {
    var self = state && state.net;
    if (!self || !state || state.mode !== 'race') return;
    var payload = {
      epoch: self.epoch, ronde: self.ronde, skorDasar: state.skor,
      jumlahKata: state.kataSaya.filter(function (x) { return !x.abaikan; }).length
    };
    var sekarang = Date.now();
    if (sekarang - num(self.lastProgres, 0) < 650) {
      self.progresTerakhir = payload;
      if (!self.progresTimer) {
        self.progresTimer = later(680, function () {
          self.progresTimer = null;
          var terakhir = self.progresTerakhir;
          self.progresTerakhir = null;
          if (!terakhir || !state || !state.net) return;
          NET.send('progres', terakhir).catch(function () {});
          self.lastProgres = Date.now();
        });
      }
      return;
    }
    self.lastProgres = sekarang;
    NET.send('progres', payload).catch(function () {});
  }

  function selesaiRaceRound() {
    if (!state || state.selesai || state.mode !== 'race' || !state.net) return;
    state.selesai = true;
    state.playing = false;
    clearTimers();
    setGuard(false);
    var self = state.net;
    var kata = state.kataSaya.filter(function (x) { return !x.abaikan; }).map(function (x) {
      return { kata: x.kata, skor: x.skor, keyword: !!x.keyword };
    });
    var payload = { epoch: self.epoch, ronde: self.ronde, kata: kata, skorDasar: state.skor };
    self.selesai[self.seat] = payload;
    NET.send('selesai', payload).catch(function () {});
    // Lawan bisa selesai lebih dulu; setelah entry sendiri lengkap, host harus
    // langsung menyelesaikan ronde tanpa menunggu pesan baru.
    if (self.seat === 'host' && self.selesai.host && self.selesai.guest) {
      resolveRaceRound();
      return;
    }
    renderWait('Ronde ' + self.ronde + ' selesai. Menunggu ' + esc(seatName(otherSeat())) + '…');
    if (self.seat === 'host') {
      var lawan = otherSeat();
      later(3000, function () {
        if (!state || !state.net || state.net !== self || self.beber) return;
        if (!self.selesai[lawan]) {
          self.wo = true;
          self.selesai[lawan] = { kata: [], skorDasar: 0 };
          resolveRaceRound();
        }
      });
    }
  }

  function renderWait(teks) {
    state.layar = 'wait';
    state.playing = false;
    paint(shell('<div class="su-wait"><span class="su-wait__spin" aria-hidden="true">◷</span><p>' +
      (teks || 'Menunggu pasangan…') + '</p></div>'));
  }

  function hitungRincian(daftar, status, kunci) {
    var total = 0, rincian = [];
    (Array.isArray(daftar) ? daftar : []).forEach(function (item) {
      var kata = String(item && item.kata || '').toLowerCase();
      var stateStatus = status[kata] || 'unik';
      var skorDasar = num(item && item.skor, 0);
      var bonus = item && item.keyword ? 50 : 0;
      var akhir = stateStatus === 'ditolak' ? 0 :
        C.finalizeWordScore({ skorDasar: skorDasar, bonusKunci: bonus }, stateStatus === 'unik');
      total += akhir;
      rincian.push({
        kata: kata, status: stateStatus, skorDasar: skorDasar, skorAkhir: akhir, keyword: !!bonus
      });
    });
    return { total: total, rincian: rincian };
  }

  function resolveRaceRound() {
    var self = state && state.net;
    if (!self || self.seat !== 'host' || self.beber || !self.selesai) return;
    var a = self.selesai.host || { kata: [], skorDasar: 0 };
    var b = self.selesai.guest || { kata: [], skorDasar: 0 };
    var daftarA = (a.kata || []).map(function (x) { return x.kata; });
    var daftarB = (b.kata || []).map(function (x) { return x.kata; });
    var v = C.verifyRaceWords(daftarA, daftarB);
    v.a.concat(v.b).forEach(function (item) {
      if (item.status !== 'ditolak' && !C.checkWord(item.kata, state.rack.huruf).ok) {
        v.status[item.kata] = 'ditolak';
      }
    });
    var ha = hitungRincian(a.kata, v.status, state.rack.kataKunci);
    var hb = hitungRincian(b.kata, v.status, state.rack.kataKunci);
    var skor = { host: num(self.skor.host, 0) + ha.total, guest: num(self.skor.guest, 0) + hb.total };
    self.skor = skor;
    self.totalKata = self.totalKata || { host: 0, guest: 0 };
    self.totalKata.host += ha.rincian.filter(function (x) { return x.status !== 'ditolak'; }).length;
    self.totalKata.guest += hb.rincian.filter(function (x) { return x.status !== 'ditolak'; }).length;
    var payload = {
      epoch: self.epoch, ronde: self.ronde, final: self.ronde >= 3, skor: skor,
      kataTotal: Object.assign({}, self.totalKata),
      kunci: state.rack.kataKunci, wo: !!self.wo,
      label: ha.rincian.map(function (x) { return Object.assign({ pemilik: 'host' }, x); })
        .concat(hb.rincian.map(function (x) { return Object.assign({ pemilik: 'guest' }, x); }))
    };
    self.beber = payload;
    NET.patch({ skor: skor, beber: payload, phase: 'beber' }).catch(function () {});
    NET.send('beber', payload).catch(fail);
    tampilkanBeber(payload);
  }

  function verifikasiBeber(payload) {
    if (!state || !state.net || !payload || !Array.isArray(payload.label)) return false;
    var saya = state.kataSaya.filter(function (x) { return !x.abaikan; }).map(function (x) {
      return { kata: x.kata, skor: x.skor, keyword: !!x.keyword };
    });
    if (!saya.length) return false;
    var lain = payload.label.filter(function (x) { return x.pemilik !== state.net.seat; })
      .map(function (x) { return { kata: x.kata, skor: x.skorDasar, keyword: x.keyword }; });
    var v = C.verifyRaceWords(saya.map(function (x) { return x.kata; }), lain.map(function (x) { return x.kata; }));
    var hitung = hitungRincian(saya, v.status, payload.kunci);
    var cocok = hitung.rincian.every(function (item) {
      var asli = payload.label.find(function (x) {
        return x.pemilik === state.net.seat && x.kata === item.kata;
      });
      return asli && asli.status === item.status && asli.skorAkhir === item.skorAkhir;
    });
    return cocok;
  }

  function labelHTML(label) {
    var statusNama = { unik: 'Unik ×1,5', bersama: 'Bersama', ditolak: 'Ditolak' };
    return '<span class="su-chip su-chip--' + esc(label.status) + '">' +
      esc(label.kata.toUpperCase()) + ' <small>' + esc(statusNama[label.status] || label.status) +
      ' · ' + label.skorAkhir + '</small></span>';
  }

  function tampilkanBeber(payload) {
    if (!state || !state.net) return;
    clearTimers();
    state.playing = false;
    state.layar = 'result';
    setGuard(false);
    var self = state.net;
    var sah = verifikasiBeber(payload);
    var saya = payload.label.filter(function (x) { return x.pemilik === self.seat; });
    var lawan = payload.label.filter(function (x) { return x.pemilik !== self.seat; });
    function grup(daftar) {
      return ['unik', 'bersama', 'ditolak'].map(function (status) {
        var items = daftar.filter(function (x) { return x.status === status; });
        return items.length
          ? '<div class="su-found__group"><span class="su-found__label">' +
            (status === 'unik' ? 'Unik' : status === 'bersama' ? 'Bersama' : 'Ditolak') + '</span>' +
            items.map(labelHTML).join('') + '</div>'
          : '';
      }).join('');
    }
    var aksi = self.seat === 'host'
      ? '<button class="su-primary" type="button" data-su="net-lanjut">' +
        (payload.final ? 'Lihat hasil akhir' : 'Lanjut ke ronde ' + (num(payload.ronde, 1) + 1)) + '</button>'
      : '<span class="su-note">Menunggu tuan rumah melanjutkan…</span>';
    paint(shell(
      '<section class="su-result">' +
        '<span class="eyebrow">Pembeberan · ronde ' + num(payload.ronde, 1) + ' dari 3</span>' +
        '<h2>' + (payload.wo ? 'Lawan keluar dari room.' : 'Kata-kata terbeber.') + '</h2>' +
        '<p class="su-note">Kunci: ' + esc(String(payload.kunci || '').toUpperCase()) +
          ' · ' + (sah ? 'Hitungan ulang cocok.' : 'Hitungan memakai hasil tuan rumah.') + '</p>' +
        '<div class="su-result__grid">' +
          '<div><span>' + esc(seatName(self.seat)) + '</span><strong>' + num(self.skor[self.seat], 0) + '</strong></div>' +
          '<div><span>' + esc(seatName(otherSeat())) + '</span><strong>' + num(self.skor[otherSeat()], 0) + '</strong></div>' +
        '</div>' +
        '<h3>Kata kamu</h3>' + (grup(saya) || '<p class="su-empty">Tidak ada kata yang dikirim.</p>') +
        '<h3>Kata lawan</h3>' + (grup(lawan) || '<p class="su-empty">Lawan tidak mengirim kata.</p>') +
        '<div class="su-actions">' + aksi + '</div>' +
      '</section>'
    ));
  }

  function lanjutRace() {
    var self = state && state.net;
    if (!self || self.seat !== 'host' || !self.beber) return;
    var d = self.beber;
    if (d.final) {
      NET.send('lanjut', { epoch: self.epoch, ronde: self.ronde, final: true, skor: self.skor }).catch(function () {});
      tampilkanAkhir(d);
      return;
    }
    NET.send('lanjut', { epoch: self.epoch, ronde: self.ronde, final: false }).catch(function () {});
    kirimMulai(num(self.ronde, 1) + 1);
  }

  function tampilkanAkhir(payload) {
    var self = state && state.net;
    if (!self) return;
    clearTimers();
    state.playing = false;
    state.layar = 'result';
    setGuard(false);
    var skor = self.skor || payload.skor || { host: 0, guest: 0 };
    var aku = num(skor[self.seat], 0);
    var lawan = num(skor[otherSeat()], 0);
    var kata = payload && payload.kataTotal
      ? num(payload.kataTotal[self.seat], 0)
      : (payload && payload.label || []).filter(function (x) {
        return x.pemilik === self.seat && x.status !== 'ditolak';
      }).length;
    var menang = aku > lawan;
    var st = stats();
    st.raceBest = Math.max(num(st.raceBest, 0), aku);
    st.raceWins = num(st.raceWins, 0) + (menang ? 1 : 0);
    st.racePlayed = num(st.racePlayed, 0) + 1;
    st.xp = num(st.xp, 0) + aku;
    st.totalKata = num(st.totalKata, 0) + kata;
    refreshBadges(st);
    putStats(st);
    S.addScore('susun:race', {
      score: aku, kata: kata,
      meta: { label: 'Race Unik', menang: menang, kata: kata }
    });
    S.recordActivity({ game: 'susun', label: 'Race Unik', value: aku + '–' + lawan });
    paint(shell(
      '<section class="su-result">' +
        '<span class="eyebrow">Race selesai</span>' +
        '<h2>' + (menang ? 'Kamu menang!' : (aku === lawan ? 'Hasil imbang.' : 'Lawan menang.')) + '</h2>' +
        '<div class="su-result__grid">' +
          '<div><span>' + esc(seatName(self.seat)) + '</span><strong>' + aku + '</strong></div>' +
          '<div><span>' + esc(seatName(otherSeat())) + '</span><strong>' + lawan + '</strong></div>' +
          '<div><span>Kata valid kamu</span><strong>' + kata + '</strong></div>' +
          '<div><span>Menang</span><strong>' + num(st.raceWins, 0) + '</strong></div>' +
        '</div>' +
        '<div class="su-actions">' +
          '<button class="su-primary" type="button" data-su="net-rematch">Rematch · rak baru</button>' +
          '<button type="button" data-su="usul">Usul kata</button>' +
          '<button type="button" data-su="back">Kembali ke beranda</button>' +
        '</div>' +
      '</section>'
    ));
  }

  function buatRematch() {
    var self = state && state.net;
    if (!self || !registered() || !NET) return;
    var epoch = Date.now();
    var kodeLama = self.code;
    NET.createRoom({ mode: 'race', extra: raceExtra(epoch) }).then(function (res) {
      NET.sendTo(kodeLama, 'rematch', { code: res.code, epoch: epoch }).catch(function () {});
      // createRoom sudah memindahkan watch ke room baru. Menutup adapter di sini
      // akan menghilangkan room aktif dan membuat patch/siap berikutnya gagal.
      state.net = {
        code: res.code, seat: res.seat, epoch: epoch, attached: false, started: false, ready: false,
        mode: 'race', ronde: 0, joker: self.joker, lawan: { skor: 0, kata: 0 },
        skor: { host: 0, guest: 0 }, selesai: {}, beber: null, wo: false,
        lastProgres: 0, progresTerakhir: null, progresTimer: null
      };
      attachNet();
      renderLobby(res.code);
    }).catch(fail);
  }

  function masukRematch(code, epoch) {
    if (!registered() || !NET) return;
    NET.close();
    NET.joinRoom(code).then(function (res) {
      var doc = res.snapshot || {};
      state.net = {
        code: res.code, seat: res.seat, epoch: epoch, attached: false, started: false, ready: false,
        mode: 'race', ronde: 0, joker: !!doc.joker, lawan: { skor: 0, kata: 0 },
        skor: { host: 0, guest: 0 }, selesai: {}, beber: null, wo: false,
        lastProgres: 0, progresTerakhir: null, progresTimer: null
      };
      attachNet();
      renderLobby(code);
    }).catch(fail);
  }

  function onNetLeave() {
    var self = state && state.net;
    if (!self) return;
    if (self.mode === 'coop') {
      if (state.layar === 'play' && !state.jeda && !state.selesai) {
        if (self.coopPutus) return;
        self.coopPutus = true;
        var sisa = Math.max(0, state.mulaiMs + state.durasiMs - Date.now());
        state.jeda = true;
        state.playing = false;
        state.sisaMs = sisa;
        clearTimers();
        if (self.seat === 'host') {
          NET.send('jeda', { epoch: self.epoch, sisaMs: sisa }).catch(function () {});
          NET.patch({ jeda: { sisaMs: sisa, oleh: self.seat } }).catch(function () {});
        }
        renderPlay();
      } else if (state.layar === 'lobby') {
        UI.toast({ type: 'warning', title: 'Room ditutup', msg: 'Pasangan keluar dari room.' });
        renderCoopEntry();
      }
      return;
    }
    if (state.layar === 'play') {
      clearTimers();
      state.playing = false;
      if (self.seat === 'host') {
        if (!state.selesai) selesaiRaceRound();
        self.wo = true;
        self.selesai[otherSeat()] = self.selesai[otherSeat()] || { kata: [], skorDasar: 0 };
        if (!self.selesai.host) self.selesai.host = { kata: [], skorDasar: 0 };
        resolveRaceRound();
      } else {
        renderWait('Tuan rumah keluar dari room. Race dihentikan.');
      }
    } else if (state.layar === 'wait' && self.seat === 'host' && !self.beber) {
      self.wo = true;
      self.selesai[otherSeat()] = self.selesai[otherSeat()] || { kata: [], skorDasar: 0 };
      resolveRaceRound();
    } else if (state.layar === 'lobby') {
      UI.toast({ type: 'warning', title: 'Room ditutup', msg: 'Pasangan keluar dari room.' });
      renderRaceEntry();
    }
  }

  /* ---------------- Siklus hidup ---------------- */
  function stopSession() {
    clearTimers();
    if (NET && typeof NET.close === 'function') NET.close();
    cleanups.forEach(function (fn) { try { fn(); } catch (e) { /* abaikan */ } });
    cleanups = [];
    if (R.clearGuard) R.clearGuard();
    state = null;
  }

  API.init = function () {
    R.register('susun', {
      title: 'Susun Kata',
      render: function (target) {
        stopSession();
        host = target;
        host.className = 'view view--game view--susun';
        host.innerHTML = '<div class="game-shell su-shell"><div class="game-wrap">' +
          '<div class="su-content" data-su-content></div></div></div>';
        host.addEventListener('click', onClick);
        track(function () { host.removeEventListener('click', onClick); });
        host.addEventListener('dragstart', onDragStart);
        track(function () { host.removeEventListener('dragstart', onDragStart); });
        host.addEventListener('dragover', onDragOver);
        track(function () { host.removeEventListener('dragover', onDragOver); });
        host.addEventListener('drop', onDrop);
        track(function () { host.removeEventListener('drop', onDrop); });
        host.addEventListener('dragend', onDragEnd);
        track(function () { host.removeEventListener('dragend', onDragEnd); });
        host.addEventListener('pointerdown', onPointerDown);
        track(function () { host.removeEventListener('pointerdown', onPointerDown); });
        document.addEventListener('keydown', onKey);
        track(function () { document.removeEventListener('keydown', onKey); });
        document.addEventListener('pointermove', onPointerMove);
        track(function () { document.removeEventListener('pointermove', onPointerMove); });
        document.addEventListener('pointerup', onPointerUp);
        track(function () { document.removeEventListener('pointerup', onPointerUp); });
        state = freshState();
        renderHome();
      },
      cleanup: stopSession
    });
  };

  API.runTests = function () { return C.runTests(); };
  API.freshState = freshState;
  API.startRound = startRound;
  API.harianStreak = harianStreak;
})();
