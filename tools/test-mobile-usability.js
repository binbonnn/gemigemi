/* =====================================================================
   Kegunaan ponsel — bukti browser untuk enam viewport potret dan dua
   landscape. Menguji target sentuh, teks kontrol, overflow, input, modal,
   gerbang G5, overlay G9, dan pengembalian fokus panel F2.

   Jalankan: node tools/serve-static.js 4173
             node tools/test-mobile-usability.js
   Bukti: docs/bukti-mobile-usability.md
   ===================================================================== */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9238;
const BASE = 'http://127.0.0.1:4173/harness-g1g3.html?registered=1&uid=uji-mobile-usability&shared=1#/';
const OUT = path.resolve(__dirname, '../docs/bukti-mobile-usability.md');

const VIEWPORTS = [
  { width: 320, height: 568, label: '320×568', portrait: true },
  { width: 360, height: 640, label: '360×640', portrait: true },
  { width: 375, height: 667, label: '375×667', portrait: true },
  { width: 390, height: 844, label: '390×844', portrait: true },
  { width: 412, height: 915, label: '412×915', portrait: true },
  { width: 430, height: 932, label: '430×932', portrait: true },
  { width: 667, height: 375, label: '667×375', portrait: false },
  { width: 844, height: 390, label: '844×390', portrait: false }
];
const ROUTES = ['hub', 'multiply', 'knowledge', 'advmath', 'memo', 'nusantara', 'refleks', 'kata', 'susun', 'piksel'];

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
  while (Date.now() < end) {
    if (await evaluate(cdp, expression) === true) return true;
    await sleep(100);
  }
  throw new Error('Waktu habis: ' + label);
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
  await cdp.send('Page.navigate', { url: 'about:blank' });
  await sleep(60);
  await cdp.send('Page.navigate', { url: BASE + route });
  await waitFor(cdp, `document.body.dataset.route === '${route}' && document.readyState === 'complete' && !document.querySelector('.gh-loader-status')`, 20000, 'buka ' + route);
  await sleep(150);
}

async function measure(cdp) {
  return evaluate(cdp, `(() => {
    var root = document.documentElement;
    var w = window.innerWidth, h = window.innerHeight;
    var ringkas = function (el) { return String(el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 28); };
    var tampak = function (el) {
      var r = el.getBoundingClientRect(), c = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0;
    };
    var semua = Array.prototype.slice.call(document.querySelectorAll(
      'button, a[href], input, select, textarea, [role="button"], [tabindex="0"]'));
    var kontrol = semua.filter(tampak).map(function (el) {
      var r = el.getBoundingClientRect(), c = getComputedStyle(el);
      return {
        tag: el.tagName.toLowerCase(), teks: ringkas(el),
        w: Math.round(r.width), h: Math.round(r.height),
        fs: Math.round(parseFloat(c.fontSize) * 10) / 10,
        inputmode: el.getAttribute('inputmode'),
        autocomplete: el.getAttribute('autocomplete'),
        enterkeyhint: el.getAttribute('enterkeyhint'),
        berlabel: !!(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') ||
          (el.labels && el.labels.length) || el.closest('label'))
      };
    });
    var kecil = kontrol.filter(function (k) { return k.w < 44 || k.h < 44; });
    var kecilTeks = kontrol.filter(function (k) { return k.fs < 12; });
    var inputs = kontrol.filter(function (k) { return k.tag === 'input'; });
    return {
      rute: document.body.dataset.route, lebar: w, tinggi: h,
      scrollW: root.scrollWidth, scrollH: root.scrollHeight,
      total: kontrol.length, kecil: kecil.length, kecilTeks: kecilTeks.length,
      contohKecil: kecil.slice(0, 5), contohTeks: kecilTeks.slice(0, 5),
      inputTanpaLabel: inputs.filter(function (k) { return !k.berlabel; }).length,
      inputTanpaAtribut: inputs.filter(function (k) {
        return !k.inputmode && !k.autocomplete && !k.enterkeyhint;
      }).length
    };
  })()`);
}

async function cekModal(cdp, vp) {
  await openRoute(cdp, 'hub');
  await evaluate(cdp, `(() => { var b = document.querySelector('[data-open="settings"]'); if (b) b.click(); return !!b; })()`);
  await waitFor(cdp, `!!document.querySelector('.modal')`, 8000, 'modal setelan');
  await sleep(250);
  const hasil = await evaluate(cdp, `(() => {
    var m = document.querySelector('.modal'), b = document.querySelector('.modal__body');
    var r = m.getBoundingClientRect();
    var close = document.querySelector('.modal__close');
    var cr = close ? close.getBoundingClientRect() : null;
    return {
      dalam: r.left >= -1 && r.top >= -1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1,
      bisaGulir: b ? b.scrollHeight >= b.clientHeight : false,
      tutupUkuran: cr ? Math.round(cr.width) + '×' + Math.round(cr.height) : 'tidak ada'
    };
  })()`);
  await evaluate(cdp, `(() => { var b = document.querySelector('.modal__close'); if (b) b.click(); return true; })()`);
  return Object.assign({ viewport: vp.label }, hasil);
}

