/* =====================================================================
   Stabilitas input G7/G8 — bukti browser bahwa mengetik huruf, backspace,
   dan pemilihan ubin tidak menggambar ulang seluruh layar Edge headless + CDP.
   Jalankan: node tools/serve-static.js 4173
             node tools/test-input-stabilitas.js
   Bukti: docs/bukti-input-stabilitas.md
   ===================================================================== */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9240;
const BASE = 'http://127.0.0.1:4173/harness-g1g3.html?registered=1&uid=uji-input-stabilitas&shared=1#/';
const OUT = path.resolve(__dirname, '../docs/bukti-input-stabilitas.md');

let logs = [];

function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

class CDP {
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise(function (resolve, reject) { ws.onopen = resolve; ws.onerror = reject; });
    const c = new CDP(ws);
    ws.onmessage = function (event) { c.emit(JSON.parse(String(event.data))); };
    return c;
  }

  constructor(ws) { this.ws = ws; this.n = 1; this.pending = new Map(); this.listeners = []; }

  emit(message) {
    if (message.id) {
      const item = this.pending.get(message.id);
      if (!item) return;
      this.pending.delete(message.id);
      if (message.error) item.reject(new Error(JSON.stringify(message.error)));
      else item.resolve(message.result || {});
    } else if (message.method) {
      this.listeners.slice().forEach(function (fn) { fn(message); });
    }
  }

  on(fn) { this.listeners.push(fn); }

  send(method, params) {
    const id = this.n++;
    const self = this;
    return new Promise(function (resolve, reject) {
      self.pending.set(id, { resolve: resolve, reject: reject });
      self.ws.send(JSON.stringify({ id: id, method: method, params: params || {} }));
    });
  }
}

async function ev(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression: expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    return { __error: (d.exception && (d.exception.description || d.exception.value)) || d.text || 'exception' };
  }
  return r.result ? r.result.value : undefined;
}

async function waitFor(cdp, expression, timeout, label) {
  const end = Date.now() + (timeout || 12000);
  let last;
  while (Date.now() < end) {
    last = await ev(cdp, expression);
    if (last === true) return true;
    if (last && last.__error) throw new Error(label + ': ' + last.__error);
    await sleep(100);
  }
  throw new Error('Waktu habis: ' + label);
}

async function buka(cdp, route) {
  await cdp.send('Page.navigate', { url: 'about:blank' });
  await sleep(80);
  await cdp.send('Page.navigate', { url: BASE + route });
  await waitFor(cdp, `document.body.dataset.route === '${route}' && document.readyState === 'complete' && !document.querySelector('.gh-loader-status')`, 15000, 'buka ' + route);
  await sleep(180);
}

async function klik(cdp, selector) {
  return ev(cdp, `(() => { var el = document.querySelector(${JSON.stringify(selector)});
    if (!el || el.disabled) return false; el.click(); return true; })()`);
}

async function tekan(cdp, key) {
  return ev(cdp, `(() => { document.dispatchEvent(new KeyboardEvent('keydown', {
    key: ${JSON.stringify(key)}, bubbles: true, cancelable: true })); return true; })()`);
}

async function pasangRef(cdp, game) {
  const selectors = game === 'kata'
    ? ['.ka-playhead', '.ka-status', '.ka-board', '.ka-entry', '.ka-keyboard']
    : ['.su-playhead', '.su-bars', '.su-found', '[data-su-entry]', '[data-su-board]', '.su-controls', '.su-note'];
  return ev(cdp, `(() => {
    var selectors = ${JSON.stringify(selectors)};
    window.__stabil = {
      game: ${JSON.stringify(game)},
      refs: selectors.map(function (sel) { return { sel: sel, el: document.querySelector(sel) }; }),
      tiles: ${game === 'susun' ? "Array.prototype.slice.call(document.querySelectorAll('[data-su-board] .su-tile'))" : 'null'},
      mut: 0, obs: null
    };
    var box = document.querySelector(${game === 'kata' ? "'[data-ka-content]'" : "'[data-su-content]'"});
    if (box) {
      window.__stabil.obs = new MutationObserver(function (daftar) {
        daftar.forEach(function (m) {
          if (m.type === 'childList' && m.target === box) window.__stabil.mut++;
        });
      });
      window.__stabil.obs.observe(box, { childList: true, subtree: true });
    }
    return selectors.length;
  })()`);
}

