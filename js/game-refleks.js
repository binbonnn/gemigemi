/* =========================================================
   Game Hub · Duel Refleks (Game 6)
   ---------------------------------------------------------
   Empat tantangan reaksi, Uji Reaksi, Maraton 60 detik,
   Harian, Statistik, Kalibrasi, dan duel online memakai
   GH.net. Pengukuran memakai requestAnimationFrame + pointerdown
   (DOMHighResTimeStamp); tidak ada setTimeout/Date.now di jalur
   pengukuran.
   ========================================================= */
(function () {
  'use strict';

  var GH = window.GH = window.GH || {};
  var U = GH.util;
  var S = GH.store;
  var R = GH.router;
  var UI = GH.ui;
  var A = GH.audio;
  var K = GH.refleksCore;
  if (!U || !S || !R || !UI || !K) return;

  var API = GH.refleks = {};
  var TYPES = ['T1', 'T2', 'T3', 'T4'];
  var TYPE_NAMES = { T1: 'Sinyal', T2: 'Target', T3: 'Go/No-Go', T4: 'Pilih Tepat' };
  var CARD_INFO = {
    shield: { icon: '◈', name: 'Perisai', desc: 'False start dimaafkan, +200 ms' },
    fog: { icon: '◌', name: 'Kabut', desc: 'Lawan melihat pengecoh lebih dulu' },
    double: { icon: '×2', name: 'Gandakan', desc: 'Ronde bernilai 2 poin' },
    cancel: { icon: '⊘', name: 'Pembatal', desc: 'Batalkan kartu lawan' }
  };

  var host = null;
  var cleanups = [];
  var pending = [];
  var activeTrial = null;
  var currentCfg = null;
  var retryFn = null;
  var netAttached = false;

  var state = {
    mode: null,
    type: 'T1',
    seed: 'solo',
    trials: [],
    index: 0,
    round: 0,
    score: 0,
    combo: 1,
    deadline: 0,
    dailyKey: '',
    dailySeed: 0,
    duel: null,
    lastResult: null,
    debug: null
  };

  /* ---------------- Util kecil ---------------- */
  function $(sel, root) { return (root || host || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || host || document).querySelectorAll(sel)); }
  function esc(v) { return U.esc(v); }
  function num(v, fallback) { var n = Number(v); return isFinite(n) ? n : (fallback || 0); }
  function textMs(v) { return Math.round(num(v)) + ' ms'; }
  function prefs() { return S.getRefleksPrefs ? S.getRefleksPrefs() : {}; }
  function putPrefs(patch) { if (S.setRefleksPrefs) S.setRefleksPrefs(patch); }
  function haptic(ms) {
    if (!prefs().haptics || !navigator.vibrate) return;
    try { navigator.vibrate(ms || 25); } catch (e) { /* abaikan */ }
  }
  function sfx(name) { if (A && typeof A[name] === 'function') A[name](); }
  function track(fn) { cleanups.push(fn); return fn; }
  function content() { return $('[data-rf-content]'); }
  function paint(html) {
    var box = content();
    if (!box) return;
    box.innerHTML = html;
    box.classList.toggle('rf--colorblind', !!prefs().colorBlind);
  }
  function schedule(ms, fn) {
    var id = 0, start = null, cancelled = false;
    function cancel() {
      cancelled = true;
      cancelAnimationFrame(id);
      var i = pending.indexOf(cancel);
      if (i >= 0) pending.splice(i, 1);
    }
    function step(ts) {
      if (cancelled) return;
      if (start === null) start = ts;
      if (ts - start >= ms) { cancel(); fn(); return; }
      id = requestAnimationFrame(step);
    }
    pending.push(cancel);
    id = requestAnimationFrame(step);
    return cancel;
  }
  function cancelPending() { pending.slice().forEach(function (fn) { fn(); }); pending = []; }
  function cancelTrial() {
    if (!activeTrial) return;
    var fn = activeTrial;
    activeTrial = null;
    try { fn(); } catch (e) { /* abaikan */ }
  }
  function stopSession() {
    cancelTrial();
    cancelPending();
    cleanups.forEach(function (fn) { try { fn(); } catch (e) { /* abaikan */ } });
    cleanups = [];
    netAttached = false;
    if (GH.net && typeof GH.net.close === 'function') GH.net.close();
    if (R.clearGuard) R.clearGuard();
    retryFn = null;
    currentCfg = null;
    state.duel = null;
  }
  /** Pasang lagi delegasi setelah stopSession melepas semua listener. */
  function bindHost() {
    if (!host) return;
    host.addEventListener('click', onClick);
    track(function () { host.removeEventListener('click', onClick); });
    document.addEventListener('visibilitychange', onVisibility);
    track(function () { document.removeEventListener('visibilitychange', onVisibility); });
  }
  function setGuard(on) {
    if (!R.setGuard || !R.clearGuard) return;
    if (on) R.setGuard({ active: true, title: 'Keluar dari Duel Refleks?', body: 'Sesi yang sedang berjalan akan dihentikan.' });
    else R.clearGuard();
  }

  /* ---------------- HUD & tampilan umum ---------------- */
  function hud(extra) {
    return '<div class="rf-hud">' +
      '<span><small>Ronde</small><strong>' + (state.round || 1) + '</strong></span>' +
      '<span><small>Skor</small><strong>' + num(state.score) + '</strong></span>' +
      '<span><small>Kombo</small><strong>×' + num(state.combo, 1) + '</strong></span>' +
      (extra || '') + '</div>';
  }
  function header() {
    return UI.gameHeader({
      glyph: '⚡',
      title: 'Duel Refleks',
      subtitle: 'Adu cepat, adil, dan transparan',
      actions:
        '<button class="icon-btn" type="button" data-rf-toggle="colorBlind" aria-pressed="' + !!prefs().colorBlind + '" aria-label="Mode buta warna" title="Mode buta warna">◐</button>' +
        '<button class="icon-btn" type="button" data-rf-toggle="haptics" aria-pressed="' + !!prefs().haptics + '" aria-label="Getar" title="Getar">≋</button>' +
        '<button class="icon-btn" type="button" data-rf-calibrate aria-label="Kalibrasi latensi" title="Kalibrasi latensi">⌁</button>'
    });
  }
  function usedIcons() {
    var d = state.duel;
    if (!d || !d.used) return '';
    function row(seat, label) {
      var used = d.used[seat] || [];
      if (!used.length) return '';
      return '<div class="rf-used-row"><span>' + label + '</span>' + used.map(function (k) {
        var info = CARD_INFO[k] || { icon: '?', name: k };
        return '<i class="rf-used" title="' + esc(info.name) + '" aria-label="' + esc(info.name) + '">' + esc(info.icon) + '</i>';
      }).join('') + '</div>';
    }
    return '<div class="rf-used">' + row('host', 'Host') + row('guest', 'Tamu') + '</div>';
  }
  function arenaShell(inner, extra) {
    return '<div class="rf-play' + (extra ? ' ' + extra : '') + '">' + hud() +
      '<div class="rf-arena" data-rf-arena role="application" aria-label="Area reaksi">' + (inner || '') + '</div>' +
      '<div class="rf-footnote" data-rf-footnote></div>' + usedIcons() + '</div>';
  }
  function footnote(text) { var el = $('[data-rf-footnote]'); if (el) el.textContent = text || ''; }
  function updateHud() { var el = $('.rf-hud'); if (el) { var h = hud(); el.outerHTML = h; } }

  /* ---------------- Inti pengukuran ----------------
     t0 adalah timestamp callback requestAnimationFrame SESUDAH frame
     yang menggambar stimulus. event.timeStamp pointerdown memakai
     asal waktu yang sama (DOMHighResTimeStamp). */
  function runTrial(node, cfg) {
    if (!node) return function () {};
    currentCfg = cfg;
    var type = cfg.type || 'T1';
    var challenge = cfg.challenge || K.makeChallenge(type, cfg.round || 1, cfg.seed || 'solo');
    var delay = cfg.delay != null ? num(cfg.delay, 1500) : (type === 'T1' ? challenge.delayMs : 700);
    var fog = !!cfg.fog;
    var decoys = fog && type === 'T3';
    var stimuli = (challenge.stimuli || []).slice(0, cfg.count || (challenge.stimuli || []).length);
    if (decoys) {
      stimuli = stimuli.concat([
        { shape: 'kotak', color: 'merah', correct: false, decoy: true },
        { shape: 'lingkaran', color: 'hijau', correct: false, decoy: true }
      ]);
    }
    var result = {
      ms: null, falseStart: false, missed: false, penalty: 0, precisionBonus: 0,
      reactions: [], detail: {}, type: type, challenge: challenge
    };
    var done = false, cancelled = false;
    var raf = 0, startTs = null, t0 = null, seqT0 = null, idx = 0, phase = 'wait';
    var fakeUntil = 0, decoyUntil = 0, lastEventTs = null;

    function shapeHtml(s, big) {
      var label = (s.color === 'hijau' ? 'H' : 'M') + (s.shape === 'lingkaran' ? '○' : '□');
      return '<span class="rf-shape rf-shape--' + s.shape + ' rf-shape--' + s.color + (big ? ' is-big' : '') + '" aria-hidden="true">' +
        (prefs().colorBlind ? '<b>' + label + '</b>' : '') + '</span>';
    }
    function drawWait(label) {
      node.className = 'rf-arena rf-arena--wait';
      node.innerHTML = '<span class="rf-wait">' + esc(label || 'TUNGGU') + '</span>';
    }
    function drawT1(green, fake) {
      node.className = 'rf-arena ' + (green ? 'rf-arena--go' : 'rf-arena--wait');
      node.innerHTML = '<span class="rf-signal' + (fake ? ' is-fake' : '') + '">' +
        (green ? 'TAP!' : (fake ? 'HIJAU PALSU' : 'TUNGGU')) + '</span>' +
        '<span class="rf-signal-mark" aria-hidden="true">' + (green ? '✓' : '✕') + '</span>';
    }
    function posT2(pct, d) {
      var pad = d / 2 + 4;
      return 'clamp(' + pad + 'px,' + pct + '%,calc(100% - ' + pad + 'px))';
    }
    function drawT2(withDecoys) {
      var d = challenge.diameter || 96;
      var html = '';
      if (withDecoys) {
        html += '<span class="rf-target rf-target--decoy" style="left:' + posT2(Math.max(0, challenge.x - 16), d) +
          ';top:' + posT2(Math.min(100, challenge.y + 14), d) + ';width:' + d + 'px;height:' + d + 'px"></span>';
        html += '<span class="rf-target rf-target--decoy" style="left:' + posT2(Math.min(100, challenge.x + 14), d) +
          ';top:' + posT2(Math.max(0, challenge.y - 16), d) + ';width:' + d + 'px;height:' + d + 'px"></span>';
      }
      html += '<span class="rf-target" data-rf-target style="left:' + posT2(challenge.x, d) +
        ';top:' + posT2(challenge.y, d) + ';width:' + d + 'px;height:' + d + 'px">' +
        (prefs().colorBlind ? '<b>O</b>' : '') + '</span>';
      node.className = 'rf-arena rf-arena--target';
      node.innerHTML = html;
    }
    function drawT3() {
      var s = stimuli[idx] || { shape: 'lingkaran', color: 'hijau', correct: true };
      node.className = 'rf-arena rf-arena--go';
      node.innerHTML = '<div class="rf-instr">' + esc(challenge.instruction || 'Ketuk target yang diminta') + '</div>' +
        shapeHtml(s, true) +
        '<div class="rf-seq">' + stimuli.map(function (item, i) {
          return '<i class="' + (i === idx ? 'is-current' : '') + (item.decoy ? ' is-decoy' : '') + '"></i>';
        }).join('') + '</div>';
    }
    function drawT4(fake) {
      var second = challenge.targetIndex != null ? (challenge.targetIndex + 1 + (num(challenge.seed) % 3)) % 4 : -1;
      var litColor = challenge.color || 'biru';
      var other = litColor === 'biru' ? 'kuning' : 'biru';
      var html = challenge.twoTargets
        ? '<div class="rf-instr">Ketuk yang ' + esc(litColor.toUpperCase()) + '</div>'
        : '';
      for (var i = 0; i < 4; i++) {
        var isTarget = i === challenge.targetIndex;
        var isSecond = challenge.twoTargets && i === second;
        var isFake = fake && i === second;
        html += '<button class="rf-box' + (isTarget ? ' is-lit rf-box--' + litColor : '') +
          (isSecond ? ' rf-box--' + other + (isFake ? ' is-fake' : ' is-lit') : '') + '" type="button" tabindex="' + (type === 'T4' ? 0 : -1) + '" data-box="' + i + '">' +
          (prefs().colorBlind ? '<b>' + (isTarget ? litColor.toUpperCase() : isSecond ? other.toUpperCase() : '—') + '</b>' : '') +
          '</button>';
      }
      node.className = 'rf-arena rf-arena--grid';
      node.innerHTML = html;
    }
    function enterStim() {
      phase = 'stim-pre';
      if (type === 'T1') drawT1(true, false);
      else if (type === 'T2') drawT2(false);
      else if (type === 'T4') drawT4(false);
      else { idx = 0; seqT0 = null; phase = 'seq-pre'; drawT3(); }
    }
    function enterSeq(i) {
      idx = i;
      seqT0 = null;
      phase = 'seq-pre';
      drawT3();
    }
    function finish(overrides) {
      if (done) return;
      done = true;
      Object.keys(overrides || {}).forEach(function (k) { result[k] = overrides[k]; });
      if (result.ms == null) result.ms = 0;
      if (result.reactions.length) {
        result.ms = result.reactions.reduce(function (a, b) { return a + b; }, 0) / result.reactions.length;
      }
      result.effective = K.effectiveTime(result.ms, {
        falseStart: result.falseStart,
        shield: !!cfg.shield,
        noTap: !!result.missed,
        penalty: result.penalty,
        precisionBonus: result.precisionBonus
      });
      result.debug = {
        t0: t0 != null ? Math.round(t0) : null,
        eventTs: lastEventTs != null ? Math.round(lastEventTs) : null,
        delta: (t0 != null && lastEventTs != null) ? Math.round(lastEventTs - t0) : null,
        timeStampAsal: 'DOMHighResTimeStamp'
      };
      state.debug = result.debug;
      cleanup();
      if (cfg.onDone) cfg.onDone(result);
    }
    function advanceSeq(reaction, wrong) {
      if (wrong) result.penalty += 300;
      if (reaction != null) {
        result.reactions.push(reaction);
        if (lastEventTs != null) result.debugLast = Math.round(lastEventTs - seqT0);
      }
      if (idx + 1 < stimuli.length) enterSeq(idx + 1);
      else finish({ missed: result.reactions.length === 0 });
    }
    function onPointer(ev) {
      if (done || cancelled) return;
      if (ev.cancelable) ev.preventDefault();
      lastEventTs = ev.timeStamp;
      if (phase === 'wait' || phase === 'decoy') {
        if (type === 'T2' && phase === 'decoy') {
          result.penalty += 150;
          footnote('Umpan terkena · +150 ms. Tunggu target asli.');
          sfx('wrong');
          return;
        }
        if (type === 'T4' && phase === 'decoy') {
          result.penalty += 250;
          footnote('Kotak palsu terkena · +250 ms. Tunggu yang asli.');
          sfx('wrong');
          return;
        }
        result.falseStart = true;
        footnote('Terlalu cepat! Tunggu stimulus asli.');
        sfx('wrong');
        haptic(30);
        return;
      }
      if (phase === 'stim-pre' || phase === 'seq-pre') {
        if (seqT0 == null && t0 == null) {
          result.falseStart = type !== 'T3';
          if (type === 'T3') { result.penalty += 300; advanceSeq(null, false); }
          else footnote('Terlalu cepat! Tunggu stimulus asli.');
          return;
        }
        return;
      }
      if (phase === 'stim') {
        var reaction = Math.max(0, ev.timeStamp - t0) - (num(cfg.offset) || 0);
        reaction = Math.max(0, reaction);
        if (type === 'T2') {
          var target = $('[data-rf-target]', node);
          var rect = node.getBoundingClientRect();
          var cx = rect.left + (challenge.x / 100) * rect.width;
          var cy = rect.top + (challenge.y / 100) * rect.height;
          var dist = Math.sqrt(Math.pow(ev.clientX - cx, 2) + Math.pow(ev.clientY - cy, 2));
          var radius = (challenge.diameter || 96) / 2;
          if (!target || dist > radius) {
            result.penalty += 150;
            footnote('Mel es · +150 ms');
          } else {
            result.precisionBonus = Math.round(40 * Math.max(0, 1 - dist / radius));
            footnote('Presisi · −' + result.precisionBonus + ' ms');
          }
        } else if (type === 'T4') {
          var box = ev.target && ev.target.closest ? ev.target.closest('[data-box]') : null;
          var picked = box ? num(box.dataset.box, -1) : -1;
          if (picked !== challenge.targetIndex) {
            result.penalty += 250;
            footnote('Salah pilih · +250 ms');
          }
        }
        finish({ ms: reaction, missed: false });
        return;
      }
      if (phase === 'seq') {
        var stim = stimuli[idx] || {};
        var delta = Math.max(0, ev.timeStamp - seqT0) - (num(cfg.offset) || 0);
        if (stim.correct) {
          result.reactions.push(Math.max(0, delta));
          footnote('Target · ' + textMs(delta));
        } else {
          result.penalty += 300;
          footnote('Pengecoh · +300 ms');
          sfx('wrong');
        }
        if (idx + 1 < stimuli.length) enterSeq(idx + 1);
        else finish({ missed: result.reactions.length === 0 });
      }
    }
    function frame(ts) {
      if (done || cancelled) return;
      if (startTs === null) startTs = ts;
      var elapsed = ts - startTs;
      if (fog && type === 'T1' && phase === 'wait' && elapsed >= delay - 700 && !fakeUntil) {
        phase = 'decoy';
        drawT1(false, true);
        fakeUntil = delay - 450;
        footnote('Waspada: hijau palsu!');
      }
      if (phase === 'decoy' && type === 'T1' && elapsed >= fakeUntil) {
        phase = 'wait';
        drawT1(false, false);
      }
      if (fog && (type === 'T2' || type === 'T4') && phase === 'wait' && elapsed >= delay - 200 && !decoyUntil) {
        phase = 'decoy';
        decoyUntil = delay;
        if (type === 'T2') drawT2(true); else drawT4(true);
        footnote('Pengecoh muncul lebih dulu!');
      }
      if (phase === 'wait' && elapsed >= delay) enterStim();
      if (phase === 'decoy' && elapsed >= decoyUntil && type !== 'T1') enterStim();
      if (phase === 'stim-pre' && t0 === null) { t0 = ts; phase = 'stim'; }
      if (phase === 'seq-pre' && seqT0 === null) {
        seqT0 = ts;
        if (t0 === null) t0 = ts;
        phase = 'seq';
      }
      if (phase === 'stim' && ts - t0 > 3000) finish({ missed: true });
      if (phase === 'seq' && ts - seqT0 > 1200) {
        var s = stimuli[idx] || {};
        if (s.correct) { result.penalty += 300; footnote('Target terlewat · +300 ms'); }
        if (idx + 1 < stimuli.length) enterSeq(idx + 1);
        else finish({ missed: result.reactions.length === 0 });
      }
      raf = requestAnimationFrame(frame);
    }
    // T4 juga bisa dijawab dengan keyboard saat kotak mendapat fokus.
    function onKey(ev) {
      if (type !== 'T4' || done || cancelled) return;
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var box = ev.target && ev.target.closest ? ev.target.closest('[data-box]') : null;
      if (!box) return;
      ev.preventDefault();
      var rect = box.getBoundingClientRect();
      onPointer({
        timeStamp: performance.now(), target: box, cancelable: true,
        clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
        preventDefault: function () {}
      });
    }
    function cleanup() {
      cancelAnimationFrame(raf);
      node.removeEventListener('pointerdown', onPointer);
      node.removeEventListener('keydown', onKey);
      if (activeTrial === cleanup) activeTrial = null;
    }
    node.addEventListener('pointerdown', onPointer, { passive: false });
    node.addEventListener('keydown', onKey);
    drawWait(type === 'T1' ? 'TUNGGU HIJAU' : 'BERSIAP');
    activeTrial = cleanup;
    raf = requestAnimationFrame(frame);
    return cleanup;
  }

  /* ---------------- Beranda ---------------- */
  function bestT1() { return num(prefs().bestT1, 0); }
  function modeButton(mode, glyph, title, desc, badge) {
    return '<button class="rf-mode" type="button" data-rf-mode="' + mode + '">' +
      '<span class="rf-mode__glyph" aria-hidden="true">' + glyph + '</span>' +
      '<span class="rf-mode__body"><strong>' + esc(title) + '</strong><small>' + esc(desc) + '</small></span>' +
      '<span class="rf-mode__badge">' + esc(badge) + '</span></button>';
  }
  function renderHome() {
    state.mode = null;
    cancelTrial();
    cancelPending();
    setGuard(false);
    var p = prefs();
    var wins = S.getDuelWins ? S.getDuelWins('refleks') : [];
    var totalWins = wins.reduce(function (a, b) { return a + num(b.wins); }, 0);
    paint(
      '<div class="rf-home">' +
        '<div class="rf-hero">' +
          '<span class="eyebrow">Arena reaksi</span>' +
          '<h2>Empat cara untuk cepat.</h2>' +
          '<p>Menunggu, membidik, menahan diri, memilih benar. Waktu diukur di perangkatmu sendiri.</p>' +
          '<div class="rf-hero__chips">' +
            '<span>⚡ ' + esc(bestT1() ? K.rankTitle(bestT1()) : 'Belum ada gelar') + '</span>' +
            '<span>◈ ' + totalWins + ' kemenangan duel</span>' +
            '<span>⌁ offset ' + num(p.calibration) + ' ms</span>' +
          '</div>' +
        '</div>' +
        '<div class="rf-modes">' +
          modeButton('uji', '◎', 'Uji Reaksi', '5 percobaan dari satu tantangan. Rata-rata, median, dan konsistensi.', 'SOLO') +
          modeButton('maraton', '∞', 'Maraton 60 Detik', 'Keempat tantangan bergilir. Kombo sampai ×5.', 'SOLO') +
          modeButton('harian', '◷', 'Harian', '7 percobaan dari benih WIB yang sama untuk semua.', 'HARIAN') +
          modeButton('duel', '⚔', 'Duel Online', 'Klasik, Campur, atau Taktis dengan kartu rahasia.', 'ONLINE') +
          modeButton('stat', '▤', 'Statistik', 'Rekor per tantangan, konsistensi, dan rasio kemenangan.', 'DATA') +
        '</div>' +
        '<div class="rf-toggles">' +
          '<button class="chip' + (p.colorBlind ? ' is-active' : '') + '" type="button" data-rf-toggle="colorBlind" aria-pressed="' + !!p.colorBlind + '">◐ Buta warna</button>' +
          '<button class="chip' + (p.haptics ? ' is-active' : '') + '" type="button" data-rf-toggle="haptics" aria-pressed="' + !!p.haptics + '">≋ Getar</button>' +
          '<button class="chip' + (p.debug ? ' is-active' : '') + '" type="button" data-rf-toggle="debug" aria-pressed="' + !!p.debug + '">⌗ Debug t0</button>' +
          '<button class="chip" type="button" data-rf-calibrate>⌁ Kalibrasi</button>' +
        '</div>' +
        '<p class="rf-note tiny muted">Latensi layar dan perangkat menambah sekitar 20–60 ms. Angka di sini tidak untuk dibandingkan antar perangkat.</p>' +
      '</div>'
    );
  }

  /* ---------------- Uji Reaksi ---------------- */
  function renderUjiPicker() {
    paint(
      '<div class="rf-result">' +
        '<span class="eyebrow">Uji Reaksi</span><h2>Pilih tantangan</h2>' +
        '<p class="rf-reason">Lima percobaan per tantangan. Rekor disimpan terpisah.</p>' +
        '<div class="rf-formats">' + TYPES.map(function (t) {
          return '<button class="rf-format" type="button" data-rf-type="' + t + '"><strong>' + t + ' · ' + esc(TYPE_NAMES[t]) + '</strong>' +
            '<small>' + (bestT1() && t === 'T1' ? 'Rata-rata terbaik ' + textMs(bestT1()) : 'Mulai 5 percobaan') + '</small></button>';
        }).join('') + '</div>' +
        '<div class="rf-actions"><button class="btn btn--ghost" type="button" data-rf-home>Kembali</button></div>' +
      '</div>'
    );
  }
  function startUji(type) {
    state.mode = 'uji';
    state.type = type;
    state.seed = 'uji-' + type + '-' + U.uid('r');
    state.trials = [];
    state.index = 0;
    state.score = 0;
    state.combo = 1;
    state.round = 1;
    setGuard(true);
    paint(arenaShell('<span class="rf-wait">Siap</span>'));
    footnote('Pilih ' + type + ' · ' + TYPE_NAMES[type]);
    schedule(300, nextUjiTrial);
  }
  function nextUjiTrial() {
    if (state.index >= 5) return finishUji();
    state.round = state.index + 1;
    paint(arenaShell('<span class="rf-wait">Siap</span>'));
    footnote('Pilih ' + state.type + ' · ' + TYPE_NAMES[state.type]);
    var node = $('[data-rf-arena]');
    retryFn = nextUjiTrial;
    activeTrial = runTrial(node, {
      type: state.type,
      round: state.round,
      seed: state.seed + '-' + state.round,
      offset: num(prefs().calibration, 0),
      onDone: function (res) {
        state.trials.push(res);
        state.index += 1;
        sfx(res.falseStart || res.missed ? 'wrong' : 'correct');
        haptic(20);
        showTrialResult(res, 'Percobaan ' + state.index + ' dari 5', state.index >= 5 ? 'Lihat hasil' : 'Percobaan berikutnya', nextUjiTrial);
      }
    });
  }
  function finishUji() {
    var samples = state.trials.filter(function (t) { return !t.falseStart && !t.missed; }).map(function (t) { return num(t.ms); });
    var avg = samples.length ? samples.reduce(function (a, b) { return a + b; }, 0) / samples.length : 0;
    var best = samples.length ? Math.min.apply(null, samples) : 0;
    var median = K.median(samples);
    var dev = K.consistency(samples);
    var score = Math.round(Math.max(0, 1000 - avg) * 10);
    var profile = S.getProfile ? S.getProfile() : {};
    var modeKey = 'uji-' + state.type;
    if (samples.length >= 3 && avg > 0) {
      S.addScore('refleks:solo', {
        id: U.uid('rf'), name: profile.name || 'Pemain', avatar: profile.avatar || '🦊',
        score: score, avg: avg, consistency: dev, correct: samples.length, mode: modeKey
      });
    }
    if (state.type === 'T1' && avg && (!bestT1() || avg < bestT1())) putPrefs({ bestT1: avg });
    S.recordActivity({ game: 'refleks', label: 'Uji Reaksi ' + state.type, value: Math.round(avg) + ' ms rata-rata' });
    setGuard(false);
    paint(
      '<div class="rf-result">' +
        '<span class="eyebrow">Uji Reaksi · ' + esc(state.type) + '</span>' +
        '<h2>' + esc(K.rankTitle(state.type === 'T1' && avg ? avg : bestT1() || 999)) + '</h2>' +
        '<div class="rf-stats4">' +
          '<div><small>Rata-rata</small><strong>' + textMs(avg) + '</strong></div>' +
          '<div><small>Terbaik</small><strong>' + textMs(best) + '</strong></div>' +
          '<div><small>Median</small><strong>' + textMs(median) + '</strong></div>' +
          '<div><small>Konsistensi</small><strong>' + dev.toFixed(1) + ' ms</strong></div>' +
        '</div>' +
        bars(state.trials.map(function (t) { return t.effective; })) +
        debugBox() +
        '<div class="rf-actions"><button class="btn btn--primary" type="button" data-rf-again>Ulangi ' + esc(state.type) + '</button>' +
        '<button class="btn btn--ghost" type="button" data-rf-home>Kembali</button></div>' +
      '</div>'
    );
  }
  function bars(values) {
    var max = Math.max.apply(null, values.concat([1]));
    return '<div class="rf-bars" aria-label=' + '"Grafik percobaan">' + values.map(function (v, i) {
      return '<div class="rf-bar"><span style="height:' + Math.max(4, Math.round(100 * num(v) / max)) + '%"></span><small>' + (i + 1) + '</small></div>';
    }).join('') + '</div>';
  }
  function debugBox() {
    if (!prefs().debug || !state.debug) return '';
    var d = state.debug;
    return '<p class="rf-debug">t0 ' + esc(d.t0) + ' · event.timeStamp ' + esc(d.eventTs) + ' · selisih ' + esc(d.delta) + ' ms · ' + esc(d.timeStampAsal) + '</p>';
  }
  function showTrialResult(res, label, buttonLabel, next) {
    var detail = [];
    if (res.falseStart) detail.push('False start');
    if (res.missed) detail.push('Tidak menekan');
    if (res.penalty) detail.push('Penalti +' + res.penalty + ' ms');
    if (res.precisionBonus) detail.push('Presisi −' + res.precisionBonus + ' ms');
    paint(
      '<div class="rf-result rf-result--trial">' +
        '<span class="eyebrow">' + esc(label) + '</span>' +
        '<h2>' + textMs(res.effective) + '</h2>' +
        '<p class="rf-reason">' + esc(detail.length ? detail.join(' · ') : 'Bersih, tanpa penalti') + '</p>' +
        debugBox() +
        '<button class="btn btn--primary btn--block" type="button" data-rf-next>' + esc(buttonLabel) + '</button>' +
      '</div>'
    );
    if (next) state._next = next;
  }

  /* ---------------- Maraton 60 detik ---------------- */
  function startMaraton() {
    state.mode = 'maraton';
    state.score = 0;
    state.combo = 1;
    state.round = 0;
    state.trials = [];
    state.deadline = performance.now() + 60000;
    setGuard(true);
    paint(arenaShell('<span class="rf-wait">Maraton</span>', 'rf--maraton'));
    footnote('60 detik · kombo naik bila di bawah 400 ms');
    maratonTick();
  }
  function maratonTick() {
    if (state.mode !== 'maraton') return;
    if (performance.now() >= state.deadline) return finishMaraton();
    var type = TYPES[state.round % 4];
    state.round += 1;
    var node = $('[data-rf-arena]');
    retryFn = maratonTick;
    activeTrial = runTrial(node, {
      type: type, round: state.round, seed: 'maraton-' + state.round,
      delay: Math.max(900, 1500 - Math.floor(state.round / 3) * 120),
      offset: num(prefs().calibration, 0),
      onDone: function (res) {
        var clean = !res.falseStart && !res.missed && !res.penalty;
        state.combo = clean && res.effective < 400 ? Math.min(5, state.combo + 1) : 1;
        state.score += K.scoreTrial(res.effective, state.combo);
        state.trials.push(res);
        updateHud();
        sfx(res.falseStart || res.missed ? 'wrong' : 'correct');
        if (performance.now() >= state.deadline) return finishMaraton();
        schedule(220, maratonTick);
      }
    });
  }
  function finishMaraton() {
    cancelTrial();
    var profile = S.getProfile ? S.getProfile() : {};
    S.addScore('refleks:solo', {
      id: U.uid('rf'), name: profile.name || 'Pemain', avatar: profile.avatar || '🦊',
      score: state.score, avg: 0, consistency: K.consistency(state.trials.map(function (t) { return num(t.ms); })),
      correct: state.trials.length, mode: 'maraton'
    });
    S.recordActivity({ game: 'refleks', label: 'Maraton 60 detik', value: num(state.score) + ' poin' });
    setGuard(false);
    paint(
      '<div class="rf-result">' +
        '<span class="eyebrow">Maraton 60 detik</span>' +
        '<h2>' + num(state.score) + ' poin</h2>' +
        '<p class="rf-reason">' + state.trials.length + ' percobaan · kombo akhir ×' + state.combo + '</p>' +
        bars(state.trials.slice(-12).map(function (t) { return t.effective; })) +
        debugBox() +
        '<div class="rf-actions"><button class="btn btn--primary" type="button" data-rf-again>Ulangi</button>' +
        '<button class="btn btn--ghost" type="button" data-rf-home>Kembali</button></div>' +
      '</div>'
    );
  }

  /* ---------------- Harian ---------------- */
  function startHarian() {
    state.mode = 'harian';
    state.seed = K.wibDateKey(new Date());
    state.dailySeed = K.dailySeed(state.seed);
    state.trials = [];
    state.index = 0;
    state.round = 0;
    state.score = 0;
    state.combo = 1;
    setGuard(true);
    paint(arenaShell('<span class="rf-wait">Harian</span>', 'rf--daily'));
    footnote('Seed ' + state.seed + ' · 7 percobaan campuran');
    schedule(300, nextHarianTrial);
  }
  function nextHarianTrial() {
    if (state.index >= 7) return finishHarian();
    state.round = state.index + 1;
    var rng = K.mulberry32(String(state.dailySeed) + '-' + state.round);
    var type = TYPES[rng.int(4)];
    paint(arenaShell('<span class="rf-wait">Siap</span>', 'rf--daily'));
    footnote('Harian · ' + state.seed + ' · ' + state.round + ' dari 7 · ' + type);
    var node = $('[data-rf-arena]');
    retryFn = nextHarianTrial;
    activeTrial = runTrial(node, {
      type: type, round: state.round, seed: String(state.dailySeed) + '-' + state.round,
      offset: num(prefs().calibration, 0),
      onDone: function (res) {
        state.combo = !res.falseStart && !res.missed && res.effective < 400 ? Math.min(5, state.combo + 1) : 1;
        state.score += K.scoreTrial(res.effective, state.combo);
        state.trials.push(res);
        state.index += 1;
        sfx(res.falseStart || res.missed ? 'wrong' : 'correct');
        showTrialResult(res, 'Harian ' + state.index + ' dari 7 · ' + type, state.index >= 7 ? 'Lihat hasil' : 'Percobaan berikutnya', nextHarianTrial);
      }
    });
  }
  function finishHarian() {
    var profile = S.getProfile ? S.getProfile() : {};
    var shareText = 'Duel Refleks harian ' + state.seed + ' · ' + num(state.score) + ' poin · ' + state.trials.length + ' percobaan';
    S.addScore('refleks:daily', {
      id: U.uid('rf'), name: profile.name || 'Pemain', avatar: profile.avatar || '🦊',
      score: state.score, avg: 0, consistency: K.consistency(state.trials.map(function (t) { return num(t.ms); })),
      correct: state.trials.length, mode: 'harian-' + state.seed
    });
    if (S.markDaily) S.markDaily('refleks-' + state.seed, state.score);
    S.recordActivity({ game: 'refleks', label: 'Harian Refleks', value: num(state.score) + ' poin' });
    setGuard(false);
    paint(
      '<div class="rf-result">' +
        '<span class="eyebrow">Tantangan harian · ' + esc(state.seed) + '</span>' +
        '<h2>' + num(state.score) + ' poin</h2>' +
        '<p class="rf-reason">Benih WIB yang sama untuk semua pemain hari ini.</p>' +
        bars(state.trials.map(function (t) { return t.effective; })) +
        debugBox() +
        '<div class="rf-actions"><button class="btn btn--primary" type="button" data-rf-share>Bagikan teks</button>' +
        '<button class="btn btn--ghost" type="button" data-rf-home>Kembali</button></div>' +
      '</div>'
    );
    state._share = shareText;
  }

  /* ---------------- Statistik & kalibrasi ---------------- */
  function renderStats() {
    var solo = S.getBoard ? S.getBoard('refleks:solo') : [];
    var daily = S.getBoard ? S.getBoard('refleks:daily') : [];
    var wins = S.getDuelWins ? S.getDuelWins('refleks') : [];
    var totalWins = wins.reduce(function (a, b) { return a + num(b.wins); }, 0);
    var activity = S.getActivity ? S.getActivity().filter(function (a) { return a.game === 'refleks'; }).slice(0, 20) : [];
    paint(
      '<div class="rf-stats">' +
        '<span class="eyebrow">Statistik pribadi</span><h2>Seberapa konsisten kamu?</h2>' +
        '<div class="rf-stats4">' +
          '<div><small>Rekor solo</small><strong>' + (solo.length ? num(solo[0].score) : '—') + '</strong></div>' +
          '<div><small>Rekor harian</small><strong>' + (daily.length ? num(daily[0].score) : '—') + '</strong></div>' +
          '<div><small>Kemenangan duel</small><strong>' + totalWins + '</strong></div>' +
          '<div><small>Gelar T1</small><strong>' + esc(bestT1() ? K.rankTitle(bestT1()) : '—') + '</strong></div>' +
        '</div>' +
        '<h3>Rekor per tantangan</h3>' +
        '<div class="rf-list">' + TYPES.map(function (t) {
          var rows = (S.getBoard ? S.getBoard('refleks:solo') : []).filter(function (r) { return (r.mode || '').indexOf(t) >= 0; });
          return '<div><span>' + t + ' · ' + esc(TYPE_NAMES[t]) + '</span><strong>' + (rows.length ? textMs(rows[0].avg) : '—') + '</strong></div>';
        }).join('') + '</div>' +
        '<h3>Sesi terakhir</h3>' +
        '<div class="rf-list">' + (activity.length ? activity.map(function (a) {
          return '<div><span>' + esc(a.label) + '</span><strong>' + esc(a.value) + '</strong></div>';
        }).join('') : '<p class="muted">Belum ada sesi.</p>') + '</div>' +
        '<div class="rf-actions"><button class="btn btn--ghost" type="button" data-rf-home>Kembali</button></div>' +
      '</div>'
    );
  }
  function calibrate() {
    var samples = [];
    var i = 0;
    function flash() {
      if (i >= 8) {
        var offset = Math.min(80, Math.max(0, K.median(samples)));
        putPrefs({ calibration: Math.round(offset) });
        sfx('win');
        setGuard(false);
        paint(
          '<div class="rf-result">' +
            '<span class="eyebrow">Kalibrasi selesai</span>' +
            '<h2>Offset ' + Math.round(offset) + ' ms</h2>' +
            '<p class="rf-note">Nilai median dari 8 ketukan tersimpan (maksimal 80 ms).</p>' +
            '<div class="rf-actions">' +
              '<button class="btn btn--ghost" type="button" data-rf-calibrate>Ulangi kalibrasi</button>' +
              '<button class="btn" type="button" data-rf-home>Kembali</button>' +
            '</div>' +
          '</div>'
        );
        UI.toast({ type: 'success', title: 'Kalibrasi selesai', msg: 'Offset disimpan: ' + Math.round(offset) + ' ms (maksimal 80 ms).' });
        return;
      }
      i += 1;
      paint(
        '<div class="rf-result rf-result--calibrate">' +
          '<span class="eyebrow">Kalibrasi · ' + i + ' dari 8</span>' +
          '<h2>Tunggu kilatan, lalu tap secepatnya</h2>' +
          '<div class="rf-arena rf-arena--calibrate" data-rf-arena><span class="rf-wait">TUNGGU</span></div>' +
          '<p class="rf-note tiny muted">Median selisih dipakai sebagai offset. Getaran dan suara tidak memengaruhi pengukuran.</p>' +
        '</div>'
      );
      var node = $('[data-rf-arena]');
      activeTrial = runTrial(node, {
        type: 'T1', round: 1, seed: 'kalibrasi-' + i,
        onDone: function (res) {
          if (!res.falseStart && !res.missed) samples.push(num(res.ms));
          schedule(250, flash);
        }
      });
    }
    setGuard(true);
    flash();
  }

  /* ---------------- Duel online ---------------- */
  function freshDuel(mode) {
    return {
      mode: mode || 'campur', seed: 0, round: 0, epoch: 0,
      scores: { host: 0, guest: 0 }, ready: { host: false, guest: false },
      cards: { host: null, guest: null }, used: { host: [], guest: [] },
      results: {}, uids: {},
      seat: null, code: null,
      phase: 'home', lastDelay: 0, lastPlan: null, wo: null,
      practiceDone: !!prefs().practiced, finished: false
    };
  }
  function isRegistered() {
    return !!(GH.identity && typeof GH.identity.isRegistered === 'function' && GH.identity.isRegistered());
  }
  function seatName(seat) { return seat === 'host' ? 'Kamu (host)' : (seat === 'guest' ? 'Kamu (tamu)' : 'Lawan'); }
  function otherSeat(seat) { return seat === 'host' ? 'guest' : 'host'; }
  function opponentName() {
    var d = state.duel;
    if (!d || !d.seat) return 'Lawan';
    var doc = GH.net && GH.net.snapshot ? GH.net.snapshot() : null;
    var side = doc && doc[otherSeat(d.seat)];
    return side ? side.name : 'Lawan';
  }
  function pickType(seed, round) {
    return TYPES[K.mulberry32(String(seed) + '|' + round).int(4)];
  }
  function renderDuelHome(opts) {
    if (!isRegistered()) {
      paint('<div class="rf-result"><span class="eyebrow">Duel online</span><h2>Profil diperlukan</h2>' +
        '<p class="rf-reason">Buat profil pemain dulu. Mode solo tetap bisa dimainkan sebagai tamu.</p>' +
        '<button class="btn btn--primary" type="button" data-open="create-profile" data-gh-create-profile>Buat Profil</button>' +
        '<div class="rf-actions"><button class="btn btn--ghost" type="button" data-rf-home>Kembali</button></div></div>');
      return;
    }
    var d = freshDuel('campur');
    state.duel = d;
    var params = (opts && opts.skipAutoJoin) ? {} : (R.current().params || {});
    if (params.code) {
      d.code = String(params.code).toUpperCase();
      joinRoom(d.code);
      return;
    }
    paint(
      '<div class="rf-result">' +
        '<span class="eyebrow">Duel online</span><h2>Pilih format</h2>' +
        '<p class="rf-reason">Kode room 5 karakter. Pembuat room menjadi host. Pemain putus ditunggu 20 detik.</p>' +
        '<div class="rf-formats">' +
          '<button class="rf-format" type="button" data-rf-create="klasik"><strong>Klasik</strong><small>Hanya T1 Sinyal</small></button>' +
          '<button class="rf-format" type="button" data-rf-create="campur"><strong>Campur</strong><small>Tantangan dari benih</small></button>' +
          '<button class="rf-format" type="button" data-rf-create="taktis"><strong>Taktis</strong><small>Campur + 4 kartu rahasia</small></button>' +
        '</div>' +
        '<div class="rf-join"><label for="rfCode">Kode room</label>' +
          '<input id="rfCode" data-rf-code maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" enterkeyhint="go" placeholder="ABCDE">' +
          '<button class="btn btn--primary" type="button" data-rf-join>Gabung</button></div>' +
        '<div class="rf-actions"><button class="btn btn--ghost" type="button" data-rf-home>Kembali</button></div>' +
      '</div>'
    );
  }
  function createRoom(mode) {
    if (!GH.net || !GH.net.createRoom) return;
    var seed = Math.floor(Math.random() * 0x7fffffff);
    GH.net.createRoom({ mode: mode, seed: seed }).then(function (res) {
      state.duel = freshDuel(mode);
      state.duel.seed = seed;
      state.duel.code = res.code;
      state.duel.seat = 'host';
      state.duel.phase = 'lobby';
      history.replaceState(null, '', '#/refleks?code=' + res.code);
      attachNet();
      paintLobby();
      UI.toast({ type: 'success', title: 'Room dibuat', msg: 'Bagikan kode ' + res.code + ' ke lawanmu.' });
    }).catch(function (err) { netError(err); });
  }
  function joinRoom(code) {
    if (!GH.net || !GH.net.joinRoom) return;
    GH.net.joinRoom(code).then(function (res) {
      var doc = res.snapshot || {};
      state.duel = freshDuel(doc.mode || 'campur');
      state.duel.seed = num(doc.seed, 1);
      state.duel.code = res.code;
      state.duel.seat = GH.net.seat() || res.seat;
      state.duel.phase = 'lobby';
      attachNet();
      paintLobby();
    }).catch(function (err) { netError(err); });
  }
  function netError(err) {
    var msg = (err && err.message) || 'Gagal terhubung ke room.';
    UI.toast({ type: 'danger', title: 'Duel online', msg: msg });
  }
  function attachNet() {
    if (netAttached || !GH.net) return;
    netAttached = true;
    track(GH.net.on('doc', onDoc));
    track(GH.net.on('ready', onReady));
    track(GH.net.on('cards-phase', onCardsPhase));
    track(GH.net.on('card', onCard));
    track(GH.net.on('start', onStart));
    track(GH.net.on('result', onResult));
    track(GH.net.on('round-end', onRoundEnd));
    track(GH.net.on('finish', onFinish));
    track(GH.net.on('rematch', onRematch));
    track(GH.net.on('leave', function () { onLeave('leave'); }));
    track(GH.net.onLeave(function () { onLeave('disconnect'); }));
    track(GH.net.on('error', netError));
  }
  function act(from) {
    var d = state.duel;
    if (!d) return null;
    if (from === 'host' || from === 'guest') return from;
    if (d.uids.host && d.uids.host === from) return 'host';
    if (d.uids.guest && d.uids.guest === from) return 'guest';
    return null;
  }
  function onDoc(doc) {
    var d = state.duel;
    if (!doc || !d) return;
    d.uids.host = doc.host ? doc.host.uid : null;
    d.uids.guest = doc.guest ? doc.guest.uid : null;
    if (doc.status === 'finished' && !d.finished) {
      d.finished = true;
      showFinal(doc.winner);
      return;
    }
    if (d.phase === 'lobby') paintLobby();
    if (d.wo && doc[otherSeat(d.seat)] && doc[otherSeat(d.seat)].uid) {
      clearInterval(d.wo.timer);
      d.wo = null;
      footnote('Lawan kembali. Ronde dilanjutkan.');
    }
  }
  function paintLobby() {
    var d = state.duel;
    if (!d) return;
    var doc = GH.net && GH.net.snapshot ? GH.net.snapshot() : {};
    var opp = doc[otherSeat(d.seat)];
    var myAvg = num(prefs().bestT1 || 0);
    var readyText = d.ready.host && d.ready.guest ? 'Kedua pemain siap' :
      (opp ? (d.ready.host && d.ready.guest ? 'Siap' : 'Menunggu lawan siap') : 'Menunggu lawan bergabung');
    paint(
      '<div class="rf-result rf-lobby">' +
        '<span class="eyebrow">Room ' + esc(d.code || '') + ' · ' + esc(d.mode) + '</span>' +
        '<h2>' + esc(readyText) + '</h2>' +
        '<div class="rf-code" data-rf-code-display>' + esc(d.code || '') + '</div>' +
        '<button class="text-btn" type="button" data-rf-copy>Salin kode</button>' +
        '<div class="rf-versus">' +
          '<div><span>' + esc(seatName(d.seat)) + '</span><strong>' + esc((GH.identity && GH.identity.getName && GH.identity.getName()) || 'Pemain') + '</strong><small>' + (myAvg ? textMs(myAvg) + ' rata-rata T1' : 'Belum ada rekor') + '</small></div>' +
          '<span class="rf-vs">VS</span>' +
          '<div><span>Lawan</span><strong>' + esc(opp ? opp.name : '—') + '</strong><small>' + (opp ? 'Bergabung' : 'Belum bergabung') + '</small></div>' +
        '</div>' +
        '<div class="rf-actions">' +
          '<button class="btn btn--primary btn--block" type="button" data-rf-ready ' + (opp ? '' : 'disabled') + '>Siap</button>' +
          '<button class="btn btn--ghost" type="button" data-rf-leave>Keluar room</button>' +
        '</div>' +
      '</div>'
    );
  }
  function onReady(d) {
    var duel = state.duel;
    if (!duel || d.epoch !== duel.epoch) return;
    var seat = act(d.from);
    if (!seat) return;
    duel.ready[seat] = true;
    if (duel.phase === 'lobby' && duel.ready.host && duel.ready.guest) beginMatch();
    else paintLobby();
  }
  function sendReady() {
    var d = state.duel;
    if (!d || !GH.net) return;
    GH.net.send('ready', { epoch: d.epoch }).catch(netError);
  }
  function beginMatch() {
    var d = state.duel;
    d.phase = 'match';
    d.round = 1;
    d.epoch += 1;
    d.scores = { host: 0, guest: 0 };
    d.used = { host: [], guest: [] };
    d.cards = { host: null, guest: null };
    d.results = {};
    d.finished = false;
    d.lastDelay = 0;
    setGuard(true);
    paint('<div class="rf-result"><span class="eyebrow">Pertandingan</span><h2>Menyiapkan ronde 1…</h2></div>');
    if (!d.practiceDone) {
      paint('<div class="rf-result"><span class="eyebrow">Latihan sebelum duel pertama</span><h2>Satu percobaan, tidak dihitung</h2>' +
        '<div class="rf-arena" data-rf-arena><span class="rf-wait">TUNGGU</span></div></div>');
      activeTrial = runTrial($('[data-rf-arena]'), {
        type: 'T1', round: 1, seed: 'latihan', onDone: function () {
          putPrefs({ practiced: true });
          d.practiceDone = true;
          if (d.seat === 'host') schedule(400, startRound);
        }
      });
    } else if (d.seat === 'host') schedule(600, startRound);
  }
  function startRound() {
    var d = state.duel;
    if (!d || d.seat !== 'host' || d.phase !== 'match') return;
    var decider = d.round > 5;
    var noCards = d.round === 1 || decider || d.mode !== 'taktis';
    if (noCards) {
      d.cards = { host: null, guest: null };
      sendStart();
      return;
    }
    d.cards = { host: null, guest: null };
    GH.net.send('cards-phase', { epoch: d.epoch, round: d.round }).catch(netError);
    showCardPicker();
  }
  function showCardPicker() {
    var d = state.duel;
    if (!d || !d.seat) return;
    d.phase = 'cards';
    var picked = false;
    function sendCard(card) {
      if (picked || state.duel !== d || d.phase !== 'cards') return;
      picked = true;
      var seat = d.seat;
      d.cards[seat] = card || '';
      if (GH.net.patch) {
        GH.net.patch({ cards: { host: d.cards.host, guest: d.cards.guest } }).catch(function () {});
      }
      GH.net.send('card', { epoch: d.epoch, round: d.round, card: d.cards[seat] }).catch(netError);
      if (d.cards.host != null && d.cards.guest != null) {
        d.phase = 'match';
        if (d.seat === 'host') sendStart();
        else paintCardWait();
      } else paintCardWait();
    }
    var used = d.used[d.seat] || [];
    paint(
      '<div class="rf-cards"><span class="eyebrow">Ronde ' + d.round + ' · pasang kartu</span>' +
        '<h2>Pilih satu kartu dalam 5 detik</h2>' +
        '<div class="rf-card-grid">' + Object.keys(CARD_INFO).filter(function (k) { return used.indexOf(k) < 0; }).map(function (k) {
          return '<button class="rf-card' + (d.cards[d.seat] === k ? ' is-picked' : '') + '" type="button" data-rf-card="' + k + '"><span>' + CARD_INFO[k].icon + '</span>' +
            '<strong>' + CARD_INFO[k].name + '</strong><small>' + CARD_INFO[k].desc + '</small></button>';
        }).join('') + '</div>' +
        '<button class="text-btn" type="button" data-rf-card="">Tanpa kartu</button>' +
        usedIcons() +
        '<p class="rf-note tiny muted">Kartu terpakai tampil abu-abu di layar lawan. Ronde 1 dan ronde penentu tanpa kartu.</p></div>'
    );
    schedule(5000, function () { if (!picked && state.duel === d && d.phase === 'cards') sendCard(''); });
    state._sendCard = sendCard;
  }
  function onCardsPhase(d) {
    var duel = state.duel;
    if (!duel || d.epoch !== duel.epoch || d.round !== duel.round) return;
    duel.cards = { host: null, guest: null };
    showCardPicker();
  }
  function paintCardWait() {
    var d = state.duel;
    var used = d.used[d.seat] || [];
    paint('<div class="rf-result"><span class="eyebrow">Ronde ' + d.round + '</span><h2>Kartu dipasang</h2>' +
      '<p class="rf-reason">Kartu tersisa: ' + (4 - used.length) + ' · menunggu lawan</p></div>');
  }
  function onCard(d) {
    var duel = state.duel;
    if (!duel || d.epoch !== duel.epoch || d.round !== duel.round) return;
    var seat = act(d.from);
    if (!seat) return;
    duel.cards[seat] = d.card || '';
    if (duel.cards.host != null && duel.cards.guest != null && duel.phase === 'cards') {
      duel.phase = 'match';
      if (duel.seat === 'host') sendStart();
      else paintCardWait();
    }
  }
  function sendStart() {
    var d = state.duel;
    if (!d || d.phase !== 'match') return;
    var type = d.mode === 'klasik' ? 'T1' : pickType(d.seed + '-' + d.epoch, d.round);
    var seed = String(d.seed) + '-' + d.epoch + '-' + d.round;
    var delay;
    if (type === 'T1') {
      delay = K.makeChallenge('T1', d.round, seed, { lastDelay: d.lastDelay }).delayMs;
    } else {
      var rng = K.mulberry32(seed + '-delay');
      delay = rng.range(1500, 5000);
      if (d.lastDelay && Math.abs(delay - d.lastDelay) < 400) delay = d.lastDelay > 3250 ? 1500 : 5000;
    }
    d.lastDelay = delay;
    var fogFor = null;
    if (d.cards.host === 'fog') fogFor = 'guest';
    else if (d.cards.guest === 'fog') fogFor = 'host';
    var plan = {
      epoch: d.epoch, round: d.round, type: type, delay: Math.round(delay),
      seed: seed, fogFor: fogFor, decider: d.round > 5
    };
    d.lastPlan = plan;
    d.results = {};
    d.phase = 'play';
    GH.net.send('start', plan).catch(netError);
    runPlan(plan);
  }
  function onStart(plan) {
    var d = state.duel;
    if (!d || plan.epoch !== d.epoch || plan.round !== d.round) return;
    d.lastPlan = plan;
    d.results = {};
    d.phase = 'play';
    runPlan(plan);
  }
  function runPlan(plan) {
    var d = state.duel;
    if (!d || d.phase !== 'play') return;
    cancelTrial();
    paint(arenaShell('<span class="rf-wait">Siap · ronde ' + plan.round + '</span>', 'rf--duel'));
    footnote('Ronde ' + plan.round + ' · ' + plan.type + ' · ' + TYPE_NAMES[plan.type] +
      ' · kartu lawan: ' + Object.keys(CARD_INFO).filter(function (k) { return d.used[otherSeat(d.seat)].indexOf(k) >= 0; }).length + ' terpakai');
    retryFn = function () { runPlan(plan); };
    activeTrial = runTrial($('[data-rf-arena]'), {
      type: plan.type, round: plan.round, seed: plan.seed, delay: plan.delay,
      fog: plan.fogFor === d.seat, count: plan.type === 'T3' ? 4 : null,
      shield: d.cards[d.seat] === 'shield',
      offset: num(prefs().calibration, 0),
      onDone: function (res) {
        d.results[d.seat] = res;
        sfx(res.falseStart || res.missed ? 'wrong' : 'correct');
        haptic(20);
        GH.net.send('result', {
          epoch: plan.epoch, round: plan.round, fromSeat: d.seat,
          ms: num(res.ms), falseStart: !!res.falseStart, missed: !!res.missed,
          penalty: num(res.penalty), precisionBonus: num(res.precisionBonus),
          shield: d.cards[d.seat] === 'shield'
        }).catch(netError);
        paint('<div class="rf-result"><span class="eyebrow">Ronde ' + plan.round + '</span><h2>Menunggu hasil lawan…</h2>' +
          '<p class="rf-reason">Waktu efektifmu: ' + textMs(res.effective) + '</p></div>');
      }
    });
  }
  function onResult(d) {
    var duel = state.duel;
    if (!duel || d.epoch !== duel.epoch || d.round !== duel.round || duel.phase !== 'play') return;
    var seat = d.fromSeat || act(d.from);
    if (!seat) return;
    duel.results[seat] = {
      ms: Math.max(0, num(d.ms)),
      falseStart: !!d.falseStart, missed: !!d.missed,
      penalty: num(d.penalty), precisionBonus: num(d.precisionBonus)
    };
    if (duel.seat === 'host' && duel.results.host && duel.results.guest) resolveDuelRound();
  }
  function resolveDuelRound() {
    var d = state.duel;
    var plan = d.lastPlan || { round: d.round, epoch: d.epoch };
    var r = K.resolveRound(d.results.host, d.results.guest, d.cards.host, d.cards.guest);
    d.scores.host += r.awardA;
    d.scores.guest += r.awardB;
    ['host', 'guest'].forEach(function (seat) {
      var used = (r.usedA && seat === 'host') || (r.usedB && seat === 'guest');
      if (used && d.cards[seat]) { d.used[seat].push(d.cards[seat]); d.cards[seat] = null; }
    });
    var payload = {
      epoch: d.epoch, round: plan.round, awardA: r.awardA, awardB: r.awardB,
      replay: r.replay, reason: r.reason, effectiveA: r.effectiveA, effectiveB: r.effectiveB,
      scores: d.scores, used: d.used, usedA: r.usedA, usedB: r.usedB,
      effectiveHost: r.effectiveA, effectiveGuest: r.effectiveB
    };
    showRoundResult(payload);
    GH.net.send('round-end', payload).catch(netError);
    schedule(r.replay ? 2200 : 2800, function () {
      if (!state.duel || state.duel.epoch !== d.epoch) return;
      if (r.replay) { d.phase = 'match'; sendStart(); return; }
      if (d.round >= 5 && d.scores.host !== d.scores.guest) return finishDuel();
      if (d.round >= 6) return finishDuel();
      d.round += 1;
      d.phase = 'match';
      startRound();
    });
  }
  function onRoundEnd(d) {
    var duel = state.duel;
    if (!duel || d.epoch !== duel.epoch || d.round !== duel.round || duel.phase === 'finished') return;
    duel.scores = d.scores || duel.scores;
    duel.used = d.used || duel.used;
    ['host', 'guest'].forEach(function (seat) {
      var used = (d.usedA && seat === 'host') || (d.usedB && seat === 'guest');
      if (used && duel.cards[seat]) { duel.used[seat].push(duel.cards[seat]); duel.cards[seat] = null; }
    });
    duel.phase = 'result';
    showRoundResult(d);
    if (!d.replay && duel.round < 6) duel.round += 1;
  }
  function showRoundResult(r) {
    var d = state.duel;
    var myKey = d.seat === 'host' ? 'effectiveHost' : 'effectiveGuest';
    var oppKey = d.seat === 'host' ? 'effectiveGuest' : 'effectiveHost';
    var myEff = r[myKey] != null ? r[myKey] : (d.seat === 'host' ? r.effectiveA : r.effectiveB);
    var oppEff = r[oppKey] != null ? r[oppKey] : (d.seat === 'host' ? r.effectiveB : r.effectiveA);
    var won = d.seat === 'host' ? r.awardA > r.awardB : r.awardB > r.awardA;
    var max = Math.max(num(myEff), num(oppEff), 1);
    paint(
      '<div class="rf-result rf-round">' +
        '<span class="eyebrow">Ronde ' + num(r.round) + (r.replay ? ' · diulang' : '') + '</span>' +
        '<h2>' + esc(r.reason || (won ? 'Kamu menang ronde ini' : 'Ronde selesai')) + '</h2>' +
        '<div class="rf-bars2">' +
          '<div><span>Kamu · ' + textMs(myEff) + '</span><i><b style="width:' + Math.round(100 * num(myEff) / max) + '%"></b></i></div>' +
          '<div><span>Lawan · ' + textMs(oppEff) + '</span><i><b style="width:' + Math.round(100 * num(oppEff) / max) + '%"></b></i></div>' +
        '</div>' +
        '<p class="rf-reason">Poin: ' + num(d.scores.host) + ' – ' + num(d.scores.guest) +
          ' · kartu terpakai: host ' + (d.used.host || []).length + ', tamu ' + (d.used.guest || []).length + '</p>' +
        usedIcons() +
        '<p class="rf-note tiny muted">Ronde berikutnya dimulai otomatis.</p>' +
      '</div>'
    );
    haptic(35);
  }
  function finishDuel() {
    var d = state.duel;
    if (!d || d.finished) return;
    var winner = d.scores.host === d.scores.guest ? 'draw' : (d.scores.host > d.scores.guest ? 'host' : 'guest');
    if (d.seat === 'host' && GH.net.patch) {
      GH.net.patch({ status: 'finished', winner: winner, result: { scores: d.scores } }).catch(function () {});
    }
    GH.net.send('finish', { epoch: d.epoch, winner: winner }).catch(function () {});
    showFinal(winner);
  }
  function onFinish(msg) {
    var d = state.duel;
    if (!d || d.finished || (msg && msg.epoch != null && msg.epoch !== d.epoch)) return;
    showFinal(msg && msg.winner);
  }
  function showFinal(winner) {
    var d = state.duel;
    if (!d) return;
    d.finished = true;
    d.phase = 'finished';
    setGuard(false);
    var won = winner === d.seat;
    var name = opponentName();
    var profile = S.getProfile ? S.getProfile() : {};
    if (won) {
      S.addDuelWin('refleks', name, profile.avatar || '🦊');
      sfx('win');
    } else sfx('lose');
    S.recordActivity({ game: 'refleks', label: 'Duel ' + d.mode, value: num(d.scores.host) + ' – ' + num(d.scores.guest) });
    paint(
      '<div class="rf-result">' +
        '<span class="eyebrow">Hasil pertandingan</span>' +
        '<h2>' + (winner === 'draw' ? 'Seri' : (won ? 'Kamu menang!' : 'Lawan menang')) + '</h2>' +
        '<p class="rf-reason">' + esc(seatName('host')) + ' ' + num(d.scores.host) + ' – ' + num(d.scores.guest) + ' tamu · ' + esc(name) + '</p>' +
        '<div class="rf-actions">' +
          '<button class="btn btn--primary" type="button" data-rf-rematch>Rematch</button>' +
          '<button class="btn btn--ghost" type="button" data-rf-leave>Keluar</button>' +
        '</div>' +
      '</div>'
    );
  }
  function rematch() {
    var d = state.duel;
    if (!d || !GH.net.createRoom) return;
    var seed = Math.floor(Math.random() * 0x7fffffff);
    var oldCode = d.code;
    GH.net.createRoom({ mode: d.mode, seed: seed }).then(function (res) {
      if (oldCode && typeof GH.net.sendTo === 'function') {
        GH.net.sendTo(oldCode, 'rematch', { code: res.code, seed: seed, mode: d.mode }).catch(function () {});
      }
      enterRematch(res.code, seed, d.mode, 'host');
    }).catch(netError);
  }
  function onRematch(d) {
    var cur = state.duel;
    if (!cur || d.code === cur.code) return;
    enterRematch(d.code, num(d.seed, 1), d.mode || cur.mode, 'guest');
  }
  function enterRematch(code, seed, mode, seat) {
    if (GH.net.close) GH.net.close();
    var d = freshDuel(mode);
    d.code = code;
    d.seed = seed;
    d.seat = seat;
    d.phase = 'lobby';
    state.duel = d;
    GH.net.joinRoom(code).then(function () {
      history.replaceState(null, '', '#/refleks?code=' + code);
      netAttached = false;
      attachNet();
      paintLobby();
    }).catch(netError);
  }
  function onLeave(reason) {
    var d = state.duel;
    if (!d || d.finished) return;
    if (d.phase === 'play' && !d.wo) {
      d.wo = { deadline: performance.now() + 20000, timer: null };
      track(function () { if (d.wo && d.wo.timer) clearInterval(d.wo.timer); });
      footnote('Lawan putus. Menunggu 20 detik sebelum WO.');
      d.wo.timer = setInterval(function () {
        if (!state.duel || state.duel !== d || !d.wo) return clearInterval(d.wo.timer);
        if (performance.now() < d.wo.deadline) return;
        clearInterval(d.wo.timer);
        d.wo = null;
        cancelTrial();
        var r = K.resolveRound({ ms: 0, missed: true }, { ms: 0, disconnected: true }, null, null);
        if (d.seat === 'host') {
          d.scores.host += r.awardA;
          d.scores.guest += r.awardB;
          showFinal(d.scores.host > d.scores.guest ? 'host' : 'guest');
        } else UI.toast({ type: 'warning', title: 'Lawan putus', msg: 'Kemenangan WO dicatat host.' });
      }, 250);
      return;
    }
    UI.toast({ type: 'warning', title: 'Lawan keluar', msg: reason === 'disconnect' ? 'Koneksi lawan terputus.' : 'Lawan meninggalkan room.' });
    stopSession();
    bindHost();
    renderDuelHome({ skipAutoJoin: true });
  }
  function leaveRoom() {
    var d = state.duel;
    if (d && GH.net) {
      GH.net.send('leave', { reason: 'leave' }).catch(function () {});
    }
    stopSession();
    history.replaceState(null, '', '#/refleks');
    bindHost();
    renderDuelHome({ skipAutoJoin: true });
  }

  /* ---------------- Event & siklus hidup ---------------- */
  function onClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('button, [data-rf-toggle]') : null;
    if (!t || !host.contains(t)) return;
    if (t.hasAttribute('data-game-back')) { ev.preventDefault(); R.go('hub'); return; }
    if (t.hasAttribute('data-sound-toggle')) { ev.preventDefault(); if (UI.toggleSound) UI.toggleSound(); return; }
    if (t.hasAttribute('data-rf-home')) { ev.preventDefault(); renderHome(); return; }
    if (t.hasAttribute('data-rf-toggle')) {
      ev.preventDefault();
      var key = t.dataset.rfToggle;
      var patch = {};
      patch[key] = !prefs()[key];
      putPrefs(patch);
      // Perbarui status tanpa menggambar ulang layar: sesi/duel yang jalan
      // tidak boleh hilang hanya karena mengubah preferensi.
      $$('[data-rf-toggle]').forEach(function (chip) {
        var aktif = !!prefs()[chip.dataset.rfToggle];
        chip.setAttribute('aria-pressed', String(aktif));
        chip.classList.toggle('is-active', aktif);
      });
      var box = content();
      if (box) box.classList.toggle('rf--colorblind', !!prefs().colorBlind);
      return;
    }
    if (t.hasAttribute('data-rf-calibrate')) {
      ev.preventDefault();
      renderHome();
      calibrate();
      return;
    }
    if (t.hasAttribute('data-rf-mode')) {
      ev.preventDefault();
      var mode = t.dataset.rfMode;
      if (mode === 'uji') return renderUjiPicker();
      if (mode === 'maraton') return startMaraton();
      if (mode === 'harian') return startHarian();
      if (mode === 'duel') return renderDuelHome();
      if (mode === 'stat') return renderStats();
      return;
    }
    if (t.hasAttribute('data-rf-type')) { ev.preventDefault(); startUji(t.dataset.rfType); return; }
    if (t.hasAttribute('data-rf-again')) {
      ev.preventDefault();
      if (state.mode === 'uji') startUji(state.type);
      else if (state.mode === 'maraton') startMaraton();
      else if (state.mode === 'harian') startHarian();
      return;
    }
    if (t.hasAttribute('data-rf-next')) { ev.preventDefault(); var fn = state._next; state._next = null; if (fn) fn(); return; }
    if (t.hasAttribute('data-rf-share')) {
      ev.preventDefault();
      var text = state._share || '';
      if (navigator.share) navigator.share({ title: 'Duel Refleks', text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { UI.toast({ title: 'Teks disalin' }); });
      else UI.toast({ title: text });
      return;
    }
    if (t.hasAttribute('data-rf-create')) { ev.preventDefault(); createRoom(t.dataset.rfCreate); return; }
    if (t.hasAttribute('data-rf-join')) {
      ev.preventDefault();
      var input = $('[data-rf-code]');
      var code = input ? String(input.value || '').trim().toUpperCase() : '';
      if (!/^[A-Z0-9]{5}$/.test(code)) { UI.toast({ type: 'warning', title: 'Kode tidak valid', msg: 'Kode room harus 5 karakter.' }); return; }
      joinRoom(code);
      return;
    }
    if (t.hasAttribute('data-rf-copy')) {
      ev.preventDefault();
      var cd = state.duel && state.duel.code;
      if (cd && navigator.clipboard) navigator.clipboard.writeText(cd).then(function () { UI.toast({ title: 'Kode disalin', msg: cd }); });
      return;
    }
    if (t.hasAttribute('data-rf-ready')) { ev.preventDefault(); sendReady(); return; }
    if (t.hasAttribute('data-rf-card')) {
      ev.preventDefault();
      var card = t.dataset.rfCard || null;
      if (state._sendCard) { var f = state._sendCard; state._sendCard = null; f(card); }
      return;
    }
    if (t.hasAttribute('data-rf-rematch')) { ev.preventDefault(); rematch(); return; }
    if (t.hasAttribute('data-rf-leave')) { ev.preventDefault(); leaveRoom(); return; }
  }
  function onVisibility() {
    if (!document.hidden || !activeTrial || !retryFn) return;
    cancelTrial();
    var fn = retryFn;
    if (state.mode === 'duel' && state.duel && state.duel.phase === 'play' && GH.net) {
      var d = state.duel;
      GH.net.send('result', {
        epoch: d.epoch, round: d.round, fromSeat: d.seat,
        ms: 0, falseStart: false, missed: true, penalty: 0, precisionBonus: 0,
        shield: d.cards[d.seat] === 'shield'
      }).catch(function () {});
      UI.toast({ type: 'warning', title: 'Tab disembunyikan', msg: 'Percobaan dihitung tidak menekan.' });
      return;
    }
    UI.toast({ type: 'info', title: 'Percobaan dibatalkan', msg: 'Tab disembunyikan. Percobaan diulang.' });
    schedule(400, fn);
  }

  API.init = function () {
    R.register('refleks', {
      title: 'Duel Refleks',
      render: function (target, params) {
        stopSession();
        host = target;
        host.className = 'view view--game view--refleks';
        host.innerHTML = '<div class="game-shell rf-shell"><div class="game-wrap game-wrap--narrow">' +
          header() + '<div class="rf-content" data-rf-content></div></div></div>';
        bindHost();
        renderHome();
        if (params && params.code) {
          if (!isRegistered()) UI.toast({ type: 'warning', title: 'Profil diperlukan', msg: 'Gabung room butuh profil terdaftar.' });
          else joinRoom(String(params.code).toUpperCase());
        }
      },
      cleanup: stopSession
    });
  };
})();