async function cekGerbangG5(cdp, vp) {
  await openRoute(cdp, 'nusantara');
  await waitFor(cdp, `(() => { var b = document.querySelector('[data-ns-start]'); return !!b && !b.disabled; })()`, 15000, 'tombol mulai G5');
  await evaluate(cdp, `document.querySelector('[data-ns-start]').click()`);
  await waitFor(cdp, `!!(GH.nusantara.state && GH.nusantara.state.run)`, 15000, 'sesi G5');
  const gerbang = await evaluate(cdp, `(() => {
    var g = document.querySelector('[data-ns-rotate]');
    var b = document.querySelector('[data-ns-gate-back]');
    var r = b ? b.getBoundingClientRect() : null;
    return {
      tampak: g ? getComputedStyle(g).display !== 'none' : false,
      judul: g ? String(g.querySelector('strong').textContent) : '',
      tombolKembali: !!b,
      ukuran: r ? Math.round(r.width) + '×' + Math.round(r.height) : 'tidak ada'
    };
  })()`);
  await evaluate(cdp, `(() => { var b = document.querySelector('[data-ns-gate-back]'); if (b) b.click(); return true; })()`);
  await sleep(300);
  const sesudah = await evaluate(cdp, `({
    modal: !!document.querySelector('.modal'),
    judulModal: document.querySelector('.modal__head h2') ? String(document.querySelector('.modal__head h2').textContent) : '',
    hub: document.body.dataset.route === 'hub'
  })`);
  if (sesudah.modal) {
    await evaluate(cdp, `(() => {
      var b = Array.prototype.slice.call(document.querySelectorAll('.modal__foot .btn'))
        .find(function (x) { return /Lanjut bermain/.test(x.textContent); });
      if (b) b.click(); else { var c = document.querySelector('.modal__close'); if (c) c.click(); }
      return true;
    })()`);
    await sleep(180);
  }
  return Object.assign({ viewport: vp.label }, gerbang, sesudah);
}

async function cekOverlayG9(cdp, vp) {
  await openRoute(cdp, 'piksel');
  await evaluate(cdp, `(() => { var b = document.querySelector('[data-pk="latihan"]'); if (b) b.click(); return !!b; })()`);
  await waitFor(cdp, `!!document.querySelector('[data-pk-rotate]')`, 10000, 'overlay Piksel');
  const overlay = await evaluate(cdp, `(() => {
    var o = document.querySelector('[data-pk-rotate]');
    var bs = Array.prototype.slice.call(o.querySelectorAll('button'));
    var kecil = bs.filter(function (b) { var r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; });
    return { tampak: getComputedStyle(o).display === 'grid', tombol: bs.length, kecil: kecil.length };
  })()`);
  await evaluate(cdp, `(() => { var b = document.querySelector('[data-pk="rotate-dismiss"]'); if (b) b.click(); return true; })()`);
  await sleep(120);
  const tertutup = await evaluate(cdp, `document.querySelector('[data-pk-rotate]').classList.contains('is-dismissed')`);
  const lulus = vp.portrait
    ? (overlay.tampak && !overlay.kecil && tertutup)
    : !overlay.tampak;
  return Object.assign({ viewport: vp.label, diharapkan: vp.portrait ? 'tampil' : 'tersembunyi' }, overlay,
    { tertutup: tertutup, lulus: lulus });
}

async function cekFokusF2(cdp, vp) {
  await openRoute(cdp, 'piksel');
  await evaluate(cdp, `(() => { var b = document.querySelector('[data-pk="debug"]'); if (b) { b.focus(); b.click(); } return !!b; })()`);
  await waitFor(cdp, `(() => { var p = document.querySelector('[data-pk-debug]'); return !!p && !p.hidden; })()`, 8000, 'panel F2');
  const buka = await evaluate(cdp, `(() => {
    var a = document.activeElement;
    return { fokusTutup: !!(a && a.hasAttribute && a.hasAttribute('data-pk') && a.getAttribute('data-pk') === 'debug-tutup') };
  })()`);
  await evaluate(cdp, `(() => { var b = document.querySelector('[data-pk="debug-tutup"]'); if (b) b.click(); return true; })()`);
  await sleep(120);
  const tutup = await evaluate(cdp, `(() => {
    var a = document.activeElement;
    return { panelTertutup: document.querySelector('[data-pk-debug]').hidden,
      fokusKembali: !!(a && a.hasAttribute && a.getAttribute('data-pk') === 'debug') };
  })()`);
  return Object.assign({ viewport: vp.label }, buka, tutup);
}