async function cekRef(cdp) {
  return ev(cdp, `(() => {
    var s = window.__stabil;
    if (!s) return { __error: 'ref belum dipasang' };
    var hilang = s.refs.filter(function (r) {
      return !r.el || !r.el.isConnected || document.querySelector(r.sel) !== r.el;
    }).map(function (r) { return r.sel; });
    var ubinBerubah = 0;
    if (s.tiles) {
      var sekarang = document.querySelectorAll('[data-su-board] .su-tile');
      if (sekarang.length !== s.tiles.length) ubinBerubah = sekarang.length;
      else for (var i = 0; i < sekarang.length; i++) {
        if (sekarang[i] !== s.tiles[i]) ubinBerubah++;
      }
    }
    var entry = document.querySelector('.ka-entry__word') || document.querySelector('[data-su-entry]');
    return {
      hilang: hilang, ubinBerubah: ubinBerubah, mut: s.mut || 0,
      entry: entry ? entry.textContent.replace(/\\s+/g, ' ').trim() : '',
      terpilih: document.querySelectorAll('[data-su-board] .su-tile.is-selected').length
    };
  })()`);
}

function validLangkah(r, game, diharapkan, opsi) {
  if (!r || r.__error || r.hilang.length || r.ubinBerubah) return false;
  if (r.entry !== diharapkan) return false;
  if (game === 'kata' && r.mut !== 0) return false;
  if (opsi && opsi.terpilih != null && r.terpilih !== opsi.terpilih) return false;
  return true;
}

async function ujiKata(cdp) {
  await buka(cdp, 'kata');
  await klik(cdp, '[data-ka="latihan"]');
  await waitFor(cdp, `!!document.querySelector('.ka-board')`, 8000, 'papan kata');
  await pasangRef(cdp, 'kata');
  const langkah = [];
  let harapan = '';
  for (const ch of 'kamar') {
    await tekan(cdp, ch);
    harapan += ch.toUpperCase();
    const r = await cekRef(cdp);
    langkah.push({ aksi: 'ketik ' + ch, harapan, hasil: r, lolos: validLangkah(r, 'kata', harapan) });
  }
  for (let i = 0; i < 2; i++) {
    await tekan(cdp, 'Backspace');
    harapan = harapan.slice(0, -1);
    const r = await cekRef(cdp);
    langkah.push({ aksi: 'backspace', harapan, hasil: r, lolos: validLangkah(r, 'kata', harapan) });
  }
  return { game: 'Tebak Kata Angkasa', langkah,
    lolos: langkah.every(function (l) { return l.lolos; }) && logs.length === 0 };
}

