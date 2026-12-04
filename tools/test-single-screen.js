/* =====================================================================
   Single screen — bukti browser bahwa state bermain tiap game muat di
   satu layar: tidak ada overflow halaman, tidak ada kontrol keluar
   viewport, dan isi shell tidak terpotong.

   Jalankan: node tools/serve-static.js 4173
             node tools/test-single-screen.js
   Bukti:    docs/bukti-single-screen.md

   Filter opsional:
     node tools/test-single-screen.js --vp=320 --only=multiply
   ===================================================================== */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9241;
const GUEST = process.argv.indexOf('--guest') >= 0;
const BASE = GUEST
  ? 'http://127.0.0.1:4173/harness-g1g3.html?shared=1#/'
  : 'http://127.0.0.1:4173/harness-g1g3.html?registered=1&uid=uji-single-screen&shared=1#/';
const OUT = path.resolve(__dirname, GUEST ? '../docs/bukti-single-screen-guest.md' : '../docs/bukti-single-screen.md');

const ARGS = {};
process.argv.slice(2).forEach(function (arg) {
  const m = /^--([^=]+)=(.*)$/.exec(arg);
  if (m) ARGS[m[1]] = m[2];
});

const ALL_VIEWPORTS = [
  { width: 320, height: 568, label: '320×568', portrait: true },
  { width: 360, height: 640, label: '360×640', portrait: true },
  { width: 375, height: 667, label: '375×667', portrait: true },
  { width: 390, height: 844, label: '390×844', portrait: true },
  { width: 412, height: 915, label: '412×915', portrait: true },
  { width: 430, height: 932, label: '430×932', portrait: true },
  { width: 844, height: 390, label: '844×390', portrait: false },
  { width: 1280, height: 800, label: '1280×800', portrait: false, desktop: true }
];

const VIEWPORTS = ALL_VIEWPORTS.filter(function (vp) {
  return !ARGS.vp || vp.label.indexOf(ARGS.vp) === 0;
});

