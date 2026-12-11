/* Sahly Super — local-first store and sync.
 * The screen always reads the in-memory db. Writes land in localStorage and IndexedDB
 * before anything else happens. The outbox pushes changed records to the Google Sheets
 * endpoint when the device is online, and pulls whatever other devices wrote.
 * No screen ever waits on the network: sync runs in the background and re-renders when it lands.
 */
(function (W) {
  'use strict';
  var SS = W.SS = W.SS || {};
  var IDB_NAME = 'sahly-super', IDB_VER = 1;
  var LS_MIRROR = 'sahly-super-v1';              /* same key core.js already writes */
  var LS_CFG = 'sahly-super-sync';
  var MIRROR_LIMIT = 3.2 * 1024 * 1024;          /* keep the synchronous mirror well under quota */
  var COLLS = ['products', 'customers', 'suppliers', 'sales', 'returns', 'pos', 'waste', 'stocktakes', 'shifts', 'cashmoves', 'parked', 'moves', 'offers', 'credits', 'priceLog', 'staff'];
  var MAPS = ['stock', 'shortLog'];
  var SINGLE = ['settings', 'seq'];

  var idb = null, cfg = null, hashes = {}, dirty = false, saving = false, pushing = false;
  var meta = { device: null, lastPull: 0, lastPush: 0, pending: 0, lastError: '', online: true };
  var listeners = [];

  /* ---------- small helpers ---------- */
  function hash(s) { var h = 5381, i = s.length; while (i) h = (h * 33 ^ s.charCodeAt(--i)) >>> 0; return h.toString(36); }
  function nowIso() { return new Date().toISOString(); }
  function devId() {
    var d = null;
    try { d = localStorage.getItem(LS_CFG + '-dev'); } catch (e) {}
    if (!d) { d = 'dev-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36); try { localStorage.setItem(LS_CFG + '-dev', d); } catch (e) {} }
    return d;
  }
  function emit() { listeners.forEach(function (fn) { try { fn(SS.status()); } catch (e) {} }); }

  /* ---------- flatten the document into addressable records ---------- */
  /* demo rows are namespaced so the shop's real records never mix with the
     seeded demo ones in the same sheet. */
  function demoPre(db) { return (db && db.settings && db.settings.demoMode === false) ? '' : 'demo.'; }
  function records(db) {
    var out = [], pre = demoPre(db);
    COLLS.forEach(function (c) {
      (db[c] || []).forEach(function (row) {
        if (!row || !row.id) return;
        out.push({ coll: pre + c, id: String(row.id), data: row });
      });
    });
    MAPS.forEach(function (c) {
      var m = db[c] || {};
      Object.keys(m).forEach(function (k) { out.push({ coll: pre + c, id: String(k), data: m[k] }); });
    });
    SINGLE.forEach(function (c) { if (db[c]) out.push({ coll: pre + c, id: 'main', data: db[c] }); });
    return out;
  }

  /* ---------- IndexedDB ---------- */
  function open() {
    return new Promise(function (res, rej) {
      if (idb) return res(idb);
      if (!W.indexedDB) return rej(new Error('no indexeddb'));
      var r = indexedDB.open(IDB_NAME, IDB_VER);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
        if (!d.objectStoreNames.contains('outbox')) d.createObjectStore('outbox', { autoIncrement: true });
      };
      r.onsuccess = function () { idb = r.result; res(idb); };
      r.onerror = function () { rej(r.error || new Error('idb open failed')); };
    });
  }
  function tx(store, mode) { return open().then(function (d) { return d.transaction(store, mode).objectStore(store); }); }
  function idbPut(store, val, key) {
    return tx(store, 'readwrite').then(function (s) {
      return new Promise(function (res, rej) { var q = key === undefined ? s.put(val) : s.put(val, key); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; });
    });
  }
  function idbGet(store, key) {
    return tx(store, 'readonly').then(function (s) {
      return new Promise(function (res, rej) { var q = s.get(key); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; });
    });
  }
  function idbAll(store) {
    return tx(store, 'readonly').then(function (s) {
      return new Promise(function (res, rej) { var q = s.getAll(); q.onsuccess = function () { res(q.result || []); }; q.onerror = function () { rej(q.error); }; });
    });
  }
  function idbEntries(store) {
    return tx(store, 'readonly').then(function (s) {
      return new Promise(function (res, rej) {
        var out = [], q = s.openCursor();
        q.onsuccess = function () { var c = q.result; if (!c) return res(out); out.push({ key: c.key, val: c.value }); c.continue(); };
        q.onerror = function () { rej(q.error); };
      });
    });
  }
  function idbDel(store, keys) {
    return tx(store, 'readwrite').then(function (s) {
      return Promise.all(keys.map(function (k) {
        return new Promise(function (res, rej) { var q = s.delete(k); q.onsuccess = function () { res(1); }; q.onerror = function () { rej(q.error); }; });
      }));
    });
  }

  /* ---------- persistence ---------- */
  SS.save = function (db, opts) {
    opts = opts || {};
    var json;
    try { json = JSON.stringify(db); } catch (e) { return; }
    var mirrored = false;
    if (json.length < MIRROR_LIMIT) {
      try { localStorage.setItem(LS_MIRROR, json); mirrored = true; } catch (e) { mirrored = false; }
    }
    idbPut('kv', { json: json, savedAt: Date.now() }, 'db').catch(function (e) { meta.lastError = 'idb: ' + (e && e.message); });
    SS.status.mirrored = mirrored;
    if (!opts.quiet) queueDiff(db);
    emit();
  };

  SS.boot = function (db) {
    cfg = readCfg();
    meta.device = devId();
    meta.online = navigator.onLine !== false;
    return idbGet('kv', 'db').then(function (row) {
      if (row && row.savedAt && (!SS.boot.savedAt || row.savedAt > SS.boot.savedAt)) {
        /* IndexedDB is the authority: it survives a mirror that failed on quota */
        try {
          var d = JSON.parse(row.json);
          if (d && d.products) { W.SM.replace(d, true); SS.boot.savedAt = row.savedAt; }
        } catch (e) {}
      }
      return idbGet('kv', 'meta');
    }).then(function (m) {
      if (m && m.hashes) hashes = m.hashes;
      if (m && m.lastPull) meta.lastPull = m.lastPull;
      meta.baselined = !!(m && m.baselined);
      /* A reload is not a change: once this device has uploaded once, the outbox
         already holds everything unsent, so boot only fills in hashes for keys
         it has never seen. Diff-queueing on boot was re-pushing a handful of
         records on every page load. */
      if (meta.baselined) { primeHashes(W.SM.db()); if (cfg.enabled) SS.flush(); } else queueDiff(W.SM.db(), true);
      emit();
      return true;
    }).catch(function (e) { meta.lastError = 'idb boot: ' + (e && e.message); emit(); return false; });
  };

  function readCfg() {
    var c = null;
    try { c = JSON.parse(localStorage.getItem(LS_CFG) || 'null'); } catch (e) {}
    if (c && typeof c === 'object' && c.token) return c;   /* a saved config wins, including one switched off */
    /* first run on a device: the shop endpoint and its shared token ship with the app */
    if (SS.defaultUrl && SS.defaultToken) return { url: SS.defaultUrl, token: SS.defaultToken, enabled: true };
    return { url: '', token: '', enabled: false };
  }
  SS.defaultUrl = 'https://script.google.com/macros/s/AKfycbzzrpYPi7JXR3JNeCf8GB8RjH82SNYVPC2pHxUmoTLhB-id_bL3rjU-hIAf0MbnUGIdfQ/exec';
  SS.defaultToken = 'zfMGUK19UyCp7MDxTl8qqvtjFy0-Nqgj';

  SS.setConfig = function (c) {
    cfg = { url: String(c.url || '').trim(), token: String(c.token || '').trim(), enabled: !!c.enabled };
    try { localStorage.setItem(LS_CFG, JSON.stringify(cfg)); } catch (e) {}
    emit();
    if (cfg.enabled) SS.flush();
  };
  SS.config = function () { return cfg || (cfg = readCfg()); };

  /* ---------- diff into the outbox ---------- */
  var diffTimer = null;
  function queueDiff(db, immediate) {
    clearTimeout(diffTimer);
    diffTimer = setTimeout(function () { runDiff(db); }, immediate ? 0 : 500);
  }
  function primeHashes(db) {
    if (!db) return;
    var recs = records(db), dirty = false;
    recs.forEach(function (r) {
      var key = r.coll + '/' + r.id;
      if (hashes[key] === undefined) { hashes[key] = hash(JSON.stringify(r.data)); dirty = true; }
    });
    if (dirty) idbPut('kv', { hashes: hashes, lastPull: meta.lastPull, baselined: true }, 'meta').catch(function () {});
  }
  function runDiff(db) {
    if (!db) return;
    var recs = records(db), changed = [], seen = {};
    recs.forEach(function (r) {
      var h = hash(JSON.stringify(r.data));
      var key = r.coll + '/' + r.id;
      seen[key] = 1;
      if (hashes[key] !== h) { hashes[key] = h; changed.push({ coll: r.coll, id: r.id, op: 'put', ts: Date.now(), data: r.data }); }
    });
    var pre = demoPre(db);
    Object.keys(hashes).forEach(function (key) {
      if (seen[key]) return;
      /* never tombstone a key from the other namespace: demo rows and real rows
         live side by side in the sheet and must not delete each other. */
      if (key.indexOf(pre) !== 0) return;
      var parts = key.split('/');
      delete hashes[key];
      changed.push({ coll: parts[0], id: parts.slice(1).join('/'), op: 'del', ts: Date.now(), data: null });
    });
    if (!changed.length) { emit(); return; }
    meta.pending += changed.length;
    var writes = changed.map(function (r) { return idbPut('outbox', r).catch(function () {}); });
    idbPut('kv', { hashes: hashes, lastPull: meta.lastPull, baselined: !!meta.baselined }, 'meta').catch(function () {});
    emit();
    /* flush only after the outbox writes land, otherwise the read can race them */
    Promise.all(writes).then(function () { if (cfg && cfg.enabled) SS.flush(); });
  }

  /* ---------- push ---------- */
  SS.flush = function () {
    if (pushing) return Promise.resolve(false);
    var c = SS.config();
    if (!c.enabled || !c.url) return Promise.resolve(false);
    if (!meta.online) { emit(); return Promise.resolve(false); }
    pushing = true;
    return idbEntries('outbox').then(function (rows) {
      if (!rows.length) { meta.pending = 0; pushing = false; return false; }
      var batch = rows.slice(0, 300);
      return fetch(c.url, {
        method: 'POST', mode: 'cors', cache: 'no-store',
        headers: { 'content-type': 'text/plain;charset=utf-8' },   /* keeps it a simple request: no preflight */
        body: JSON.stringify({ token: c.token, device: meta.device, records: batch.map(function (e) { return e.val; }) })
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (!res || res.ok !== true) throw new Error((res && res.error) || 'server refused');
        /* delete only what the server acknowledged: unsent rows stay queued */
        return idbDel('outbox', batch.map(function (e) { return e.key; })).then(function () {
          meta.pending = Math.max(0, meta.pending - batch.length); meta.lastPush = Date.now(); meta.lastError = '';
          return idbPut('kv', { hashes: hashes, lastPull: meta.lastPull, baselined: !!meta.baselined }, 'meta');
        }).then(function () {
          if (rows.length <= batch.length && !meta.baselined) {
            meta.baselined = true;
            idbPut('kv', { hashes: hashes, lastPull: meta.lastPull, baselined: true }, 'meta').catch(function () {});
          }
          pushing = false; emit();
          if (rows.length > batch.length) return SS.flush();
          return true;
        });
      });
    }).catch(function (e) {
      pushing = false; meta.lastError = (e && e.message) || 'network';
      emit();
      return false;
    });
  };

  /* ---------- pull ---------- */
  SS.pull = function () {
    var c = SS.config();
    if (!c.enabled || !c.url || !meta.online) return Promise.resolve(false);
    var url = c.url + (c.url.indexOf('?') < 0 ? '?' : '&') + 'token=' + encodeURIComponent(c.token) + '&since=' + encodeURIComponent(meta.lastPull || 0);
    return fetch(url, { method: 'GET', mode: 'cors', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (res) {
      if (!res || res.ok !== true) throw new Error((res && res.error) || 'pull refused');
      var incoming = res.records || [];
      if (!incoming.length) { meta.lastPull = res.now || Date.now(); return idbPut('kv', { hashes: hashes, lastPull: meta.lastPull, baselined: !!meta.baselined }, 'meta').then(function () { return false; }); }
      var db = W.SM.db(), touched = {};
      incoming.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      incoming.forEach(function (r) { apply(db, r, touched); });
      meta.lastPull = res.now || Date.now();
      idbPut('kv', { hashes: hashes, lastPull: meta.lastPull, baselined: !!meta.baselined }, 'meta').catch(function () {});
      if (Object.keys(touched).length) {
        W.SM.save({ quiet: true });       /* persist, do not re-queue what we just applied */
        W.SM.afterSync && W.SM.afterSync(touched);
      }
      emit();
      return true;
    }).catch(function (e) { meta.lastError = (e && e.message) || 'pull failed'; emit(); return false; });
  };
  function apply(db, r, touched) {
    var coll = r.coll, id = r.id;
    if (COLLS.indexOf(coll) >= 0) {
      var arr = db[coll] || (db[coll] = []);
      var i = -1;
      for (var k = 0; k < arr.length; k++) if (String(arr[k].id) === String(id)) { i = k; break; }
      if (r.op === 'del' || r.data == null) { if (i >= 0) { arr.splice(i, 1); touched[coll] = 1; } return; }
      if (i < 0) { arr.push(r.data); touched[coll] = 1; }
      else {
        var cur = arr[i], ct = cur.updatedAt || cur.ts || 0, rt = r.data.updatedAt || r.data.ts || 0;
        /* idea 84: two devices touched the same record -> the newest wins and the clash is logged */
        if (rt !== ct) {
          try { SS.noteConflict(db, coll, id, cur, r.data); } catch (e) {}
        }
        if (rt > ct) { arr[i] = r.data; touched[coll] = 1; }
      }
      return;
    }
    if (MAPS.indexOf(coll) >= 0) {
      var m = db[coll] || (db[coll] = {});
      if (r.op === 'del' || r.data == null) { delete m[id]; touched[coll] = 1; return; }
      m[id] = r.data; touched[coll] = 1;
      return;
    }
    if (SINGLE.indexOf(coll) >= 0 && r.data) { db[coll] = r.data; touched[coll] = 1; }
  }

  /* ---------- conflict log (idea 84) ---------- */
  /* Two devices edited the same record. The newest timestamp wins in apply();
     here we keep a short readable trail of what clashed and which side won. */
  SS.noteConflict = function (db, coll, id, localRow, remoteRow) {
    if (!db || !localRow || !remoteRow) return null;
    var a = JSON.stringify(localRow), b = JSON.stringify(remoteRow);
    if (a === b) return null;
    var lt = localRow.updatedAt || localRow.ts || 0, rt = remoteRow.updatedAt || remoteRow.ts || 0;
    /* only a real clash matters: both sides edited inside the same half hour */
    if (Math.abs(lt - rt) > 30 * 60 * 1000) return null;
    var name = '';
    try {
      if (localRow.name) name = Array.isArray(localRow.name) ? (localRow.name[0] || '') : String(localRow.name);
      else if (localRow.no) name = String(localRow.no);
      else if (localRow.cust) name = String(localRow.cust);
    } catch (e) {}
    var entry = {
      id: 'cf' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      ts: Date.now(), coll: coll, rec: String(id), name: name,
      localTs: lt, remoteTs: rt, winner: rt >= lt ? 'remote' : 'local'
    };
    (db.conflicts = db.conflicts || []).push(entry);
    if (db.conflicts.length > 200) db.conflicts.splice(0, db.conflicts.length - 200);
    return entry;
  };

  /* ---------- lifecycle ---------- */
  SS.start = function (db) {
    SS.boot(db);
    if (SS.start.done) return SS;
    SS.start.done = 1;
    W.addEventListener('online', function () { meta.online = true; emit(); SS.flush().then(SS.pull); });
    W.addEventListener('offline', function () { meta.online = false; emit(); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { SS.flush().then(SS.pull); } });
    setInterval(function () { if (SS.config().enabled) { SS.flush().then(SS.pull); } }, 120000);
    return SS;
  };

  SS.status = function () {
    var c = SS.config();
    return {
      enabled: !!c.enabled, online: meta.online, pending: meta.pending, lastPush: meta.lastPush, lastPull: meta.lastPull,
      error: meta.lastError, mirrored: SS.status.mirrored !== false, device: meta.device
    };
  };
  SS.on = function (fn) { listeners.push(fn); fn(SS.status()); };

  /* ---------- service worker ---------- */
  SS.registerSW = function () {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').catch(function () {});
  };
})(window);
