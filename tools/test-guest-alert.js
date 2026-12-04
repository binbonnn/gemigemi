/* =====================================================================
   Guest alert — bukti browser bahwa peringatan pemain tamu hanya tampil
   di lobby hub dan lobby tiap game, tidak pernah di state bermain aktif.

   Jalankan: node tools/serve-static.js 4173
             node tools/test-guest-alert.js
   Bukti:    docs/bukti-guest-alert.md

   Filter opsional:
     node tools/test-guest-alert.js --only=multiply
   ===================================================================== */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9247;
const BASE = 'http://127.0.0.1:4173/harness-g1g3.html?shared=1#/';
const OUT = path.resolve(__dirname, '../docs/bukti-guest-alert.md');

const ARGS = {};
process.argv.slice(2).forEach(function (arg) {
  const m = /^--([^=]+)=(.*)$/.exec(arg);
  if (m) ARGS[m[1]] = m[2];
});

const GAMES = [
  {
    route: 'multiply', label: 'G1 Perkalian 1–10', play: '.game-wrap--play .keypad',
    start: async function (c) {
      await klik(c, '[data-count="10"]');
      await klik(c, '[data-start-quiz]');
      await waitFor(c, `(() => { var s = GH.quiz.getState('multiply'); return !!(s && s.session && s.screen === 'play'); })()`, 15000, 'G1 play');
    }
  },
  {
    route: 'knowledge', label: 'G2 Pengetahuan Dasar', play: '.rapid-question',
    start: async function (c) {
      await klik(c, '[data-start-quiz]');
      await waitFor(c, `(() => { var s = GH.quiz.getState('knowledge'); return !!(s && s.rapid && s.screen === 'play'); })()`, 15000, 'G2 play');
    }
  },
  {
    route: 'advmath', label: 'G3 Perkalian Lanjutan', play: '.game-wrap--play .timed-options',
    start: async function (c) {
      await klik(c, '[data-count="10"]');
      await klik(c, '[data-start-quiz]');
      await waitFor(c, `(() => { var s = GH.quiz.getState('advmath'); return !!(s && s.session && s.screen === 'play'); })()`, 15000, 'G3 play');
    }
  },
  {
    route: 'memo', label: 'G4 Memo Mayhem', play: '.memo-shell--play [data-memo-stage]',
    start: async function (c) {
      await evaluate(c, `(() => { if (GH.memo && GH.memo.state) GH.memo.state.rounds = 2; return true; })()`);
      await klik(c, '[data-memo-mode="snapshot"]');
      await klik(c, '[data-memo-diff="easy"]');
      await klik(c, '[data-memo-start]');
      await waitFor(c, `!!(GH.memo.state && GH.memo.state.run && GH.memo.state.screen === 'play')`, 15000, 'G4 play');
    }
  },
  {
    route: 'nusantara', label: 'G5 Nusantara Sirna', play: '.ns-glass-stage',
    gate: function (c) { return dismissGate(c, '[data-ns-rotate-dismiss]'); },
    start: async function (c) {
      await waitFor(c, `(() => { var b = document.querySelector('[data-view="nusantara"] [data-ns-start]'); return !!b && !b.disabled; })()`, 15000, 'G5 start');
      await klik(c, '[data-ns-start]');
      await waitFor(c, `!!(GH.nusantara.state && GH.nusantara.state.run)`, 15000, 'G5 run');
      await sleep(200);
      await evaluate(c, `(() => { var b = document.querySelector('[data-view="nusantara"] [data-ns-ready]'); if (b && !b.disabled) b.click(); return true; })()`);
      await waitFor(c, `GH.nusantara.state.run && GH.nusantara.state.run.phase === 'battle'`, 15000, 'G5 battle');
    }
  },
  {
    route: 'refleks', label: 'G6 Duel Refleks', play: '.rf-play [data-rf-arena]',
    start: async function (c) {
      await klik(c, '[data-rf-mode="uji"]');
      await klik(c, '[data-rf-type="T1"]');
      await waitFor(c, `!!document.querySelector('[data-rf-arena]')`, 8000, 'G6 arena');
    }
  },
  {
    route: 'kata', label: 'G7 Tebak Kata Angkasa', play: '.ka-board',
    start: async function (c) {
      await klik(c, '[data-ka="panjang"][data-v="6"]');
      await klik(c, '[data-ka="latihan"]');
      await waitFor(c, `!!document.querySelector('.ka-board')`, 8000, 'G7 board');
    }
  },
  {
    route: 'susun', label: 'G8 Susun Kata', play: '[data-su-board]',
    start: async function (c) {
      await klik(c, '[data-su="mode"][data-v="bebas"]');
      await waitFor(c, `!!document.querySelector('[data-su-entry]')`, 8000, 'G8 entry');
    }
  },
  {
    route: 'piksel', label: 'G9 Piksel Prix', play: '.pk-drive [data-pk-canvas]',
    gate: function (c) { return dismissGate(c, '[data-pk-rotate-dismiss]'); },
    start: async function (c) {
      await klik(c, '[data-pk="pilih"][data-track="pesisir"]');
      await klik(c, '[data-pk="drive"]');
      await waitFor(c, `!!document.querySelector('[data-pk-canvas]')`, 8000, 'G9 canvas');
    }
  }
];