const GAMES = [
  {
    route: 'multiply', label: 'G1 Perkalian 1–10', play: '.game-wrap--play .keypad',
    focus: ['.quiz-play-top', '.question-panel', '.keypad-panel'],
    start: async function (c) {
      await klik(c, '[data-count="10"]');
      await klik(c, '[data-start-quiz]');
      await waitFor(c, `(() => { var s = GH.quiz.getState('multiply'); return !!(s && s.session && s.screen === 'play'); })()`, 15000, 'G1 play');
    }
  },
  {
    route: 'knowledge', label: 'G2 Pengetahuan Dasar', play: '.rapid-question',
    focus: ['.rapid-question', '.rapid-options'],
    boxes: ['.game-shell', '.game-head', '.game-wrap', '.rapid-top', '.rapid-gain', '.rapid-grid', '.rapid-question', '.rapid-question h2', '.rapid-options', '.rapid-feedback', '.rapid-helpers', '.rapid-side', '.streak-panel', '.explanation-panel'],
    start: async function (c) {
      await klik(c, '[data-start-quiz]');
      await waitFor(c, `(() => { var s = GH.quiz.getState('knowledge'); return !!(s && s.rapid && s.screen === 'play'); })()`, 15000, 'G2 play');
    }
  },
  {
    route: 'advmath', label: 'G3 Perkalian Lanjutan', play: '.game-wrap--play .timed-options',
    focus: ['.quiz-play-top', '.question-panel', '.timed-options'],
    boxes: ['.game-shell', '.game-head', '.game-wrap', '.quiz-play-top', '.quiz-timebar', '.quiz-play-grid', '.question-panel', '.timed-question', '.timed-options', '.hint-actions', '.advmath-hint-btn'],
    start: async function (c) {
      await klik(c, '[data-count="10"]');
      await klik(c, '[data-start-quiz]');
      await waitFor(c, `(() => { var s = GH.quiz.getState('advmath'); return !!(s && s.session && s.screen === 'play'); })()`, 15000, 'G3 play');
    }
  },
  {
    route: 'memo', label: 'G4 Memo Mayhem', play: '.memo-shell--play [data-memo-stage]',
    focus: ['.memo-hud', '.memo-play'],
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
    focus: ['.ns-glass-stage'],
    probe: '.ns-glass-stage',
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
    focus: ['.rf-hud', '.rf-arena'],
    start: async function (c) {
      await klik(c, '[data-rf-mode="uji"]');
      await klik(c, '[data-rf-type="T1"]');
      await waitFor(c, `!!document.querySelector('[data-rf-arena]')`, 8000, 'G6 arena');
    }
  },
  {
    route: 'kata', label: 'G7 Tebak Kata Angkasa', play: '.ka-board',
    focus: ['.ka-playhead', '.ka-status', '.ka-board', '.ka-entry', '.ka-keyboard'],
    boxes: ['.game-shell', '.game-head', '.game-wrap', '.ka-content', '.ka-content .game-head', '.ka-playhead', '.ka-status', '.ka-modifier', '.ka-modules', '.ka-board', '.ka-entry', '.ka-keyboard', '.ka-keyrow', '.ka-key', '.ka-legend'],
    start: async function (c) {
      // Kasus terberat: pilih kata 6 huruf agar papan butuh baris paling banyak.
      await klik(c, '[data-ka="panjang"][data-v="6"]');
      await klik(c, '[data-ka="latihan"]');
      await waitFor(c, `!!document.querySelector('.ka-board')`, 8000, 'G7 board');
    }
  },
  {
    route: 'susun', label: 'G8 Susun Kata', play: '[data-su-board]',
    focus: ['.su-playhead', '.su-bars', '.su-found', '[data-su-entry]', '.su-controls', '[data-su-board]'],
    boxes: ['.game-shell', '.game-head', '.game-wrap', '.su-content', '.su-playhead', '.su-bars', '.su-found', '.su-hints', '[data-su-entry]', '.su-note', '[data-su-board]', '.su-controls'],
    start: async function (c) {
      await klik(c, '[data-su="mode"][data-v="bebas"]');
      await waitFor(c, `!!document.querySelector('[data-su-entry]')`, 8000, 'G8 entry');
    }
  },
  {
    route: 'piksel', label: 'G9 Piksel Prix', play: '.pk-drive [data-pk-canvas]',
    gate: function (c) { return dismissGate(c, '[data-pk-rotate-dismiss]'); },
    focus: ['.pk-drive', '[data-pk-stage]', '.pk-controls'],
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

async function setViewport(cdp, vp) {
  const screenOrientation = vp.portrait
    ? { angle: 0, type: 'portraitPrimary' }
    : { angle: 90, type: 'landscapePrimary' };
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: vp.width, height: vp.height, deviceScaleFactor: 2, mobile: true,
    screenWidth: vp.width, screenHeight: vp.height, screenOrientation: screenOrientation
  });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await sleep(120);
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
      await waitFor(cdp, `document.body.dataset.route === '${route}' && document.readyState === 'complete' && !document.querySelector('.gh-loader-status')`, 20000, 'buka ' + route);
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
  if (ada) await sleep(220);
  return ada;
}

async function frame(cdp) {
  await evaluate(cdp, `new Promise(function (r) {
    requestAnimationFrame(function () { requestAnimationFrame(function () { r(true); }); }); })`);
  await sleep(80);
}

/* Tunggu sampai posisi elemen bermain benar-benar diam (animasi masuk dan
   reflow selesai) sebelum mengukur, supaya hasil tidak flaky. */
async function stableLayout(cdp, selector, timeout) {
  const expr = `(() => {
    var el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return '';
    var r = el.getBoundingClientRect();
    return [r.left, r.top, r.right, r.bottom, window.innerWidth, window.innerHeight]
      .map(function (n) { return Math.round(n * 10) / 10; }).join(',');
  })()`;
  const end = Date.now() + (timeout || 2500);
  let prev = null, sama = 0;
  while (Date.now() < end) {
    const now = await evaluate(cdp, expr);
    if (now && now === prev) {
      sama += 1;
      if (sama >= 2) return true;
    } else {
      prev = now;
      sama = 0;
    }
    await sleep(120);
  }
  return false;
}

