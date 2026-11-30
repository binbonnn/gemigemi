/* =====================================================================
   T3 — Verifikasi browser: tautan langsung dan refresh semua rute.
   Jalankan: node tools/serve-static.js 4173  (di terminal lain)
             node tools/test-lazy-routes.js
   Memakai Edge headless + CDP, mengikuti pola tools/debug-page.js.
   Bukti ditulis ke docs/bukti-t3-rute.md.
   ===================================================================== */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9231;
const BASE = 'http://127.0.0.1:4173/harness-g1g3.html?registered=1&uid=uji-lazy-route&shared=1#/';
const OUT = path.resolve(__dirname, '../docs/bukti-t3-rute.md');

const ROUTES = [
  { route: 'hub', module: 'GH.app', label: 'Beranda' },
  { route: 'multiply', module: 'GH.quiz', label: 'Perkalian 1–10' },
  { route: 'knowledge', module: 'GH.bank.knowledge', label: 'Pengetahuan Dasar' },
  { route: 'advmath', module: 'GH.bank.advmath', label: 'Perkalian Lanjutan' },
  { route: 'memo', module: 'GH.memo', label: 'Memo Mayhem' },
  { route: 'nusantara', module: 'GH.nusantara', label: 'Nusantara Sirna' },
  { route: 'refleks', module: 'GH.refleks', label: 'Duel Refleks' },
  { route: 'kata', module: 'GH.kata && GH.kataWords', label: 'Tebak Kata Angkasa' },
  { route: 'susun', module: 'GH.susun && GH.susunWords', label: 'Susun Kata' },
  { route: 'piksel', module: 'GH.piksel', label: 'Piksel Prix' }
];

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

class CDP {
  static async connect(u) {
    const ws = new WebSocket(u);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new CDP(ws);
    ws.onmessage = ev => { c.emit(JSON.parse(String(ev.data))); };
    return c;
  }
  constructor(ws) { this.ws = ws; this.n = 1; this.p = new Map(); this.ls = []; }
  emit(m) {
    if (m.id) {
      const i = this.p.get(m.id);
      if (!i) return;
      this.p.delete(m.id);
      m.error ? i.rej(new Error(JSON.stringify(m.error))) : i.res(m.result || {});
    } else if (m.method) this.ls.slice().forEach(f => f(m));
  }
  on(f) { this.ls.push(f); }
  send(method, params) {
    const id = this.n++;
    return new Promise((res, rej) => {
      this.p.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params: params || {} }));
    });
  }
}

async function ev(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { __error: r.exceptionDetails.text || 'exception' };
  return r.result ? r.result.value : undefined;
}

