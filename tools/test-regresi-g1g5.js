/* =====================================================================
   Regresi browser G1–G5: buka → mulai → selesai satu sesi.
   Jalankan: node tools/serve-static.js 4173  (terminal lain)
             node tools/test-regresi-g1g5.js
   Memakai Edge headless + CDP seperti tools/test-lazy-routes.js.
   Bukti ditulis ke docs/bukti-regresi-g1g5.md.
   ===================================================================== */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9232;
const BASE = 'http://127.0.0.1:4173/harness-g1g3.html?registered=1&uid=uji-regresi-g1g5&shared=1#/';
const OUT = path.resolve(__dirname, '../docs/bukti-regresi-g1g5.md');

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
  const end = Date.now() + (timeoutMs || 15000);
  let last;
  while (Date.now() < end) {
    last = await ev(cdp, expression);
    if (last === true) return true;
    if (last && last.__error) throw new Error(label + ': ' + last.__error);
    await sleep(120);
  }
  throw new Error('Waktu habis menunggu ' + (label || expression));
}

async function click(cdp, selector, root) {
  return ev(cdp, `(() => {
    var root = ${root ? JSON.stringify(root) : 'document'};
    var base = root === 'document' ? document : document.querySelector(root);
    var el = base && base.querySelector(${JSON.stringify(selector)});
    if (!el || el.disabled) return false;
    el.click();
    return true;
  })()`);
}

async function state(cdp, expression) {
  const value = await ev(cdp, expression);
  if (value && value.__error) throw new Error(value.__error);
  return value;
}

async function resultInfo(cdp, view) {
  return state(cdp, `(() => {
    var v = document.querySelector('[data-view="${view}"]');
    var r = v && v.querySelector('section.result-screen');
    return {
      hasilTerlihat: !!(r && !r.hidden && r.offsetParent !== null),
      teks: r ? r.textContent.replace(/\\s+/g,' ').trim().slice(0, 240) : ''
    };
  })()`);
}

async function timedGame(cdp, route, view, count) {
  await click(cdp, `[data-count="${count}"]`, `[data-view="${view}"]`);
  const mulai = await click(cdp, '[data-start-quiz]', `[data-view="${view}"]`);
  if (!mulai) throw new Error('Tombol mulai tidak ditemukan');
  await waitFor(cdp, `(() => { var s = GH.quiz.getState('${route}'); return !!(s && s.session && s.screen === 'play'); })()`, 15000, 'sesi dimulai');
  let benar = 0;
  for (let i = 0; i < count; i++) {
    const q = await state(cdp, `(() => { var s = GH.quiz.getState('${route}');
      var q = s.session.questions[s.session.index];
      return { index: s.session.index, answer: String(q && (${route === 'multiply' ? 'q.answer' : 'q.correctIndex'})), screen: s.screen }; })()`);
    if (q.screen === 'result') break;
    if (route === 'multiply') {
      for (const digit of String(q.answer)) await click(cdp, `[data-key="${digit}"]`, `[data-view="${view}"]`);
      await click(cdp, '[data-key="enter"]', `[data-view="${view}"]`);
    } else {
      await click(cdp, `[data-timed-option="${q.answer}"]`, `[data-view="${view}"]`);
    }
    benar++;
    await waitFor(cdp, `(() => { var s = GH.quiz.getState('${route}');
      return s.screen === 'result' || s.session.index > ${q.index}; })()`, 8000, 'soal berikutnya');
  }
  await waitFor(cdp, `GH.quiz.getState('${route}').screen === 'result'`, 10000, 'layar hasil');
  const ringkas = await state(cdp, `(() => { var s = GH.quiz.getState('${route}'); return {
    screen: s.screen, count: s.result && s.result.count, correct: s.result && s.result.correct,
    mistakes: s.result && s.result.mistakes, burned: s.result && s.result.burned }; })()`);
  return { jawabanDikirim: benar, ringkas, hasil: await resultInfo(cdp, view) };
}

