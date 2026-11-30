/* =========================================================
   Game Hub · Piksel Prix — 10 sirkuit panjang + arena latihan.
   Fisika penuh, keyboard + sentuh, kamera, checkpoint/lap,
   pemilih sirkuit, dan panel F2.
   ========================================================= */
(function () {
    'use strict';

    var GH = window.GH = window.GH || {};
    var U = GH.util;
    var S = GH.store;
    var R = GH.router;
    var UI = GH.ui;
    var K = GH.pikselConfig;
    var C = GH.pikselCore;
    var T = GH.pikselTracks;
    if (!U || !S || !R || !UI || !K || !C || !T) return;
    var API = GH.piksel = {};

    var LAP_TOTAL = 3;
    var rotateDismissed = false;
    var orientationLockPending = false;
    var host = null;
    var cleanups = [];
    var raf = 0;
    var state = null;
    var debugOpener = null;
    var TEKS_PERMUKAAN = {
        aspal: 'Aspal', rumput: 'Rumput', kerb: 'Kerb', pasir: 'Pasir',
        genangan: 'Genangan', oli: 'Oli', booster: 'Booster', dinding: 'Dinding'
    };
    var KEYMAP = {
        ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'rem', KeyS: 'rem',
        ArrowLeft: 'kiri', KeyA: 'kiri', ArrowRight: 'kanan', KeyD: 'kanan',
        Space: 'drift', ShiftLeft: 'nitro', ShiftRight: 'nitro'
    };

    function $(sel, root) { return (root || host || document).querySelector(sel); }
    function $$(sel, root) { return Array.prototype.slice.call((root || host || document).querySelectorAll(sel)); }
    function esc(v) { return U.esc(v); }
    function num(v, fallback) { var n = Number(v); return isFinite(n) ? n : (fallback || 0); }
    function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, num(v, lo))); }
    function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function detik(ms) { return (Math.max(0, num(ms, 0)) / 1000).toFixed(2) + ' s'; }

    function deepMerge(base, extra) {
        var out = Object.assign({}, base);
        Object.keys(extra || {}).forEach(function (key) {
            if (isObj(extra[key]) && isObj(out[key])) out[key] = deepMerge(out[key], extra[key]);
            else if (extra[key] !== undefined) out[key] = extra[key];
        });
        return out;
    }

    function prefs() { return S.getPikselPrefs ? S.getPikselPrefs() : {}; }
    function putPrefs(patch) { if (S.setPikselPrefs) S.setPikselPrefs(patch); }
    function activeConfig() {
        var saved = prefs().config;
        return isObj(saved) ? deepMerge(K.defaults(), saved) : K.defaults();
    }

    function track(fn) { cleanups.push(fn); return fn; }
    function on(target, type, fn, opts) {
        target.addEventListener(type, fn, opts);
        track(function () { target.removeEventListener(type, fn, opts); });
    }

    function setGuard(aktif) {
        if (!R.setGuard || !R.clearGuard) return;
        if (aktif) R.setGuard({
            active: true,
            title: 'Keluar dari Piksel Prix?',
            body: 'Balapan ini akan dihentikan. Pilihan sirkuit dan setelan F2 tetap tersimpan.'
        });
        else R.clearGuard();
    }

    /** Kunci landscape hanya saat balapan G9 aktif, mengikuti pola Nusantara. */
    function requestLandscape() {
        var so = window.screen && window.screen.orientation;
        if (!so || typeof so.lock !== 'function') return false;
        if (so.type && /^landscape/.test(so.type)) return true;
        if (orientationLockPending) return true;
        orientationLockPending = true;
        try {
            var p = so.lock('landscape');
            var selesai = function () { orientationLockPending = false; };
            if (p && typeof p.then === 'function') p.then(selesai, selesai);
            else selesai();
        } catch (e) {
            orientationLockPending = false;
        }
        return true;
    }

    function releaseLandscape() {
        var so = window.screen && window.screen.orientation;
        if (!so || typeof so.unlock !== 'function') return;
        try {
            var p = so.unlock();
            if (p && typeof p.catch === 'function') p.catch(function () { /* abaikan */ });
        } catch (e) { /* Orientasi tidak dikunci; abaikan. */ }
    }

    function shell(inner) {
        return '<div class="pk-shell">' +
            UI.gameHeader({
                glyph: '🏎',
                title: 'Piksel Prix',
                subtitle: 'Game 09 · balapan piksel',
                backLabel: 'Hub'
            }) +
            '<div class="pk-content" data-pk-content>' + inner + '</div>' +
            debugHtml() +
            '</div>';
    }

    function debugHtml() {
        var cfg = activeConfig();
        var fields = flatten(cfg.fisika).map(function (row) {
            return '<label class="pk-debug__field"><span>' + esc(row.path) + '</span>' +
                '<input type="number" step="any" data-pk-cfg="' + esc(row.path) + '" value="' + row.nilai + '"></label>';
        }).join('');
        var tune = ['mesin', 'ban', 'rem', 'turbo'].map(function (key) {
            var label = { mesin: 'Mesin', ban: 'Ban', rem: 'Rem', turbo: 'Turbo' }[key];
            return '<label class="pk-debug__field"><span>' + label + ' <b data-pk-tune-label="' + key + '">3</b></span>' +
                '<input type="range" min="1" max="6" step="1" value="3" data-pk-tune="' + key + '"></label>';
        }).join('');
        return '<div class="pk-debug" data-pk-debug hidden role="dialog" aria-label="Panel setelan F2">' +
            '<div class="pk-debug__inner">' +
            '<div class="pk-debug__head"><strong>Setelan kemudi (F2)</strong>' +
            '<button class="text-btn" type="button" data-pk="debug-tutup">Tutup</button></div>' +
            '<p class="pk-debug__note">Ubah angka lalu tekan Terapkan konstanta; untuk slider, tekan Terapkan tuning. Semua konstanta berasal dari <code>config.js</code>.' +
            ' Ekspor/impor JSON memakai textarea ini, tanpa berkas eksternal.</p>' +
            '<div class="pk-debug__grid">' + fields + '</div>' +
            '<h4>Tuning 12 poin</h4><p class="pk-debug__note" data-pk-tune-total>Total 12/12.</p>' +
            '<div class="pk-debug__grid">' + tune + '</div>' +
            '<div class="row pk-debug__actions">' +
            '<button class="btn btn--primary" type="button" data-pk="debug-terapkan">Terapkan konstanta</button>' +
            '<button class="btn" type="button" data-pk="debug-tuning">Terapkan tuning</button>' +
            '<button class="btn" type="button" data-pk="debug-reset">Kembalikan bawaan</button>' +
            '<button class="btn" type="button" data-pk="debug-ekspor">Ekspor JSON</button>' +
            '<button class="btn" type="button" data-pk="debug-impor">Impor JSON</button>' +
            '</div>' +
            '<label class="pk-debug__json">JSON konfigurasi<textarea rows="6" data-pk-json spellcheck="false"></textarea></label>' +
            '<p class="pk-debug__status" data-pk-debug-status role="status" aria-live="polite"></p>' +
            '<p class="pk-debug__meter">FPS <b data-pk-debug-fps>—</b> · drawImage <b data-pk-debug-draw>0</b>/' + K.FISIKA.maksDrawImage + '</p>' +
            '</div></div>';
    }

    function flatten(obj, prefix) {
        var rows = [];
        Object.keys(obj || {}).forEach(function (key) {
            var value = obj[key];
            var path = prefix ? prefix + '.' + key : key;
            if (isObj(value)) rows = rows.concat(flatten(value, path));
            else if (typeof value === 'number') rows.push({ path: path, nilai: value });
        });
        return rows;
    }

    function setPath(obj, path, value) {
        var parts = String(path).split('.');
        var node = obj;
        for (var i = 0; i < parts.length - 1; i++) {
            if (!isObj(node[parts[i]])) node[parts[i]] = {};
            node = node[parts[i]];
        }
        node[parts[parts.length - 1]] = value;
    }

    function getPath(obj, path) {
        var node = obj;
        var parts = String(path).split('.');
        for (var i = 0; i < parts.length; i++) {
            if (!isObj(node)) return undefined;
            node = node[parts[i]];
        }
        return node;
    }

    function paint(html) {
        var box = $('[data-pk-content]');
        if (!box) return;
        box.innerHTML = html;
        var shellEl = $('.pk-shell', host);
        if (shellEl) shellEl.classList.toggle('is-dim', !!prefs().reducedMotion);
    }

    function pilihTrackId() {
        var id = prefs().trackId || T.DAFTAR[0].id;
        if (!T.DAFTAR.some(function (d) { return d.id === id; })) id = T.DAFTAR[0].id;
        return id;
    }

    function bintang(n) {
        var out = '';
        for (var i = 1; i <= 4; i++) out += '<span aria-hidden="true">' + (i <= n ? '★' : '☆') + '</span>';
        return out;
    }

    function kartuTrack(def, track, aktif) {
        var rekor = (prefs().rekor || {})[def.id];
        return '<button class="pk-track' + (aktif ? ' is-active' : '') + '" type="button" ' +
            'data-pk="pilih" data-track="' + esc(def.id) + '" aria-pressed="' + aktif + '">' +
            '<span class="pk-track__no">' + (T.DAFTAR.indexOf(def) + 1) + '</span>' +
            '<span class="pk-track__isi">' +
            '<span class="pk-track__nama">' + esc(def.nama) + '</span>' +
            '<span class="pk-track__meta">' + Math.round(track.panjang) + ' px · ' +
            track.gerbangS.length + ' checkpoint · ' + esc(def.tema) + '</span>' +
            '</span>' +
            '<span class="pk-track__kanan">' +
            '<span class="pk-track__bintang" aria-label="Kesulitan ' + def.kesulitan + ' dari 4">' + bintang(def.kesulitan) + '</span>' +
            '<span class="pk-track__rekor">' + (rekor ? 'Rekor ' + esc(detik(rekor)) : 'Belum ada rekor') + '</span>' +
            '</span></button>';
    }

    function homeHtml() {
        var p = prefs();
        var cfg = activeConfig();
        var stats = p.stats || {};
        var aktif = pilihTrackId();
        var kartu = T.DAFTAR.map(function (def) {
            return kartuTrack(def, T.byId(def.id), def.id === aktif);
        }).join('');
        return '<div class="pk-home">' +
            '<section class="pk-hero">' +
            '<span class="eyebrow">10 sirkuit · 3 lap</span>' +
            '<h1>Pilih sirkuit, lalu bakar aspalnya.</h1>' +
            '<p>Sepuluh lintasan panjang 2.400–3.400 px dengan tikungan, checkpoint, dan dinding. ' +
            'Fisika penuh, keyboard dan sentuh, serta panel F2 untuk menyetel rasa kemudi.</p>' +
            '<div class="row pk-hero__actions">' +
            '<button class="btn btn--primary" type="button" data-pk="drive">Mulai balapan <span aria-hidden="true">→</span></button>' +
            '<button class="btn" type="button" data-pk="latihan">Latihan A1</button>' +
            '<button class="btn" type="button" data-pk="debug">Setelan F2</button>' +
            '<button class="btn btn--ghost" type="button" data-pk="gas-manual" aria-pressed="' + !!p.gasManual + '">Gas Manual: ' + (p.gasManual ? 'aktif' : 'mati') + '</button>' +
            '</div></section>' +
            '<section class="pk-pick" aria-label="Pemilih sirkuit">' +
            '<div class="pk-pick__head"><h2>Pilih sirkuit</h2>' +
            '<p class="small muted">Semua sirkuit lebih dari dua kali panjang arena latihan A1.</p></div>' +
            '<div class="pk-track-list">' + kartu + '</div>' +
            '</section>' +
            '<div class="pk-info-grid">' +
            '<article class="pk-info"><h2>Kontrol</h2><p><b>W/↑</b> gas · <b>S/↓</b> rem dan mundur · ' +
            '<b>A/D</b> atau <b>←/→</b> belok · <b>Spasi</b> drift · <b>Shift</b> nitro · ' +
            '<b>R</b> reset · <b>P</b> jeda · <b>F2</b> setelan.</p>' +
            '<p class="small muted">Di layar sentuh: belok di kiri, Rem/Drift/Nitro di kanan. ' +
            'Gas otomatis <span data-pk-gas-info>' + (p.gasManual ? 'mati (Gas Manual aktif)' : 'aktif') + '</span>.</p></article>' +
            '<article class="pk-info"><h2>Titik awal L4.1</h2><p>Puncak <b>' + cfg.fisika.kecepatanPuncak + ' px/s</b>, ' +
            'akselerasi <b>' + cfg.fisika.akselerasi + ' px/s²</b>, rem <b>' + cfg.fisika.rem + ' px/s²</b>. ' +
            'Target A1: 90% puncak ≈1,8 detik dan berhenti ≈0,8 detik.</p>' +
            '<p class="small muted">Semua angka bisa diubah di panel F2. Sesi latihan: ' + (stats.sesiA1 || 0) + ' · balapan: ' + (stats.balapan || 0) + '.</p></article>' +
            '</div>' +
            '<p class="pk-warning">Catatan: rasa kemudi belum dinilai pemilik. Panel F2 sengaja ' +
            'disediakan supaya konstanta bisa disetel tanpa membaca kode.</p>' +
            '</div>';
    }

    function driveHtml() {
        var p = prefs();
        var tombolGas = p.gasManual
            ? '<button class="pk-btn pk-btn--gas" type="button" data-pk-input="gas" aria-label="Gas">GAS</button>' : '';
        var latihan = state.track && state.track.latihan;
        return '<div class="pk-drive">' +
            '<div class="pk-stage" data-pk-stage>' +
            '<canvas class="pk-canvas" data-pk-canvas width="384" height="216" aria-label="Sirkuit Piksel Prix" tabindex="0"></canvas>' +
            '<div class="pk-hud" aria-hidden="true">' +
            '<span class="pk-hud__item pk-hud__item--track"><b data-pk-nama>—</b></span>' +
            (latihan ? '' : '<span class="pk-hud__item">Lap <b data-pk-lap>1/' + LAP_TOTAL + '</b></span>') +
            '<span class="pk-hud__item">Kecepatan <b data-pk-speed>0</b> px/s</span>' +
            '<span class="pk-hud__item">Lapangan <b data-pk-surface>Aspal</b></span>' +
            '<span class="pk-hud__item">Waktu <b data-pk-time>0.0</b> s</span>' +
            '</div>' +
            '<div class="pk-nitro"><span>Nitro</span><div class="pk-nitro__track"><i data-pk-nitro></i></div></div>' +
            '<div class="pk-meter" data-pk-meter>FPS — · drawImage 0/' + K.FISIKA.maksDrawImage + '</div>' +
            '<div class="pk-pause" data-pk-pause hidden><strong>Dijeda</strong><span>Tekan P atau tombol Lanjut.</span>' +
            '<button class="btn btn--primary" type="button" data-pk="jeda">Lanjut</button></div>' +
            '</div>' +
            '<div class="pk-toolbar">' +
            '<button class="text-btn" type="button" data-pk="jeda">Jeda (P)</button>' +
            '<button class="text-btn" type="button" data-pk="reset">Reset (R)</button>' +
            '<button class="text-btn" type="button" data-pk="debug">Setelan (F2)</button>' +
            '<button class="text-btn" type="button" data-pk="selesai">' + (latihan ? 'Selesai uji' : 'Hentikan balapan') + '</button>' +
            '</div>' +
            '<div class="pk-controls" aria-label="Tombol kemudi">' +
            '<div class="pk-controls__side">' +
            '<button class="pk-btn" type="button" data-pk-input="kiri" aria-label="Belok kiri">◀</button>' +
            '<button class="pk-btn" type="button" data-pk-input="kanan" aria-label="Belok kanan">▶</button>' +
            '</div>' +
            '<div class="pk-controls__side">' + tombolGas +
            '<button class="pk-btn" type="button" data-pk-input="rem" aria-label="Rem dan mundur">REM</button>' +
            '<button class="pk-btn" type="button" data-pk-input="drift" aria-label="Rem tangan untuk drift">DRIFT</button>' +
            '<button class="pk-btn pk-btn--nitro" type="button" data-pk-input="nitro" aria-label="Nitro">NITRO</button>' +
            '</div></div>' +
            '<p class="pk-hint small muted">Kamera mengikuti mobil. Lewati checkpoint berurutan untuk menghitung lap; ' +
            'R mengembalikan mobil ke garis terdekat dengan penalti 3 detik.</p>' +
            // Overlay di luar stage supaya teks tetap terbaca di portrait.
            '<div class="pk-rotate' + (rotateDismissed ? ' is-dismissed' : '') + '" data-pk-rotate>' +
            '<div class="pk-rotate__card" role="alertdialog" aria-modal="false" ' +
            'aria-labelledby="pkRotateTitle" aria-describedby="pkRotateDesc">' +
            '<span class="pk-rotate__icon" aria-hidden="true">▭↻</span>' +
            '<strong id="pkRotateTitle">Gunakan landscape</strong>' +
            '<p id="pkRotateDesc">Putar perangkat secara melintang agar sirkuit dan tombol kemudi tampil maksimal.</p>' +
            '<div class="pk-rotate__actions">' +
            '<button class="btn btn--primary" type="button" data-pk="orient" data-pk-orient>↻ Aktifkan landscape</button>' +
            '<button class="btn" type="button" data-pk="rotate-dismiss" data-pk-rotate-dismiss>Tetap lanjutkan</button>' +
            '</div></div></div>' +
            '</div>';
    }

    function hasilHtml() {
        var h = state.hasil || {};
        var latihan = state.track && state.track.latihan;
        return '<div class="pk-result">' +
            '<span class="eyebrow">' + (latihan ? 'Arena latihan' : esc(state.track.nama)) + '</span>' +
            '<h1>' + (latihan ? 'Uji kemudi selesai.' : (h.selesai ? 'Balapan selesai!' : 'Balapan dihentikan.')) + '</h1>' +
            '<div class="pk-result__grid">' +
            '<div><span>Sirkuit</span><b>' + esc(state.track ? state.track.nama : '—') + '</b></div>' +
            '<div><span>Jarak ditempuh</span><b>' + Math.round(h.jarak || 0) + ' px</b></div>' +
            '<div><span>Waktu</span><b>' + detik((h.waktu || 0) * 1000) + '</b></div>' +
            (latihan ? '' : '<div><span>Lap</span><b>' + Math.min(LAP_TOTAL, Math.max(1, h.lap || 1)) + '/' + LAP_TOTAL + '</b></div>') +
            '<div><span>Kecepatan tertinggi</span><b>' + Math.round(h.tercepat || 0) + ' px/s</b></div>' +
            '<div><span>Tabrakan dinding</span><b>' + (h.tabrakan || 0) + '</b></div>' +
            (latihan ? '' : '<div><span>Rekor sirkuit</span><b>' + detik((prefs().rekor || {})[state.track.id]) + '</b></div>') +
            '</div>' +
            (h.baru ? '<p class="pk-info">Rekor baru untuk sirkuit ini!</p>' : '') +
            '<p class="pk-warning">Rasa kemudi perlu dinilai manusia. Buka F2, ubah konstanta, ' +
            'lalu coba lagi sampai terasa pas. Catat setelan akhirmu untuk dimasukkan ke <code>config.js</code>.</p>' +
            '<div class="row">' +
            '<button class="btn btn--primary" type="button" data-pk="ulang">' + (latihan ? 'Coba lagi' : 'Ulangi sirkuit') + '</button>' +
            '<button class="btn" type="button" data-pk="debug">Setelan F2</button>' +
            '<button class="btn" type="button" data-pk="home">Pilih sirkuit</button>' +
            '</div></div>';
    }

    function stopLoop() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (state) clearInputs();
    }

    function startLoop() {
        if (raf || !state) return;
        state.waktu.sebelum = 0;
        raf = requestAnimationFrame(frame);
    }

    function clearInputs() {
        if (!state) return;
        Object.keys(state.input).forEach(function (key) { state.input[key] = false; });
        state.touchIds = {};
    }

    function chooseRes() {
        var stage = $('[data-pk-stage]');
        var lebar = stage ? stage.clientWidth : 384;
        if (lebar && lebar < 384) return { lebar: 320, tinggi: 180 };
        return { lebar: K.RENDER.lebar, tinggi: K.RENDER.tinggi };
    }

    function fitCanvas() {
        var canvas = $('[data-pk-canvas]');
        var stage = $('[data-pk-stage]');
        if (!canvas || !stage || !state) return;
        var res = chooseRes();
        state.res = res;
        canvas.width = res.lebar;
        canvas.height = res.tinggi;
        // CSS yang mengatur ukuran tampilan: kanvas selalu pas di stage
        // tanpa terpotong, termasuk pada layar 320 px.
        canvas.style.width = '100%';
        canvas.style.height = '100%';
    }

    function gateBerikutnyaDari(s) {
        var gerbang = state.track.gerbangS;
        for (var i = 1; i < gerbang.length; i++) if (gerbang[i] > s) return i;
        return gerbang.length;
    }

    function resetMobil(denganPenalti) {
        if (!state || !state.mobil) return;
        var near = T.nearest(state.mobil.x, state.mobil.y, state.track, state.balapan && state.balapan.indeks);
        state.mobil.x = near.x;
        state.mobil.y = near.y;
        state.mobil.theta = Math.atan2(near.ty, near.tx);
        state.mobil.vx = 0;
        state.mobil.vy = 0;
        state.mobil.steer = 0;
        state.mobil.omega = 0;
        state.prev = Object.assign({}, state.mobil);
        state.diamDetik = 0;
        if (state.balapan) {
            state.balapan.indeks = near.index;
            state.balapan.lastS = near.s;
            state.balapan.nextGate = gateBerikutnyaDari(near.s);
        }
        if (denganPenalti) state.waktu.penalti += K.FISIKA.resetPenalti;
    }

    function startDrive(id) {
        var cfg = activeConfig();
        var p = prefs();
        var trackId = id || pilihTrackId();
        stopLoop();
        state.cfg = cfg;
        state.trackId = trackId;
        state.track = T.byId(trackId, cfg);
        state.layar = 'drive';
        state.jeda = false;
        state.res = chooseRes();
        state.mobil = T.startCar(state.track, cfg);
        state.prev = Object.assign({}, state.mobil);
        var tuning = p.tuning || { mesin: 3, ban: 3, rem: 3, turbo: 3 };
        state.statsMobil = C.carStats(p.mobil || 'seimbang', tuning, cfg);
        state.input = { gas: false, rem: false, kiri: false, kanan: false, drift: false, nitro: false };
        state.touchIds = {};
        state.kamera = { x: state.mobil.x, y: state.mobil.y };
        state.balapan = {
            lap: 1, nextGate: 1, lastS: 0, indeks: 0,
            selesai: false, total: state.track.gerbangS.length
        };
        state.waktu = {
            akum: 0, sebelum: 0, total: 0, penalti: 0, tabrakan: 0, jarak: 0,
            fps: 60, frame: 0, fpsSejak: 0, rendah: 0, tercepat: 0
        };
        state.diamDetik = 0;
        state.dindingKena = false;
        state.hasil = null;
        paint(driveHtml());
        fitCanvas();
        setGuard(true);
        requestLandscape();
        startLoop();
        var canvas = $('[data-pk-canvas]');
        if (canvas && canvas.focus) {
            try { canvas.focus({ preventScroll: true }); } catch (e) { canvas.focus(); }
        }
    }

    function pilihSirkuit(id) {
        if (!T.DAFTAR.some(function (d) { return d.id === id; })) return;
        putPrefs({ trackId: id });
        paint(homeHtml());
    }

    function selesaiBalapan(selesai) {
        if (!state || state.layar !== 'drive') return;
        stopLoop();
        var waktu = state.waktu.total + state.waktu.penalti;
        var latihan = !!state.track.latihan;
        var baru = false;
        if (!latihan && selesai) {
            var rekor = Object.assign({}, prefs().rekor || {});
            var ms = Math.round(waktu * 1000);
            if (!rekor[state.track.id] || ms < rekor[state.track.id]) {
                rekor[state.track.id] = ms;
                baru = true;
                putPrefs({ rekor: rekor });
            }
        }
        state.hasil = {
            jarak: state.waktu.jarak, waktu: waktu, tercepat: state.waktu.tercepat,
            tabrakan: state.waktu.tabrakan, lap: state.balapan.lap,
            selesai: !!selesai, baru: baru
        };
        var stats = Object.assign({}, prefs().stats || {});
        if (latihan) {
            stats.sesiA1 = (stats.sesiA1 || 0) + 1;
            stats.jarakA1 = (stats.jarakA1 || 0) + Math.round(state.waktu.jarak);
        } else {
            stats.balapan = (stats.balapan || 0) + 1;
            stats.jarakBalapan = (stats.jarakBalapan || 0) + Math.round(state.waktu.jarak);
        }
        putPrefs({ stats: stats });
        if (S.recordActivity) {
          S.recordActivity({
            game: 'piksel',
            label: latihan ? 'Latihan A1' : 'Balapan ' + (state.track.nama || state.track.id),
            value: waktu.toFixed(2) + ' s' + (selesai ? '' : ' · tidak selesai')
          });
        }
        state.balapan.selesai = true;
        state.layar = 'result';
        state.jeda = false;
        setGuard(false);
        releaseLandscape();
        paint(hasilHtml());
    }

    function gotoHome() {
        stopLoop();
        state.layar = 'home';
        state.jeda = false;
        setGuard(false);
        releaseLandscape();
        try { history.replaceState(null, '', '#/piksel'); } catch (e) { /* abaikan */ }
        paint(homeHtml());
    }

    function toggleJeda() {
        if (!state || state.layar !== 'drive') return;
        state.jeda = !state.jeda;
        var layer = $('[data-pk-pause]');
        if (layer) layer.hidden = !state.jeda;
        if (state.jeda) clearInputs();
    }

    function toggleDebug(paksa) {
        var panel = $('[data-pk-debug]');
        if (!panel) return;
        var buka = paksa === undefined ? panel.hidden : !!paksa;
        if (buka === !panel.hidden) return;
        if (buka) {
            debugOpener = document.activeElement;
            panel.hidden = false;
            isiDebug();
            var tutup = panel.querySelector('[data-pk="debug-tutup"]');
            if (tutup && typeof tutup.focus === 'function') tutup.focus();
        } else {
            panel.hidden = true;
            if (debugOpener && typeof debugOpener.focus === 'function' && document.contains(debugOpener)) debugOpener.focus();
            debugOpener = null;
        }
    }

    function isiDebug() {
        var cfg = activeConfig();
        $$('[data-pk-cfg]').forEach(function (input) {
            var nilai = getPath(cfg.fisika, input.dataset.pkCfg);
            if (nilai !== undefined) input.value = nilai;
        });
        var t = prefs().tuning || { mesin: 3, ban: 3, rem: 3, turbo: 3 };
        $$('[data-pk-tune]').forEach(function (input) {
            input.value = t[input.dataset.pkTune];
            var label = $('[data-pk-tune-label="' + input.dataset.pkTune + '"]');
            if (label) label.textContent = t[input.dataset.pkTune];
        });
        var total = ['mesin', 'ban', 'rem', 'turbo'].reduce(function (a, k) { return a + num(t[k], 3); }, 0);
        var info = $('[data-pk-tune-total]');
        if (info) info.textContent = 'Total ' + total + '/12. ' + (total === 12 ? 'Siap diterapkan.' : 'Jumlah harus tepat 12.');
        var json = $('[data-pk-json]');
        if (json && !json.value) json.value = JSON.stringify(cfg, null, 2);
    }

    function statusDebug(text) {
        var el = $('[data-pk-debug-status]');
        if (el) el.textContent = text;
    }

    function terapkanDebug() {
        var cfg = activeConfig();
        var next = deepMerge(K.defaults(), cfg);
        var rusak = [];
        $$('[data-pk-cfg]').forEach(function (input) {
            var nilai = Number(input.value);
            if (!isFinite(nilai)) { rusak.push(input.dataset.pkCfg); return; }
            setPath(next.fisika, input.dataset.pkCfg, nilai);
        });
        if (rusak.length) { statusDebug('Angka tidak valid: ' + rusak.join(', ')); return; }
        putPrefs({ config: next });
        if (state) {
            state.cfg = next;
            state.statsMobil = C.carStats(prefs().mobil || 'seimbang', prefs().tuning || next.tuning, next);
        }
        statusDebug('Konstanta diterapkan. Kembali ke sirkuit untuk merasakannya.');
    }

    function terapkanTuning() {
        var t = {};
        $$('[data-pk-tune]').forEach(function (input) { t[input.dataset.pkTune] = Number(input.value); });
        if (!C.validateTuning(t, activeConfig(), 6)) {
            statusDebug('Tuning harus 1–6 per slider dan berjumlah tepat 12 poin.');
            return;
        }
        putPrefs({ tuning: t });
        if (state) state.statsMobil = C.carStats(prefs().mobil || 'seimbang', t, activeConfig());
        isiDebug();
        statusDebug('Tuning ' + [t.mesin, t.ban, t.rem, t.turbo].join('/') + ' diterapkan.');
    }

    function eksporDebug() {
        var json = $('[data-pk-json]');
        if (json) { json.value = JSON.stringify(activeConfig(), null, 2); json.select(); }
        statusDebug('Konfigurasi disalin ke textarea. Salin teksnya untuk disimpan.');
    }

    function imporDebug() {
        var json = $('[data-pk-json]');
        try {
            var obj = JSON.parse(json ? json.value : '');
            if (!isObj(obj)) throw new Error('bukan objek');
            var next = deepMerge(K.defaults(), obj);
            putPrefs({ config: next });
            if (next.tuning && C.validateTuning(next.tuning, next, 6)) putPrefs({ tuning: next.tuning });
            if (state) {
                state.cfg = next;
                state.statsMobil = C.carStats(prefs().mobil || 'seimbang', prefs().tuning, next);
            }
            statusDebug('Konfigurasi diimpor. Tekan Terapkan bila mengubah angka di formulir.');
        } catch (e) {
            statusDebug('JSON tidak valid: ' + (e && e.message ? e.message : 'periksa kembali'));
        }
    }

    function perbaruiGates(s) {
        var b = state.balapan;
        var tr = state.track;
        if (!b || !tr || tr.latihan || b.selesai) return;
        var gerbang = tr.gerbangS;
        var total = tr.panjang;
        if (s - b.lastS < -total / 2) {
            if (b.nextGate >= gerbang.length) {
                b.lap++;
                b.nextGate = 1;
            }
        } else {
            while (b.nextGate < gerbang.length && s >= gerbang[b.nextGate] && b.lastS < gerbang[b.nextGate]) {
                b.nextGate++;
            }
            if (b.nextGate >= gerbang.length && b.lastS > total * 0.8 && s < total * 0.2) {
                b.lap++;
                b.nextGate = 1;
            }
        }
        b.lastS = s;
        var lapEl = $('[data-pk-lap]');
        if (lapEl) lapEl.textContent = Math.min(LAP_TOTAL, b.lap) + '/' + LAP_TOTAL;
        if (b.lap > LAP_TOTAL) selesaiBalapan(true);
    }

    function step(dt) {
        if (!state || state.layar !== 'drive' || state.jeda) return;
        var cfg = state.cfg || activeConfig();
        var tr = state.track;
        var hint = state.balapan ? state.balapan.indeks : -1;
        state.prev = Object.assign({}, state.mobil);
        var surf = T.surfaceAt(state.mobil.x, state.mobil.y, tr, cfg, hint);
        var input = Object.assign({}, state.input);
        if (!prefs().gasManual && !input.rem) input.gas = true;
        var mobil = C.stepCar(state.mobil, input, cfg, surf, dt, state.statsMobil);
        var tabrakan = T.collideWall(mobil, tr, cfg, hint);
        state.mobil = tabrakan.car;
        // Hitung peristiwa tabrakan, bukan setiap frame saat mobil masih menempel.
        if (tabrakan.kena && !state.dindingKena) state.waktu.tabrakan++;
        state.dindingKena = !!tabrakan.kena;
        var laju = C.kecepatan(state.mobil);
        state.waktu.jarak += laju * dt;
        state.waktu.total += dt;
        state.waktu.tercepat = Math.max(state.waktu.tercepat, laju);
        state.diamDetik = laju < 1 ? state.diamDetik + dt : 0;
        if (state.diamDetik > K.FISIKA.diamMaksDetik) resetMobil(false);

        var near = T.nearest(state.mobil.x, state.mobil.y, tr, hint);
        if (state.balapan) {
            state.balapan.indeks = near.index;
            perbaruiGates(near.s);
        }

        var F = cfg.fisika;
        var targetX = state.mobil.x + Math.cos(state.mobil.theta) * F.kamera.lookAhead;
        var targetY = state.mobil.y + Math.sin(state.mobil.theta) * F.kamera.lookAhead;
        var halus = state.res.lebar === 384 && !prefs().reducedMotion
            ? 1 - Math.exp(-dt / F.kamera.peredam) : 1;
        state.kamera.x += (targetX - state.kamera.x) * halus;
        state.kamera.y += (targetY - state.kamera.y) * halus;
    }

    function jalur(ctx, samples, offset) {
        ctx.beginPath();
        for (var i = 0; i < samples.length; i++) {
            var sg = offset === 0 ? null : null;
            var x = samples[i].x, y = samples[i].y;
            if (offset && state.track.segmen[i]) {
                var n = state.track.segmen[i];
                x += n.nx * offset;
                y += n.ny * offset;
            }
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
    }

    function garisCheckpoint(ctx, tr, s, warna, tebal) {
        var idx = Math.min(tr.samples.length - 1, Math.max(0, Math.round(s / tr.panjang * tr.samples.length)));
        var p = tr.samples[idx];
        var sg = tr.segmen[idx];
        var setengah = tr.lebar / 2;
        ctx.strokeStyle = warna;
        ctx.lineWidth = tebal;
        ctx.beginPath();
        ctx.moveTo(p.x - sg.nx * setengah, p.y - sg.ny * setengah);
        ctx.lineTo(p.x + sg.nx * setengah, p.y + sg.ny * setengah);
        ctx.stroke();
    }

    function draw(alpha) {
        var canvas = $('[data-pk-canvas]');
        if (!canvas || !state || !state.track) return;
        var ctx = canvas.getContext('2d');
        var W = canvas.width, H = canvas.height;
        var tr = state.track;
        var palet = K.PALET[tr.tema] || K.PALET.sawah;
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = palet.latar[0];
        ctx.fillRect(0, 0, W, H);

        var a = state.prev.theta;
        var b = state.mobil.theta;
        var delta = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        var px = U.lerp ? U.lerp(state.prev.x, state.mobil.x, alpha) : state.prev.x + (state.mobil.x - state.prev.x) * alpha;
        var py = U.lerp ? U.lerp(state.prev.y, state.mobil.y, alpha) : state.prev.y + (state.mobil.y - state.prev.y) * alpha;
        var theta = a + delta * alpha;

        ctx.save();
        ctx.translate(Math.round(W / 2 - state.kamera.x), Math.round(H / 2 - state.kamera.y));
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.lineWidth = tr.lebar + tr.rumput * 2 + tr.dindingLuar * 2;
        ctx.strokeStyle = '#17171f';
        jalur(ctx, tr.samples, 0); ctx.stroke();

        ctx.lineWidth = tr.lebar + tr.rumput * 2;
        ctx.strokeStyle = palet.latar[1] || palet.latar[0];
        jalur(ctx, tr.samples, 0); ctx.stroke();

        // Dua sisi kerb bergantian memberi pola untuk pembaca buta warna.
        ctx.lineWidth = 3;
        ctx.strokeStyle = palet.kerb[0];
        ctx.setLineDash([8, 8]);
        jalur(ctx, tr.samples, tr.lebar / 2 - 1); ctx.stroke();
        ctx.strokeStyle = palet.kerb[1];
        jalur(ctx, tr.samples, -(tr.lebar / 2 - 1)); ctx.stroke();
        ctx.setLineDash([]);

        ctx.lineWidth = tr.lebar;
        ctx.strokeStyle = palet.jalan[0];
        jalur(ctx, tr.samples, 0); ctx.stroke();

        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(242,242,242,0.35)';
        ctx.setLineDash([6, 10]);
        jalur(ctx, tr.samples, 0); ctx.stroke();
        ctx.setLineDash([]);

        if (tr.gerbangS.length) {
            for (var g = 0; g < tr.gerbangS.length; g++) {
                garisCheckpoint(ctx, tr, tr.gerbangS[g], 'rgba(255,255,255,0.28)', 2);
            }
        }
        // Garis start/finish kotak-kotak.
        var awal = tr.samples[0], sg0 = tr.segmen[0];
        for (var k = 0; k < 8; k++) {
            var off = -tr.lebar / 2 + k * (tr.lebar / 8);
            ctx.fillStyle = k % 2 ? '#f2f2f2' : '#17171f';
            ctx.fillRect(Math.round(awal.x + sg0.nx * off) - 2, Math.round(awal.y + sg0.ny * off) - 2, 4, 4);
        }

        var warna = (prefs().warna && /^#[0-9a-f]{6}$/i.test(prefs().warna)) ? prefs().warna : palet.kerb[0];
        ctx.save();
        ctx.translate(Math.round(px + 2), Math.round(py + 2));
        ctx.rotate(theta);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(-8, -5, 16, 10);
        ctx.restore();
        ctx.save();
        ctx.translate(Math.round(px), Math.round(py));
        ctx.rotate(theta);
        ctx.fillStyle = warna;
        ctx.fillRect(-8, -5, 16, 10);
        ctx.fillStyle = '#bfe8ff';
        ctx.fillRect(-1, -3, 5, 6);
        ctx.fillStyle = '#fffdf2';
        ctx.fillRect(6, -2, 2, 4);
        ctx.restore();
        ctx.restore();

        updateHud();
    }

    function updateHud() {
        var laju = C.kecepatan(state.mobil);
        var nama = $('[data-pk-nama]');
        if (nama) nama.textContent = state.track.nama;
        var speed = $('[data-pk-speed]');
        if (speed) speed.textContent = Math.round(laju);
        var surface = $('[data-pk-surface]');
        if (surface) surface.textContent = TEKS_PERMUKAAN[state.mobil.permukaan] || 'Aspal';
        var time = $('[data-pk-time]');
        if (time) time.textContent = (state.waktu.total + state.waktu.penalti).toFixed(1);
        var nitro = $('[data-pk-nitro]');
        if (nitro) {
            var kapasitas = K.FISIKA.nitro.kapasitas * state.statsMobil.nitro;
            nitro.style.width = clamp(state.mobil.nitro / kapasitas * 100, 0, 100) + '%';
        }
        var meter = $('[data-pk-meter]');
        if (meter) meter.textContent = 'FPS ' + state.waktu.fps + ' · drawImage 0/' + K.FISIKA.maksDrawImage;
        var df = $('[data-pk-debug-fps]');
        if (df) df.textContent = state.waktu.fps;
        var dd = $('[data-pk-debug-draw]');
        if (dd) dd.textContent = '0';
    }

    function frame(now) {
        if (!state || state.layar !== 'drive') { raf = 0; return; }
        var W = state.waktu;
        var dt = W.sebelum ? Math.min(0.1, (now - W.sebelum) / 1000) : 0;
        W.sebelum = now;
        if (!state.jeda) {
            W.akum += dt;
            var langkah = (state.cfg || activeConfig()).fisika.langkah || 1 / 60;
            var pengaman = 0;
            while (W.akum >= langkah && pengaman < 6) {
                step(langkah);
                W.akum -= langkah;
                pengaman++;
                if (state.layar !== 'drive') break;
            }
            if (pengaman >= 6) W.akum = 0;
        }
        if (state.layar === 'drive') {
            draw(state.jeda ? 1 : clamp(W.akum / ((state.cfg || activeConfig()).fisika.langkah || 1 / 60), 0, 1));

            W.frame++;
            if (!W.fpsSejak) W.fpsSejak = now;
            if (now - W.fpsSejak >= 500) {
                W.fps = Math.round(W.frame * 1000 / (now - W.fpsSejak));
                W.frame = 0;
                W.fpsSejak = now;
                var F = (state.cfg || activeConfig()).fisika;
                W.rendah = W.fps < F.fps.ambang ? W.rendah + 0.5 : 0;
                if (W.rendah >= F.fps.durasi && state.res.lebar > F.fps.resolusi[0]) {
                    state.res = { lebar: F.fps.resolusi[0], tinggi: F.fps.resolusi[1] };
                    var canvas = $('[data-pk-canvas]');
                    if (canvas) {
                        canvas.width = state.res.lebar;
                        canvas.height = state.res.tinggi;
                        canvas.style.width = '100%';
                        canvas.style.height = '100%';
                    }
                    W.rendah = 0;
                    statusDebug('FPS rendah: resolusi diturunkan ke 320×180.');
                }
            }
            raf = requestAnimationFrame(frame);
        } else {
            raf = 0;
        }
    }

    function bind() {
        on(host, 'click', function (e) {
            var back = e.target.closest ? e.target.closest('[data-game-back]') : null;
            if (back && host.contains(back)) { e.preventDefault(); R.go('hub'); return; }
            var sound = e.target.closest ? e.target.closest('[data-sound-toggle]') : null;
            if (sound && host.contains(sound)) { e.preventDefault(); if (UI.toggleSound) UI.toggleSound(); return; }
            var el = e.target.closest ? e.target.closest('[data-pk]') : null;
            if (!el || !host.contains(el)) return;
            var act = el.dataset.pk;
            if (act === 'drive') startDrive();
            else if (act === 'ulang') startDrive(state && state.track ? state.track.id : undefined);
            else if (act === 'latihan') startDrive('latihan');
            else if (act === 'pilih') pilihSirkuit(el.dataset.track);
            else if (act === 'gas-manual') {
                var gas = !prefs().gasManual;
                putPrefs({ gasManual: gas });
                el.setAttribute('aria-pressed', String(gas));
                el.textContent = 'Gas Manual: ' + (gas ? 'aktif' : 'mati');
                var info = $('[data-pk-gas-info]');
                if (info) info.textContent = gas ? 'mati (Gas Manual aktif)' : 'aktif';
            }
            else if (act === 'orient') requestLandscape();
            else if (act === 'rotate-dismiss') {
                rotateDismissed = true;
                var overlay = $('[data-pk-rotate]');
                if (overlay) overlay.classList.add('is-dismissed');
            }
            else if (act === 'home') gotoHome();
            else if (act === 'selesai') selesaiBalapan(false);
            else if (act === 'jeda') toggleJeda();
            else if (act === 'reset') resetMobil(true);
            else if (act === 'debug') toggleDebug();
            else if (act === 'debug-tutup') toggleDebug(false);
            else if (act === 'debug-terapkan') terapkanDebug();
            else if (act === 'debug-tuning') terapkanTuning();
            else if (act === 'debug-reset') {
                putPrefs({ config: null, tuning: { mesin: 3, ban: 3, rem: 3, turbo: 3 } });
                if (state) state.cfg = K.defaults();
                isiDebug();
                statusDebug('Konfigurasi bawaan dipulihkan.');
            } else if (act === 'debug-ekspor') eksporDebug();
            else if (act === 'debug-impor') imporDebug();
        });

        on(host, 'input', function (e) {
            var el = e.target;
            if (!el.dataset || !el.dataset.pkTune) return;
            var label = $('[data-pk-tune-label="' + el.dataset.pkTune + '"]');
            if (label) label.textContent = el.value;
            var total = 0;
            $$('[data-pk-tune]').forEach(function (input) { total += num(input.value, 0); });
            var info = $('[data-pk-tune-total]');
            if (info) info.textContent = 'Total ' + total + '/12. ' + (total === 12 ? 'Siap diterapkan.' : 'Jumlah harus tepat 12.');
        });

        function tombolInput(e) {
            return e.target && e.target.closest ? e.target.closest('[data-pk-input]') : null;
        }
        on(host, 'pointerdown', function (e) {
            var btn = tombolInput(e);
            if (!btn || !host.contains(btn)) return;
            var aksi = btn.dataset.pkInput;
            if (!state || state.layar !== 'drive' || state.jeda) return;
            if (e.pointerId != null) {
                if (state.touchIds[aksi] != null) return;
                state.touchIds[aksi] = e.pointerId;
            }
            state.input[aksi] = true;
            btn.classList.add('is-down');
            if (btn.setPointerCapture && e.pointerId != null) {
                try { btn.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
            }
            e.preventDefault();
        });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (tipe) {
            on(host, tipe, function (e) {
                var btn = tombolInput(e);
                if (!btn || !state) return;
                var aksi = btn.dataset.pkInput;
                if (e.pointerId != null && state.touchIds[aksi] !== e.pointerId) return;
                state.input[aksi] = false;
                state.touchIds[aksi] = null;
                btn.classList.remove('is-down');
            });
        });

        on(window, 'keydown', function (e) {
            if (!state || R.current().route !== 'piksel') return;
            if (e.code === 'F2') { e.preventDefault(); toggleDebug(); return; }
            if (e.code === 'Escape') { toggleDebug(false); return; }
            if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
            if (state.layar !== 'drive') return;
            if (e.code === 'KeyP') { e.preventDefault(); toggleJeda(); return; }
            if (e.code === 'KeyR') { e.preventDefault(); resetMobil(true); return; }
            var aksi = KEYMAP[e.code];
            if (aksi) { e.preventDefault(); state.input[aksi] = true; }
        });
        on(window, 'keyup', function (e) {
            if (!state) return;
            var aksi = KEYMAP[e.code];
            if (aksi) state.input[aksi] = false;
        });
        on(window, 'blur', clearInputs);
        on(window, 'resize', fitCanvas);
        on(document, 'visibilitychange', function () {
            if (!state || state.layar !== 'drive') return;
            if (document.hidden) {
                clearInputs();
                state.jeda = true;
                var layer = $('[data-pk-pause]');
                if (layer) layer.hidden = false;
            } else {
                state.waktu.sebelum = 0;
                state.waktu.akum = 0;
            }
        });
    }

    API.init = function () {
        R.register('piksel', {
            title: 'Piksel Prix',
            render: function (root) {
                host = root;
                cleanups.forEach(function (fn) { fn(); });
                cleanups = [];
                stopLoop();
                state = {
                    layar: 'home', jeda: false, res: { lebar: 384, tinggi: 216 },
                    trackId: pilihTrackId(), track: null, mobil: null, prev: null,
                    input: {}, touchIds: {}, kamera: { x: 0, y: 0 },
                    waktu: null, balapan: null, statsMobil: null, hasil: null,
                    diamDetik: 0, dindingKena: false
                };
                root.innerHTML = shell(homeHtml());
                bind();
            },
            cleanup: function () {
                stopLoop();
                releaseLandscape();
                cleanups.forEach(function (fn) { fn(); });
                cleanups = [];
                state = null;
                host = null;
                setGuard(false);
            }
        });
    };

    API.config = activeConfig;
    API.state = function () { return state; };
    API.tracks = T;

    if (typeof window !== 'undefined') window.GH = GH;
})();