function barisVel(result) {
  return result.map(function (r) {
    return '| ' + r.viewport + ' | ' + r.dalam + ' | ' + r.bisaGulir + ' | ' + r.tutupUkuran + ' | ' + (r.dalam && r.bisaGulir ? 'LULUS' : 'GAGAL') + ' |';
  }).join('\n');
}

function tulisBukti(data) {
  const waktu = new Date().toISOString();
  const Gagal = data.gagal;
  const routing = data.routing;
  let isi = '# Bukti pengujian kegunaan ponsel (browser)\n\n';
  isi += 'Dihasilkan oleh `node tools/test-mobile-usability.js` dengan Edge headless + CDP pada ' + waktu + '.\n';
  isi += 'Harness `harness-g1g3.html?registered=1&shared=1` memakai stub Firestore/Auth; tidak ada penulisan produksi.\n';
  isi += 'Enam viewport potret dan dua landscape ponsel diuji dengan DPR 2 serta emulasi sentuh.\n\n';
  isi += '## Ringkasan\n\n';
  isi += '- Pemeriksaan route × viewport: **' + routing.length + '**.\n';
  isi += '- Total kontrol terlihat: **' + routing.reduce(function (a, r) { return a + r.total; }, 0) + '**.\n';
  isi += '- Target sentuh di bawah 44×44 CSS px: **' + routing.reduce(function (a, r) { return a + r.kecil; }, 0) + '**.\n';
  isi += '- Teks kontrol di bawah 12 px: **' + routing.reduce(function (a, r) { return a + r.kecilTeks; }, 0) + '**.\n';
  isi += '- Kontrol keluar layar (horizontal): **' + routing.filter(function (r) { return r.scrollW > r.lebar + 1; }).length + '**.\n';
  isi += '- Input terlihat tanpa label: **' + routing.reduce(function (a, r) { return a + r.inputTanpaLabel; }, 0) + '**.\n';
  isi += '- Modal, gerbang G5, overlay G9, dan fokus F2: lihat tabel khusus.\n';
  isi += '- Ringkasan: **' + (Gagal.length ? 'GAGAL (' + Gagal.length + ' temuan)' : 'LULUS') + '**.\n\n';

  isi += '## Detail route × viewport\n\n';
  isi += '| Viewport | Route | Kontrol | <44 px | <12 px | Overflow | Label input | Status |\n';
  isi += '|---|---|---:|---:|---:|---|---:|---|\n';
  routing.forEach(function (r) {
    const lolos = !r.kecil && !r.kecilTeks && r.scrollW <= r.lebar + 1 && !r.inputTanpaLabel;
    isi += '| ' + r.viewport + ' | ' + r.rute + ' | ' + r.total + ' | ' + r.kecil + ' | ' +
      r.kecilTeks + ' | ' + (r.scrollW > r.lebar + 1 ? 'ya' : 'tidak') + ' | ' +
      r.inputTanpaLabel + ' | ' + (lolos ? 'LULUS' : 'GAGAL') + ' |\n';
  });

  isi += '\n## Modal.setelan\n\n';
  isi += '| Viewport | Dalam layar | Body bisa digulir | Tombol Tutup | Status |\n|---|---|---|---|---|\n';
  isi += barisVel(data.modal) + '\n';

  isi += '\n## Gerbang G5 (layar terlalu kecil)\n\n';
  isi += '| Viewport | Tampak | Judul | Tombol kembali | Ukuran | Klik memunculkan dialog/hub | Status |\n';
  isi += '|---|---|---|---|---|---|---|\n';
  data.g5.forEach(function (r) {
    const lolos = r.tampak && r.tombolKembali && /^\d+×\d+$/.test(r.ukuran) &&
      Number(r.ukuran.split('×')[0]) >= 44 && Number(r.ukuran.split('×')[1]) >= 44 &&
      (r.modal || r.hub);
    isi += '| ' + r.viewport + ' | ' + r.tampak + ' | ' + r.judul + ' | ' + r.tombolKembali + ' | ' +
      r.ukuran + ' | ' + (r.modal ? 'dialog: ' + r.judulModal : (r.hub ? 'hub' : 'tidak ada')) +
      ' | ' + (lolos ? 'LULUS' : 'GAGAL') + ' |\n';
  });

  isi += '\n## Overlay landscape G9\n\n';
  isi += 'Overlay wajib tampil di potret; di landscape yang didukung overlay sengaja disembunyikan.\n\n';
  isi += '| Viewport | Diharapkan | Tampak | Tombol | Tombol <44 px | Dismiss bekerja | Status |\n|---|---|---|---:|---:|---|---|\n';
  data.g9.forEach(function (r) {
    isi += '| ' + r.viewport + ' | ' + r.diharapkan + ' | ' + r.tampak + ' | ' + r.tombol + ' | ' +
      r.kecil + ' | ' + r.tertutup + ' | ' + (r.lulus ? 'LULUS' : 'GAGAL') + ' |\n';
  });

  isi += '\n## Fokus panel F2\n\n';
  isi += '| Viewport | Fokus ke Tutup saat dibuka | Panel tertutup | Fokus kembali ke pembuka | Status |\n';
  isi += '|---|---|---|---|---|\n';
  data.f2.forEach(function (r) {
    isi += '| ' + r.viewport + ' | ' + r.fokusTutup + ' | ' + r.panelTertutup + ' | ' +
      r.fokusKembali + ' | ' + (r.fokusTutup && r.panelTertutup && r.fokusKembali ? 'LULUS' : 'GAGAL') + ' |\n';
  });

  if (Gagal.length) {
    isi += '\n## Temuan\n\n';
    Gagal.forEach(function (g) { isi += '- ' + g + '\n'; });
  }
  isi += '\nCatatan: sentuh fisik, notches/rounded corners nyata, keyboard virtual, dan alur dua klien tidak diuji otomatis.\n';
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, isi, 'utf8');
}