const GAMES_TO_RUN = GAMES.filter(function (g) { return !ARGS.only || g.route === ARGS.only; });

function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

class CDP {
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise(function (resolve, reject) { ws.onopen = resolve; ws.onerror = reject; });
    const c = new CDP(ws);
    ws.onmessage = function (event) { c.emit(JSON.parse(String(event.data))); };
    return c;
  }
  constructor(ws) { this.ws = ws; this.n = 1; this.pending = new Map(); }
  emit(message) {
    if (!message.id) return;
    const item = this.pending.get(message.id);
    if (!item) return;
    this.pending.delete(message.id);
    if (message.error) item.reject(new Error(JSON.stringify(message.error)));
    else item.resolve(message.result || {});
  }
  send(method, params) {
    const id = this.n++;
    return new Promise(function (resolve, reject) {
      this.pending.set(id, { resolve: resolve, reject: reject });
      this.ws.send(JSON.stringify({ id: id, method: method, params: params || {} }));
    }.bind(this));
  }
}

async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression: expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(String(r.exceptionDetails.text || 'evaluasi gagal'));
  return r.result ? r.result.value : undefined;
}

async function waitFor(cdp, expression, timeout, label) {
  const end = Date.now() + (timeout || 15000);
  let last = null;
  while (Date.now() < end) {
    try {
      const val = await evaluate(cdp, expression);
      if (val === true) return true;
      last = val;
    } catch (err) { last = err.message; }
    await sleep(100);
  }
  throw new Error('Waktu habis: ' + label + ' (' + String(last) + ')');
}

async function openRoute(cdp, route) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await cdp.send('Page.navigate', { url: 'about:blank' });
      await waitFor(cdp, `(location.href === 'about:blank' || location.href === 'chrome://newtab/') && (!document.body || !document.body.dataset.route || document.body.dataset.route === '')`, 4000, 'about:blank');
    } catch (err) { /* lanjut */ }
    await sleep(80);
    await cdp.send('Page.navigate', { url: BASE + route });
    try {
      if (route === '') {
        await waitFor(cdp, `document.readyState === 'complete' && !document.querySelector('.gh-loader-status') && !!document.querySelector('[data-view="hub"]:not([hidden])')`, 20000, 'buka hub');
      } else {
        await waitFor(cdp, `document.body.dataset.route === '${route}' && document.readyState === 'complete' && !document.querySelector('.gh-loader-status')`, 20000, 'buka ' + route);
      }
      await sleep(180);
      return;
    } catch (err) {
      if (attempt === 1) throw err;
      await sleep(250);
    }
  }
}

async function klik(cdp, selector) {
  return evaluate(cdp, `(() => { var el = document.querySelector(${JSON.stringify(selector)});
    if (!el || el.disabled) return false; el.click(); return true; })()`);
}

async function dismissGate(cdp, selector) {
  const ada = await evaluate(cdp, `(() => { var el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false; var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    el.click(); return true; })()`);
  if (ada) await sleep(180);
  return ada;
}

function visibleExpr(selector) {
  return `(() => {
    var els = Array.prototype.slice.call(document.querySelectorAll(${JSON.stringify(selector)}));
    var tampak = els.filter(function (el) {
      var r = el.getBoundingClientRect(), c = getComputedStyle(el);
      if (r.width < 1 || r.height < 1) return false;
      if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) === 0) return false;
      if (el.closest('[hidden]')) return false;
      return true;
    });
    return {
      total: els.length,
      visible: tampak.length,
      text: tampak.length ? String(tampak[0].textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 160) : ''
    };
  })()`;
}

async function snapshot(cdp) {
  return evaluate(cdp, `(() => {
    function info(selector) {
      var els = Array.prototype.slice.call(document.querySelectorAll(selector));
      var tampak = els.filter(function (el) {
        var r = el.getBoundingClientRect(), c = getComputedStyle(el);
        if (r.width < 1 || r.height < 1) return false;
        if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) === 0) return false;
        if (el.closest('[hidden]')) return false;
        return true;
      });
      return {
        total: els.length,
        visible: tampak.length,
        text: tampak.length ? String(tampak[0].textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 200) : ''
      };
    }
    var play = !!document.querySelector('.game-wrap--play, .memo-shell--play, .ns-shell--glass, .rf-play, .ka-board, [data-su-board], .pk-drive');
    return {
      route: (document.body.dataset.route || 'hub'),
      play: play,
      notice: info('.guest-notice, [data-gh-guest-notice]'),
      banner: info('[data-guest-banner]'),
      headerProfile: info('.game-head__profile')
    };
  })()`);
}