async function knowledge(cdp) {
  await ev(cdp, 'GH.quiz.config.knowledge.duration = 2');
  const mulai = await click(cdp, '[data-start-quiz]', '[data-view="knowledge"]');
  if (!mulai) throw new Error('Tombol mulai Pengetahuan tidak ditemukan');
  await waitFor(cdp, `(() => { var s = GH.quiz.getState('knowledge'); return !!(s && s.rapid && s.screen === 'play'); })()`, 15000, 'sesi pengetahuan');
  const idx = await state(cdp, `(() => { var s = GH.quiz.getState('knowledge');
    return s.rapid.questions[s.rapid.index] ? s.rapid.questions[s.rapid.index].correctIndex : 0; })()`);
  await click(cdp, `[data-option="${idx}"]`, '[data-view="knowledge"]');
  await waitFor(cdp, `GH.quiz.getState('knowledge').screen === 'result'`, 10000, 'hasil pengetahuan');
  const ringkas = await state(cdp, `(() => { var s = GH.quiz.getState('knowledge'); var r = s.rapidResult || {};
    return { screen: s.screen, answered: r.answered, correct: r.correct, score: r.score }; })()`);
  return { jawabanDikirim: 1, ringkas, hasil: await resultInfo(cdp, 'knowledge') };
}

const SNAP_MEMO = `(() => {
  var m = window.GH && window.GH.memo;
  if (!m) return null;
  var run = m.state.run;
  var out = { screen: m.state.screen, stage: run && run.stage, mode: run && run.round && run.round.mode,
    kind: run && run.round && run.round.kind,
    recallType: run && run.round && run.round.recall && run.round.recall.type };
  return out;
})()`;

async function memo(cdp) {
  await ev(cdp, 'GH.memo.state.rounds = 1');
  await click(cdp, '[data-memo-mode="snapshot"]', '[data-view="memo"]');
  await click(cdp, '[data-memo-diff="easy"]', '[data-view="memo"]');
  if (!await click(cdp, '[data-memo-start]', '[data-view="memo"]')) throw new Error('Tombol mulai Memo tidak ditemukan');
  await waitFor(cdp, `!!(GH.memo.state && GH.memo.state.run && GH.memo.state.screen === 'play')`, 15000, 'sesi memo');
  let langkah = 0;
  while (langkah++ < 900) {
    const st = await state(cdp, SNAP_MEMO);
    if (!st || st.stage === 'feedback' || st.screen === 'result') break;
    if (st.stage === 'mini') {
      await ev(cdp, `(() => { var run = GH.memo.state.run; var want = run.round.mini.answer;
        var el = document.querySelector('[data-memo-mini="' + want + '"]'); if (el) el.click(); return !!el; })()`);
    } else if (st.stage === 'recall') {
      await ev(cdp, `(() => { var run = GH.memo.state.run; var rc = run.round.recall;
        var Core = GH.memoCore || window.MemoCore; var stage = document.querySelector('[data-memo-stage]');
        if (rc.type === 'choice' && Core) { var a = Core.solve(run.round); var el = document.querySelector('[data-memo-choice="' + a + '"]'); if (el) el.click(); }
        else if (rc.type === 'cells') { var ans = run.round.answer || []; var sel = (run.input && run.input.sel) || [];
          ans.forEach(function (c) { if (sel.indexOf(c) < 0) { var e = stage && stage.querySelector('[data-memo-cell-index="' + c + '"]'); if (e) e.click(); } });
          var sb = stage && stage.querySelector('[data-memo-submit-cell]'); if (sb && !sb.disabled) sb.click(); }
        else if (rc.type === 'seq') { var ans2 = run.round.answer || []; var have = (run.input && run.input.seq) || [];
          ans2.forEach(function (id, i) { if (have[i] !== id) { var e = stage && stage.querySelector('[data-memo-symbol="' + id + '"]'); if (e && !e.disabled) e.click(); } }); }
        else if (rc.type === 'rhythm') { var pad = document.querySelector('[data-memo-tap]');
          if (pad && run.input.taps.length < rc.beats) pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, view: window })); }
        return true; })()`);
      await sleep(90);
    } else {
      await ev(cdp, `(() => { var run = GH.memo.state.run; if (run && run.phase && run.phase.name !== 'recall' && !run.miniDone) run.phase.t = run.phase.dur; return true; })()`);
    }
    await sleep(60);
  }
  await waitFor(cdp, `GH.memo.state.screen === 'result' || (GH.memo.state.run && GH.memo.state.run.stage === 'feedback')`, 15000, 'feedback memo');
  await click(cdp, '[data-memo-next]', '[data-view="memo"]');
  await waitFor(cdp, `GH.memo.state.screen === 'result'`, 10000, 'hasil memo');
  const ringkas = await state(cdp, `(() => { var s = GH.memo.state; return {
    screen: s.screen, rounds: s.result && s.result.session && s.result.session.rounds,
    done: s.result && s.result.done, correct: s.result && s.result.correct }; })()`);
  return { jawabanDikirim: langkah, ringkas, hasil: await resultInfo(cdp, 'memo') };
}