async function measure(cdp, game) {
  const focusJson = JSON.stringify(game.focus || []);
  return evaluate(cdp, `(() => {
    var root = document.documentElement, body = document.body;
    var w = window.innerWidth, h = window.innerHeight;
    var view = document.querySelector('[data-view]:not([hidden])') || document;
    var tampak = function (el) {
      var r = el.getBoundingClientRect(), c = getComputedStyle(el);
      if (r.width < 1 || r.height < 1) return false;
      if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) === 0) return false;
      if (el.closest('[hidden]')) return false;
      return true;
    };
    var dikecualikan = function (el) {
      if (el.classList && el.classList.contains('skip-link')) return true;
      return !!el.closest('.modal, .pk-debug, .ns-glass-rotate, [data-pk-rotate], [data-pk-debug], .skip-link');
    };
    var semua = Array.prototype.slice.call(document.querySelectorAll(
      'button, a[href], input, select, textarea, [role="button"], [role="application"], [tabindex="0"]'));
    var kontrol = [], luar = [];
    semua.forEach(function (el) {
      if (!tampak(el)) return;
      var r = el.getBoundingClientRect();
      var item = {
        tag: el.tagName.toLowerCase(),
        teks: String(el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 30),
        kiri: Math.round(r.left), kanan: Math.round(r.right),
        atas: Math.round(r.top), bawah: Math.round(r.bottom),
        w: Math.round(r.width), h: Math.round(r.height)
      };
      kontrol.push(item);
      if (dikecualikan(el)) return;
      var keluar = r.left < -1 || r.right > w + 1 || r.top < -1 || r.bottom > h + 1;
      if (keluar) luar.push(item);
    });
    var kecil = kontrol.filter(function (k) { return k.w > 0 && (k.w < 43 || k.h < 43); });
    var shell = view.querySelector('.game-shell, .pk-shell');
    var fokus = [];
    (${focusJson}).forEach(function (sel) {
      var el = view.querySelector(sel);
      if (!el) { fokus.push({ sel: sel, ada: false }); return; }
      var r = el.getBoundingClientRect();
      fokus.push({
        sel: sel, ada: true,
        atas: Math.round(r.top), bawah: Math.round(r.bottom),
        tinggi: Math.round(r.height), lebar: Math.round(r.width),
        gulirIsi: el.scrollHeight, tampakIsi: el.clientHeight,
        terpotong: el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible'
      });
    });
    var luber = [];
    var probeSel = ${JSON.stringify(game.probe || '')};
    var probe = probeSel ? view.querySelector(probeSel) : null;
    if (probe) {
      var nodeList = probe.querySelectorAll('*');
      for (var pi = 0; pi < nodeList.length; pi++) {
        var pel = nodeList[pi];
        var ptop = 0, pnode = pel;
        while (pnode && pnode !== probe) { ptop += pnode.offsetTop; pnode = pnode.offsetParent; }
        if (pnode !== probe) continue;
        var pbottom = ptop + pel.offsetHeight;
        if (pbottom > probe.clientHeight + 0.5) {
          luber.push({
            tag: pel.tagName.toLowerCase(),
            kelas: String(pel.className || '').slice(0, 80),
            induk: String((pel.parentNode && pel.parentNode.className) || '').slice(0, 80),
            pos: getComputedStyle(pel).position,
            atas: Math.round(ptop), bawah: Math.round(pbottom),
            tinggi: Math.round(pel.offsetHeight)
          });
        }
      }
    }
    var boxes = [];
    (${JSON.stringify(ARGS.dump ? (game.boxes || []) : [])}).forEach(function (sel) {
      var el = view.querySelector(sel);
      if (!el) { boxes.push({ sel: sel, ada: false }); return; }
      var r = el.getBoundingClientRect();
      var c = getComputedStyle(el);
      boxes.push({
        sel: sel, atas: Math.round(r.top), bawah: Math.round(r.bottom),
        tinggi: Math.round(r.height), lebar: Math.round(r.width),
        pad: c.paddingTop + '/' + c.paddingBottom,
        margin: c.marginTop + '/' + c.marginBottom,
        display: c.display, overflow: c.overflowY
      });
    });
    return {
      rute: body.dataset.route,
      lebar: w, tinggi: h,
      scrollW: Math.max(root.scrollWidth, body.scrollWidth),
      scrollH: Math.max(root.scrollHeight, body.scrollHeight),
      shellGulir: shell ? shell.scrollHeight : 0,
      shellTinggi: shell ? shell.clientHeight : 0,
      shellTerpotong: !!(shell && shell.scrollHeight > shell.clientHeight + 1),
      kontrol: kontrol.length,
      kecilTotal: kecil.length,
      kecilContoh: kecil.slice(0, 4),
      luarTotal: luar.length,
      luar: luar.slice(0, 8),
      fokus: fokus,
      boxes: boxes,
      luber: luber.slice(0, 20)
    };
  })()`);
}