async function cekHub(cdp) {
  await openRoute(cdp, '');
  await waitFor(cdp, `!!document.querySelector('[data-view="hub"]:not([hidden])')`, 8000, 'view hub');
  await sleep(180);
  const snap = await snapshot(cdp);
  return {
    route: 'hub',
    label: 'Hub utama',
    lobby: { ok: snap.banner.visible === 1, detail: snap },
    play: null
  };
}

function statusLobby(snap) {
  var gagal = [];
  if (snap.notice.visible < 1) gagal.push('tidak ada guest notice');
  if (snap.notice.text && !/tamu/i.test(snap.notice.text)) gagal.push('teks notice bukan tamu');
  if (snap.banner.visible > 0) gagal.push('guest banner hub ikut tampil');
  return gagal;
}

function statusPlay(snap) {
  var gagal = [];
  if (snap.notice.visible > 0) gagal.push('guest notice masih tampil');
  if (snap.banner.visible > 0) gagal.push('guest banner hub masih tampil');
  if (snap.headerProfile.visible > 0) gagal.push('tombol Buat Profil header masih tampil');
  return gagal;
}

function main() {
  return new Promise(async function (resolve, reject) {
    const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'guest-alert-'));
    const edge = spawn(EDGE, [
      '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--remote-debugging-port=' + PORT, '--user-data-dir=' + profil,
      '--window-size=430,932', '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
      '--disable-features=CalculateNativeWinOcclusion', 'about:blank'
    ], { stdio: 'ignore' });

    let cdp = null;
    let target = null;
    const hasil = [];

    try {
      for (let i = 0; i < 80 && !target; i++) {
        try {
          const r = await fetch('http://127.0.0.1:' + PORT + '/json/list');
          const daftar = await r.json();
          target = daftar.find(function (t) { return t.type === 'page'; });
        } catch (err) { await sleep(150); }
      }
      if (!target) throw new Error('Edge CDP tidak siap');

      cdp = await CDP.connect(target.webSocketDebuggerUrl);
      await cdp.send('Page.enable');
      await cdp.send('Runtime.enable');
      try { await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); } catch (err) {}

      if (!ARGS.only) {
        const hub = await cekHub(cdp);
        const gagal = hub.lobby.ok ? [] : ['guest banner hub tidak tampil'];
        hub.lobby.gagal = gagal;
        hub.lobby.status = gagal.length ? 'GAGAL' : 'LULUS';
        hasil.push(hub);
        console.log(hub.lobby.status + ' — ' + hub.label + ' (banner tamu: ' + hub.lobby.detail.banner.visible + ')');
      }

      for (const game of GAMES_TO_RUN) {
        const row = { route: game.route, label: game.label, lobby: null, play: null, err: null };
        try {
          await openRoute(cdp, game.route);
          await waitFor(cdp, `!!document.querySelector('[data-view="${game.route}"]:not([hidden])')`, 8000, 'view ' + game.route);
          await evaluate(cdp, `document.fonts && document.fonts.ready ? document.fonts.ready.then(function(){ return true; }) : true`);
          await sleep(220);

          const lobbySnap = await snapshot(cdp);
          const lobbyGagal = statusLobby(lobbySnap);
          row.lobby = { status: lobbyGagal.length ? 'GAGAL' : 'LULUS', gagal: lobbyGagal, detail: lobbySnap };
          console.log(row.lobby.status + ' — ' + game.label + ' lobby (notice: ' + lobbySnap.notice.visible +
            ', banner: ' + lobbySnap.banner.visible + ')' + (lobbyGagal.length ? ' | ' + lobbyGagal.join('; ') : ''));

          await game.start(cdp);
          await waitFor(cdp, `!!document.querySelector(${JSON.stringify(game.play)})`, 8000, 'play ' + game.route);
          if (game.gate) await game.gate(cdp);
          await evaluate(cdp, `document.fonts && document.fonts.ready ? document.fonts.ready.then(function(){ return true; }) : true`);
          await sleep(320);

          const playSnap = await snapshot(cdp);
          const playGagal = statusPlay(playSnap);
          if (!playSnap.play) playGagal.push('state bermain tidak terdeteksi');
          row.play = { status: playGagal.length ? 'GAGAL' : 'LULUS', gagal: playGagal, detail: playSnap };
          console.log(row.play.status + ' — ' + game.label + ' play (notice: ' + playSnap.notice.visible +
            ', header profil: ' + playSnap.headerProfile.visible + ')' + (playGagal.length ? ' | ' + playGagal.join('; ') : ''));
        } catch (err) {
          row.err = err.message || String(err);
          console.log('ERROR — ' + game.label + ' | ' + row.err);
        }
        hasil.push(row);
      }

      const gagal = [];
      hasil.forEach(function (row) {
        if (row.err) { gagal.push(row.label + ': ERROR ' + row.err); return; }
        if (row.lobby && row.lobby.status !== 'LULUS') gagal.push(row.label + ' lobby: ' + row.lobby.gagal.join(', '));
        if (row.play && row.play.status !== 'LULUS') gagal.push(row.label + ' play: ' + row.play.gagal.join(', '));
      });
      const total = hasil.reduce(function (n, row) { return n + (row.play !== null ? 2 : 1); }, 0);
      const lulus = total - gagal.length;

      const baris = hasil.map(function (row) {
        if (row.err) return '| ' + row.label + ' | - | - | **ERROR** | ' + row.err + ' |';
        if (!row.play) {
          const d = row.lobby.detail;
          return '| ' + row.label + ' | ' + (d.banner.visible === 1 ? 'ya' : 'tidak') + ' | - | - | ' + row.lobby.status + ' |';
        }
        return '| ' + row.label + ' | ' +
          (row.lobby.detail.notice.visible > 0 ? 'ya' : 'tidak') + ' | ' +
          (row.play.detail.notice.visible > 0 ? 'ya' : 'tidak') + ' | ' +
          (row.play.detail.headerProfile.visible > 0 ? 'ya' : 'tidak') + ' | ' +
          (row.lobby.status === 'LULUS' && row.play.status === 'LULUS' ? 'LULUS' : 'GAGAL') + ' |';
      }).join('\n');

      const isi = '# Bukti guest alert\n\n' +
        'Dihasilkan oleh `node tools/test-guest-alert.js` dengan Edge headless + CDP pada ' + new Date().toISOString() + '.\n\n' +
        'Runner memakai `harness-g1g3.html` tanpa `registered=1`, jadi identitas yang diuji adalah tamu. ' +
        'Setiap game dibuka pada lobby, lalu state bermain aktif dijalankan memakai alur asli game. ' +
        'Gerbang rotasi G5/G9 ditutup otomatis sebelum pemeriksaan state bermain.\n\n' +
        '## Ringkasan\n\n' +
        '- Total pemeriksaan: **' + total + '**\n' +
        '- Lulus: **' + lulus + '**\n' +
        '- Gagal: **' + gagal.length + '**\n\n' +
        'Kriteria lobby: guest notice tampil dan berisi kata "tamu", banner hub tidak ikut tampil. ' +
        'Kriteria state bermain: tidak ada guest notice, banner hub, atau tombol "Buat Profil" di header.\n\n' +
        '## Matriks\n\n' +
        '| Layar | Guest notice lobby | Guest notice play | Tombol profil header play | Status |\n' +
        '|---|---|---|---|---|\n' + baris + '\n\n' +
        '## Temuan\n\n' + (gagal.length ? gagal.map(function (g) { return '- ' + g; }).join('\n') : '- Tidak ada pelanggaran aturan guest alert.') + '\n\n' +
        '## Catatan\n\n' +
        'Uji ini memeriksa komponen guest alert (`.guest-notice`, `[data-gh-guest-notice]`, `[data-guest-banner]`, `.game-head__profile`) ' +
        'pada DOM Edge headless. Notifikasi gameplay seperti feedback jawaban, status ronde, konfirmasi, dan hasil permainan tidak termasuk ' +
        'komponen yang diuji dan tetap dipertahankan. Verifikasi perangkat fisik dan dua klien nyata belum tercakup.\n';

      fs.writeFileSync(OUT, isi, 'utf8');
      console.log('\nBukti ditulis: ' + OUT);
      console.log('Ringkasan: ' + lulus + '/' + total + ' LULUS');
      if (gagal.length) {
        process.exitCode = 1;
        console.log('\nTemuan:\n' + gagal.join('\n'));
      }
    } catch (err) {
      reject(err);
    } finally {
      try { if (cdp && cdp.ws) cdp.ws.close(); } catch (err) {}
      try { edge.kill(); } catch (err) {}
      await sleep(250);
      try { fs.rmSync(profil, { recursive: true, force: true }); } catch (err) {}
      resolve();
    }
  });
}

main().catch(function (err) {
  console.error(err);
  process.exitCode = 1;
});
