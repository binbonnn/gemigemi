/* =====================================================================
   G6–G9 — bukti browser: setiap tombol beranda merespons tanpa error,
   plus alur singkat tiap game. Edge headless + CDP.
   Jalankan: node tools/serve-static.js 4173
             node tools/test-fitur-g6g9.js
   Bukti: docs/bukti-fitur-g6g9.md
   ===================================================================== */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9233;
const BASE = 'http://127.0.0.1:4173/harness-g1g3.html?registered=1&uid=uji-fitur-g6g9&shared=1#/';
const OUT = path.resolve(__dirname, '../docs/bukti-fitur-g6g9.md');

let logs = [];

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
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    return { __error: (d.exception && (d.exception.description || d.exception.value)) || d.text || 'exception' };
  }
  return r.result ? r.result.value : undefined;
}

async function waitFor(cdp, expression, timeoutMs, label) {
  const end = Date.now() + (timeoutMs || 12000);
  let last;
  while (Date.now() < end) {
    last = await ev(cdp, expression);
    if (last === true) return true;
    if (last && last.__error) throw new Error(label + ': ' + last.__error);
    await sleep(100);
  }
  throw new Error('Waktu habis: ' + (label || expression));
}

async function buka(cdp, route) {
  // Navigasi ke about:blank dulu: kalau URL tujuan sama persis, Page.navigate
  // hanya mengubah hash dan state sesi lama (termasuk guard) ikut terbawa.
  await cdp.send('Page.navigate', { url: 'about:blank' });
  await sleep(80);
  await cdp.send('Page.navigate', { url: BASE + route });
  await waitFor(cdp, `document.body.dataset.route === '${route}' && document.readyState === 'complete' && !document.querySelector('.gh-loader-status')`, 15000, 'buka ' + route);
  try { await cdp.send('Page.setWebLifecycleState', { state: 'active' }); } catch (e) { /* abaikan */ }
  // Tunggu font selesai dimuat sebelum mengukur geometri toggle; font yang
  // datang belakangan bisa menggeser y beberapa piksel dan memicu gagal palsu.
  try {
    await ev(cdp, `(async function () {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      return true;
    })()`);
  } catch (e) { /* abaikan bila API font tidak tersedia */ }
  await sleep(180);
}

async function klik(cdp, selector) {
  return ev(cdp, `(() => { var el = document.querySelector(${JSON.stringify(selector)});
    if (!el || el.disabled) return false; el.click(); return true; })()`);
}

async function setViewport(cdp, vp) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: vp.width, height: vp.height, deviceScaleFactor: 1,
    mobile: vp.width < 768, screenWidth: vp.width, screenHeight: vp.height,
    screenOrientation: vp.portrait
      ? { angle: 0, type: 'portraitPrimary' }
      : { angle: 90, type: 'landscapePrimary' }
  });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: vp.width < 768, maxTouchPoints: 5 });
  await sleep(120);
}

async function clearViewport(cdp) {
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await sleep(80);
}

async function cekKembaliHub(cdp, route) {
  logs = [];
  await buka(cdp, route);
  const selector = `[data-view="${route}"] [data-game-back]`;
  const ada = await ev(cdp, `!!document.querySelector(${JSON.stringify(selector)})`);
  const klikBerhasil = ada ? await klik(cdp, selector) : false;
  let hub = false;
  if (klikBerhasil) {
    try {
      await waitFor(cdp, `document.body.dataset.route === 'hub' && !!document.querySelector('[data-view="hub"]:not([hidden])')`,
        8000, 'kembali ke hub dari ' + route);
      hub = true;
    } catch (e) { /* ditandai gagal di bawah */ }
  }
  return { route, ada, klikBerhasil, hub, logs: logs.slice(),
    lolos: ada === true && klikBerhasil === true && hub === true && logs.length === 0 };
}