async function nusantara(cdp) {
  await waitFor(cdp, `(() => { var b = document.querySelector('[data-view="nusantara"] [data-ns-start]'); return !!b && !b.disabled; })()`, 15000, 'tombol mulai Nusantara');
  if (!await click(cdp, '[data-ns-start]', '[data-view="nusantara"]')) throw new Error('Tombol mulai Nusantara tidak ditemukan');
  await waitFor(cdp, `!!(GH.nusantara.state && GH.nusantara.state.run)`, 15000, 'sesi Nusantara');
  await sleep(200);
  await ev(cdp, `(() => { var b = document.querySelector('[data-view="nusantara"] [data-ns-ready]'); if (b && !b.disabled) b.click(); return true; })()`);
  await waitFor(cdp, `GH.nusantara.state.run && GH.nusantara.state.run.phase === 'battle'`, 15000, 'phase battle');
  await ev(cdp, `(() => { var r = GH.nusantara.state.run; r.core.hp = 1; r.hp = 1;
    r.battleEngine.leaks = 1; r.battleEngine.leakDamage = 99; r.battleEngine.done = true; return true; })()`);
  await waitFor(cdp, `GH.nusantara.state.screen === 'result'`, 12000, 'hasil Nusantara');
  const ringkas = await state(cdp, `(() => { var s = GH.nusantara.state; return {
    screen: s.screen, victory: s.result && s.result.victory, rounds: s.result && s.result.rounds,
    score: s.result && s.result.score }; })()`);
  return { jawabanDikirim: 'kalah dipaksa', ringkas, hasil: await resultInfo(cdp, 'nusantara') };
}

