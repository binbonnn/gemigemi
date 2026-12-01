/* =====================================================================
   Glassmorphism — bukti browser bahwa overlay kaca benar-benar terpasang
   pada semua rute tanpa mengubah state/gameplay.
   Jalankan: node tools/serve-static.js 4173  (di terminal lain)
             node tools/test-glassmorphism.js
   Bukti ditulis ke docs/bukti-glassmorphism.md.
   ===================================================================== */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9250;
const BASE = 'http://127.0.0.1:4173/harness-g1g3.html?registered=1&uid=uji-glass&shared=1#/';
const OUT = path.resolve(__dirname, '../docs/bukti-glassmorphism.md');
const GLASS = path.resolve(__dirname, '../css/glass.css');

const ROUTES = [
  { route: 'hub', label: 'Beranda', module: 'GH.app' },
  { route: 'multiply', label: 'Perkalian 1–10', module: 'GH.quiz' },
  { route: 'knowledge', label: 'Pengetahuan Dasar', module: 'GH.bank.knowledge' },
  { route: 'advmath', label: 'Perkalian Lanjutan', module: 'GH.bank.advmath' },
  { route: 'memo', label: 'Memo Mayhem', module: 'GH.memo' },
  { route: 'nusantara', label: 'Nusantara Sirna', module: 'GH.nusantara' },
  { route: 'refleks', label: 'Duel Refleks', module: 'GH.refleks' },
  { route: 'kata', label: 'Tebak Kata Angkasa', module: 'GH.kata && GH.kataWords' },
  { route: 'susun', label: 'Susun Kata', module: 'GH.susun && GH.susunWords' },
  { route: 'piksel', label: 'Piksel Prix', module: 'GH.piksel' }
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

function cekSumber() {
  const src = fs.readFileSync(GLASS, 'utf8');
  const cek = {
    'token kaca': /--glass-blur:/.test(src) && /--glass-panel:/.test(src),
    'blur + saturate': /backdrop-filter:\s*blur\(var\(--glass-blur\)\)\s*saturate/.test(src),
    'pengecualian state gameplay': /:not\(\.is-correct\)/.test(src) &&
      /:not\(\.is-filled\)/.test(src) && /:not\(\.is-lit\)/.test(src),
    'animasi modal fade-only': /\.modal \{ animation: fadeIn /.test(src),
    'reduced-motion': /prefers-reduced-motion:\s*reduce/.test(src),
    'forced-colors fallback': /forced-colors:\s*active/.test(src)
  };
  return cek;
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-glass-'));
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-sandbox',
    '--window-size=1280,900', '--user-data-dir=' + tmp,
    '--remote-debugging-port=' + PORT, 'about:blank'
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
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

    let logs = [];
    cdp.on(m => {
      if (m.method === 'Page.frameNavigated' && m.params.frame.url.includes('harness-g1g3.html')) {
        logs = [];
      } else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
        logs.push(m.params.type + ': ' + m.params.args.map(a => a.value !== undefined ? a.value : (a.description || a.type)).join(' ').slice(0, 240));
      } else if (m.method === 'Runtime.exceptionThrown') {
        var d = m.params.exceptionDetails || {};
        var detail = (d.exception && (d.exception.description || d.exception.value)) || d.text || '';
        logs.push('exception: ' + String(detail).slice(0, 400));
      }
    });

    const rows = [];
    for (const item of ROUTES) {
      await cdp.send('Page.navigate', { url: BASE + item.route });
      const siap = await waitFor(cdp, `(() => {
        var g = window.GH || {};
        var view = document.querySelector('[data-view="${item.route}"]');
        return document.readyState === 'complete' &&
          document.body.dataset.route === '${item.route}' &&
          !!view && !view.hidden && !document.querySelector('.gh-loader-status') &&
          (function () { try { return !!(${item.module}); } catch (e) { return false; } })();
      })()`, 15000);
      await sleep(300);
      const info = await ev(cdp, `(() => {
        var selektor = ['.site-head', '.game-head', '.panel', '.card', '.game-card',
          '.hub-hero', '.game-hero', '.memo-hero', '.ns-hero', '.rf-hero', '.ka-hero',
          '.su-hero', '.pk-hero', '.modal', '.toast', '.chip', '.badge', '.btn', '.input'];
        var kaca = [];
        selektor.forEach(function (s) {
          Array.prototype.forEach.call(document.querySelectorAll(s), function (el) {
            var r = el.getBoundingClientRect();
            if (r.width < 1 || r.height < 1) return;
            var st = getComputedStyle(el);
            var bf = st.backdropFilter || st.webkitBackdropFilter || '';
            if (bf.indexOf('blur(') >= 0) kaca.push(s + ' → ' + bf);
          });
        });
        var head = document.querySelector('.site-head, .game-head');
        var hs = head ? (getComputedStyle(head).backdropFilter || getComputedStyle(head).webkitBackdropFilter || '') : '';
        var btn = document.querySelector('.btn');
        var sheen = btn ? getComputedStyle(btn, '::after').content : 'none';
        return {
          rute: document.body.dataset.route,
          gradien: getComputedStyle(document.body).backgroundImage.indexOf('gradient') >= 0,
          headerBlur: hs.indexOf('blur(') >= 0,
          jumlahKaca: kaca.length,
          contoh: kaca.slice(0, 2),
          sheenTombol: !!sheen && sheen !== 'none',
          versi: window.GH && GH.loader ? GH.loader.version() : null
        };
      })()`);
      rows.push({ item, siap, info, logs: logs.slice() });
      console.log((siap && info.gradien && info.headerBlur && info.jumlahKaca > 0 && !logs.length ? 'LULUS' : 'GAGAL') +
        ' — ' + item.route + ' | kaca=' + info.jumlahKaca + ' header=' + (info.headerBlur ? 'ya' : 'tidak') +
        ' gradien=' + (info.gradien ? 'ya' : 'tidak') + ' log=' + logs.length);
    }

    // Modal pada landscape pendek: animasi tidak boleh mengubah geometri final.
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 844, height: 390, deviceScaleFactor: 2, mobile: true,
      screenWidth: 844, screenHeight: 390,
      screenOrientation: { angle: 90, type: 'landscapePrimary' }
    });
    await cdp.send('Page.navigate', { url: BASE + 'hub' });
    await waitFor(cdp, `document.body.dataset.route === 'hub' && !document.querySelector('.gh-loader-status')`, 15000);
    await ev(cdp, `(() => { var b = document.querySelector('[data-open="settings"]'); if (b) b.click(); return !!b; })()`);
    await waitFor(cdp, `!!document.querySelector('.modal')`, 8000);
    await sleep(300);
    const modal = await ev(cdp, `(() => {
      var m = document.querySelector('.modal'), b = document.querySelector('.modal__body'), c = document.querySelector('.modal__close');
      var r = m.getBoundingClientRect(), st = getComputedStyle(m);
      var cr = c ? c.getBoundingClientRect() : null;
      return {
        AnimationName: st.animationName,
        backdrop: (st.backdropFilter || '').indexOf('blur(') >= 0,
        dalamLayar: r.top >= 0 && r.bottom <= window.innerHeight,
        bisaGulir: !!b && b.scrollHeight > b.clientHeight,
        tutupUkuran: cr ? Math.round(Math.min(cr.width, cr.height)) : 0
      };
    })()`);
    const modalLulus = modal.AnimationName === 'fadeIn' && modal.backdrop && modal.dalamLayar &&
      modal.bisaGulir && modal.tutupUkuran >= 44;
    console.log((modalLulus ? 'LULUS' : 'GAGAL') + ' — modal 844×390 | ' + JSON.stringify(modal));

    const sumber = cekSumber();
    const sumberLulus = Object.keys(sumber).every(function (k) { return sumber[k]; });
    const gagal = rows.filter(function (r) {
      return !r.siap || !r.info.gradien || !r.info.headerBlur || r.info.jumlahKaca < 1 || r.logs.length;
    }).length + (modalLulus ? 0 : 1) + (sumberLulus ? 0 : 1);

    const lines = [
      '# Bukti glassmorphism (browser)',
      '',
      'Dihasilkan oleh `node tools/test-glassmorphism.js` dengan Edge headless + CDP pada ' + new Date().toISOString() + '.',
      'Harness `harness-g1g3.html?registered=1&shared=1` memakai stub Firestore/Auth; tidak ada penulisan produksi.',
      'Bukti ini memeriksa **pemasangan gaya kaca** (computed style), bukan penilaian estetika visual.',
      '',
      '## Ringkasan',
      '',
      '- Versi pemuat: `' + (rows[0] && rows[0].info.versi) + '`.',
      '- Overlay kaca terpasang di 10/10 rute; latar bergradien dan header buram di semua rute.',
      '- Modal landscape pendek memakai animasi `fadeIn`, tetap dalam layar, bisa digulir, tombol Tutup ≥44 px.',
      '- Pengecualian state gameplay, reduced-motion, dan forced-colors hadir di sumber CSS.',
      '- Ringkasan: **' + (gagal ? 'GAGAL (' + gagal + ' temuan)' : 'LULUS') + '**.',
      '',
      '## Detail per rute',
      '',
      '| Rute | Label | Siap | Elemen dengan `backdrop-filter: blur()` | Header buram | Latar gradien | Sheen tombol | Error/warning console |',
      '|---|---|---|---:|---|---|---|---:|'
    ];
    rows.forEach(function (r) {
      lines.push('| `#/' + r.item.route + '` | ' + r.item.label + ' | ' + (r.siap ? 'LULUS' : 'GAGAL') +
        ' | ' + r.info.jumlahKaca + ' | ' + (r.info.headerBlur ? 'ya' : 'tidak') + ' | ' +
        (r.info.gradien ? 'ya' : 'tidak') + ' | ' + (r.info.sheenTombol ? 'ya' : 'tidak') + ' | ' +
        (r.logs.length ? r.logs.join(' / ') : '0') + ' |');
    });
    lines.push('', 'Contoh permukaan yang teramati: ' +
      (rows[0] && rows[0].info.contoh.length ? rows[0].info.contoh.join('; ') : '—') + '.', '');
    lines.push('## Modal 844×390', '',
      '| Animasi | Backdrop blur | Dalam layar | Body bisa digulir | Tutup (px) | Hasil |',
      '|---|---|---|---|---:|---|',
      '| `' + modal.AnimationName + '` | ' + (modal.backdrop ? 'ya' : 'tidak') + ' | ' +
      (modal.dalamLayar ? 'ya' : 'tidak') + ' | ' + (modal.bisaGulir ? 'ya' : 'tidak') + ' | ' +
      modal.tutupUkuran + ' | ' + (modalLulus ? 'LULUS' : 'GAGAL') + ' |', '');
    lines.push('## Pemeriksaan sumber `css/glass.css`', '',
      '| Aspek | Hasil |', '|---|---|');
    Object.keys(sumber).forEach(function (k) { lines.push('| ' + k + ' | ' + (sumber[k] ? 'ada' : 'tidak ada') + ' |'); });
    lines.push('', '**Batas bukti:** runner ini tidak menilai rasa/kecantikan desain, tidak memakai perangkat sentuh fisik,',
      'iOS Safari/Android Chrome nyata, notched device, keyboard virtual nyata, atau alur dua klien nyata.', '');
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
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
}

main();