async function ujiSusun(cdp) {
  await buka(cdp, 'susun');
  await klik(cdp, '[data-su="mode"][data-v="bebas"]');
  await waitFor(cdp, `!!document.querySelector('[data-su-entry]')`, 8000, 'papan susun');
  const idx = await ev(cdp, `Array.prototype.slice.call(document.querySelectorAll('[data-su="tile"]'))
    .slice(0, 3).map(function (e) { return Number(e.getAttribute('data-v')); })`);
  await pasangRef(cdp, 'susun');
  const huruf = await ev(cdp, `(() => {
    var idxs = ${JSON.stringify(idx)};
    return idxs.map(function (i) {
      var e = document.querySelector('[data-su="tile"][data-v="' + i + '"]');
      return e ? e.textContent.trim().toUpperCase() : '';
    }).join('');
  })()`);
  const langkah = [];
  let harapan = '';
  let n = 0;
  for (const i of idx) {
    await klik(cdp, '[data-su="tile"][data-v="' + i + '"]');
    harapan += huruf.charAt(n++);
    const r = await cekRef(cdp);
    langkah.push({ aksi: 'ubin ' + i, harapan, hasil: r, lolos: validLangkah(r, 'susun', harapan, { terpilih: n }) });
  }
  await tekan(cdp, 'Backspace');
  harapan = harapan.slice(0, -1);
  const r = await cekRef(cdp);
  langkah.push({ aksi: 'backspace', harapan, hasil: r, lolos: validLangkah(r, 'susun', harapan, { terpilih: n - 1 }) });
  return { game: 'Susun Kata', langkah,
    lolos: langkah.every(function (l) { return l.lolos; }) && logs.length === 0 };
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-stabil-'));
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
        if (list.some(function (t) { return t.type === 'page'; })) { targets = list; break; }
      } catch (e) { /* retry */ }
      await sleep(200);
    }
    if (!targets) throw new Error('Edge tidak menyediakan target page.');
    cdp = await CDP.connect(targets.find(function (t) { return t.type === 'page'; }).webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    cdp.on(function (m) {
      if (m.method === 'Page.frameNavigated' && m.params.frame.url.includes('harness-g1g3.html')) logs = [];
      else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
        logs.push(m.params.type + ': ' + m.params.args.map(function (a) {
          return a.value !== undefined ? a.value : (a.description || a.type);
        }).join(' ').slice(0, 160));
      } else if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails || {};
        logs.push('exception: ' + String((d.exception && (d.exception.description || d.exception.value)) || d.text || '').slice(0, 240));
      }
    });

    logs = [];
    const hasil = [];
    for (const uji of [ujiKata, ujiSusun]) {
      logs = [];
      let detail;
      let error = '';
      try { detail = await uji(cdp); }
      catch (e) { error = e.message; detail = { game: uji.name, langkah: [] }; }
      const lolos = !error && logs.length === 0 && detail.lolos;
      hasil.push({ game: detail.game || uji.name, langkah: detail.langkah || [], lolos: lolos, error: error, logs: logs.slice() });
      console.log((lolos ? 'LULUS' : 'GAGAL') + ' — ' + (detail.game || uji.name) +
        ' | ' + (detail.langkah || []).length + ' langkah' + (error ? ' | ' + error : ''));
    }

    const totalGagal = hasil.filter(function (h) { return !h.lolos; }).length;
    const lines = [
      '# Bukti stabilitas input G7/G8 (browser)',
      '',
      'Dihasilkan oleh `node tools/test-input-stabilitas.js` dengan Edge headless + CDP pada ' + new Date().toISOString() + '.',
      'Setiap langkah memeriksa identitas simpul DOM yang sama (header, papan, keyboard, entri, dan ubin), bukan hanya teks yang tampak.',
      'G7 juga menghitung mutasi `childList` pada anak langsung konten: harus 0 saat mengetik dan backspace.',
      'Harness `harness-g1g3.html?registered=1&shared=1` memakai stub Firestore/Auth; tidak ada penulisan produksi.',
      '',
      '| Game | Aksi | Entri diharapkan | Entri tampak | Simpul hilang | Ubin berubah | Mutasi childList | Console | Status |',
      '|---|---|---|---|---:|---:|---:|---|---|'
    ];
    hasil.forEach(function (h) {
      h.langkah.forEach(function (l) {
        lines.push('| ' + h.game + ' | ' + l.aksi + ' | ' + l.harapan + ' | ' + (l.hasil && l.hasil.entry || '—') +
          ' | ' + ((l.hasil && l.hasil.hilang || []).join(', ') || '0') + ' | ' + (l.hasil && l.hasil.ubinBerubah || 0) +
          ' | ' + (l.hasil && l.hasil.mut || 0) + ' | ' + (h.logs.join(' / ') || '0') + ' | ' + (l.lolos ? 'LULUS' : 'GAGAL') + ' |');
      });
    });
    lines.push('', '**Ringkasan:** ' + (totalGagal ? 'GAGAL — ' + totalGagal + ' game tidak stabil' :
      'LULUS — ' + hasil.length + ' game, ' + hasil.reduce(function (n, h) { return n + h.langkah.length; }, 0) +
      ' langkah input tanpa penggantian simpul utama, tanpa mutasi `childList` di G7, dan tanpa error/warning console.') + '.',
      '', 'Catatan: bukti ini memakai event keyboard sintetis dan klik DOM di Edge headless. Sentuh fisik dan keyboard virtual nyata belum diuji.', '');
    fs.writeFileSync(OUT, lines.join('\n'), 'utf8');
    console.log('\nBukti ditulis: ' + OUT);
    console.log('Ringkasan: total gagal=' + totalGagal);
    process.exitCode = totalGagal ? 1 : 0;
  } finally {
    if (cdp) { try { cdp.ws.close(); } catch (e) { /* abaikan */ } }
    try { proc.kill(); } catch (e) { /* abaikan */ }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* abaikan */ }
  }
}

main().catch(function (e) { console.error(e); process.exitCode = 1; });
