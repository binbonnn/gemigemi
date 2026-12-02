/* =========================================================
   Game Hub v2 · Pemuat skrip malas (T3)
   API: GH.loader.load([url, ...], { host, label }) -> Promise<boolean>
   - Menyisipkan <script> klasik, bukan ES module.
   - Promise di-cache, sehingga satu URL tidak dimuat dua kali.
   - Gagal memuat menampilkan pesan Indonesia dan tombol "Coba lagi".
   ========================================================= */
(function () {
  'use strict';
  var GH = window.GH = window.GH || {};
  var API = GH.loader = {};

  var cache = {};
  var version = window.GH_LOAD_VERSION || '48';

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/[&<>"']/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
      });
  }

  function versioned(raw) {
    return /\?/.test(raw) ? raw : raw + '?v=' + encodeURIComponent(version);
  }

  function status(host) {
    if (!host) return null;
    var old = host.querySelector('.gh-loader-status');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    return null;
  }

  function clear(host) {
    status(host);
  }

  function show(host, html) {
    if (!host) return;
    status(host);
    var box = document.createElement('div');
    box.className = 'gh-loader-status';
    box.innerHTML = html;
    host.appendChild(box);
  }

  API.version = function () { return version; };

  API.isLoaded = function (raw) { return !!cache[versioned(raw)]; };

  API.lastError = null;

  /**
   * Memuat satu atau beberapa skrip.
   * Resolve true bila semua skrip siap; resolve false bila gagal (pesan dan
   * tombol coba lagi sudah ditampilkan di `host` bila disediakan).
   */
  API.load = function (urlList, opts) {
    opts = opts || {};
    var host = opts.host || null;
    var label = opts.label || 'Memuat permainan…';
    var list = (Array.isArray(urlList) ? urlList : [urlList]).filter(function (u) { return !!u; });

    if (!list.length) {
      clear(host);
      return Promise.resolve(true);
    }

    show(host, '<div class="gh-loader-status__box" role="status" aria-live="polite">' +
      '<span class="gh-loader-status__spin" aria-hidden="true">◐</span> ' + esc(label) +
      '</div>');

    var jobs = list.map(function (raw) {
      var url = versioned(raw);
      if (cache[url]) return cache[url];

      var job = new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = url;
        script.async = false;
        script.onload = function () { resolve(true); };
        script.onerror = function () {
          var err = new Error('Gagal memuat ' + raw + '. Periksa koneksi dan jalankan dari server statis.');
          err.url = raw;
          reject(err);
        };
        document.head.appendChild(script);
      });

      cache[url] = job;
      job.catch(function () { delete cache[url]; });
      return job;
    });

    return Promise.all(jobs).then(function () {
      API.lastError = null;
      clear(host);
      return true;
    }).catch(function (err) {
      API.lastError = err || null;
      var message = err && err.message ? err.message : 'Skrip tidak dapat dimuat.';
      show(host, '<div class="gh-loader-status__box gh-loader-status__box--error" role="alert">' +
        '<strong>Gagal memuat permainan.</strong><br>' + esc(message) +
        '<br><button class="btn btn--primary btn--sm" type="button" data-gh-loader-retry>Coba lagi</button>' +
        '</div>');
      if (host) {
        var retry = host.querySelector('[data-gh-loader-retry]');
        if (retry) retry.addEventListener('click', function () { API.load(list, opts); });
      }
      return false;
    });
  };
})();