async function snapshotTombol(cdp, selector) {
  return ev(cdp, `(() => { var el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    var r = el.getBoundingClientRect();
    return { aria: el.getAttribute('aria-pressed'), teks: el.textContent.replace(/\\s+/g, ' ').trim(),
      x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
}

async function cekToggle(cdp, route, selector, label) {
  logs = [];
  await buka(cdp, route);
  const awal = await snapshotTombol(cdp, selector);
  const klik1 = awal ? await klik(cdp, selector) : false;
  await sleep(140);
  const tengah = await snapshotTombol(cdp, selector);
  const klik2 = tengah ? await klik(cdp, selector) : false;
  await sleep(140);
  const akhir = await snapshotTombol(cdp, selector);
  const rute = await ev(cdp, `document.body.dataset.route`);
  const teksKonsisten = awal && akhir && awal.teks === akhir.teks &&
    (!tengah || tengah.teks === awal.teks || (tengah.teks !== awal.teks && tengah.teks !== akhir.teks));
  const stabil = !!(awal && tengah && akhir) &&
    ['x', 'y', 'w', 'h'].every(k => Math.abs(awal[k] - akhir[k]) <= 1) &&
    awal.aria !== tengah.aria && tengah.aria !== akhir.aria && awal.aria === akhir.aria &&
    teksKonsisten;
  return { route, label, awal, tengah, akhir, klik1, klik2, rute, logs: logs.slice(),
    lolos: stabil && klik1 === true && klik2 === true && rute === route && logs.length === 0 };
}

async function cekViewport(cdp, route, vp) {
  logs = [];
  await setViewport(cdp, vp);
  await buka(cdp, route);
  const info = await ev(cdp, `(() => {
    var root = document.documentElement;
    var view = document.querySelector('[data-view="${route}"]');
    var tombol = view ? Array.prototype.slice.call(view.querySelectorAll('button:not([disabled])')) : [];
    var rects = tombol.map(function (b) { return b.getBoundingClientRect(); })
      .filter(function (r) { return r.width > 0 && r.height > 0; });
    return {
      lebar: window.innerWidth, tinggi: window.innerHeight,
      scrollWidth: root.scrollWidth, scrollHeight: root.scrollHeight,
      tombol: tombol.length,
      kiri: rects.length ? Math.round(Math.min.apply(null, rects.map(function (r) { return r.left; }))) : 0,
      kanan: rects.length ? Math.round(Math.max.apply(null, rects.map(function (r) { return r.right; }))) : 0,
      route: document.body.dataset.route
    };
  })()`);
  return { route, vp, info, logs: logs.slice(), lolos: !!info &&
    info.scrollWidth <= info.lebar + 1 && info.tombol > 0 &&
    info.kiri >= -1 && info.kanan <= info.lebar + 1 &&
    info.route === route && logs.length === 0 };
}

async function cekOrientasiPiksel(cdp) {
  const hasil = [];
  for (const vp of [
    { width: 390, height: 844, portrait: true, label: 'portrait' },
    { width: 844, height: 390, portrait: false, label: 'landscape' }
  ]) {
    logs = [];
    await setViewport(cdp, vp);
    await buka(cdp, 'piksel');
    await klik(cdp, '[data-pk="latihan"]');
    await waitFor(cdp, `!!document.querySelector('[data-pk-canvas]')`, 8000, 'kanvas orientasi piksel');
    const info = await ev(cdp, `(() => {
      var overlay = document.querySelector('[data-pk-rotate]');
      var canvas = document.querySelector('[data-pk-canvas]');
      var stage = document.querySelector('[data-pk-stage]');
      var cr = canvas ? canvas.getBoundingClientRect() : null;
      var sr = stage ? stage.getBoundingClientRect() : null;
      return { overlay: overlay ? getComputedStyle(overlay).display : 'tidak-ada',
        kanvas: cr ? Math.round(cr.width) + 'x' + Math.round(cr.height) : '-',
        stage: sr ? Math.round(sr.width) + 'x' + Math.round(sr.height) : '-',
        muat: !!(cr && sr && cr.width <= sr.width + 1 && cr.height <= sr.height + 1) };
    })()`);
    let dismiss = null;
    if (vp.portrait) {
      const klikDismiss = await klik(cdp, '[data-pk-rotate-dismiss]');
      dismiss = { klik: klikDismiss,
        tersembunyi: await ev(cdp, `!!document.querySelector('[data-pk-rotate].is-dismissed')`) };
    }
    hasil.push({ label: vp.label, info, dismiss, logs: logs.slice(), lolos: !!info &&
      (vp.portrait ? info.overlay !== 'none' && info.overlay !== 'tidak-ada' &&
        !!dismiss && dismiss.klik === true && dismiss.tersembunyi === true
        : info.overlay === 'none') &&
      info.muat === true && logs.length === 0 });
  }
  await clearViewport(cdp);
  return hasil;
}

async function tombolBeranda(cdp, route) {
  return ev(cdp, `(() => {
    var view = document.querySelector('[data-view="${route}"]');
    if (!view) return [];
    return Array.prototype.slice.call(view.querySelectorAll('button'))
      .map(function (el, i) {
        var aksi = el.dataset.rfMode ? 'rfMode:' + el.dataset.rfMode :
          (el.hasAttribute('data-rf-toggle') ? 'rfToggle:' + el.dataset.rfToggle :
          (el.hasAttribute('data-rf-calibrate') ? 'calibrate' :
          (el.dataset.ka ? 'ka:' + el.dataset.ka :
          (el.dataset.su ? 'su:' + el.dataset.su :
          (el.dataset.pk ? 'pk:' + el.dataset.pk :
          (el.hasAttribute('data-sound-toggle') ? 'sound' :
          (el.hasAttribute('data-game-back') ? 'back' : '')))))));
        return { i: i, teks: el.textContent.replace(/\\s+/g,' ').trim().slice(0, 48),
          aksi: aksi, disabled: !!el.disabled };
      })
      .filter(function (b) { return !b.disabled && b.teks && !b.aksi.match(/^(home|back)$/); });
  })()`);
}

async function statusSetelahKlik(cdp) {
  return ev(cdp, `(() => {
    var v = document.querySelector('[data-view="' + document.body.dataset.route + '"]');
    var dialog = document.querySelector('[role="dialog"]:not([hidden])');
    return { teks: v ? v.textContent.replace(/\\s+/g,' ').trim().length : 0,
      dialog: dialog ? dialog.textContent.replace(/\\s+/g,' ').trim().slice(0, 80) : '' };
  })()`);
}

const RUTE = [
  { route: 'refleks', label: 'Duel Refleks' },
  { route: 'kata', label: 'Tebak Kata Angkasa' },
  { route: 'susun', label: 'Susun Kata' },
  { route: 'piksel', label: 'Piksel Prix' }
];

const TOGGELS = [
  { route: 'refleks', label: 'Mode buta warna', selector: '[data-rf-toggle="colorBlind"]' },
  { route: 'kata', label: 'Mode Sulit', selector: '[data-ka="hard"]' },
  { route: 'susun', label: 'Penanda buta warna', selector: '[data-su="toggle"][data-v="colorBlind"]' },
  { route: 'piksel', label: 'Gas Manual', selector: '[data-pk="gas-manual"]' }
];

const VIEWPORTS = [
  { width: 320, height: 720, portrait: true },
  { width: 375, height: 812, portrait: true },
  { width: 430, height: 932, portrait: true },
  { width: 768, height: 1024, portrait: true },
  { width: 1024, height: 768, portrait: false },
  { width: 1440, height: 900, portrait: false }
];

async function alurRefleks(cdp) {
  await buka(cdp, 'refleks');
  await klik(cdp, '[data-rf-mode="uji"]');
  await klik(cdp, '[data-rf-type="T1"]');
  let tap = 0;
  for (let i = 0; i < 5; i++) {
    if (i > 0) {
      await klik(cdp, '[data-rf-next]');
      await waitFor(cdp, `!!document.querySelector('[data-rf-arena]')`, 8000, 'arena ronde ' + (i + 1));
    } else {
      await waitFor(cdp, `!!document.querySelector('[data-rf-arena]')`, 8000, 'arena refleks');
    }
    await waitFor(cdp, `!!document.querySelector('[data-rf-arena] .rf-signal:not(.is-fake)')`, 9000, 'sinyal hijau ' + (i + 1));
    // Frame pertama menandai t0; tunggu satu frame sebelum menekan supaya
    // ketukan tidak terbaca sebagai false start.
    await sleep(80);
    tap += await ev(cdp, `(() => { var a = document.querySelector('[data-rf-arena] .rf-signal:not(.is-fake)');
      if (!a) return 0;
      a.dispatchEvent(new PointerEvent('pointerdown', { bubbles:true, cancelable:true, view:window, clientX:40, clientY:40 }));
      return 1; })()`);
    await sleep(140);
  }
  await klik(cdp, '[data-rf-next]');
  await waitFor(cdp, `!!document.querySelector('.rf-result') && document.querySelector('.rf-result').textContent.indexOf('Rata-rata') >= 0`, 8000, 'hasil uji refleks');
  const hasil = await ev(cdp, `document.querySelector('.rf-result').textContent.replace(/\\s+/g,' ').trim().slice(0,180)`);
  return { klik: 'uji → T1 → 5 tap arena → Lihat hasil', tap, hasil };
}

async function alurKata(cdp) {
  await buka(cdp, 'kata');
  await klik(cdp, '[data-ka="latihan"]');
  await waitFor(cdp, `!!document.querySelector('.ka-board')`, 8000, 'papan kata');
  const kata = await ev(cdp, `(window.GH && GH.words && GH.words.jawaban && GH.words.jawaban[5] && GH.words.jawaban[5][0]) || 'kamar'`);
  for (const ch of String(kata).slice(0, 5)) await klik(cdp, `[data-ka="key"][data-v="${ch}"]`);
  const sebelum = await ev(cdp, `(() => { var v = document.querySelector('[data-view="kata"]');
    return { entry: v.querySelector('.ka-entry__word') ? v.querySelector('.ka-entry__word').textContent.trim() : '',
      baris: v.querySelectorAll('.ka-row').length }; })()`);
  await klik(cdp, '[data-ka="submit"]');
  await sleep(350);
  const sesudah = await ev(cdp, `(() => { var v = document.querySelector('[data-view="kata"]');
    return { entry: v.querySelector('.ka-entry__word') ? v.querySelector('.ka-entry__word').textContent.trim() : '(layar hasil)',
      baris: v.querySelectorAll('.ka-row').length,
      teks: v.textContent.replace(/\\s+/g,' ').trim().slice(0,150) }; })()`);
  return { klik: 'latihan → 5 huruf → MASUK', kata: String(kata).slice(0, 5), sebelum, sesudah };
}

async function alurSusun(cdp) {
  await buka(cdp, 'susun');
  await klik(cdp, '[data-su="mode"][data-v="bebas"]');
  await waitFor(cdp, `!!document.querySelector('[data-su-entry]')`, 8000, 'papan susun');
  const pilihan = await ev(cdp, `(() => {
    var tiles = Array.prototype.slice.call(document.querySelectorAll('[data-su="tile"]')).map(function (e) {
      return { idx: Number(e.dataset.v), ch: e.textContent.trim().toLowerCase() };
    });
    var kamus = window.GH && GH.susunWords ? GH.susunWords : null;
    if (!kamus) return null;
    var blokir = kamus.blokir && kamus.blokir.valid || [];
    for (var n = 3; n <= Math.min(7, tiles.length); n++) {
      var daftar = kamus.kata[String(n)] || [];
      for (var j = 0; j < daftar.length; j++) {
        var word = daftar[j];
        if (blokir.indexOf(word) >= 0) continue;
        var sisa = {};
        tiles.forEach(function (t) { sisa[t.ch] = (sisa[t.ch] || 0) + 1; });
        var idxs = [];
        var cocok = true;
        for (var k = 0; k < word.length; k++) {
          var ch = word[k];
          if (!sisa[ch]) { cocok = false; break; }
          sisa[ch] -= 1;
          for (var m = 0; m < tiles.length; m++) {
            if (tiles[m].ch === ch && idxs.indexOf(tiles[m].idx) < 0) { idxs.push(tiles[m].idx); break; }
          }
        }
        if (cocok && idxs.length === word.length) return { kata: word, idxs: idxs };
      }
    }
    return null;
  })()`);
  if (!pilihan) throw new Error('Tidak ada kata valid yang bisa disusun dari rak');
  for (const idx of pilihan.idxs) await klik(cdp, `[data-su="tile"][data-v="${idx}"]`);
  const sebelum = await ev(cdp, `document.querySelector('[data-su-entry]') ? document.querySelector('[data-su-entry]').textContent.trim() : ''`);
  await klik(cdp, '[data-su="kirim"]');
  await sleep(300);
  const sesudah = await ev(cdp, `(() => { var v = document.querySelector('[data-view="susun"]');
    var stats = Array.prototype.slice.call(v.querySelectorAll('.su-stat')).map(function (e) { return e.textContent.replace(/\\s+/g,' ').trim(); });
    return { stats: stats, catatan: v.querySelector('.su-note') ? v.querySelector('.su-note').textContent.replace(/\\s+/g,' ').trim().slice(0,120) : '' }; })()`);
  return { klik: 'bebas → ubin kata valid → Kirim', kata: pilihan.kata, sebelum, sesudah };
}

async function alurPiksel(cdp) {
  await buka(cdp, 'piksel');
  await klik(cdp, '[data-pk="pilih"][data-track="pesisir"]');
  const terpilih = await ev(cdp, `(() => { var e = document.querySelector('[data-pk="pilih"][data-track="pesisir"]'); return e ? e.getAttribute('aria-pressed') : null; })()`);
  await klik(cdp, '[data-pk="drive"]');
  await waitFor(cdp, `!!document.querySelector('[data-pk-canvas]')`, 8000, 'kanvas piksel');
  await klik(cdp, '[data-pk="jeda"]');
  const jeda = await ev(cdp, `!!document.querySelector('[data-pk-pause]:not([hidden])')`);
  await klik(cdp, '[data-pk="jeda"]');
  await klik(cdp, '[data-pk="reset"]');
  await klik(cdp, '[data-pk="debug"]');
  const panel = await ev(cdp, `!!document.querySelector('[data-pk-debug][role="dialog"]:not([hidden])')`);
  await klik(cdp, '[data-pk="debug-ekspor"]');
  const json = await ev(cdp, `(() => { var e = document.querySelector('[data-pk-json]'); return e ? e.value.length : 0; })()`);
  await klik(cdp, '[data-pk="debug-tutup"]');
  await klik(cdp, '[data-pk="selesai"]');
  await sleep(200);
  const hasil = await ev(cdp, `!!document.querySelector('.pk-result')`);
  return { klik: 'pilih → drive → jeda → reset → F2 → ekspor → selesai', terpilih, jeda, panel, json, hasil };
}

const ALUR = { refleks: alurRefleks, kata: alurKata, susun: alurSusun, piksel: alurPiksel };

function alurValid(route, d) {
  if (!d) return false;
  if (route === 'refleks') return d.tap === 5 && /Rata-rata/.test(d.hasil || '');
  if (route === 'kata') return !!d.sebelum && d.sebelum.entry === d.kata.toUpperCase() &&
    d.sesudah.entry === '' && d.sesudah.baris > 0;
  if (route === 'susun') return d.sebelum === d.kata.toUpperCase() &&
    (d.sesudah.catatan || '').indexOf(d.kata.toUpperCase()) >= 0 &&
    (d.sesudah.stats || []).some(function (s) { return /^Kata[1-9]/.test(s); });
  if (route === 'piksel') return d.terpilih === 'true' && d.jeda === true && d.panel === true &&
    d.json > 0 && d.hasil === true;
  return false;
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-fitur-'));
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-sandbox',
    // Kurangi throttling; visibilitas tab diatur lewat setFocusEmulationEnabled.
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion',
    '--window-size=1280,900',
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
    cdp = await CDP.connect(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    try {
      await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    } catch (e) { console.log('  catatan: focus emulation tidak didukung — ' + e.message); }
    try {
      await cdp.send('Page.setWebLifecycleState', { state: 'active' });
    } catch (e) { console.log('  catatan: lifecycle override tidak didukung — ' + e.message); }

    logs = [];
    cdp.on(m => {
      if (m.method === 'Page.frameNavigated' && m.params.frame.url.includes('harness-g1g3.html')) logs = [];
      else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
        logs.push(m.params.type + ': ' + m.params.args.map(a => a.value !== undefined ? a.value : (a.description || a.type)).join(' ').slice(0, 160));
      } else if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails || {};
        logs.push('exception: ' + String((d.exception && (d.exception.description || d.exception.value)) || d.text || '').slice(0, 240));
      }
    });

    const tombol = [];
    const alur = [];
    for (const r of RUTE) {
      await buka(cdp, r.route);
      const daftar = await tombolBeranda(cdp, r.route);
      console.log(r.label + ': ' + daftar.length + ' tombol beranda diuji');
      for (const b of daftar) {
        logs = [];
        await buka(cdp, r.route);
        const klikBerhasil = await ev(cdp, `(() => { var v = document.querySelector('[data-view="${r.route}"]');
          var el = v && v.querySelectorAll('button')[${b.i}]; if (!el || el.disabled) return false; el.click(); return true; })()`);
        await sleep(220);
        const st = await statusSetelahKlik(cdp);
        const lolos = klikBerhasil === true && st.teks > 20 && logs.length === 0;
        tombol.push({ ...r, ...b, klikBerhasil, st, logs: logs.slice(), lolos });
        if (!lolos) console.log('  GAGAL #' + b.i + ' ' + b.teks + ' | ' + JSON.stringify(st) + ' | ' + logs.join(' / '));
      }
      logs = [];
      let detail;
      let error = '';
      try { detail = await ALUR[r.route](cdp); }
      catch (e) { error = e.message; detail = {}; }
      const lolos = !error && logs.length === 0 && alurValid(r.route, detail);
      alur.push({ ...r, lolos, error, logs: logs.slice(), detail });
      console.log((lolos ? 'LULUS' : 'GAGAL') + ' — alur ' + r.label + ' | ' + JSON.stringify(detail) + (error ? ' | ' + error : ''));
    }

    const kembali = [];
    for (const r of RUTE) {
      const d = await cekKembaliHub(cdp, r.route);
      kembali.push({ ...r, ...d });
      console.log((d.lolos ? 'LULUS' : 'GAGAL') + ' — kembali ke hub ' + r.label +
        (d.lolos ? '' : ' | ' + JSON.stringify(d)));
    }

    const toggle = [];
    for (const t of TOGGELS) {
      const d = await cekToggle(cdp, t.route, t.selector, t.label);
      toggle.push({ ...t, ...d });
      console.log((d.lolos ? 'LULUS' : 'GAGAL') + ' — toggle ' + t.label + ' | ' +
        JSON.stringify({ awal: d.awal, tengah: d.tengah, akhir: d.akhir }));
    }

    const responsif = [];
    for (const r of RUTE) {
      for (const vp of VIEWPORTS) {
        const d = await cekViewport(cdp, r.route, vp);
        responsif.push({ ...r, ...d });
        if (!d.lolos) console.log('  GAGAL viewport ' + r.route + ' ' + vp.width + 'x' + vp.height +
          ' | ' + JSON.stringify(d.info) + ' | ' + d.logs.join(' / '));
      }
    }

    const orientasi = await cekOrientasiPiksel(cdp);
    orientasi.forEach(o => console.log((o.lolos ? 'LULUS' : 'GAGAL') + ' — piksel ' + o.label +
      ' | ' + JSON.stringify(o.info) + (o.logs.length ? ' | ' + o.logs.join(' / ') : '')));

    const gagalTombol = tombol.filter(t => !t.lolos).length;
    const gagalAlur = alur.filter(a => !a.lolos).length;
    const gagalKembali = kembali.filter(t => !t.lolos).length;
    const gagalToggle = toggle.filter(t => !t.lolos).length;
    const gagalResponsif = responsif.filter(t => !t.lolos).length;
    const gagalOrientasi = orientasi.filter(t => !t.lolos).length;
    const totalGagal = gagalTombol + gagalAlur + gagalKembali + gagalToggle + gagalResponsif + gagalOrientasi;
    const lines = [
      '# Bukti fitur dan tombol G6–G9 (browser)',
      '',
      'Dihasilkan oleh `node tools/test-fitur-g6g9.js` dengan Edge headless + CDP pada ' + new Date().toISOString() + '.',
      'Setiap tombol beranda diklik dari halaman yang baru dimuat. Tabel alur memuat interaksi lanjutan di dalam game.',
      'Harness `harness-g1g3.html?registered=1&shared=1` memakai stub Firestore/Auth; tidak ada penulisan produksi.',
      '',
      '## Tombol beranda', '',
      '| Game | # | Aksi | Teks tombol | Klik | Respons UI | Console | Status |',
      '|---|---:|---|---|---|---|---|---|'
    ];
    tombol.forEach(t => lines.push('| ' + t.label + ' | ' + t.i + ' | `' + t.aksi + '` | ' + t.teks +
      ' | ' + (t.klikBerhasil ? 'ya' : 'tidak') + ' | ' + t.st.teks + ' char' + (t.st.dialog ? ' · dialog: ' + t.st.dialog : '') +
      ' | ' + (t.logs.length ? t.logs.join(' / ') : '0') + ' | ' + (t.lolos ? 'LULUS' : 'GAGAL') + ' |'));
    lines.push('', '## Alur singkat per game', '',
      '| Game | Rangkaian klik | Bukti state/UI | Console | Status |', '|---|---|---|---|---|');
    alur.forEach(a => lines.push('| ' + a.label + ' | ' + (a.detail.klik || '—') + ' | ' +
      JSON.stringify(a.detail).replace(/\|/g, '\\|') + ' | ' + (a.logs.length ? a.logs.join(' / ') : '0') + ' | ' +
      (a.lolos ? 'LULUS' : 'GAGAL — ' + a.error) + ' |'));
    lines.push('', '## Tombol kembali ke hub', '',
      '| Game | Tombol ada | Klik | Hub tercapai | Console | Status |', '|---|---|---|---|---|---|');
    kembali.forEach(t => lines.push('| ' + t.label + ' | ' + (t.ada ? 'ya' : 'tidak') +
      ' | ' + (t.klikBerhasil ? 'ya' : 'tidak') + ' | ' + (t.hub ? 'ya' : 'tidak') +
      ' | ' + (t.logs.length ? t.logs.join(' / ') : '0') + ' | ' + (t.lolos ? 'LULUS' : 'GAGAL') + ' |'));
    lines.push('', '## Toggle tanpa gambar ulang', '',
      '| Game | Toggle | Awal | Sesudah klik 1 | Sesudah klik 2 | Posisi stabil | Console | Status |',
      '|---|---|---|---|---|---|---|---|');
    toggle.forEach(t => lines.push('| ' + t.label + ' | ' + t.label + ' | ' +
      (t.awal ? t.awal.aria + ' · ' + t.awal.teks : '—') + ' | ' +
      (t.tengah ? t.tengah.aria + ' · ' + t.tengah.teks : '—') + ' | ' +
      (t.akhir ? t.akhir.aria + ' · ' + t.akhir.teks : '—') + ' | ' +
      (t.awal && t.akhir && Math.abs(t.awal.x - t.akhir.x) <= 1 && Math.abs(t.awal.y - t.akhir.y) <= 1 ? 'ya' : 'tidak') +
      ' | ' + (t.logs.length ? t.logs.join(' / ') : '0') + ' | ' + (t.lolos ? 'LULUS' : 'GAGAL') + ' |'));
    lines.push('', '## Responsivitas viewport', '',
      '| Game | Viewport | Lebar/scroll | Tombol | Batas tombol | Status |', '|---|---|---|---|---|---|');
    responsif.forEach(t => lines.push('| ' + t.label + ' | ' + t.vp.width + '×' + t.vp.height +
      ' | ' + t.info.lebar + '/' + t.info.scrollWidth + ' | ' + t.info.tombol +
      ' | ' + t.info.kiri + '…' + t.info.kanan + ' | ' + (t.lolos ? 'LULUS' : 'GAGAL') + ' |'));
    lines.push('', '## Orientasi Piksel Prix', '',
      '| Mode | Overlay | Kanvas | Stage | Muat | Tutup overlay | Console | Status |',
      '|---|---|---|---|---|---|---|---|');
    orientasi.forEach(o => lines.push('| ' + o.label + ' | ' + o.info.overlay + ' | ' + o.info.kanvas +
      ' | ' + o.info.stage + ' | ' + (o.info.muat ? 'ya' : 'tidak') + ' | ' +
      (o.dismiss ? (o.dismiss.tersembunyi ? 'ya' : 'tidak') : '—') +
      ' | ' + (o.logs.length ? o.logs.join(' / ') : '0') + ' | ' + (o.lolos ? 'LULUS' : 'GAGAL') + ' |'));
    lines.push('', '**Ringkasan:** ' + (totalGagal ? 'GAGAL — ' + JSON.stringify({
      tombol: gagalTombol, alur: gagalAlur, kembali: gagalKembali, toggle: gagalToggle,
      viewport: gagalResponsif, orientasi: gagalOrientasi
    }) : 'LULUS — ' + tombol.length + ' tombol beranda, ' + alur.length + ' alur singkat, ' +
      kembali.length + ' navigasi hub, ' + toggle.length + ' toggle, ' + responsif.length +
      ' viewport, dan ' + orientasi.length + ' orientasi tanpa error/warning console.') + '.',
      '', 'Catatan: alur duel online dua pemain, rematch, dan WO belum dijalankan otomatis; lihat matriks untuk statusnya.', '');
    fs.writeFileSync(OUT, lines.join('\n'), 'utf8');
    console.log('\nBukti ditulis: ' + OUT);
    console.log('Ringkasan: total gagal=' + totalGagal + ' ' + JSON.stringify({
      tombol: gagalTombol, alur: gagalAlur, kembali: gagalKembali, toggle: gagalToggle,
      viewport: gagalResponsif, orientasi: gagalOrientasi
    }));
    process.exitCode = totalGagal ? 1 : 0;
  } finally {
    if (cdp) { try { cdp.ws.close(); } catch (e) { /* abaikan */ } }
    try { proc.kill(); } catch (e) { /* abaikan */ }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* abaikan */ }
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