function statusOf(m) {
  const gagal = [];
  if (m.scrollW > m.lebar + 1) gagal.push('overflow-x');
  if (m.scrollH > m.tinggi + 1) gagal.push('overflow-y');
  if (m.luarTotal > 0) gagal.push('kontrol luar');
  if (m.shellTerpotong) gagal.push('isi terpotong');
  return gagal.length ? 'GAGAL' : 'LULUS';
}

function main() {
  return new Promise(async function (resolve, reject) {
    const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'single-screen-'));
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

      for (const vp of VIEWPORTS) {
        await setViewport(cdp, vp);
        for (const game of GAMES_TO_RUN) {
          let row = { vp: vp.label, vpObj: vp, game: game, ok: false, err: null, m: null, gate: false };
          try {
            await openRoute(cdp, game.route);
            await waitFor(cdp, `!!document.querySelector('[data-view="${game.route}"]:not([hidden])')`, 8000, 'view ' + game.route);
            await game.start(cdp);
            await waitFor(cdp, `!!document.querySelector(${JSON.stringify(game.play)})`, 8000, 'play ' + game.route);
            if (game.gate) row.gate = await game.gate(cdp);
            await evaluate(cdp, `document.fonts && document.fonts.ready ? document.fonts.ready.then(function(){ return true; }) : true`);
            await frame(cdp);
            // Tunggu animasi masuk (260 ms) selesai agar yang diukur adalah tata letak final.
            await sleep(360);
            // Sampler posisi: jangan ukur saat masih ada animasi/reflow yang bergerak.
            await stableLayout(cdp, game.play);
            await frame(cdp);
            row.m = await measure(cdp, game);
            row.ok = statusOf(row.m) === 'LULUS';
            if (ARGS.shot) {
              const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
              const file = path.join(os.tmpdir(), 'single-screen-' + game.route + '-' + vp.width + 'x' + vp.height + '.png');
              fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
              row.shot = file;
            }
          } catch (err) {
            row.err = err.message;
          }
          hasil.push(row);
          if (ARGS.dump && row.m && row.m.boxes && row.m.boxes.length) {
            console.log('  boxes: ' + JSON.stringify(row.m.boxes));
          }
          if (ARGS.dump && row.m && row.m.luber && row.m.luber.length) {
            console.log('  luber: ' + JSON.stringify(row.m.luber));
          }
          if (row.shot) console.log('  shot: ' + row.shot);
          const label = row.err ? 'ERROR: ' + row.err
            : (statusOf(row.m) + (row.m.luarTotal ? ' (' + row.m.luarTotal + ' kontrol luar)' : '') +
               ' ' + row.m.scrollW + 'x' + row.m.scrollH + ' / ' + row.m.lebar + 'x' + row.m.tinggi);
          console.log(vp.label + ' · ' + game.label + ' → ' + label);
        }
      }

      const lulus = hasil.filter(function (r) { return r.ok; }).length;
      const gagal = hasil.filter(function (r) { return !r.ok; });
      const baris = hasil.map(function (r) {
        if (r.err) return '| ' + r.game.label + ' | ' + r.vp + ' | - | - | - | - | **ERROR** |';
        const m = r.m;
        return '| ' + r.game.label + ' | ' + r.vp + ' | ' +
          m.scrollW + ' / ' + m.lebar + ' | ' +
          m.scrollH + ' / ' + m.tinggi + ' | ' +
          m.luarTotal + ' | ' +
          (m.shellTerpotong ? 'ya' : 'tidak') + ' | ' +
          statusOf(m) + ' |';
      }).join('\n');

      const temuan = [];
      gagal.forEach(function (r) {
        if (r.err) { temuan.push('- ' + r.vp + ' ' + r.game.label + ': ERROR ' + r.err); return; }
        const m = r.m;
        if (m.scrollW > m.lebar + 1) temuan.push('- ' + r.vp + ' ' + r.game.label + ': overflow horizontal ' + m.scrollW + ' > ' + m.lebar);
        if (m.scrollH > m.tinggi + 1) temuan.push('- ' + r.vp + ' ' + r.game.label + ': overflow vertikal ' + m.scrollH + ' > ' + m.tinggi);
        if (m.shellTerpotong) temuan.push('- ' + r.vp + ' ' + r.game.label + ': isi shell terpotong (' + m.shellGulir + ' > ' + m.shellTinggi + ')');
        if (m.luarTotal) temuan.push('- ' + r.vp + ' ' + r.game.label + ': ' + m.luarTotal + ' kontrol keluar viewport, contoh ' + JSON.stringify(m.luar.slice(0, 3)));
      });

      const fokusLines = [];
      hasil.forEach(function (r) {
        if (!r.m || !r.m.fokus) return;
        r.m.fokus.forEach(function (f) {
          if (f.ada && f.terpotong) fokusLines.push('- ' + r.vp + ' ' + r.game.label + ' `' + f.sel + '` terpotong (' + f.gulirIsi + ' > ' + f.tampakIsi + ')');
        });
      });

      const isi = '# Bukti single-screen gameplay' + (GUEST ? ' (tamu)' : '') + '\n\n' +
        'Dihasilkan oleh `node tools/test-single-screen.js' + (GUEST ? ' --guest' : '') + '` dengan Edge headless + CDP pada ' + new Date().toISOString() + '.\n\n' +
        (GUEST ? 'Mode identitas: **tamu** (tanpa profil terdaftar).\n\n' : '') +
        'Runner memakai `harness-g1g3.html` (stub Firestore/Auth) dan menjalankan state bermain asli tiap game: ' +
        'G1–G3 kuis, G4 Memo, G5 battle, G6 arena, G7 papan kata, G8 papan susun, G9 kanvas mengemudi. ' +
        'Gerbang rotasi G5/G9 ditutup otomatis sebelum pengukuran.\n\n' +
        '## Ringkasan\n\n' +
        '- Total kombinasi game × viewport: **' + hasil.length + '**\n' +
        '- Lulus: **' + lulus + '**\n' +
        '- Gagal: **' + gagal.length + '**\n' +
        '- Viewport: ' + VIEWPORTS.map(function (v) { return v.label; }).join(', ') + '\n\n' +
        'Ambang: `scrollWidth > lebar + 1` dan `scrollHeight > tinggi + 1` dianggap gagal. ' +
        'Kontrol interaktif yang terlihat juga harus berada di dalam viewport. ' +
        'Isi `.game-shell` yang melebihi tinggi shell dianggap terpotong.\n\n' +
        '## Matriks game × viewport\n\n' +
        '| Game | Viewport | scrollW / lebar | scrollH / tinggi | Kontrol luar | Shell terpotong | Status |\n' +
        '|---|---|---|---|---|---|---|\n' + baris + '\n\n' +
        '## Temuan\n\n' + (temuan.length ? temuan.join('\n') : '- Tidak ada overflow atau kontrol keluar viewport.') + '\n\n' +
        (fokusLines.length ? '### Wadah yang isinya terpotong\n\n' + fokusLines.join('\n') + '\n\n' : '') +
        '## Catatan\n\n' +
        'Uji ini mengukur geometri DOM di Edge headless dengan emulasi perangkat. ' +
        'Sentuh fisik, keyboard virtual nyata, notch/ safe-area perangkat asli, dan dua klien nyata belum tercakup. ' +
        'G5 dan G9 memang menampilkan gerbang rotasi di ponsel portrait; gerbang ditutup otomatis agar panggung bermain tetap terukur.\n';

      fs.writeFileSync(OUT, isi, 'utf8');
      console.log('\nBukti ditulis: ' + OUT);
      console.log('Ringkasan: ' + lulus + '/' + hasil.length + ' LULUS');
      if (gagal.length) {
        process.exitCode = 1;
        console.log('\nTemuan:\n' + temuan.join('\n'));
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