async function waitFor(cdp, expression, timeoutMs) {
  const end = Date.now() + (timeoutMs || 12000);
  let last;
  while (Date.now() < end) {
    last = await ev(cdp, expression);
    if (last === true) return true;
    await sleep(150);
  }
  return false;
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-lazy-'));
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-sandbox',
    '--user-data-dir=' + tmp, '--remote-debugging-port=' + PORT, 'about:blank'
  ], { stdio: 'ignore' });

  let cdp;
  try {
    let targets = null;
    for (let i = 0; i < 100; i++) {
      try {
        const res = await fetch('http://127.0.0.1:' + PORT + '/json/list');
        const list = await res.json();
        if (list.some(t => t.type === 'page')) { targets = list; break; }
      } catch (e) { /* retry */ }
      await sleep(200);
    }
    if (!targets) throw new Error('Edge tidak menyediakan target page.');
    const page = targets.find(t => t.type === 'page');
    cdp = await CDP.connect(page.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');

    let logs = [];
    let currentRoute = '';
    cdp.on(m => {
      if (m.method === 'Page.frameNavigated' && m.params.frame.url.includes('harness-g1g3.html')) {
        logs = [];
      } else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
        logs.push(m.params.type + ': ' + m.params.args.map(a => a.value !== undefined ? a.value : (a.description || a.type)).join(' ').slice(0, 240));
      } else if (m.method === 'Runtime.exceptionThrown') {
        var d = m.params.exceptionDetails || {};
        var detail = (d.exception && (d.exception.description || d.exception.value)) ||
          (d.exception && d.exception.type) || d.text || '';
        logs.push('exception: ' + String(detail).slice(0, 400));
      }
    });

    const rows = [];
    for (const item of ROUTES) {
      currentRoute = item.route;
      await cdp.send('Page.navigate', { url: BASE + item.route });
      const ready = await waitFor(cdp, `(() => {
        var g = window.GH || {};
        var view = document.querySelector('[data-view="${item.route}"]');
        return document.readyState === 'complete' &&
          document.body.dataset.route === '${item.route}' &&
          !!view && !view.hidden &&
          !document.querySelector('.gh-loader-status') &&
          (function () { try { return !!(${item.module}); } catch (e) { return false; } })();
      })()`, 15000);
      await sleep(350);
      const info = await ev(cdp, `(() => {
        var view = document.querySelector('[data-view="${item.route}"]');
        var lazy = ['js/data/knowledge.js','js/data/advmath.js','js/data/words.js','js/data/susun-words.js','js/game-refleks.js','js/game-kata.js','js/game-susun.js','js/game-piksel.js'];
        var dimuat = lazy.filter(function (u) { return window.GH && GH.loader && GH.loader.isLoaded(u); });
        return {
          teks: view ? view.textContent.replace(/\\s+/g, ' ').trim().length : 0,
          skrip: document.scripts.length,
          dimuat: dimuat,
          loaderVersion: window.GH && GH.loader ? GH.loader.version() : null
        };
      })()`);
      const diag = await ev(cdp, `(() => { var v = document.querySelector('[data-view="${item.route}"]');
        var n = { refleks: 'refleks', kata: 'kata', susun: 'susun', piksel: 'piksel' }['${item.route}'];
        return {
        rute: document.body && document.body.dataset.route, siap: document.readyState,
        tersembunyi: v ? v.hidden : null, muat: !!document.querySelector('.gh-loader-status'),
        modul: n ? (window.GH && GH[n] ? typeof GH[n].init : 'tidak ada') : 'eager',
        kataWords: !!(window.GH && GH.kataWords), susunWords: !!(window.GH && GH.susunWords),
        err: window.GH && GH.loader && GH.loader.lastError ? GH.loader.lastError.message : null
      }; })()`);
      rows.push({
        route: item.route,
        label: item.label,
        siap: ready,
        ...info,
        diag,
        logs: logs.slice()
      });
      console.log((ready ? 'LULUS' : 'GAGAL') + ' — ' + item.route + ' | teks=' + info.teks +
        ' skrip=' + info.skrip + ' log=' + logs.length + (ready ? '' : ' | ' + JSON.stringify(diag)));
      if (logs.length) console.log('   log: ' + logs.join(' / '));
    }

    // Refresh di rute yang sedang aktif (mensimulasikan refresh halaman game).
    const refresh = [];
    for (const route of ['refleks', 'kata', 'susun', 'piksel', 'multiply']) {
      currentRoute = route;
      await cdp.send('Page.navigate', { url: BASE + route });
      await waitFor(cdp, `document.body.dataset.route === '${route}' && !document.querySelector('.gh-loader-status')`, 15000);
      logs = [];
      const before = await ev(cdp, '({ href: location.href, hash: location.hash, state: history.state })');
      // location.reload() mempertahankan fragmen #/rute; Page.reload CDP tidak.
      await ev(cdp, 'location.reload()');
      const ready = await waitFor(cdp, `(() => {
        var view = document.querySelector('[data-view="${route}"]');
        return document.readyState === 'complete' && document.body.dataset.route === '${route}' &&
          !!view && !view.hidden && !document.querySelector('.gh-loader-status');
      })()`, 15000);
      await sleep(350);
      const diag = await ev(cdp, `(() => { var v = document.querySelector('[data-view="${route}"]'); return {
        hash: location.hash, rute: document.body && document.body.dataset.route,
        siap: document.readyState, tersembunyi: v ? v.hidden : null,
        muat: !!document.querySelector('.gh-loader-status'),
        modul: (function () { var n = { refleks: 'refleks', kata: 'kata', susun: 'susun', piksel: 'piksel' }['${route}']; return n ? (window.GH && GH[n] ? typeof GH[n].init : 'tidak ada') : 'eager'; })(),
        kataWords: !!(window.GH && GH.kataWords), susunWords: !!(window.GH && GH.susunWords),
        err: window.GH && GH.loader && GH.loader.lastError ? GH.loader.lastError.message : null
      }; })()`);
      refresh.push({ route, siap: ready, before, diag, logs: logs.slice() });
      console.log((ready ? 'LULUS' : 'GAGAL') + ' — refresh ' + route + ' | log=' + logs.length +
        (ready ? '' : ' | sebelum=' + JSON.stringify(before) + ' sesudah=' + JSON.stringify(diag)));
      if (logs.length) console.log('   log: ' + logs.join(' / '));
    }

    const gagal = rows.filter(r => !r.siap || r.teks < 40 || r.logs.length) .length +
      refresh.filter(r => !r.siap || r.logs.length).length;

    const lines = [
      '# Bukti T3 — tautan langsung dan refresh semua rute',
      '',
      'Dihasilkan oleh `node tools/test-lazy-routes.js` memakai Edge headless + CDP',
      'terhadap `harness-g1g3.html` pada `http://127.0.0.1:4173/` pada ' + new Date().toISOString() + '.',
      'Log console tipe `error`/`warning` dan exception dikumpulkan per rute.',
      '',
      '| Rute | Label | Tautan langsung | Panjang teks | # skrip di DOM | Skrip malas termuat | Error/warning console |',
      '|---|---|---:|---:|---:|---|---|'
    ];
    rows.forEach(r => lines.push('| `#/' + r.route + '` | ' + r.label + ' | ' + (r.siap ? 'LULUS' : 'GAGAL') +
      ' | ' + r.teks + ' | ' + r.skrip + ' | ' + ((r.dimuut || []).join(', ') || '—') + ' | ' +
      (r.logs.length ? r.logs.join(' / ') : '0') + ' |'));
    lines.push('', '## Refresh halaman saat berada di rute', '',
      '| Rute | Refresh | Error/warning console |', '|---|---|---|');
    refresh.forEach(r => lines.push('| `#/' + r.route + '` | ' + (r.siap ? 'LULUS' : 'GAGAL') + ' | ' +
      (r.logs.length ? r.logs.join(' / ') : '0') + ' |'));
    lines.push('', '**Ringkasan:** ' + (gagal ? 'GAGAL — ' + gagal + ' pemeriksaan bermasalah' : 'LULUS — 15 pemeriksaan bersih') + '.',
      '', 'Versi pemuat: `' + (rows[0] && rows[0].loaderVersion) + '`.', '');
    fs.writeFileSync(OUT, lines.join('\n'), 'utf8');
    console.log('\nBukti ditulis: ' + OUT);
    console.log('Ringkasan: ' + (gagal ? 'GAGAL (' + gagal + ')' : 'LULUS'));
    process.exitCode = gagal ? 1 : 0;
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    if (cdp) { try { cdp.ws.close(); } catch (e) { /* ignore */ } }
    proc.kill();
    // Profil Edge sementara bisa ratusan MB; buang setelah uji selesai.
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

main();
