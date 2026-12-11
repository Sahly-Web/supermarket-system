/* النسخة دي بتخزن بياناتها لوحدها، عشان ما تتداخلش مع النسخة العامة على نفس الموقع */
(function () {
  var P = 'smxclient.';
  try {
    var real = window.localStorage;
    var proxy = {
      getItem: function (k) { return real.getItem(P + k); },
      setItem: function (k, v) { real.setItem(P + k, v); },
      removeItem: function (k) { real.removeItem(P + k); },
      clear: function () { var ks = []; for (var i = 0; i < real.length; i++) { var k = real.key(i); if (k && k.indexOf(P) === 0) ks.push(k); } ks.forEach(function (k) { real.removeItem(k); }); },
      key: function (i) { return real.key(i); },
      get length() { return real.length; }
    };
    Object.defineProperty(window, 'localStorage', { value: proxy, configurable: true });
  } catch (e) {}
})();

/* سهلي ويب — بوابة كود للنسخة غير المعلنة (/client/)
   ملاحظة صريحة: الفحص ده بيشتغل في المتصفح، فهو بيمنع الزائر العادي، ومش أمان حقيقي
   لأن أي حد يعرف يقرا الكود يقدر يشوف طريقة الفحص. */
(function () {
  'use strict';
  var DEF_CODE = 'SAHLY-2026';
  var K_CODE = 'smx.clientCode', K_ATT = 'smx.clientAttempts', K_LOG = 'smx.clientLog', K_UNLOCK = 'smx.clientUnlocked';
  var doc = document;

  function read(k, dflt) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function hex(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += ('0' + b[i].toString(16)).slice(-2);
    return s;
  }
  function fallbackHash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return 'fb' + h.toString(16); }

  function hash(code, salt) {
    var s = salt + '|' + code;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try { return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(hex).catch(function () { return fallbackHash(s); }); } catch (e) {}
    }
    return Promise.resolve(fallbackHash(s));
  }
  function salt() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

  function store() {
    var c = read(K_CODE, null);
    if (!c) { c = { salt: salt(), hash: null, changed: false, seededAt: Date.now() }; write(K_CODE, c); }
    return c;
  }
  function setCode(code, cb) {
    var c = store(), s = salt();
    hash(code, s).then(function (h) { c.salt = s; c.hash = h; c.changed = true; c.at = Date.now(); write(K_CODE, c); if (cb) cb(true); });
  }
  function verify(code) {
    var c = store();
    if (!c.hash) { return hash(DEF_CODE, c.salt).then(function (h) { c.hash = h; write(K_CODE, c); return h; }).then(function (h) { return hash(code, c.salt).then(function (x) { return x === h; }); }); }
    return hash(code, c.salt).then(function (x) { return x === c.hash; });
  }
  function log(ok, note) {
    var l = read(K_LOG, []); l.unshift({ ts: Date.now(), ok: !!ok, note: note || '' }); if (l.length > 100) l.length = 100; write(K_LOG, l);
  }
  function att() { return read(K_ATT, { n: 0, lockUntil: 0 }); }

  var unlocked = false;
  try { unlocked = sessionStorage.getItem(K_UNLOCK) === '1'; } catch (e) {}

  function reveal() {
    unlocked = true;
    try { sessionStorage.setItem(K_UNLOCK, '1'); } catch (e) {}
    doc.documentElement.classList.remove('gated');
    var g = doc.getElementById('smxGate'); if (g) g.parentNode.removeChild(g);
    if (window.__SMX && window.__SMX.rerender) { try { window.__SMX.rerender(); } catch (e) {} }
    boot();
  }

  function gateHTML(msg, waitLeft) {
    return '<div style="position:fixed;inset:0;z-index:99999;background:#0d3b66;display:flex;align-items:center;justify-content:center;padding:18px;direction:rtl;font-family:Cairo,system-ui,sans-serif">' +
      '<div style="background:#fff;border-radius:18px;max-width:380px;width:100%;padding:22px 22px 18px;box-shadow:0 24px 60px rgba(0,0,0,.35)">' +
      '<div style="font-weight:800;color:#0d3b66;font-size:19px;margin-bottom:4px">سهلي سوبر ماركت</div>' +
      '<div style="color:#64748b;font-size:13px;margin-bottom:16px">النسخة دي محتاجة كود فتح. اكتب الكود اللي معاك.</div>' +
      '<input id="smxGateCode" type="password" inputmode="text" autocomplete="off" placeholder="كود الفتح" ' + (waitLeft ? 'disabled' : '') + ' style="width:100%;box-sizing:border-box;padding:13px 14px;border:1.5px solid #cbd5e1;border-radius:12px;font:inherit;font-size:16px;letter-spacing:2px;text-align:center;direction:ltr">' +
      '<div id="smxGateMsg" style="min-height:20px;margin-top:10px;font-size:13px;color:' + (waitLeft ? '#b45309' : '#b91c1c') + '">' + (msg || '') + '</div>' +
      '<button id="smxGateGo" type="button" ' + (waitLeft ? 'disabled' : '') + ' style="width:100%;margin-top:6px;padding:12px;border:0;border-radius:12px;background:' + (waitLeft ? '#94a3b8' : '#0f766e') + ';color:#fff;font:inherit;font-weight:800;font-size:15px;cursor:pointer">دخول</button>' +
      '<div style="margin-top:14px;font-size:11px;color:#94a3b8;line-height:1.6">الكود بيتحفظ مشفّر عند صاحب المحل، وبيتغير من الإعدادات جوه البرنامج. ده بيمنع الزائر العادي، ومش حماية كاملة.</div>' +
      '</div></div>';
  }

  function showGate(msg) {
    var a = att(), left = Math.ceil((a.lockUntil - Date.now()) / 1000);
    var waitLeft = left > 0;
    var old = doc.getElementById('smxGate'); if (old) old.parentNode.removeChild(old);
    var holder = doc.createElement('div');
    holder.id = 'smxGate';
    holder.innerHTML = gateHTML(waitLeft ? ('محاولات كتير غلط. استنى ' + left + ' ثانية وبعدين جرّب تاني.') : (msg || ''), waitLeft);
    doc.body.appendChild(holder);
    if (waitLeft) { setTimeout(function () { showGate(''); }, Math.min(left * 1000, 60000)); return; }
    var inp = doc.getElementById('smxGateCode'), btn = doc.getElementById('smxGateGo'), m = doc.getElementById('smxGateMsg');
    if (inp) { inp.focus(); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } }); }
    if (btn) btn.addEventListener('click', go);
    function go() {
      var v = (inp && inp.value || '').trim();
      if (!v) { m.textContent = 'اكتب الكود الأول.'; return; }
      verify(v).then(function (ok) {
        if (ok) { write(K_ATT, { n: 0, lockUntil: 0 }); log(true, 'ok'); reveal(); return; }
        var a2 = att(); a2.n = (+a2.n || 0) + 1;
        var wait = 0;
        if (a2.n >= 8) wait = 300; else if (a2.n >= 5) wait = 60; else if (a2.n >= 3) wait = 15;
        if (wait) a2.lockUntil = Date.now() + wait * 1000;
        write(K_ATT, a2); log(false, 'wrong #' + a2.n);
        if (wait) { showGate(''); return; }
        m.textContent = 'الكود غلط. جرّب تاني (' + a2.n + ' محاولة).';
        if (inp) { inp.value = ''; inp.focus(); }
      });
    }
  }

  /* ---------- client-build extras, once the app is up ---------- */
  function cardHTML() {
    var c = store();
    return '<div class="card" id="smxCodeCard"><h3>كود فتح النسخة</h3>' +
      '<p class="hint">الكود بيتحفظ مشفّر ومحدش يقدر يشوفه من هنا، حتى إنت. لو نسيته، غيّره من الجهاز اللي فاتح عليه بحساب صاحب المحل.</p>' +
      (c.changed ? '' : '<p class="hint" style="color:#b45309"><b>لسه على الكود الافتراضي. غيّره دلوقتي.</b></p>') +
      '<div class="grid2">' + field('الكود الحالي', '<input id="smxCur" type="password" autocomplete="off" dir="ltr">') + field('الكود الجديد', '<input id="smxNew" type="password" autocomplete="off" dir="ltr">') + '</div>' +
      field('تأكيد الكود الجديد', '<input id="smxNew2" type="password" autocomplete="off" dir="ltr">') +
      '<button type="button" class="btn pri" data-smxcode="save">حفظ الكود</button>' +
      '<p class="hint" id="smxCodeMsg"></p>' +
      '<p class="hint">آخر محاولات الدخول: <span id="smxLog"></span></p></div>';
  }
  function field(l, ctrl) { return '<label class="fld"><span>' + l + '</span>' + ctrl + '</label>'; }

  function placeCard() {
    if (doc.getElementById('smxCodeCard')) return;
    var scope = doc.querySelector('[data-view="settings"]');
    if (!scope) return;
    var host = doc.getElementById('x3prncard') || scope.querySelector('.card');
    if (!host || !host.parentNode) return;
    var t = doc.createElement('div'); t.innerHTML = cardHTML();
    host.parentNode.insertBefore(t.firstChild, host);
    var lg = doc.getElementById('smxLog');
    if (lg) { var l = read(K_LOG, []).slice(0, 5); lg.textContent = l.length ? l.map(function (x) { return (x.ok ? '✔' : '✘') + ' ' + new Date(x.ts).toLocaleTimeString('ar-EG'); }).join(' · ') : 'مفيش'; }
  }

  doc.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-smxcode]') : null; if (!b) return;
    var cur = (doc.getElementById('smxCur') || {}).value || '', nw = (doc.getElementById('smxNew') || {}).value || '', nw2 = (doc.getElementById('smxNew2') || {}).value || '';
    var msg = doc.getElementById('smxCodeMsg');
    if (nw.length < 6) { if (msg) msg.textContent = 'الكود الجديد لازم ٦ حروف أو أرقام على الأقل.'; return; }
    if (nw !== nw2) { if (msg) msg.textContent = 'الكود الجديد وتأكيده مش زي بعض.'; return; }
    verify(cur).then(function (ok) {
      if (!ok) { if (msg) msg.textContent = 'الكود الحالي غلط.'; return; }
      setCode(nw, function () { if (msg) msg.textContent = 'الكود اتغير. استخدمه المرة الجاية.'; placeCardRefresh(); });
    });
  }, true);

  function placeCardRefresh() { var c = doc.getElementById('smxCodeCard'); if (c) { c.parentNode.removeChild(c); } placeCard(); }

  function boot() {
    setTimeout(function () {
      try {
        var d = window.__SMX3 && window.__SMX3.DB && window.__SMX3.DB();
        if (d && d.settings) {
          if (!d.settings.notify) d.settings.notify = { on: true, lowStock: true, expiry: true, dayEnd: false, permissionAsked: false };
          d.settings.notify.on = true;
          if (!d.settings.clientBuild) { d.settings.clientBuild = 1; try { window.__SMX.SM.save(); } catch (e) {} }
        }
      } catch (e) {}
      var c = store();
      if (!c.changed && !read('smx.firstRunShown', false)) {
        write('smx.firstRunShown', true);
        try {
          if (window.__SMX && window.__SMX.modal) {
            window.__SMX.modal({ title: 'غيّر كود الفتح الافتراضي', body: '<p class="hint">النسخة دي بتفتح بكود. إنت لسه على الكود الافتراضي، فغيّره من الإعدادات دلوقتي عشان يبقى الكود بتاعك إنت.</p>', foot: [{ label: 'تمام', cls: 'pri', fn: function () { try { window.__SMX.show('settings'); } catch (e) {} document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); } }] });
          }
        } catch (e) {}
      }
      placeCard();
      var obs = new MutationObserver(function () { try { if (doc.body.getAttribute('data-view') === 'settings') placeCard(); } catch (e) {} });
      obs.observe(doc.body, { childList: true, subtree: true });
    }, 2600);
  }

  window.__SMXGATE = { setCode: setCode, verify: verify, store: store, log: log };

  /* hide the app until the code is entered */
  if (!unlocked) {
    doc.documentElement.classList.add('gated');
    var st = doc.createElement('style'); st.id = 'smxGateCss';
    st.textContent = 'html.gated #app{visibility:hidden}html.gated body{background:#0d3b66}';
    (doc.head || doc.documentElement).appendChild(st);
    function mount() { if (!doc.getElementById('smxGate')) showGate(''); }
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mount); else mount();
  } else { boot(); }
})();