async function main() {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'mobile-usability-'));
  const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profil,
    '--window-size=430,932', 'about:blank'], { stdio: 'ignore' });
  const data = { routing: [], modal: [], g5: [], g9: [], f2: [], gagal: [] };
  let cdp;
  try {
    let target;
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
      for (const route of ROUTES) {
        await openRoute(cdp, route);
        const m = await measure(cdp);
        const baris = Object.assign({ viewport: vp.label }, m);
        data.routing.push(baris);
        if (m.kecil) data.gagal.push(vp.label + ' ' + route + ': ' + m.kecil + ' target <44 px (' + JSON.stringify(m.contohKecil) + ')');
        if (m.kecilTeks) data.gagal.push(vp.label + ' ' + route + ': ' + m.kecilTeks + ' teks <12 px (' + JSON.stringify(m.contohTeks) + ')');
        if (m.scrollW > m.lebar + 1) data.gagal.push(vp.label + ' ' + route + ': overflow horizontal ' + m.scrollW + ' > ' + m.lebar);
        if (m.inputTanpaLabel) data.gagal.push(vp.label + ' ' + route + ': ' + m.inputTanpaLabel + ' input tanpa label');
        console.log(vp.label, route, 'kontrol=' + m.total, 'kecil=' + m.kecil, 'teks=' + m.kecilTeks, 'overflow=' + (m.scrollW > m.lebar + 1 ? 'ya' : 'tidak'));
      }
    }

    const khusus = [VIEWPORTS[0], VIEWPORTS[VIEWPORTS.length - 1]];
    for (const vp of khusus) {
      await setViewport(cdp, vp);
      const modal = await cekModal(cdp, vp);
      data.modal.push(modal);
      if (!modal.dalam || !modal.bisaGulir) data.gagal.push(vp.label + ': modal tidak pas atau tidak bisa digulir');

      const g5 = await cekGerbangG5(cdp, vp);
      data.g5.push(g5);
      if (!g5.tampak || !g5.tombolKembali || !(g5.modal || g5.hub)) data.gagal.push(vp.label + ': gerbang G5 tidak berfungsi');

      const g9 = await cekOverlayG9(cdp, vp);
      data.g9.push(g9);
      if (!g9.lulus) data.gagal.push(vp.label + ': overlay G9 tidak sesuai orientasi');

      const f2 = await cekFokusF2(cdp, vp);
      data.f2.push(f2);
      if (!f2.fokusTutup || !f2.panelTertutup || !f2.fokusKembali) data.gagal.push(vp.label + ': fokus panel F2 tidak kembali');
    }

    console.log('\nRingkasan: ' + (data.gagal.length ? 'GAGAL (' + data.gagal.length + ' temuan)' : 'LULUS'));
    data.gagal.forEach(function (g) { console.log('- ' + g); });
  } finally {
    if (cdp) { try { cdp.ws.close(); } catch (err) {} }
    try { edge.kill('SIGKILL'); } catch (err) {}
    try { fs.rmSync(profil, { recursive: true, force: true }); } catch (err) {}
  }
  tulisBukti(data);
  console.log('Bukti ditulis: docs/bukti-mobile-usability.md');
  if (data.gagal.length) process.exitCode = 1;
}

main().catch(function (err) { console.error(err); process.exitCode = 1; });
