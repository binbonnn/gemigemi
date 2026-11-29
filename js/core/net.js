/* =========================================================
   Game Hub · NetAdapter (Duel Refleks)
   ---------------------------------------------------------
   Transport umum: createRoom / joinRoom / send / on /
   onLeave / ping. Memakai Firestore koleksi refleks_duels
   dan kode room 5 karakter. Modul ini sengaja terpisah dari
   GH.room agar duel G1–G4 tidak berubah.
   ========================================================= */
(function () {
  'use strict';

  var GH = window.GH = window.GH || {};

  // Pabrik adapter: setiap game memakai koleksi room sendiri. GH.net tetap
  // mengarah ke refleks_duels supaya duel G1–G4 tidak berubah.
  function makeAdapter(COLL) {
  var U = GH.util || {};
  var C = GH.cloud;
  var I = GH.identity;
  var S = GH.store;
  var NET = {};

  var CODE_RE = /^[A-Z0-9]{5}$/;
  var listeners = {};
  var leaveListeners = [];
  var unsubscribe = null;
  var current = null;
  var seen = {};

  function fail(message, code) {
    var err = new Error(message);
    if (code) err.code = code;
    return err;
  }

  function database() {
    if (!C || typeof C.init !== 'function') {
      return Promise.reject(fail('Layanan cloud tidak tersedia.', 'cloud-unavailable'));
    }
    return C.init().then(function (ok) {
      if (!ok || !window.firebase || typeof window.firebase.firestore !== 'function') {
        throw fail('Firestore tidak tersedia. Periksa koneksi lalu coba lagi.', 'cloud-unavailable');
      }
      return window.firebase.firestore();
    });
  }

  function me() {
    if (!I || typeof I.isRegistered !== 'function' || !I.isRegistered()) {
      throw fail('Buat profil pemain dulu untuk bermain duel online.', 'profile-required');
    }
    var uid = typeof I.getUid === 'function' ? I.getUid() : null;
    if (!uid) throw fail('Sesi profil belum siap. Coba lagi sebentar.', 'profile-required');
    var profile = (S && typeof S.getProfile === 'function') ? S.getProfile() : {};
    var rawName = (typeof I.getName === 'function' ? I.getName() : null) || profile.name || 'Pemain';
    var name = U.cleanName ? U.cleanName(rawName) : String(rawName);
    var avatar = (typeof I.getAvatar === 'function' ? I.getAvatar() : null) || profile.avatar || '🦊';
    return { uid: uid, name: name || 'Pemain', avatar: avatar };
  }

  function normalizeCode(value) {
    return String(value || '').trim().toUpperCase().replace(/\s+/g, '');
  }

  function refFor(code) {
    if (!CODE_RE.test(code)) return Promise.reject(fail('Kode room harus 5 karakter.', 'bad-code'));
    return database().then(function (db) { return db.collection(COLL).doc(code); });
  }

  function emit(type, payload) {
    (listeners[type] || []).slice().forEach(function (fn) {
      try { fn(payload); } catch (err) { console.warn('NetAdapter listener gagal:', err); }
    });
  }

  function watch(ref, code) {
    if (unsubscribe) unsubscribe();
    unsubscribe = ref.onSnapshot(function (snap) {
      if (!snap.exists) {
        emit('doc', null);
        leaveListeners.slice().forEach(function (fn) { fn({ reason: 'deleted' }); });
        return;
      }
      var doc = snap.data() || {};
      current = doc;
      emit('doc', doc);
      var messages = Array.isArray(doc.messages) ? doc.messages : [];
      var fresh = messages.filter(function (msg) {
        if (!msg || !msg.id || seen[msg.id]) return false;
        seen[msg.id] = true;
        return true;
      });
      fresh.forEach(function (msg) {
        emit(msg.type, Object.assign({}, msg.data || {}, { from: msg.from, id: msg.id }));
      });
      if (doc.status === 'abandoned') {
        leaveListeners.slice().forEach(function (fn) { fn({ reason: 'abandoned', by: doc.leftBy || null }); });
      }
    }, function (err) {
      emit('error', err);
    });
    return code;
  }

  NET.createRoom = function (opts) {
    opts = opts || {};
    var player;
    try { player = me(); } catch (err) { return Promise.reject(err); }
    return database().then(function (db) {
      var code = U.roomCode();
      var ref = db.collection(COLL).doc(code);
      var now = Date.now();
      var doc = {
        v: 1,
        code: code,
        status: 'waiting',
        mode: opts.mode || 'campur',
        seed: Number(opts.seed) || Math.floor(Math.random() * 0x7fffffff),
        round: 0,
        cards: { host: null, guest: null },
        messages: [],
        result: null,
        winner: null,
        host: { uid: player.uid, name: player.name, avatar: player.avatar, ready: false, lastSeen: now },
        guest: null,
        createdAt: now,
        updatedAt: now
      };
      var reserved = ['v', 'code', 'status', 'mode', 'seed', 'round', 'cards', 'messages',
        'result', 'winner', 'host', 'guest', 'createdAt', 'updatedAt', 'leftBy'];
      if (opts.extra && typeof opts.extra === 'object') {
        Object.keys(opts.extra).forEach(function (key) {
          if (reserved.indexOf(key) < 0) doc[key] = opts.extra[key];
        });
      }
      return ref.set(doc).then(function () {
        current = doc;
        seen = {};
        watch(ref, code);
        emit('doc', doc);
        return { code: code, seat: 'host', snapshot: doc };
      });
    });
  };

  NET.joinRoom = function (rawCode) {
    var code = normalizeCode(rawCode);
    var player;
    try { player = me(); } catch (err) { return Promise.reject(err); }
    return refFor(code).then(function (ref) {
      return ref.get().then(function (snap) {
        if (!snap.exists) throw fail('Room tidak ditemukan.', 'not-found');
        var doc = snap.data() || {};
        if (doc.status !== 'waiting') throw fail('Room ini sudah tidak menerima pemain.', 'room-busy');
        var patch = { updatedAt: Date.now() };
        if (doc.guest && doc.guest.uid === player.uid) {
          patch['guest.lastSeen'] = Date.now();
        } else if (doc.guest) {
          throw fail('Room sudah penuh.', 'room-full');
        } else if (doc.host.uid === player.uid) {
          patch['host.lastSeen'] = Date.now();
        } else {
          patch.guest = { uid: player.uid, name: player.name, avatar: player.avatar, ready: false, lastSeen: Date.now() };
        }
        return ref.update(patch).then(function () {
          current = Object.assign({}, doc, patch);
          seen = {};
          watch(ref, code);
          emit('doc', current);
          return { code: code, seat: doc.host.uid === player.uid ? 'host' : 'guest', snapshot: current };
        });
      });
    });
  };

  NET.send = function (type, data) {
    if (!current || !current.code) return Promise.reject(fail('Belum bergabung ke room.', 'no-room'));
    var player;
    try { player = me(); } catch (err) { return Promise.reject(err); }
    var msg = {
      id: U.uid('msg'),
      type: String(type || ''),
      data: data || {},
      from: player.uid,
      at: Date.now()
    };
    return refFor(current.code).then(function (ref) {
      return ref.get().then(function (snap) {
        if (!snap.exists) throw fail('Room sudah ditutup.', 'not-found');
        var doc = snap.data() || {};
        var messages = Array.isArray(doc.messages) ? doc.messages.slice() : [];
        messages.push(msg);
        if (messages.length > 200) messages = messages.slice(-200);
        return ref.update({ messages: messages, updatedAt: Date.now() });
      });
    }).then(function () {
      seen[msg.id] = true;
      emit(type, Object.assign({}, msg.data, { from: player.uid, id: msg.id }));
      return msg;
    });
  };

  // Kirim pesan ke room lain tanpa mengganti room aktif (dipakai rematch).
  NET.sendTo = function (rawCode, type, data) {
    var code = normalizeCode(rawCode);
    var player;
    try { player = me(); } catch (err) { return Promise.reject(err); }
    return refFor(code).then(function (ref) {
      return ref.get().then(function (snap) {
        if (!snap.exists) throw fail('Room tidak ditemukan.', 'not-found');
        var doc = snap.data() || {};
        if (!(doc.host && doc.host.uid === player.uid) && !(doc.guest && doc.guest.uid === player.uid)) {
          throw fail('Kamu bukan anggota room ini.', 'not-member');
        }
        var msg = {
          id: U.uid('msg'),
          type: String(type || ''),
          data: data || {},
          from: player.uid,
          at: Date.now()
        };
        var messages = Array.isArray(doc.messages) ? doc.messages.slice() : [];
        messages.push(msg);
        if (messages.length > 200) messages = messages.slice(-200);
        return ref.update({ messages: messages, updatedAt: Date.now() }).then(function () { return msg; });
      });
    });
  };

  NET.on = function (type, fn) {
    if (typeof fn !== 'function') return function () {};
    (listeners[type] = listeners[type] || []).push(fn);
    return function () {
      listeners[type] = (listeners[type] || []).filter(function (item) { return item !== fn; });
    };
  };

  NET.onLeave = function (fn) {
    if (typeof fn !== 'function') return function () {};
    leaveListeners.push(fn);
    return function () {
      leaveListeners = leaveListeners.filter(function (item) { return item !== fn; });
    };
  };

  NET.ping = function () {
    if (!current || !current.code) return Promise.resolve(false);
    var seat = NET.seat();
    if (!seat) return Promise.resolve(false);
    var patch = {};
    patch[seat + '.lastSeen'] = Date.now();
    return refFor(current.code).then(function (ref) {
      return ref.update(patch).then(function () { return true; });
    }).catch(function () { return false; });
  };

  NET.patch = function (patch) {
    if (!current || !current.code) return Promise.reject(fail('Belum bergabung ke room.', 'no-room'));
    return refFor(current.code).then(function (ref) {
      return ref.update(Object.assign({}, patch, { updatedAt: Date.now() }));
    });
  };

  NET.seat = function () {
    if (!current) return null;
    var player = (I && typeof I.getUid === 'function') ? I.getUid() : null;
    if (!player) return null;
    if (current.host && current.host.uid === player) return 'host';
    if (current.guest && current.guest.uid === player) return 'guest';
    return null;
  };

  NET.snapshot = function () { return current; };

  NET.close = function () {
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    current = null;
    seen = {};
    listeners = {};
    leaveListeners = [];
  };

  NET.COLLECTION = COLL;
  return NET;
  }

  GH.net = makeAdapter('refleks_duels');
  GH.kataNet = makeAdapter('kata_rooms');
  GH.susunNet = makeAdapter('susun_rooms');
})();