const TES = [
  { route: 'multiply', label: 'Perkalian 1–10', view: 'multiply', jalankan: c => timedGame(c, 'multiply', 'multiply', 10) },
  { route: 'knowledge', label: 'Pengetahuan Dasar', view: 'knowledge', jalankan: knowledge },
  { route: 'advmath', label: 'Perkalian Lanjutan', view: 'advmath', jalankan: c => timedGame(c, 'advmath', 'advmath', 10) },
  { route: 'memo', label: 'Memo Mayhem', view: 'memo', jalankan: memo },
  { route: 'nusantara', label: 'Nusantara Sirna', view: 'nusantara', jalankan: nusantara }
];

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-regresi-'));
  const proc = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-sandbox',
    '--user-data-dir=' + tmp, '--remote-debugging-port=' + PORT, 'about:blank'
  ], { stdio: 'ignore' });

  let cdp;
  const baris = [];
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
    cdp.on(m => {
      if (m.method === 'Page.frameNavigated' && m.params.frame.url.includes('harness-g1g3.html')) logs = [];
      else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
        logs.push(m.params.type + ': ' + m.params.args.map(a => a.value !== undefined ? a.value : (a.description || a.type)).join(' ').slice(0, 200));
      } else if (m.method === 'Runtime.exceptionThrown') {
        const d = m.params.exceptionDetails || {};
        logs.push('exception: ' + String((d.exception && (d.exception.description || d.exception.value)) || d.text || '').slice(0, 300));
      }
    });

    for (const t of TES) {
      await cdp.send('Page.navigate', { url: BASE + t.route });
      await waitFor(cdp, `document.body.dataset.route === '${t.route}' && !document.querySelector('.gh-loader-status')`, 15000, 'rute ' + t.route);
      logs = [];
      let detail;
      let error = '';
      try {
        detail = await t.jalankan(cdp);
      } catch (e) {
        error = e.message;
        detail = { ringkas: {}, hasil: { hasilTerlihat: false, teks: '' }, jawabanDikirim: 0 };
      }
      const ringkas = detail.ringkas || {};
      const lolos = !error && ringkas.screen === 'result' && detail.hasil.hasilTerlihat && logs.length === 0;
      baris.push({ ...t, lolos, error, logs: logs.slice(), detail });
      console.log((lolos ? 'LULUS' : 'GAGAL') + ' — ' + t.label + ' | ' +
        JSON.stringify(ringkas) + (error ? ' | ' + error : '') + (logs.length ? ' | log=' + logs.join(' / ') : ''));
    }

    const gagal = baris.filter(b => !b.lolos).length;
    const lines = [
      '# Bukti regresi browser G1–G5',
      '',
      'Dihasilkan oleh `node tools/test-regresi-g1g5.js` dengan Edge headless + CDP pada ' + new Date().toISOString() + '.',
      'Setiap game dibuka dari tautan langsung `#/rute`, tombol mulai ditekan, satu sesi diselesaikan, lalu layar hasil diperiksa.',
      'Harness memakai stub Firestore/Auth dan countdown instan; tidak ada penulisan ke produksi.',
      '',
      '| Game | Rute | Mulai → selesai | Layar hasil | Ringkasan state | Error/warning console |',
      '|---|---|---|---|---|---|'
    ];
    baris.forEach(b => lines.push('| ' + b.label + ' | `#' + b.route + '` | ' + (b.lolos ? 'LULUS' : 'GAGAL') +
      ' | ' + (b.detail.hasil.hasilTerlihat ? 'terlihat' : 'tidak terlihat') + ' | ' +
      JSON.stringify(b.detail.ringkas).replace(/\|/g, '\\|') + ' | ' + (b.logs.length ? b.logs.join(' / ') : '0') + ' |'));
    lines.push('', '## Keterangan', '');
    baris.forEach(b => lines.push('- **' + b.label + '**: ' + b.detail.jawabanDikirim + ' jawaban dikirim. ' +
      (b.error ? 'Gagal: ' + b.error + '.' : 'Hasil: ' + b.detail.hasil.teks.slice(0, 180) + '.')));
    lines.push('', '**Ringkasan:** ' + (gagal ? 'GAGAL — ' + gagal + ' game bermasalah' : 'LULUS — 5 game tanpa regresi dan 0 error/warning console.') + '.', '');
    fs.writeFileSync(OUT, lines.join('\n'), 'utf8');
    console.log('\nBukti ditulis: ' + OUT);
    console.log('Ringkasan: ' + (gagal ? 'GAGAL (' + gagal + ')' : 'LULUS'));
    process.exitCode = gagal ? 1 : 0;
  } finally {
    if (cdp) { try { cdp.ws.close(); } catch (e) { /* abaikan */ } }
    try { proc.kill(); } catch (e) { /* abaikan */ }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* abaikan */ }
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
