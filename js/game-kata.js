/* =========================================================
   Game Hub · Tebak Kata Angkasa (Game 7)
   ---------------------------------------------------------
   Wordle bertema luar angkasa. Mode: Latihan Bebas, Misi Harian,
   Ekspedisi, Balapan Sandi, dan Co-op Bergantian. Semua teks UI
   berbahasa Indonesia. Penilaian ada di GH.kataCore; kata ada di
   GH.words; jaringan memakai GH.kataNet (koleksi kata_rooms).
   ========================================================= */
(function () {
  'use strict';

  var GH = window.GH = window.GH || {};
  var U = GH.util;
  var S = GH.store;
  var R = GH.router;
  var UI = GH.ui;
  var A = GH.audio;
  var K = GH.kataCore;
  var W = GH.words;
  var NET = GH.kataNet;
  if (!U || !S || !R || !UI || !K || !W) return;

  var API = GH.kata = {};

  var ICON = { H: '●', K: '○', A: '×' };
  var LABEL = { H: 'Orbit Tepat', K: 'Orbit Lain', A: 'Kosong' };
  var KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  var EMOJI = ['👍', '🎉', '🔥', '🚀', '👏', '😮'];
  var MOD_INFO = {
    'Sinyal Lemah': { icon: '◌', desc: 'Orbit Lain disembunyikan · +1 percobaan · Mode Sulit mati' },
    'Gravitasi Nol': { icon: '↻', desc: 'Keyboard diacak setelah tebakan terkirim' },
    'Waktu Kritis': { icon: '⏱', desc: 'Batas 120 detik · sisa waktu jadi bonus skor' },
    'Kata Kembar': { icon: '×2', desc: 'Kata rahasia mengandung huruf ganda' },
    'Sektor Tenang': { icon: '✦', desc: 'Tanpa modifier, jeda antar sektor' }
  };
  var MODULES = {
    radar: { name: 'Radar', cost: 2, icon: '◎', desc: 'Tandai satu huruf yang pasti tidak ada' },
    pemindai: { name: 'Pemindai', cost: 3, icon: '⌖', desc: 'Buka satu huruf di posisi benar' },
    cadangan: { name: 'Cadangan Bahan Bakar', cost: 4, icon: '＋', desc: 'Tambah satu percobaan' }
  };
  var BADGES = [
    { id: 'jitu', name: 'Tembakan Jitu', desc: 'Selesaikan kata dalam 2 percobaan atau kurang.' },
    { id: 'streak7', name: 'Streak 7 Hari', desc: 'Mainkan Misi Harian 7 hari berturut-turut.' },
    { id: 'tanpamodul', name: 'Tanpa Modul', desc: '3 sektor Ekspedisi berturut-turut tanpa Modul.' },
    { id: 'duet', name: 'Duet Kompak', desc: 'Selesaikan 5 kata Co-op bersama pasangan.' },
    { id: 'kilat', name: 'Si Kilat', desc: 'Selesaikan kata kurang dari 30 detik.' },
    { id: 'penjelajah', name: 'Penjelajah', desc: 'Selesaikan kelima sektor Ekspedisi.' },
    { id: 'sempurna', name: 'Orbit Sempurna', desc: 'Tebak semua huruf tepat pada percobaan pertama.' },
    { id: 'rapi', name: 'Pemanah Rapi', desc: '10 kemenangan tanpa tebakan tidak valid.' },
    { id: 'komandan', name: 'Komandan Sandi', desc: 'Menangi 3 pertandingan Balapan Sandi.' },
    { id: 'laksamana', name: 'Laksamana', desc: 'Kumpulkan 7.000 XP Pangkat Pilot.' }
  ];

  var host = null;
  var cleanups = [];
  var timers = [];
  var state = null;

  /* ---------------- Util kecil ---------------- */
  function $(sel, root) { return (root || host || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || host || document).querySelectorAll(sel)); }
  function esc(v) { return U.esc(v); }
  function num(v, fallback) { var n = Number(v); return isFinite(n) ? n : (fallback || 0); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, num(v, lo))); }
  function clock(ms) {
    var s = Math.max(0, Math.ceil(num(ms, 0) / 1000));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function prefs() { return S.getKataPrefs ? S.getKataPrefs() : {}; }
  function putPrefs(patch) { if (S.setKataPrefs) S.setKataPrefs(patch); }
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
    try { navigator.vibrate(ms || 20); } catch (e) { /* abaikan */ }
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
  function content() { return $('[data-ka-content]'); }
  function paint(html) {
    var box = content();
    if (!box) return;
    box.innerHTML = html;
    box.classList.toggle('ka--colorblind', !!prefs().colorBlind);
  }
  /** Perbarui huruf dan petunjuk saat mengetik tanpa menggambar ulang seluruh layar. */
  function refreshTyping() {
    var box = content();
    if (!box) return;
    var row = box.querySelectorAll('.ka-board .ka-row')[state.tebakan.length];
    if (row) {
      var letters = row.querySelectorAll('.ka-tile__letter');
      for (var c = 0; c < letters.length; c++) {
        var ch = state.input.charAt(c) || '';
        if (letters[c].textContent !== ch) letters[c].textContent = ch;
      }
    }
    var word = box.querySelector('.ka-entry__word');
    if (word) word.textContent = (state.input || '').toUpperCase();
    var hint = box.querySelector('.ka-entry__hint');
    if (hint) hint.textContent = state.input.length === state.panjang
      ? 'Tekan MASUK untuk meluncur' : 'Ketik ' + state.panjang + ' huruf';
  }
  /** Perbarui chip status tanpa menggambar ulang seluruh layar. */
  function setChip(btn, aktif) {
    if (!btn) return;
    btn.classList.toggle('is-active', !!aktif);
    btn.setAttribute('aria-pressed', String(!!aktif));
    btn.textContent = aktif ? 'Aktif' : 'Mati';
  }
  function registered() {
    return !!(GH.identity && typeof GH.identity.isRegistered === 'function' && GH.identity.isRegistered());
  }
  function seatName(seat) { return seat === 'host' ? 'Tuan rumah' : 'Tamu'; }
  function ownSeat() { return NET && typeof NET.seat === 'function' ? NET.seat() : null; }
  function myUid() {
    return GH.identity && typeof GH.identity.getUid === 'function' ? GH.identity.getUid() : null;
  }
  function isSelf(d) { return !!(d && d.from && d.from === myUid()); }
  function setGuard(on) {
    if (!R.setGuard || !R.clearGuard) return;
    if (on) R.setGuard({ active: true, title: 'Keluar dari Tebak Kata Angkasa?', body: 'Sesi yang sedang berjalan akan dihentikan.' });
    else R.clearGuard();
  }
  function fail(err) {
    UI.toast({ type: 'warning', title: 'Jaringan', msg: (err && err.message) || 'Permintaan gagal.', duration: 3200 });
  }

  /* ---------------- Siklus hidup ---------------- */
  function freshState() {
    return {
      layar: 'home', mode: null, panjang: clamp(prefs().panjang || 5, 4, 6),
      hard: !!prefs().hard, kata: '', maks: 6, tebakan: [], input: '',
      mulaiMs: 0, selesai: false, playing: false, skor: 0,
      keyOrder: null, review: null, harianKey: '', exp: null, net: null,
      shake: false, pesan: '', reveal: false, timerLabel: '', suggestion: null
    };
  }

  function goHome() {
    clearTimers();
    if (state && state.net && state.net.coopTick) state.net.coopTick = null;
    if (NET && typeof NET.close === 'function') NET.close();
    if (R.clearGuard) R.clearGuard();
    try { history.replaceState(null, '', '#/kata'); } catch (e) { /* abaikan */ }
    if (!state) state = freshState();
    renderHome();
  }

  function stopSession() {
    clearTimers();
    cleanups.forEach(function (fn) { try { fn(); } catch (e) { /* abaikan */ } });
    cleanups = [];
    if (NET && typeof NET.close === 'function') NET.close();
    if (R.clearGuard) R.clearGuard();
    state = null;
  }

  function gridHTML(rows, currentRow, opts) {
    opts = opts || {};
    var html = '<div class="ka-board' + (opts.small ? ' ka-board--small' : '') + '" role="grid">';
    var r, c;
    for (r = 0; r < state.maks; r++) {
      var row = rows[r];
      var revealed = !!row;
      var letters = revealed ? row.kata : (r === currentRow && !opts.hideLetters ? state.input : '');
      var st = revealed ? row.status.map(function (value) {
        return opts.hidePartial && value === 'K' ? '' : value;
      }) : null;
      html += '<div class="ka-row' + (opts.shake && r === rows.length ? ' is-shake' : '') + '" role="row">';
      for (c = 0; c < state.panjang; c++) {
        var cls = 'ka-tile';
        if (st) cls += ' is-' + st[c];
        var shown = opts.hideLetters ? '' : (letters.charAt(c) || '');
        var icon = st ? ICON[st[c]] : '';
        html += '<span class="' + cls + '" role="gridcell"' + (st ? ' style="animation-delay:' + (c * 85) + 'ms"' : '') +
          ' aria-label="' + (st ? esc(LABEL[st[c]]) : 'Kosong') + '">' +
          '<span class="ka-tile__letter">' + esc(shown) + '</span>' +
          (st ? '<span class="ka-tile__icon" aria-hidden="true">' + icon + '</span>' : '') +
          '</span>';
      }
      html += '</div>';
    }
    return html + '</div>';
  }

  function keyboardHTML() {
    var keys = {};
    var order = state.keyOrder || KEY_ROWS.join('');
    var i, j, ch, chState;
    keys = K.mergeKeyStates(state.tebakan);
    var sectorInfo = state.exp && state.exp.sectors[state.exp.indeks];
    var hidePartial = !!(sectorInfo && sectorInfo.modifier === 'Sinyal Lemah');
    var html = '<div class="ka-keyboard" role="group" aria-label="Keyboard virtual">';
    for (i = 0; i < 3; i++) {
      html += '<div class="ka-keyrow">';
      if (i === 2) html += '<button class="ka-key ka-key--action" type="button" data-ka="submit">MASUK</button>';
      var letters = KEY_ROWS[i].split('');
      if (state.keyOrder) {
        var offsets = [0, 10, 19];
        letters = order.slice(offsets[i], offsets[i] + KEY_ROWS[i].length).split('');
      }
      for (j = 0; j < letters.length; j++) {
        ch = letters[j];
        chState = keys[ch] || '';
        if (hidePartial && chState === 'K') chState = '';
        html += '<button class="ka-key' + (chState ? ' is-' + chState : '') + '" type="button" data-ka="key" data-v="' + esc(ch) + '" aria-label="Huruf ' + esc(ch.toUpperCase()) + '">' +
          esc(ch.toUpperCase()) + (chState ? '<span class="ka-key__icon" aria-hidden="true">' + ICON[chState] + '</span>' : '') + '</button>';
      }
      if (i === 2) html += '<button class="ka-key ka-key--action" type="button" data-ka="backspace">⌫</button>';
      html += '</div>';
    }
    return html + '</div>';
  }

  function progressHTML() {
    var filled = state.tebakan.length;
    var pct = Math.round((filled / state.maks) * 100);
    return '<div class="ka-progress" aria-label="Roket naik ' + pct + '%">' +
      '<span class="ka-progress__rocket" aria-hidden="true">🚀</span>' +
      '<span class="ka-progress__track"><span class="ka-progress__fill" style="width:' + pct + '%"></span></span>' +
      '<span class="ka-progress__label">' + filled + '/' + state.maks + ' peluncuran</span>' +
      '</div>';
  }

  function shell(inner, guestNotice) {
    return UI.gameHeader({
      glyph: '🚀',
      title: 'Tebak Kata Angkasa',
      subtitle: 'Game 07 · kata, roket, dan angkasa',
      backLabel: 'Hub',
      guestNotice: !!guestNotice
    }) + inner;
  }

  /* ---------------- Beranda ---------------- */
  function renderHome() {
    if (!state) state = freshState();
    state.layar = 'home';
    state.mode = null;
    state.playing = false;
    state.net = null;
    state.exp = null;
    state.kata = '';
    setGuard(false);
    var st = stats();
    var p = prefs();
    paint(shell(
      '<div class="ka-hero">' +
        '<span class="eyebrow">Tebak Kata Angkasa</span>' +
        '<h2>Satu kata, lima peluang, satu orbit yang tepat.</h2>' +
        '<p class="muted">Tebakan adalah peluncuran roket. Setiap huruf memberi petunjuk arah.</p>' +
      '</div>' +
      '<div class="ka-modes">' +
        '<button class="ka-mode ka-mode--daily" type="button" data-ka="harian"><span class="ka-mode__icon">☀</span><strong>Misi Harian</strong><small>Satu kata untuk semua, sekali sehari</small></button>' +
        '<button class="ka-mode ka-mode--free" type="button" data-ka="latihan"><span class="ka-mode__icon">◇</span><strong>Latihan Bebas</strong><small>Kata acak, tanpa batas</small></button>' +
        '<button class="ka-mode ka-mode--exp" type="button" data-ka="ekspedisi"><span class="ka-mode__icon">✧</span><strong>Ekspedisi</strong><small>5 sektor, modifier, dan Modul</small></button>' +
        '<button class="ka-mode ka-mode--duel" type="button" data-ka="sandi"><span class="ka-mode__icon">⚡</span><strong>Balapan Sandi</strong><small>Duel 3 ronde dengan kode room</small></button>' +
        '<button class="ka-mode ka-mode--coop" type="button" data-ka="coop"><span class="ka-mode__icon">♡</span><strong>Co-op Bergantian</strong><small>Satu papan, bergantian, 6 reaksi</small></button>' +
        '<button class="ka-mode ka-mode--stats" type="button" data-ka="stats"><span class="ka-mode__icon">▤</span><strong>Statistik &amp; Lencana</strong><small>' + esc(K.rankPilot(st.xp || 0)) + ' · ' + (st.wins || 0) + ' kemenangan</small></button>' +
      '</div>' +
      '<div class="ka-settings">' +
        '<div class="ka-setting"><span>Panjang kata</span><div class="segmented">' +
          [4, 5, 6].map(function (n) {
            return '<button class="segmented__btn' + (state.panjang === n ? ' is-active' : '') + '" type="button" data-ka="panjang" data-v="' + n + '" aria-pressed="' + (state.panjang === n) + '">' + n + ' huruf</button>';
          }).join('') + '</div></div>' +
        '<div class="ka-setting"><span>Mode Sulit</span><button class="chip' + (p.hard ? ' is-active' : '') + '" type="button" data-ka="hard" aria-pressed="' + !!p.hard + '">' + (p.hard ? 'Aktif' : 'Mati') + '</button></div>' +
        '<div class="ka-setting"><span>Ikon buta warna</span><button class="chip' + (p.colorBlind ? ' is-active' : '') + '" type="button" data-ka="colorblind" aria-pressed="' + !!p.colorBlind + '">' + (p.colorBlind ? 'Aktif' : 'Mati') + '</button></div>' +
        '<div class="ka-setting"><span>Keyboard Tetap</span><button class="chip' + (p.keyboardFixed ? ' is-active' : '') + '" type="button" data-ka="keyboard" aria-pressed="' + !!p.keyboardFixed + '">' + (p.keyboardFixed ? 'Aktif' : 'Mati') + '</button></div>' +
      '</div>' +
      '<p class="tiny muted ka-footnote">Latihan dan Ekspedisi bisa dimainkan tanpa profil. Duel online memerlukan profil terdaftar.</p>'
    , true));
  }

  /* ---------------- Mesin solo ---------------- */
  function startSolo(mode, opts) {
    opts = opts || {};
    clearTimers();
    state.mode = mode;
    state.layar = 'play';
    state.tebakan = [];
    state.input = '';
    state.selesai = false;
    state.playing = true;
    state.review = null;
    state.skor = 0;
    state.keyOrder = null;
    state.shake = false;
    state.panjang = clamp(state.panjang, 4, 6);
    state.maks = K.maxTries(state.panjang);
    state.mulaiMs = Date.now();
    state.timerLabel = '';

    if (mode === 'harian') {
      state.harianKey = K.wibDateKey(new Date());
      state.kata = K.pickDailyWord(state.harianKey, W, state.panjang) || K.pickWord({ length: state.panjang, seed: state.harianKey, words: W });
      state.maks = K.maxTries(state.panjang);
      state.timerLabel = 'Misi ' + state.harianKey;
    } else {
      state.harianKey = '';
      state.kata = K.pickWord({ length: state.panjang, seed: opts.seed || Date.now(), salt: 'latihan', words: W });
    }
    if (!state.kata) {
      UI.toast({ type: 'warning', title: 'Daftar kata kosong', msg: 'Tidak ada kata untuk panjang ini.' });
      renderHome();
      return;
    }
    state.hard = !!prefs().hard && !(opts.noHard);
    setGuard(true);
    renderPlay();
  }

  function renderPlay(extra) {
    var exp = state.exp;
    var modifier = exp ? exp.modifier : '';
    var info = MOD_INFO[modifier];
    var hardOff = modifier === 'Sinyal Lemah';
    var top = '<div class="ka-playhead">' +
      '<div><span class="eyebrow">' + esc(modeName()) + '</span><h2>' + (exp ? 'Sektor ' + exp.sektor + ' dari 5' : 'Orbitkan kata rahasia') + '</h2></div>' +
      '<div class="ka-playhead__badges">' +
        (exp ? '<span class="ka-pill ka-pill--integritas">Integritas ' + exp.integritas + '/3</span><span class="ka-pill ka-pill--energi">Energi ' + exp.energi + '/8</span>' : '') +
        (state.hard && !hardOff ? '<span class="ka-pill">Mode Sulit</span>' : '') +
      '</div></div>';

    var status = '<div class="ka-status">' + progressHTML() +
      (state.timerLabel ? '<span class="ka-timer" data-ka-timer>' + esc(state.timerLabel) + '</span>' : '') + '</div>';

    var modBar = '';
    if (exp && info) {
      modBar = '<div class="ka-modifier"><span class="ka-modifier__icon">' + info.icon + '</span><div><strong>' + esc(modifier) + '</strong><small>' + esc(info.desc) + '</small></div></div>';
      modBar += moduleBarHTML();
    }

    var board = gridHTML(state.tebakan, state.tebakan.length, {
      hideLetters: false, shake: state.shake, hidePartial: modifier === 'Sinyal Lemah'
    });
    var inputRow = '<div class="ka-entry">' +
      '<span class="ka-entry__word" aria-live="polite">' + esc((state.input || '').toUpperCase()) + '</span>' +
      '<span class="ka-entry__hint">' + (state.input.length === state.panjang ? 'Tekan MASUK untuk meluncur' : 'Ketik ' + state.panjang + ' huruf') + '</span>' +
      '</div>';

    paint(shell(top + status + modBar + board + inputRow + keyboardHTML() + (extra || '') +
      '<p class="tiny muted ka-legend">● Orbit Tepat · ○ Orbit Lain · × Kosong. Warna bukan satu-satunya penanda.</p>'));
    state.shake = false;
  }

  function modeName() {
    if (state.mode === 'harian') return 'Misi Harian';
    if (state.mode === 'ekspedisi') return 'Ekspedisi';
    if (state.mode === 'sandi') return 'Balapan Sandi';
    if (state.mode === 'coop') return 'Co-op Bergantian';
    return 'Latihan Bebas';
  }

  function moduleBarHTML() {
    var exp = state.exp;
    var html = '<div class="ka-modules">';
    Object.keys(MODULES).forEach(function (key) {
      var m = MODULES[key];
      var used = exp.modul[key] > 0;
      var affordable = exp.energi >= m.cost;
      html += '<button class="ka-module' + (used ? ' is-used' : '') + '" type="button" data-ka="modul" data-v="' + key + '"' + (used || !affordable ? ' disabled' : '') +
        ' title="' + esc(m.desc) + '"><span aria-hidden="true">' + m.icon + '</span><strong>' + esc(m.name) + '</strong><small>' + m.cost + ' Energi' + (used ? ' · terpakai' : '') + '</small></button>';
    });
    return html + '</div>';
  }

  function validateGuess(g) {
    if (g.length !== state.panjang) {
      UI.toast({ type: 'warning', title: 'Belum lengkap', msg: 'Tebakan harus ' + state.panjang + ' huruf.' });
      return false;
    }
    if (!K.isValidGuess(g, state.panjang, W)) {
      state.shake = true;
      renderPlay();
      sfx('wrong');
      UI.toast({
        type: 'warning', title: 'Kata tidak valid',
        msg: '“' + esc(g.toUpperCase()) + '” tidak ada dalam daftar tebakan. Percobaan tidak terpakai.',
        duration: 3600
      });
      return false;
    }
    if (state.hard && !K.hardModeValid(state.tebakan, g)) {
      state.shake = true;
      renderPlay();
      sfx('wrong');
      UI.toast({ type: 'warning', title: 'Mode Sulit', msg: 'Gunakan petunjuk yang sudah kamu temukan.' });
      return false;
    }
    return true;
  }

  function typeLetter(ch) {
    if (!state || !state.playing || state.selesai) return;
    ch = String(ch || '').toLowerCase();
    if (!/^[a-z]$/.test(ch) || state.input.length >= state.panjang) return;
    state.input += ch;
    sfx('tick');
    if (state.mode === 'coop' && state.net && NET) NET.send('ketik', { epoch: state.net.epoch, teks: state.input }).catch(function () {});
    refreshTyping();
  }

  function backspace() {
    if (!state || !state.playing || state.selesai || !state.input.length) return;
    state.input = state.input.slice(0, -1);
    sfx('tick');
    if (state.mode === 'coop' && state.net && NET) NET.send('ketik', { epoch: state.net.epoch, teks: state.input }).catch(function () {});
    refreshTyping();
  }

  function submitGuess() {
    if (!state || !state.playing || state.selesai) return;
    var g = state.input.toLowerCase();
    if (!validateGuess(g)) return;
    var status = K.gradeGuess(state.kata, g);
    var row = { kata: g, status: status };
    state.tebakan.push(row);
    state.input = '';
    state.shake = false;
    var won = status.every(function (s) { return s === 'H'; });
    var exhausted = state.tebakan.length >= state.maks;

    for (var i = 0; i < status.length; i++) {
      (function (delay, st) {
        later(delay, function () { sfx(st === 'A' ? 'click' : 'flip'); });
      })(i * 90, status[i]);
    }

    var sector = state.exp && state.exp.sectors[state.exp.indeks];
    if (sector && sector.modifier === 'Gravitasi Nol' && !prefs().keyboardFixed) {
      var letters = K.mulberry32(String(Date.now()) + 'gravitasi').shuffle(KEY_ROWS.join('').split(''));
      state.keyOrder = letters.join('');
    }

    if (state.mode === 'sandi') return submitSandiGuess(row, won, exhausted);
    if (state.mode === 'coop') return submitCoopGuess(row, won, exhausted);

    if (won || exhausted) {
      var sisaMs = 0;
      if (state.exp && sector && sector.modifier === 'Waktu Kritis') {
        sisaMs = Math.max(0, num(state.exp.deadline, Date.now()) - Date.now());
      }
      var mode = state.mode;
      later(400, function () {
        if (mode === 'ekspedisi') finishSector(won, sisaMs);
        else finishSolo(won);
      });
      state.playing = false;
      renderPlay();
    } else {
      renderPlay();
    }
  }

  function finishSolo(won) {
    state.playing = false;
    state.selesai = true;
    clearTimers();
    var tries = state.tebakan.length;
    var ms = Date.now() - state.mulaiMs;
    var skor = won ? Math.max(0, 100 + 20 * (state.maks - tries) - Math.floor(ms / 1000)) : 0;

    if (state.mode === 'ekspedisi') return; // Sektor diselesaikan finishSector().

    state.skor = skor;
    state.review = K.reviewCandidates(state.tebakan, W.jawaban[state.panjang]);
    recordSolo(won, tries, ms, skor);
    renderResult(won, skor, { tries: tries, ms: ms });
  }

  function recordSolo(won, tries, ms, skor) {
    var st = stats();
    var hist = Object.assign({}, st.hist || {});
    var bucket = String(state.panjang) + ':' + Math.min(tries, state.maks);
    hist[bucket] = (hist[bucket] || 0) + 1;
    var played = (st.played || 0) + 1;
    var wins = (st.wins || 0) + (won ? 1 : 0);
    var totalTries = (st.totalTries || 0) + tries;
    var totalMs = (st.totalMs || 0) + ms;
    var xp = (st.xp || 0) + (won ? 40 + 10 * (state.maks - tries) : 8);
    var dates = (st.dates || []).slice();
    var today = K.wibDateKey(new Date());
    if (dates.indexOf(today) < 0) dates.push(today);
    putStats({ hist: hist, played: played, wins: wins, totalTries: totalTries, totalMs: totalMs, xp: xp, dates: dates });

    if (won && tries <= 2) grantBadge('jitu');
    if (won && ms < 30000) grantBadge('kilat');
    if (won && tries === 1 && state.tebakan[0] && state.tebakan[0].status.every(function (s) { return s === 'H'; })) grantBadge('sempurna');
    if (K.rankPilot(xp) === 'Laksamana Angkasa') grantBadge('laksamana');
    var scoreEntry = {
      score: skor, percobaan: tries, panjang: state.panjang, menang: won,
      meta: { label: state.mode === 'harian' ? 'Misi harian' : 'Latihan bebas' }
    };
    S.addScore(state.mode === 'harian' ? 'kata:daily' : 'kata:solo', scoreEntry);
    S.recordActivity({
      game: 'kata', label: state.mode === 'harian' ? 'Misi Harian' : 'Latihan Bebas',
      value: (won ? 'Selesai · ' : 'Gagal · ') + tries + ' percobaan'
    });
    if (K.wibDateKey(new Date()) !== state.harianKey) return;
    if (state.mode !== 'harian') return;
    var dailyDates = (st.dailyDates || []).slice();
    // Misi hanya boleh dimainkan sekali per hari, menang atau kalah. Streak
    // tetap menghitung hari yang berhasil saja.
    if (won && dailyDates.indexOf(state.harianKey) < 0) {
      dailyDates.push(state.harianKey);
      putStats({ dailyDates: dailyDates });
      if (U.streakFromDates(dailyDates.map(function (d) {
        return new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(4, 6)) - 1, Number(d.slice(6, 8))));
      })) >= 7) grantBadge('streak7');
    }
    S.markDaily('kata-' + state.harianKey, skor);
  }

  function grantBadge(id) {
    var st = stats();
    var badges = (st.badges || []).slice();
    if (badges.indexOf(id) >= 0) return;
    var def = BADGES.filter(function (b) { return b.id === id; })[0];
    if (!def) return;
    badges.push(id);
    putStats({ badges: badges });
    UI.toast({ type: 'success', title: 'Lencana diraih', msg: def.name });
  }

  /* ---------------- Ekspedisi ---------------- */
  function startExpedition() {
    clearTimers();
    var seed = String(Date.now()) + '-' + Math.random();
    var sectors = K.makeExpedition(seed, W);
    if (!sectors.length || !sectors[0].kata) {
      UI.toast({ type: 'warning', title: 'Daftar kata kosong', msg: 'Ekspedisi tidak bisa dimulai.' });
      return;
    }
    state.mode = 'ekspedisi';
    state.layar = 'play';
    state.exp = {
      seed: seed, sectors: sectors, indeks: 0, integritas: 3, energi: 3,
      skor: 0, rantai: 0, modul: {}, modulSektor: {}, tanpaModul: 0, selesai: []
    };
    beginSector();
  }

  function beginSector() {
    var exp = state.exp;
    var sector = exp.sectors[exp.indeks];
    if (!sector || !sector.kata) return finishExpedition();
    exp.sektor = sector.sektor;
    exp.modifier = sector.modifier;
    state.kata = sector.kata;
    state.panjang = sector.panjang;
    state.maks = sector.maxTries + (sector.modifier === 'Sinyal Lemah' ? 1 : 0);
    state.tebakan = [];
    state.input = '';
    state.selesai = false;
    state.playing = true;
    state.mulaiMs = Date.now();
    state.keyOrder = null;
    exp.modul = { radar: 0, pemindai: 0, cadangan: 0 };
    exp.modulSektor = {};
    exp.revealed = {};
    exp.benarDitemukan = {};
    exp.tanpaModul += 1;
    state.hard = !!prefs().hard && sector.modifier !== 'Sinyal Lemah';
    state.timerLabel = sector.modifier === 'Waktu Kritis' ? clock(120000) : '';
    exp.deadline = sector.modifier === 'Waktu Kritis' ? Date.now() + 120000 : 0;
    setGuard(true);
    renderPlay();

    if (sector.modifier === 'Waktu Kritis') {
      var deadline = exp.deadline;
      var id = setInterval(function () {
        var left = Math.max(0, deadline - Date.now());
        $$('[data-ka-timer]').forEach(function (el) { el.textContent = clock(left); });
        if (left <= 0) {
          clearInterval(id);
          if (state.playing && state.mode === 'ekspedisi') finishSector(false, 0);
        }
      }, 250);
      timers.push(function () { clearInterval(id); });
    }
  }

  function useModule(key) {
    var exp = state.exp;
    if (!exp || state.selesai || !state.playing) return;
    var m = MODULES[key];
    if (!m || exp.modul[key] || exp.energi < m.cost) return;
    if (key === 'cadangan') {
      exp.modul[key] = 1;
      state.maks += 1;
      exp.energi -= m.cost;
      exp.tanpaModul = 0;
      sfx('buy');
      renderPlay();
      return;
    }
    var target = null;
    var i, ch;
    if (key === 'radar') {
      var alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('');
      for (i = 0; i < alphabet.length; i++) {
        if (state.kata.indexOf(alphabet[i]) < 0 && !exp.revealed[alphabet[i]]) { target = alphabet[i]; break; }
      }
      if (!target) return;
      exp.revealed[target] = 1;
    } else {
      for (i = 0; i < state.panjang; i++) {
        ch = state.kata.charAt(i);
        if (!state.tebakan.some(function (row) { return row.kata.charAt(i) === ch && row.status[i] === 'H'; }) && !exp.benarDitemukan[i]) {
          target = i; break;
        }
      }
      if (target === null) return;
      exp.benarDitemukan[target] = 1;
    }
    exp.modul[key] = 1;
    exp.energi -= m.cost;
    exp.tanpaModul = 0;
    sfx('hint');
    renderPlay();
    var pesan = key === 'radar'
      ? 'Huruf “' + esc(target.toUpperCase()) + '” pasti tidak ada.'
      : 'Posisi ' + (target + 1) + ' adalah huruf “' + esc(state.kata.charAt(target).toUpperCase()) + '”.';
    UI.toast({ type: 'info', title: m.name, msg: pesan, duration: 4200 });
  }

  function finishSector(won, sisaMs) {
    var exp = state.exp;
    var sector = exp.sectors[exp.indeks];
    var sisa = state.maks - state.tebakan.length;
    var nilai = 0;
    var bonus = 0;
    state.playing = false;
    state.selesai = true;
    clearTimers();

    if (won) {
      nilai = K.scoreSector({
        sisa: sisa, modul: Object.keys(exp.modul).filter(function (k) { return exp.modul[k]; }).length,
        waktuKritis: sector.modifier === 'Waktu Kritis', sisaMs: sisaMs || 0
      });
      bonus = K.chainBonus(exp.indeks + 1, exp.rantai + 1);
      nilai = Math.round(nilai * (1 + bonus));
      exp.skor += nilai;
      exp.rantai += 1;
      exp.energi = Math.min(8, exp.energi + Math.max(0, sisa));
      exp.selesai.push(true);
      sfx('win');
    } else {
      exp.integritas -= 1;
      exp.rantai = 0;
      exp.energi = Math.min(8, exp.energi + 1);
      exp.selesai.push(false);
      sfx('lose');
    }
    if (exp.tanpaModul >= 3 && won && !Object.keys(exp.modul).some(function (k) { return exp.modul[k]; })) grantBadge('tanpamodul');
    haptic(won ? 30 : 80);
    renderSectorResult(won, nilai, bonus, sisaMs);
  }

  function renderSectorResult(won, nilai, bonus, sisaMs) {
    var exp = state.exp;
    var last = exp.indeks >= exp.sectors.length - 1;
    var over = exp.integritas <= 0;
    paint(shell(
      '<div class="ka-result">' +
        '<span class="eyebrow">Sektor ' + (exp.indeks + 1) + ' dari 5</span>' +
        '<h2>' + (won ? 'Orbit tercapai' : 'Sektor gagal') + '</h2>' +
        '<p class="ka-answer">' + esc(state.kata.toUpperCase()) + '</p>' +
        '<p class="muted">' + (won
          ? 'Skor sektor ' + nilai + (bonus ? ' termasuk bonus rantai +' + Math.round(bonus * 100) + '%' : '') + '.'
          : 'Integritas tersisa ' + exp.integritas + '. Kamu mendapat 1 Energi hiburan.') + '</p>' +
        '<div class="ka-result__stats">' +
          '<span>Integritas <strong>' + exp.integritas + '/3</strong></span>' +
          '<span>Energi <strong>' + exp.energi + '/8</strong></span>' +
          '<span>Total skor <strong>' + exp.skor + '</strong></span>' +
        '</div>' +
        '<div class="ka-result__actions">' +
          (over || last
            ? '<button class="btn btn--primary" type="button" data-ka="finish-exp">Lihat hasil Ekspedisi</button>'
            : '<button class="btn btn--primary" type="button" data-ka="next-sector">Lanjut ke sektor berikutnya →</button>') +
          '<button class="btn btn--ghost" type="button" data-ka="home">Kembali</button>' +
        '</div>' +
      '</div>'
    ));
  }

  function finishExpedition() {
    var exp = state.exp;
    var successes = exp.selesai.filter(Boolean).length;
    var skor = exp.skor;
    state.skor = skor;
    state.review = K.reviewCandidates(state.tebakan, W.jawaban[state.panjang]);
    var st = stats();
    putStats({
      bestExpedition: Math.max(st.bestExpedition || 0, skor),
      xp: (st.xp || 0) + Math.round(skor / 10),
      played: (st.played || 0) + 1
    });
    S.addScore('kata:ekspedisi', {
      score: skor, percobaan: exp.selesai.filter(Boolean).length, panjang: 5, menang: successes === 5,
      meta: { label: 'Ekspedisi · ' + successes + '/5 sektor' }
    });
    S.recordActivity({ game: 'kata', label: 'Ekspedisi', value: skor + ' poin · ' + successes + '/5 sektor' });
    if (successes === 5) grantBadge('penjelajah');
    if (K.rankPilot(stats().xp || 0) === 'Laksamana Angkasa') grantBadge('laksamana');
    setGuard(false);
    paint(shell(
      '<div class="ka-result">' +
        '<span class="eyebrow">Ekspedisi selesai</span>' +
        '<h2>' + skor + ' poin</h2>' +
        '<p class="muted">' + successes + ' dari 5 sektor berhasil. Rekor terbaik: ' + (stats().bestExpedition || 0) + '.</p>' +
        '<div class="ka-tinjauan">' + reviewHTML(state.review) + '</div>' +
        '<div class="ka-result__actions">' +
          '<button class="btn btn--primary" type="button" data-ka="ekspedisi">Ekspedisi lagi</button>' +
          '<button class="btn btn--ghost" type="button" data-ka="home">Beranda game</button>' +
        '</div>' +
      '</div>'
    ));
  }

  /* ---------------- Hasil & tinjauan ---------------- */
  function reviewHTML(review) {
    if (!review || !review.langkah.length) return '<h3>Tinjauan Informasi</h3><p class="tiny muted">Belum ada tebakan untuk ditinjau.</p>';
    return '<h3>Tinjauan Informasi</h3>' +
      '<p class="tiny muted">Jumlah kata kandidat yang masih mungkin sebelum dan sesudah tiap tebakan.</p>' +
      '<ol class="ka-tinjauan__list">' + review.langkah.map(function (row) {
        return '<li><strong>' + esc(row.kata.toUpperCase()) + '</strong> · ' + row.sebelum + ' → ' + row.sesudah +
          ' kandidat <span class="ka-efisiensi ka-efisiensi--' + row.efisiensi.toLowerCase() + '">' + row.efisiensi + '</span></li>';
      }).join('') + '</ol>';
  }

  function shareText() {
    var rows = state.tebakan.map(function (row) {
      return row.status.map(function (s) { return s === 'H' ? '🟢' : s === 'K' ? '🟡' : '⬛'; }).join('');
    });
    var label = state.mode === 'harian' ? ' ' + state.harianKey : '';
    return 'Tebak Kata Angkasa' + label + ' ' + state.tebakan.length + '/' + state.maks + '\n' + rows.join('\n');
  }

  function renderResult(won, skor, info) {
    state.layar = 'result';
    setGuard(false);
    var st = stats();
    paint(shell(
      '<div class="ka-result">' +
        '<span class="eyebrow">' + esc(modeName()) + '</span>' +
        '<h2>' + (won ? 'Orbit tercapai!' : 'Bahan bakar habis') + '</h2>' +
        '<p class="ka-answer">' + esc(state.kata.toUpperCase()) + '</p>' +
        '<p class="muted">' + (won ? 'Selesai dalam ' + info.tries + ' percobaan · ' + Math.round(info.ms / 1000) + ' detik.' : 'Kata rahasianya di atas. Coba lagi?') + '</p>' +
        '<div class="ka-result__stats">' +
          '<span>Skor <strong>' + skor + '</strong></span>' +
          '<span>XP <strong>' + (st.xp || 0) + '</strong></span>' +
          '<span>Pangkat <strong>' + esc(K.rankPilot(st.xp || 0)) + '</strong></span>' +
        '</div>' +
        '<div class="ka-tinjauan">' + reviewHTML(state.review) + '</div>' +
        '<div class="ka-result__actions">' +
          '<button class="btn btn--primary" type="button" data-ka="share">Bagikan hasil</button>' +
          '<button class="btn btn--ghost" type="button" data-ka="again">Main lagi</button>' +
          '<button class="btn btn--ghost" type="button" data-ka="home">Beranda game</button>' +
        '</div>' +
      '</div>'
    ));
    if (won) sfx('win'); else sfx('lose');
  }

  /* ---------------- Statistik ---------------- */
  function renderStats() {
    state.layar = 'stats';
    var st = stats();
    var hist = st.hist || {};
    var keys = Object.keys(hist).sort();
    var max = 1;
    keys.forEach(function (k) { max = Math.max(max, hist[k]); });
    var bars = keys.length ? keys.map(function (k) {
      return '<div class="ka-hist__row"><span>' + esc(k) + '</span><span class="ka-hist__bar"><span style="width:' + Math.round(hist[k] / max * 100) + '%"></span></span><strong>' + hist[k] + '</strong></div>';
    }).join('') : '<p class="tiny muted">Belum ada data.</p>';
    var played = st.played || 0;
    var winRate = played ? Math.round((st.wins || 0) / played * 100) : 0;
    var avgTries = played ? ((st.totalTries || 0) / played).toFixed(1) : '—';
    var avgMs = (st.wins || 0) ? Math.round((st.totalMs || 0) / (st.wins || 0)) : 0;
    var streak = U.streakFromDates((st.dailyDates || []).map(function (d) {
      return new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(4, 6)) - 1, Number(d.slice(6, 8))));
    }));
    var badgeHTML = BADGES.map(function (b) {
      var owned = (st.badges || []).indexOf(b.id) >= 0;
      return '<div class="ka-badge' + (owned ? ' is-owned' : '') + '"><span aria-hidden="true">' + (owned ? '★' : '☆') + '</span><div><strong>' + esc(b.name) + '</strong><small>' + esc(b.desc) + '</small></div></div>';
    }).join('');
    paint(shell(
      '<div class="ka-stats">' +
        '<span class="eyebrow">Pangkat Pilot</span><h2>' + esc(K.rankPilot(st.xp || 0)) + '</h2>' +
        '<p class="muted">' + (st.xp || 0) + ' XP dari semua mode Tebak Kata.</p>' +
        '<div class="ka-statgrid">' +
          '<div><strong>' + played + '</strong><span>permainan</span></div>' +
          '<div><strong>' + winRate + '%</strong><span>persentase menang</span></div>' +
          '<div><strong>' + avgTries + '</strong><span>rata-rata percobaan</span></div>' +
          '<div><strong>' + (avgMs ? Math.round(avgMs / 1000) + ' dtk' : '—') + '</strong><span>rata-rata waktu</span></div>' +
          '<div><strong>' + streak + '</strong><span>streak harian</span></div>' +
          '<div><strong>' + (st.bestExpedition || 0) + '</strong><span>rekor Ekspedisi</span></div>' +
        '</div>' +
        '<h3>Histogram percobaan</h3><div class="ka-hist">' + bars + '</div>' +
        '<h3>Lencana (' + (st.badges || []).length + '/' + BADGES.length + ')</h3><div class="ka-badges">' + badgeHTML + '</div>' +
        '<div class="ka-result__actions"><button class="btn btn--primary" type="button" data-ka="home">Kembali</button></div>' +
      '</div>'
    ));
  }

  /* ---------------- Multiplayer: ruang tunggu ---------------- */
  function openMulti(mode) {
    if (!registered()) {
      UI.toast({ type: 'warning', title: 'Profil diperlukan', msg: 'Buat profil pemain dulu untuk duel online.' });
      if (GH.app && typeof GH.app.openCreateProfile === 'function') GH.app.openCreateProfile();
      return;
    }
    state.mode = mode;
    state.layar = 'lobby';
    state.net = null;
    paint(shell(
      '<div class="ka-lobby">' +
        '<span class="eyebrow">' + esc(modeName()) + '</span>' +
        '<h2>Mainkan berdua</h2>' +
        '<p class="muted">Dua perangkat, satu kode room. Kata tiap ronde dipilih tuan rumah dan dikirim lewat jaringan.</p>' +
        (mode === 'coop'
          ? '<div class="ka-setting"><span>Sandi Diam (tanpa Usul)</span><button class="chip" type="button" data-ka="diam" aria-pressed="' + !!prefs().diam + '">' + (prefs().diam ? 'Aktif' : 'Mati') + '</button></div>'
          : '') +
        '<div class="ka-lobby__actions">' +
          '<button class="btn btn--primary" type="button" data-ka="buat-room">Buat room</button>' +
          '<div class="ka-lobby__join"><label for="kaKode">Kode room</label><input id="kaKode" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" enterkeyhint="go" placeholder="AB12C"><button class="btn btn--ghost" type="button" data-ka="gabung-room">Gabung</button></div>' +
        '</div>' +
        '<p class="tiny muted">Progres duel online tersimpan sementara; kode room terdiri dari 5 karakter.</p>' +
      '</div>'
    , true));
  }

  function kataExtra(mode, epoch) {
    return {
      game: 'kata', phase: 'lobby', epoch: epoch, ronde: 0,
      secret: null, papan: {}, skor: { host: 0, guest: 0 }, selesai: {},
      giliran: null, deadlineMs: 0, usul: [], reaksi: [], hasil: null, diam: mode === 'coop' && !!prefs().diam
    };
  }

  function createRoom() {
    var epoch = Date.now();
    NET.createRoom({ mode: state.mode, extra: kataExtra(state.mode, epoch) }).then(function (res) {
      state.net = {
        code: res.code, seat: res.seat, epoch: epoch, attached: false,
        papanLawan: [], progress: 0, kataList: [], usulSaya: [], diam: state.mode === 'coop' && !!prefs().diam
      };
      attachNet();
      renderLobby(res.code);
    }).catch(fail);
  }

  function joinRoomInput() {
    var input = $('#kaKode');
    var code = input ? input.value.toUpperCase().trim() : '';
    if (!/^[A-Z0-9]{5}$/.test(code)) {
      UI.toast({ type: 'warning', title: 'Kode salah', msg: 'Kode room harus 5 karakter.' });
      return;
    }
    NET.joinRoom(code).then(function (res) {
      var doc = res.snapshot || {};
      state.net = {
        code: res.code, seat: res.seat, epoch: num(doc.epoch, Date.now()), attached: false,
        papanLawan: [], progress: 0, kataList: [], usulSaya: [], diam: !!doc.diam
      };
      attachNet();
      renderLobby(code);
      if (doc.phase === 'play') applyRemote(doc);
    }).catch(fail);
  }

  function renderLobby(code) {
    var doc = NET.snapshot ? NET.snapshot() : {};
    var hostReady = !!(doc.host && doc.host.ready);
    var guestReady = !!(doc.guest && doc.guest.ready);
    var hasGuest = !!doc.guest;
    paint(shell(
      '<div class="ka-lobby">' +
        '<span class="eyebrow">' + esc(modeName()) + '</span>' +
        '<h2>Kode room: <strong class="ka-code">' + esc(code) + '</strong></h2>' +
        '<p class="muted">Bagikan kode ini ke pasangan. Kamu menjadi ' + esc(seatName(state.net.seat)) + '.</p>' +
        '<div class="ka-lobby__seats">' +
          '<div><strong>Tuan rumah</strong><span>' + (hostReady ? 'Siap ✓' : 'Menunggu') + '</span></div>' +
          '<div><strong>Tamu</strong><span>' + (hasGuest ? (guestReady ? 'Siap ✓' : 'Menunggu') : 'Belum bergabung') + '</span></div>' +
        '</div>' +
        '<div class="ka-result__actions">' +
          '<button class="btn btn--primary" type="button" data-ka="siap"' + (hostReady && state.net.seat === 'host' || guestReady && state.net.seat === 'guest' ? ' disabled' : '') + '>Siap bermain</button>' +
          '<button class="btn btn--ghost" type="button" data-ka="home">Keluar room</button>' +
        '</div>' +
      '</div>'
    , true));
  }

  function attachNet() {
    if (!NET || !state.net || state.net.attached) return;
    state.net.attached = true;
    var self = state.net;
    track(NET.on('doc', function (doc) {
      if (!doc || !state || state.layar === 'home') return;
      if (typeof doc.diam === 'boolean') self.diam = doc.diam;
      if (state.layar === 'lobby') {
        renderLobby(self.code);
        if (doc.host && doc.host.ready && doc.guest && doc.guest.ready && self.seat === 'host' && !self.started) {
          self.started = true;
          if (state.mode === 'sandi') startSandiMatch();
          else startCoopMatch();
        }
        return;
      }
      applyRemote(doc);
    }));
    track(NET.on('siap', function () {
      if (state && state.layar === 'lobby' && NET.snapshot) renderLobby(self.code);
    }));
    track(NET.on('rematch', function (d) {
      if (!state || !d || !d.code || d.code === self.code) return;
      enterRematch(d.code, num(d.epoch, Date.now()), d.mode || state.mode, 'guest');
    }));
    track(NET.on('kata', function (d) {
      if (!state || d.epoch !== self.epoch) return;
      if (state.mode === 'coop') return onCoopKata(d);
      state.kata = String(d.kata || '').toLowerCase();
      self.ronde = num(d.ronde, 1);
      self.papanLawan = [];
      self.progress = 0;
      beginSandiRound();
    }));
    track(NET.on('tebakan', function (d) {
      if (!state || d.epoch !== self.epoch || !d.status) return;
      var arr = Array.isArray(d.status) ? d.status : String(d.status).split('');
      if (state.mode === 'coop') {
        if (!isSelf(d)) self.totalTries = (self.totalTries || 0) + 1;
        var kata = String(d.kata || '').toLowerCase();
        var duplicate = state.tebakan.some(function (row) {
          return row.kata === kata && row.status.join('') === arr.join('');
        });
        if (!duplicate) state.tebakan.push({ kata: kata, status: arr });
      } else {
        if (isSelf(d)) return;
        self.papanLawan.push({ status: arr });
      }
      self.progress = Math.max(self.progress, num(d.progress, 0));
      if (state.mode === 'coop' && d.beres && self.seat === 'host' && num(d.index, -1) === self.index && self.advancedIndex !== self.index) {
        self.advancedIndex = self.index;
        var nextIndex = self.index + 1;
        if (nextIndex >= 3) finishCoop(!!d.gagal);
        else sendCoopTurn(otherSeat(), nextIndex);
      }
      if (state.layar === 'play') renderPlay(opponentHTML());
    }));
    track(NET.on('selesai', function (d) {
      if (!state || d.epoch !== self.epoch) return;
      if (state.mode === 'coop') {
        if (d.final) showCoopFinal(num(d.totalTries, 0), !!d.gagal);
        return;
      }
      self.selesai = self.selesai || {};
      self.selesai[d.fromSeat || seatOf(d.from)] = d;
      // Pesan lawan tidak boleh membekukan papan kita: pemain tetap boleh
      // menyelesaikan rondenya sendiri sebelum hasil dihitung.
      if (state.net.seat === 'host' && state.mode === 'sandi' && bothDone()) resolveSandiRound();
    }));
    track(NET.on('lanjut', function (d) {
      if (!state || d.epoch !== self.epoch) return;
      self.kataList = d.kataList || self.kataList;
      showSandiResult(d);
    }));
    track(NET.on('giliran', function (d) {
      if (!state || d.epoch !== self.epoch || state.mode !== 'coop') return;
      onCoopTurn(d);
    }));
    track(NET.on('ketik', function (d) {
      if (!state || d.epoch !== self.epoch || state.mode !== 'coop' || isSelf(d)) return;
      if (state.layar === 'play') {
        var el = $('[data-ka-opponent-typed]');
        if (el) el.textContent = String(d.teks || '').toUpperCase();
      }
    }));
    track(NET.on('usul', function (d) {
      if (!state || d.epoch !== self.epoch || state.mode !== 'coop') return;
      if (isSelf(d) || d.giliran !== self.seat || self.diam) return;
      if ((self.usul || []).length >= 2) return;
      self.usul = (self.usul || []).concat([d]);
      if (state.layar === 'play') renderPlay(opponentHTML());
    }));
    track(NET.on('terima', function (d) {
      if (!state || d.epoch !== self.epoch || state.mode !== 'coop') return;
      if (isSelf(d) && d.giliran === self.seat && state.input.length < state.panjang) {
        state.input = String(d.kata || '').toLowerCase();
      }
      self.usul = (self.usul || []).filter(function (u) { return u.id !== d.id; });
      if (state.layar === 'play' && state.mode === 'coop') renderPlay(opponentHTML());
    }));
    track(NET.on('abaikan', function (d) {
      if (!state || d.epoch !== self.epoch || state.mode !== 'coop') return;
      self.usul = (self.usul || []).filter(function (u) { return u.id !== d.id; });
      if (state.layar === 'play') renderPlay(opponentHTML());
    }));
    track(NET.on('reaksi', function (d) {
      if (!state || d.epoch !== self.epoch || isSelf(d)) return;
      showReaction(d.emoji);
    }));
    track(NET.on('jeda', function () {
      if (state && state.layar === 'play') {
        state.playing = false;
        clearTimers();
        renderPlay('<div class="ka-wait">Pasangan terputus. Permainan dijeda.</div>');
      }
    }));
    track(NET.on('lanjut_jeda', function () {
      if (state && state.layar === 'play' && !state.playing) {
        state.playing = true;
        renderPlay(opponentHTML());
      }
    }));
    track(NET.onLeave(function () {
      if (!state || !state.net || state.layar !== 'play') return;
      state.playing = false;
      clearTimers();
      renderPlay('<div class="ka-wait">Pasangan keluar dari room. Duel dihentikan.</div>');
    }));
  }

  function seatOf(uid) {
    var snap = NET && NET.snapshot ? NET.snapshot() : null;
    if (!snap || !uid) return null;
    if (snap.host && snap.host.uid === uid) return 'host';
    if (snap.guest && snap.guest.uid === uid) return 'guest';
    return null;
  }
  function otherSeat() { return state.net && state.net.seat === 'host' ? 'guest' : 'host'; }
  function bothDone() {
    if (!state || !state.net) return false;
    var s = state.net.selesai || {};
    return !!(s.host && s.guest);
  }

  function ready() {
    if (!state || !state.net) return;
    var patch = {};
    patch[state.net.seat + '.ready'] = true;
    patch.phase = 'ready';
    NET.patch(patch).catch(fail);
  }

  /* ---------------- Balapan Sandi ---------------- */
  function startSandiMatch() {
    var words = [];
    var used = [];
    // Kata duel tidak boleh ditebak dari tanggal: benih acak dibuat host lalu
    // kata dikirim ke pasangan lewat jaringan.
    var seed = 'sandi-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
    for (var i = 0; i < 3; i++) {
      var kata = K.pickWord({ length: 5, seed: seed + '-' + i, salt: 'sandi', words: W, avoid: used });
      if (kata) { words.push(kata); used.push(kata); }
    }
    if (!words.length) return;
    state.net.kataList = words;
    NET.send('kata', { epoch: state.net.epoch, ronde: 1, kata: words[0], kataList: words }).catch(fail);
    NET.patch({ phase: 'play' }).catch(function () {});
  }

  function beginSandiRound() {
    var self = state.net;
    state.mode = 'sandi';
    state.layar = 'play';
    state.playing = true;
    state.selesai = false;
    state.panjang = state.kata.length || 5;
    state.maks = K.maxTries(state.panjang);
    state.tebakan = [];
    state.input = '';
    state.keyOrder = null;
    state.mulaiMs = Date.now();
    self.selesai = {};
    self.papanLawan = [];
    self.progress = 0;
    state.timerLabel = clock(240000);
    setGuard(true);
    renderPlay(opponentHTML());

    var deadline = Date.now() + 240000;
    var id = setInterval(function () {
      var left = Math.max(0, deadline - Date.now());
      $$('[data-ka-timer]').forEach(function (el) { el.textContent = clock(left); });
      if (left <= 0) {
        clearInterval(id);
        if (state && state.playing) submitSandiDone(false, 240);
      }
    }, 500);
    timers.push(function () { clearInterval(id); });
  }

  function submitSandiGuess(row, won, exhausted) {
    state.playing = !(won || exhausted);
    NET.send('tebakan', {
      epoch: state.net.epoch, ronde: state.net.ronde, status: row.status,
      progress: row.status.filter(function (s) { return s === 'H'; }).length,
      selesai: won || exhausted
    }).catch(fail);
    renderPlay(opponentHTML());
    if (won || exhausted) later(350, function () { submitSandiDone(won, (Date.now() - state.mulaiMs) / 1000); });
  }

  function submitSandiDone(won, detik) {
    if (!state || state.selesai) return;
    state.playing = false;
    state.selesai = true;
    clearTimers();
    var sisa = Math.max(0, state.maks - state.tebakan.length);
    var skor = won ? K.scoreRound(sisa, detik) : 0;
    NET.send('selesai', {
      epoch: state.net.epoch, ronde: state.net.ronde, fromSeat: state.net.seat,
      skor: skor, detik: detik, menang: won
    }).catch(fail);
    renderPlay('<div class="ka-wait">Menunggu ' + esc(seatName(otherSeat())) + ' menyelesaikan ronde…</div>');
  }

  function resolveSandiRound() {
    var self = state.net;
    var ronde = num(self.ronde, 1);
    var a = self.selesai.host;
    var b = self.selesai.guest;
    var doc = NET.snapshot() || {};
    var skor = Object.assign({ host: 0, guest: 0 }, doc.skor || {});
    skor.host += num(a && a.skor, 0);
    skor.guest += num(b && b.skor, 0);
    var final = ronde >= 3;
    var payload = {
      epoch: self.epoch, ronde: ronde, final: final, skor: skor,
      kata: final ? state.kata : null, kataList: self.kataList,
      hasil: {
        host: { skor: num(a && a.skor, 0), detik: num(a && a.detik, 0) },
        guest: { skor: num(b && b.skor, 0), detik: num(b && b.detik, 0) }
      }
    };
    NET.patch({ skor: skor, phase: final ? 'finished' : 'lobby' }).catch(function () {});
    NET.send('lanjut', payload).catch(fail);
    showSandiResult(payload);
    if (final) {
      var win = skor[state.net.seat] > skor[otherSeat()];
      var lawan = doc[otherSeat()] || {};
      if (win) {
        S.addDuelWin('kata', lawan.name || 'Pemain', lawan.avatar || '🦊');
        var st = stats();
        putStats({ sandiWins: (st.sandiWins || 0) + 1, xp: (st.xp || 0) + 60 });
        if ((stats().sandiWins || 0) >= 3) grantBadge('komandan');
        if (K.rankPilot(stats().xp || 0) === 'Laksamana Angkasa') grantBadge('laksamana');
      }
      S.recordActivity({ game: 'kata', label: 'Balapan Sandi', value: skor.host + '–' + skor.guest });
    }
  }

  function showSandiResult(d) {
    if (!state || !state.net) return;
    state.playing = false;
    state.selesai = true;
    clearTimers();
    var self = state.net;
    var final = !!d.final;
    var skor = d.skor || { host: 0, guest: 0 };
    var hasil = d.hasil || {};
    var menang = skor.host === skor.guest ? null : (skor[state.net.seat] > skor[otherSeat()] ? 'Kamu menang!' : 'Kamu kalah');
    state.layar = 'result';
    state.kata = final ? String(d.kata || state.kata) : state.kata;
    paint(shell(
      '<div class="ka-result">' +
        '<span class="eyebrow">' + (final ? 'Hasil akhir' : 'Ronde ' + d.ronde) + '</span>' +
        '<h2>' + (final ? (menang || 'Seri') : 'Ronde selesai') + '</h2>' +
        (final ? '<p class="ka-answer">' + esc(state.kata.toUpperCase()) + '</p>' : '<p class="muted">Kata rahasia dibuka setelah ronde terakhir.</p>') +
        '<div class="ka-result__stats">' +
          '<span>Tuan rumah <strong>' + skor.host + '</strong><small>' + Math.round(num(hasil.host && hasil.host.skor, 0)) + ' ronde ini</small></span>' +
          '<span>Tamu <strong>' + skor.guest + '</strong><small>' + Math.round(num(hasil.guest && hasil.guest.skor, 0)) + ' ronde ini</small></span>' +
        '</div>' +
        '<div class="ka-result__actions">' +
          (final
            ? '<button class="btn btn--primary" type="button" data-ka="rematch">Rematch</button>'
            : (state.net.seat === 'host'
                ? '<button class="btn btn--primary" type="button" data-ka="lanjut-ronde">Lanjut ronde ' + (num(d.ronde, 1) + 1) + '</button>'
                : '<button class="btn btn--ghost" type="button" disabled>Menunggu tuan rumah…</button>')) +
          '<button class="btn btn--ghost" type="button" data-ka="home">Keluar</button>' +
        '</div>' +
      '</div>'
    ));
    sfx(final ? (menang === 'Kamu menang!' ? 'win' : 'lose') : 'correct');
  }

  function opponentHTML() {
    if (!state.net) return '';
    var self = state.net;
    var rows = self.papanLawan || [];
    var html = '<div class="ka-opponent"><div class="ka-opponent__head"><strong>Papan ' + esc(seatName(otherSeat())) + '</strong>' +
      '<span>Orbit Tepat terbanyak: ' + self.progress + '</span></div>';
    html += '<div class="ka-board ka-board--small">';
    for (var r = 0; r < state.maks; r++) {
      var row = rows[r];
      html += '<div class="ka-row">';
      for (var c = 0; c < state.panjang; c++) {
        var st = row && row.status ? row.status[c] : '';
        html += '<span class="ka-tile' + (st ? ' is-' + st : '') + '" aria-label="' + (st ? esc(LABEL[st]) : 'Kosong') + '">' +
          (st ? '<span class="ka-tile__icon" aria-hidden="true">' + ICON[st] + '</span>' : '') + '</span>';
      }
      html += '</div>';
    }
    html += '</div>';
    if (state.mode === 'coop') {
      html += '<div class="ka-opponent__typed">Sedang mengetik: <strong data-ka-opponent-typed></strong></div>';
      html += '<div class="ka-reactions">' + EMOJI.map(function (e) {
        return '<button class="ka-react" type="button" data-ka="reaksi" data-v="' + e + '">' + e + '</button>';
      }).join('') + '</div>';
      if (state.net.seat !== self.giliran && !self.diam) {
        html += '<div class="ka-suggest"><label for="kaUsul">Usul kata (maksimal 2)</label><input id="kaUsul" maxlength="' + state.panjang + '" autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="text" enterkeyhint="done">' +
          '<button class="btn btn--ghost btn--sm" type="button" data-ka="usul">Kirim usul</button></div>';
      }
      if (self.usul && self.usul.length && self.giliran === state.net.seat) {
        html += '<div class="ka-suggest__list">' + self.usul.map(function (u) {
          return '<div class="ka-suggest__item"><span>' + esc(String(u.kata || '').toUpperCase()) + '</span>' +
            '<button class="text-btn" type="button" data-ka="terima" data-v="' + esc(u.id) + '">Terima</button>' +
            '<button class="text-btn" type="button" data-ka="abaikan" data-v="' + esc(u.id) + '">Abaikan</button></div>';
        }).join('') + '</div>';
      }
    }
    return html + '</div>';
  }

  function showReaction(emoji) {
    var box = document.createElement('div');
    box.className = 'ka-float-emoji';
    box.textContent = emoji;
    box.setAttribute('aria-hidden', 'true');
    document.body.appendChild(box);
    track(function () { if (box.parentNode) box.parentNode.removeChild(box); });
    later(1200, function () { if (box.parentNode) box.parentNode.removeChild(box); });
  }

  /* ---------------- Co-op Bergantian ---------------- */
  function startCoopMatch() {
    var words = [];
    var used = [];
    // Sama seperti Sandi: benih tidak memakai tanggal atau epoch room.
    var seed = 'coop-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
    for (var i = 0; i < 3; i++) {
      var kata = K.pickWord({ length: 5, seed: seed + '-' + i, salt: 'coop', words: W, avoid: used });
      if (kata) { words.push(kata); used.push(kata); }
    }
    if (!words.length) return;
    state.net.kataList = words;
    state.net.totalTries = 0;
    state.net.index = 0;
    state.net.usul = [];
    NET.patch({ phase: 'play', kataList: words, epoch: state.net.epoch }).catch(function () {});
    sendCoopTurn('host', 0);
  }

  function sendCoopTurn(seat, index) {
    var self = state.net;
    var kata = self.kataList[index];
    if (!kata) return finishCoop();
    self.giliran = seat;
    self.index = index;
    self.usul = [];
    var deadline = Date.now() + 45000;
    self.deadlineMs = deadline;
    NET.send('giliran', {
      epoch: self.epoch, giliran: seat, index: index, kata: kata,
      deadlineMs: deadline, selesaiKata: index + 1, totalKata: 3
    }).catch(fail);
    NET.patch({ phase: 'play', giliran: seat, deadlineMs: deadline }).catch(function () {});
    applyCoopTurn({ epoch: self.epoch, giliran: seat, index: index, kata: kata, deadlineMs: deadline });
  }

  function onCoopKata(d) {
    var self = state.net;
    self.kataList = d.kataList || self.kataList;
    self.diam = !!d.diam;
  }

  function onCoopTurn(d) {
    applyCoopTurn(d);
  }

  function applyCoopTurn(d) {
    var self = state.net;
    var isMyTurn = d.giliran === self.seat;
    var sameWord = self.index === num(d.index, 0) && state.kata === String(d.kata || '').toLowerCase();
    if (self.coopTick) { self.coopTick(); self.coopTick = null; }
    self.giliran = d.giliran;
    self.index = num(d.index, 0);
    state.layar = 'play';
    state.kata = String(d.kata || '').toLowerCase();
    state.panjang = state.kata.length || 5;
    state.maks = 7;
    if (!sameWord) {
      state.tebakan = [];
      state.input = '';
      state.selesai = false;
      self.papanLawan = [];
    }
    state.playing = isMyTurn;
    state.mulaiMs = Date.now();
    state.keyOrder = null;
    state.timerLabel = (isMyTurn ? 'Giliranmu · ' : 'Giliran pasangan · ') + clock(45000);
    renderPlay(opponentHTML());

    var deadline = num(d.deadlineMs, Date.now() + 45000);
    var id = setInterval(function () {
      var left = Math.max(0, deadline - Date.now());
      $$('[data-ka-timer]').forEach(function (el) {
        el.textContent = (isMyTurn ? 'Giliranmu · ' : 'Giliran pasangan · ') + clock(left);
      });
      if (left <= 0) {
        clearInterval(id);
        if (self.coopTick === cancel) self.coopTick = null;
        if (self.seat === 'host') sendCoopTurn(otherSeat(), self.index);
      }
    }, 500);
    function cancel() { clearInterval(id); }
    self.coopTick = cancel;
    timers.push(cancel);
  }

  function submitCoopGuess(row, won, exhausted) {
    var self = state.net;
    self.totalTries = (self.totalTries || 0) + 1;
    state.playing = false;
    var beres = won || exhausted;
    NET.send('tebakan', {
      epoch: self.epoch, index: self.index, kata: row.kata, status: row.status,
      progress: row.status.filter(function (s) { return s === 'H'; }).length,
      selesai: won, beres: beres, gagal: exhausted && !won
    }).catch(fail);
    if (self.seat === 'host') {
      if (beres && self.advancedIndex !== self.index) {
        self.advancedIndex = self.index;
        var nextIndex = self.index + 1;
        if (nextIndex >= 3) return finishCoop(exhausted && !won);
        return sendCoopTurn(otherSeat(), nextIndex);
      }
      if (!beres) return sendCoopTurn(otherSeat(), self.index);
    }
    renderPlay('<div class="ka-wait">Menunggu tuan rumah menyiapkan giliran berikutnya…</div>');
  }

  function finishCoop(gagal) {
    var self = state.net;
    var total = self.totalTries || 0;
    NET.send('selesai', { epoch: self.epoch, final: true, totalTries: total, gagal: !!gagal }).catch(function () {});
    NET.patch({ phase: 'finished' }).catch(function () {});
    showCoopFinal(total, !!gagal);
  }

  function showCoopFinal(total, gagal) {
    if (!state || !state.net || state.net.finalShown) return;
    state.net.finalShown = true;
    var bintang = K.rankStars(num(total, 0), 3);
    var st = stats();
    putStats({
      coopWords: (st.coopWords || 0) + (gagal ? 2 : 3),
      xp: (st.xp || 0) + bintang * 25,
      played: (st.played || 0) + 1
    });
    if ((stats().coopWords || 0) >= 5) grantBadge('duet');
    if (K.rankPilot(stats().xp || 0) === 'Laksamana Angkasa') grantBadge('laksamana');
    S.recordActivity({ game: 'kata', label: 'Co-op Bergantian', value: bintang + ' bintang · ' + num(total, 0) + ' percobaan' });
    state.playing = false;
    state.selesai = true;
    state.layar = 'result';
    clearTimers();
    if (state.net.coopTick) { state.net.coopTick(); state.net.coopTick = null; }
    paint(shell(
      '<div class="ka-result">' +
        '<span class="eyebrow">Co-op Bergantian</span>' +
        '<h2>' + '★'.repeat(bintang) + '☆'.repeat(3 - bintang) + '</h2>' +
        '<p class="muted">Total ' + num(total, 0) + ' percobaan untuk 3 kata.' + (gagal ? ' Ada kata yang tidak selesai.' : '') + '</p>' +
        '<div class="ka-tinjauan">' + reviewHTML(K.reviewCandidates([], W.jawaban[state.panjang])) + '</div>' +
        '<div class="ka-result__actions">' +
          '<button class="btn btn--primary" type="button" data-ka="rematch">Main lagi</button>' +
          '<button class="btn btn--ghost" type="button" data-ka="home">Keluar</button>' +
        '</div>' +
      '</div>'
    ));
    sfx(bintang >= 2 ? 'win' : 'lose');
  }

  function rematch() {
    if (!state || !state.net || !NET || !NET.createRoom) return;
    var mode = state.mode;
    var oldCode = state.net.code;
    var epoch = Date.now();
    if (NET.close) NET.close();
    NET.createRoom({ mode: mode, extra: kataExtra(mode, epoch) }).then(function (res) {
      if (NET.sendTo) {
        NET.sendTo(oldCode, 'rematch', { code: res.code, epoch: epoch, mode: mode }).catch(function () {});
      }
      enterRematch(res.code, epoch, mode, 'host');
    }).catch(fail);
  }

  function enterRematch(code, epoch, mode, seat) {
    var mainMode = mode || state.mode;
    if (NET.close) NET.close();
    state.mode = mainMode;
    state.layar = 'lobby';
    state.playing = false;
    state.selesai = false;
    state.kata = '';
    state.tebakan = [];
    state.net = {
      code: code, seat: seat, epoch: epoch, attached: false,
      papanLawan: [], progress: 0, kataList: [], usulSaya: [], diam: mainMode === 'coop' && !!prefs().diam
    };
    setGuard(false);
    NET.joinRoom(code).then(function (res) {
      state.net.seat = res.seat;
      if (window.history && history.replaceState) history.replaceState(null, '', '#/kata?code=' + code);
      attachNet();
      renderLobby(code);
    }).catch(fail);
  }

  /* ---------------- Event ---------------- */
  function onClick(e) {
    var back = e.target.closest ? e.target.closest('[data-game-back]') : null;
    if (back && host.contains(back)) { e.preventDefault(); R.go('hub'); return; }
    var sound = e.target.closest ? e.target.closest('[data-sound-toggle]') : null;
    if (sound && host.contains(sound)) { e.preventDefault(); if (UI.toggleSound) UI.toggleSound(); return; }
    var btn = e.target.closest ? e.target.closest('[data-ka]') : null;
    if (!btn || btn.disabled) return;
    var action = btn.dataset.ka;
    var value = btn.dataset.v;
    if (action === 'home') return goHome();
    if (action === 'panjang') {
      var n = Number(value);
      putPrefs({ panjang: n });
      state.panjang = n;
      Array.prototype.forEach.call(document.querySelectorAll('[data-ka="panjang"]'), function (el) {
        var on = Number(el.dataset.v) === n;
        el.classList.toggle('is-active', on);
        el.setAttribute('aria-pressed', String(on));
      });
      return;
    }
    if (action === 'hard') { var hard = !prefs().hard; putPrefs({ hard: hard }); return setChip(btn, hard); }
    if (action === 'colorblind') {
      var cb = !prefs().colorBlind;
      putPrefs({ colorBlind: cb });
      setChip(btn, cb);
      var box = content();
      if (box) box.classList.toggle('ka--colorblind', cb);
      return;
    }
    if (action === 'keyboard') { var kb = !prefs().keyboardFixed; putPrefs({ keyboardFixed: kb }); return setChip(btn, kb); }
    if (action === 'diam') { var diam = !prefs().diam; putPrefs({ diam: diam }); return setChip(btn, diam); }
    if (action === 'latihan') return startSolo('latihan');
    if (action === 'harian') {
      var key = K.wibDateKey(new Date());
      if (S.getDaily && S.getDaily('kata-' + key)) {
        UI.toast({ type: 'info', title: 'Misi harian sudah dimainkan', msg: 'Kamu bisa melihat hasilnya besok.' });
        return;
      }
      return startSolo('harian');
    }
    if (action === 'ekspedisi') return startExpedition();
    if (action === 'sandi' || action === 'coop') return openMulti(action);
    if (action === 'stats') return renderStats();
    if (action === 'key') return typeLetter(value);
    if (action === 'backspace') return backspace();
    if (action === 'submit') return submitGuess();
    if (action === 'modul') return useModule(value);
    if (action === 'next-sector') {
      state.exp.indeks += 1;
      state.exp.tanpaModul = 0;
      return beginSector();
    }
    if (action === 'finish-exp') return finishExpedition();
    if (action === 'share') {
      var text = shareText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          UI.toast({ type: 'success', title: 'Hasil disalin', msg: 'Grid emoji siap dibagikan tanpa membocorkan kata.' });
        }, function () { UI.modal({ title: 'Bagikan hasil', body: '<pre>' + esc(text) + '</pre>', actions: [{ label: 'Tutup', value: null, variant: 'primary' }] }); });
      } else {
        UI.modal({ title: 'Bagikan hasil', body: '<pre>' + esc(text) + '</pre>', actions: [{ label: 'Tutup', value: null, variant: 'primary' }] });
      }
      return;
    }
    if (action === 'again') return startSolo(state.mode === 'harian' ? 'latihan' : state.mode);
    if (action === 'buat-room') return createRoom();
    if (action === 'gabung-room') return joinRoomInput();
    if (action === 'siap') return ready();
    if (action === 'lanjut-ronde') {
      var nextRonde = num(state.net.ronde, 1) + 1;
      var kata = (state.net.kataList || [])[nextRonde - 1];
      if (!kata) return;
      state.net.ronde = nextRonde;
      NET.patch({ phase: 'play', ronde: nextRonde }).catch(function () {});
      return NET.send('kata', {
        epoch: state.net.epoch, ronde: nextRonde, kata: kata, kataList: state.net.kataList
      }).catch(fail);
    }
    if (action === 'rematch') return rematch();
    if (action === 'reaksi') {
      NET.send('reaksi', { epoch: state.net.epoch, emoji: value }).catch(function () {});
      return showReaction(value);
    }
    if (action === 'usul') {
      var inputUsul = $('#kaUsul');
      var usul = inputUsul ? String(inputUsul.value || '').toLowerCase().trim() : '';
      if (!K.isValidGuess(usul, state.panjang, W)) {
        UI.toast({ type: 'warning', title: 'Usul tidak valid', msg: 'Kata harus ada di daftar tebakan.' });
        return;
      }
      // Batas dua usul berlaku juga untuk pengirim, bukan hanya penerima.
      state.net.usulSaya = state.net.usulSaya || [];
      if (state.net.usulSaya.length >= 2) {
        UI.toast({ type: 'info', title: 'Usul habis', msg: 'Kamu hanya bisa mengusulkan dua kata.' });
        return;
      }
      var idUsul = U.uid('usul');
      state.net.usulSaya.push(idUsul);
      NET.send('usul', { epoch: state.net.epoch, id: idUsul, kata: usul, giliran: state.net.giliran }).catch(fail);
      if (inputUsul) inputUsul.value = '';
      return;
    }
    if (action === 'terima' || action === 'abaikan') {
      var item = (state.net.usul || []).filter(function (u) { return u.id === value; })[0];
      NET.send(action, {
        epoch: state.net.epoch, id: value, kata: item && item.kata, giliran: state.net.seat
      }).catch(fail);
      state.net.usul = (state.net.usul || []).filter(function (u) { return u.id !== value; });
      return renderPlay(opponentHTML());
    }
  }

  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter' && e.target && e.target.id === 'kaKode') {
      e.preventDefault();
      return joinRoomInput();
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'kaUsul') {
      e.preventDefault();
      var kirimUsul = $('[data-ka="usul"]');
      if (kirimUsul) kirimUsul.click();
      return;
    }
    if (!state || !state.playing || state.layar !== 'play') return;
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'Backspace') { e.preventDefault(); return backspace(); }
    if (e.key === 'Enter') { e.preventDefault(); return submitGuess(); }
    if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); return typeLetter(e.key); }
  }

  function applyRemote(doc) {
    if (!state || !state.net || state.selesai) return;
    if (doc.phase === 'play' && state.layar !== 'play' && state.kata) {
      state.layar = 'play';
      state.playing = true;
      renderPlay(opponentHTML());
    }
  }

  /* ---------------- Daftar route ---------------- */
  API.init = function () {
    R.register('kata', {
      title: 'Tebak Kata Angkasa',
      render: function (target, params) {
        stopSession();
        host = target;
        host.className = 'view view--game view--kata';
        host.innerHTML = '<div class="game-shell ka-shell"><div class="game-wrap">' +
          '<div class="ka-content" data-ka-content></div></div></div>';
        host.addEventListener('click', onClick);
        track(function () { host.removeEventListener('click', onClick); });
        document.addEventListener('keydown', onKey);
        track(function () { document.removeEventListener('keydown', onKey); });
        state = freshState();
        renderHome();
        if (params && params.code) {
          if (!registered()) UI.toast({ type: 'warning', title: 'Profil diperlukan', msg: 'Gabung room butuh profil terdaftar.' });
          else {
            openMulti('sandi');
            var input = $('#kaKode');
            if (input) input.value = String(params.code).toUpperCase();
          }
        }
      },
      cleanup: stopSession
    });
  };

  API.runTests = function () { return K.runTests(); };
})();
