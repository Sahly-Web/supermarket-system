/* Sahly Super — second half of the app (split so each file stays under the
   GitHub editor's size limit). Loaded right after app.js, which exposes the
   shared helpers it needs on window.__SMX. */
(function () {
  var X = window.__SMX;
  if (!X) { if (window.console) console.warn('app2.js: app.js did not expose __SMX'); return; }
  var SM = X.SM, t = X.t, esc = X.esc, money = X.money, num = X.num, table = X.table, badge = X.badge,
      dts = X.dts, qtyS = X.qtyS, ic = X.ic, modal = X.modal, toast = X.toast, field = X.field,
      opts = X.opts, readNum = X.readNum, waHref = X.waHref, rerender = X.rerender, L = X.L,
      V = X.V, custCh = X.custCh, devResult = X.devResult, devMark = X.devMark,
      pfOpen = X.pfOpen, drawerOpen = X.drawerOpen, head = X.head, $ = X.$, $$ = X.$$;
  function DB() { return X.db; }
  function VIEW() { return X.view; }

  /* ---------- browser alerts (idea 37): the browser's own notifications on this device ---------- */
  function alertSet() { var s = DB().settings; s.alerts = s.alerts || { on: true, low: true, void: true, diff: true }; return s.alerts; }
  function alertPerm() { return (typeof Notification === 'undefined') ? 'none' : Notification.permission; }
  function alertPermLabel() { var p = alertPerm(); return p === 'granted' ? t('alert_perm_granted') : p === 'denied' ? t('alert_perm_denied') : p === 'none' ? t('alert_perm_none') : t('alert_perm_default'); }
  function notify(title, body, tag) {
    var a = alertSet(); if (!a.on) return false;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    try {
      var n = new Notification(title, { body: body, tag: tag || 'sahly', icon: 'icon.svg', dir: SM.isAr() ? 'rtl' : 'ltr', lang: SM.isAr() ? 'ar' : 'en' });
      n.onclick = function () { try { window.focus(); } catch (e) {} try { n.close(); } catch (e) {} };
      setTimeout(function () { try { n.close(); } catch (e) {} }, 10000);
      return true;
    } catch (e) { return false; }
  }
  function afterPerm(p) {
    if (p === 'granted') { toast(t('alert_on'), 'ok'); testAlert(); } else toast(t('alert_off'), 'warn');
    if (VIEW() === 'devices') rerender();
  }
  function askAlerts() {
    if (typeof Notification === 'undefined') { toast(t('alert_unsupported'), 'warn'); return; }
    if (Notification.permission === 'granted') { toast(t('alert_already'), 'ok'); testAlert(); return; }
    if (Notification.permission === 'denied') { toast(t('alert_denied_hint'), 'warn'); return; }
    try {
      var r = Notification.requestPermission(afterPerm);
      if (r && r.then) r.then(afterPerm);
    } catch (e) { toast(t('alert_unsupported'), 'warn'); }
  }
  function testAlert() {
    var a = alertSet(), was = a.on; a.on = true;
    var ok = notify(t('alert_test_title'), t('alert_test_body'), 'sahly-test');
    a.on = was;
    if (!ok) toast(t('alert_test_fail'), 'warn');
  }
  function lowAlert() {
    var a = alertSet(); if (!a.on || !a.low) return;
    var low = DB().products.filter(function (p) { return SM.isLow(p); });
    if (!low.length) return;
    notify(t('alert_low_title', num(low.length)), low.slice(0, 4).map(function (p) { return L(p.name); }).join(SM.isAr() ? '، ' : ', ') + (low.length > 4 ? (SM.isAr() ? ' وغيرهم' : ' and more') : ''), 'low');
  }
  V.devices = {
    render: function () {
      function row(k, label) {
        var r = devResult(k);
        return [esc(label), r ? (r.ok ? badge(t('dev_ok'), 'ok') : badge(t('dev_bad'), 'bad')) : badge(t('dev_todo'), 'warn'), r ? esc(SM.dtF(r.ts)) : '-', r && r.note ? esc(r.note) : '-'];
      }
      return head('nav_devices', 'devices_sub', '') +
        '<div class="card"><h3>' + t('dev_scanner') + '</h3><p class="hint">' + t('dev_scanner_hint') + '</p>' +
        '<div class="searchbox">' + ic('search') + '<input id="d_scan" type="text" autocomplete="off" placeholder="' + esc(t('dev_scanner_ph')) + '"></div><div id="d_scan_res" class="hint"></div></div>' +
        '<div class="card"><h3>' + t('dev_printer') + '</h3><p class="hint">' + t('dev_printer_hint') + '</p>' +
        '<div class="rowbtns"><button class="btn ghost" data-act="devprint">' + ic('print') + t('dev_print_test') + '</button><button class="btn ghost" data-act="devprintok">' + t('dev_yes') + '</button><button class="btn ghost" data-act="devprintno">' + t('dev_no_btn') + '</button></div></div>' +
        '<div class="card"><h3>' + t('dev_drawer') + '</h3><p class="hint">' + t('dev_drawer_hint') + '</p>' +
        '<div class="rowbtns"><button class="btn ghost" data-act="devdrawer">' + ic('cash') + t('dev_drawer_open') + '</button><button class="btn ghost" data-act="devdrawerok">' + t('dev_yes') + '</button><button class="btn ghost" data-act="devdrawerno">' + t('dev_no_btn') + '</button></div></div>' +
        '<div class="card"><h3>' + t('dev_screen') + '</h3>' +
        table([{ h: t('item') }, { h: t('value') }], [
          [t('dev_size'), '<span class="ltr">' + esc(window.innerWidth + ' x ' + window.innerHeight) + '</span>'],
          [t('dev_touch'), navigator.maxTouchPoints ? t('dev_yes') : t('dev_no_btn')],
          [t('dev_pixel'), '<span class="ltr">' + esc(String(window.devicePixelRatio || 1)) + '</span>'],
          [t('dev_browser'), '<span class="ltr">' + esc(String(navigator.userAgent).slice(0, 70)) + '</span>']
        ]) + '</div>' +
        '<div class="card"><h3>' + t('dev_install') + '</h3><p class="hint">' + t('dev_install_hint') + '</p>' +
        '<div class="rowbtns">' + (X.prompt() ? '<button class="btn pri" data-act="devinstall">' + ic('download') + t('dev_install_btn') + '</button>' : '<span class="hint">' + t('dev_install_manual') + '</span>') + '</div></div>' +
        '<div class="card"><h3>' + t('alert_card') + '</h3><p class="hint">' + t('alert_card_hint') + '</p>' +
        '<div class="kvs"><div><span>' + t('alert_perm') + '</span><b>' + alertPermLabel() + '</b></div></div>' +
        '<div class="alertchks">' +
        '<label class="chk"><input type="checkbox" id="a_on" ' + (alertSet().on ? 'checked' : '') + '> <span>' + t('alert_on_toggle') + '</span></label>' +
        '<label class="chk"><input type="checkbox" id="a_low" ' + (alertSet().low ? 'checked' : '') + '> <span>' + t('alert_low_toggle') + '</span></label>' +
        '<label class="chk"><input type="checkbox" id="a_void" ' + (alertSet().void ? 'checked' : '') + '> <span>' + t('alert_void_toggle') + '</span></label>' +
        '<label class="chk"><input type="checkbox" id="a_diff" ' + (alertSet().diff ? 'checked' : '') + '> <span>' + t('alert_diff_toggle') + '</span></label>' +
        '</div>' +
        '<div class="rowbtns"><button class="btn pri" data-act="alertask">' + ic('alert') + t('alert_enable') + '</button><button class="btn ghost" data-act="alerttest">' + t('alert_test') + '</button></div>' +
        '<p class="hint">' + t('alert_honest') + '</p></div>' +
        '<div class="card"><h3>' + t('dev_summary') + '</h3>' +
        table([{ h: t('dev_device') }, { h: t('status') }, { h: t('date') }, { h: t('note') }], [row('scan', t('dev_scanner')), row('print', t('dev_printer')), row('drawer', t('dev_drawer'))]) +
        '<div class="rowbtns"><button class="btn ghost" data-act="devclear">' + t('dev_clear') + '</button></div></div>';
    },
    bind: function (m) {
      var st = { t0: 0, n: 0 };
      var inp = $('#d_scan', m);
      if (inp) {
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            var v = inp.value.trim(), dt = st.t0 ? (Date.now() - st.t0) : 0, keys = st.n;
            st.t0 = 0; st.n = 0;
            if (!v) return;
            var fast = keys >= 4 && dt < 500;
            var line = (fast ? t('dev_scan_fast') : t('dev_scan_manual')) + ' · ' + v + (dt ? ' · ' + num(dt) + ' ms' : '');
            var p = SM.prod ? DB().products.filter(function (x) { return x.code === v; })[0] : null;
            $('#d_scan_res', m).innerHTML = esc(line) + (p ? ' · ' + pname(p) : ' · ' + t('dev_scan_noprod'));
            devMark('scan', true, line);
            inp.value = ''; e.preventDefault();
          } else if (e.key && e.key.length === 1) { if (!st.t0) st.t0 = Date.now(); st.n++; }
        });
        setTimeout(function () { inp.focus(); }, 50);
      }
      ['a_on', 'a_low', 'a_void', 'a_diff'].forEach(function (id) {
        var el = $('#' + id, m); if (!el) return;
        el.addEventListener('change', function () { var s = alertSet(); s[id.slice(2)] = el.checked; SM.save(); toast(t('saved'), 'ok'); });
      });
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var act = b.dataset.act;
        if (act === 'devprint') {
          pfOpen(t('dev_print_test'), function () {
            return '<div class="dhead"><div class="biz"><div class="nm">' + esc(L(DB().settings.name)) + '</div><div class="sm">' + esc(L(DB().settings.addr)) + '</div></div>' +
              '<div class="dno"><div class="dtitle">' + t('dev_print_test') + '</div><div class="sm">' + esc(SM.dtF(Date.now())) + '</div></div></div>' +
              '<p class="hint">' + t('dev_print_body') + '</p>';
          }, { noLang: true, kind: 'doc', start: DB().settings.fmt, formats: FMTS });
        } else if (act === 'devprintok') { devMark('print', true, ''); toast(t('dev_saved'), 'ok'); rerender(); }
        else if (act === 'devprintno') { devMark('print', false, ''); toast(t('dev_saved'), 'warn'); rerender(); }
        else if (act === 'devdrawer') { drawerOpen(); }
        else if (act === 'devdrawerok') { devMark('drawer', true, ''); toast(t('dev_saved'), 'ok'); rerender(); }
        else if (act === 'devdrawerno') { devMark('drawer', false, ''); toast(t('dev_saved'), 'warn'); rerender(); }
        else if (act === 'devinstall') {
          var dp = X.prompt(); if (!dp) return;
          dp.prompt();
          dp.userChoice.then(function () { X.setPrompt(null); rerender(); });
        }
        else if (act === 'devclear') { DB().devTests = {}; SM.save(); toast(t('dev_saved'), 'ok'); rerender(); }
        else if (act === 'alertask') { askAlerts(); }
        else if (act === 'alerttest') { testAlert(); }
      });
    }
  };

  V.display = {
    render: function () {
      return '<div class="cust" id="custroot">' +
        '<div class="cust-top"><div class="cust-shop">' + esc(L(DB().settings.name)) + '</div><div class="cust-tag">' + t('display_tag') + '</div></div>' +
        '<div class="cust-mid" id="custmid"></div>' +
        '<div class="cust-bot" id="custbot"></div>' +
        '<div class="cust-note">' + t('demo_title') + ' — ' + t('demo_text') + '</div></div>';
    },
    bind: function (m) {
      var mid = $('#custmid', m), bot = $('#custbot', m), timer = null;
      function welcome() {
        mid.innerHTML = '<div class="cust-welcome">' + ic('pos', 'big') + '<p>' + t('display_welcome') + '</p></div>';
        bot.innerHTML = '<div class="cust-total"><span>' + t('total') + '</span><b>' + money(0) + '</b></div>';
      }
      function show(d) {
        if (!d) return;
        clearTimeout(timer);
        if (d.extra && d.extra.thanks) {
          mid.innerHTML = '<div class="cust-thanks"><div class="ok-i">' + ic('check') + '</div><h2>' + t('display_thanks') + '</h2><p class="ltr">' + esc(d.extra.no || '') + '</p></div>';
          bot.innerHTML = '<div class="cust-total"><span>' + t('total') + '</span><b>' + money(d.extra.total || 0) + '</b></div>' +
            ((d.extra.change || 0) > 0 ? '<div class="cust-disc"><span>' + t('change') + '</span><b>' + money(d.extra.change) + '</b></div>' : '');
          timer = setTimeout(welcome, 9000); return;
        }
        if (!d.count) { welcome(); return; }
        mid.innerHTML = '<table class="cust-tbl"><thead><tr><th>' + t('item') + '</th><th class="n">' + t('qty') + '</th><th class="n">' + t('amount') + '</th></tr></thead><tbody>' +
          d.items.map(function (l) { return '<tr><td>' + esc(l.n) + '</td><td class="n">' + qtyS(l.q) + '</td><td class="n">' + money(l.a) + '</td></tr>'; }).join('') + '</tbody></table>';
        bot.innerHTML = '<div class="cust-total"><span>' + t('total') + '</span><b>' + money(d.total) + '</b></div>' +
          (d.disc ? '<div class="cust-disc"><span>' + t('discount') + '</span><b>-' + money(d.disc) + '</b></div>' : '');
      }
      welcome();
      if (custCh) custCh.onmessage = function (ev) { show(ev.data); };
    }
  };
  /* ---------- win-back: customers who stopped coming (idea 38) ---------- */
  function lastSeen(c) {
    var ts = c.lastSeen || 0;
    DB().sales.forEach(function (s) { if (s.cust === c.id && s.ts > ts) ts = s.ts; });
    return ts;
  }
  function winbackDays() { var s = DB().settings; if (!(s.winbackDays > 0)) s.winbackDays = 30; return s.winbackDays; }
  function winbackList(days) {
    var cut = Date.now() - days * 86400000;
    return DB().customers.filter(function (c) { return c.phone && (c.orders || 0) > 0 && lastSeen(c) < cut; })
      .map(function (c) { return { c: c, seen: lastSeen(c) }; })
      .sort(function (x, y) { return (x.seen || 0) - (y.seen || 0); });
  }
  function winbackMsg(c) {
    var ar = SM.isAr(), seen = lastSeen(c);
    return ar
      ? 'أهلاً ' + L(c.name) + ' 👋 إحنا ' + L(DB().settings.name) + '. وحشتنا! ' + (seen ? 'آخر زيارة كانت ' + SM.dateF(seen) + '. ' : '') + 'عندنا عروض جديدة الأسبوع ده — تحب نبعتلك تفاصيلها؟'
      : 'Hi ' + L(c.name) + ', this is ' + L(DB().settings.name) + '. We miss you! ' + (seen ? 'Your last visit was ' + SM.dateF(seen) + '. ' : '') + 'We have new offers this week — want to hear about them?';
  }
  function winbackCard() {
    var days = winbackDays(), rows = winbackList(days);
    return '<div class="card"><div class="cardhead"><h3>' + t('winback_title') + '</h3>' + badge(num(rows.length), rows.length ? 'warn' : 'ok') + '</div>' +
      '<p class="hint">' + t('winback_sub', num(days)) + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + t('winback_days') + '</span><input id="wb_days" type="number" min="1" max="365" value="' + days + '"></label>' +
      '<button class="btn ghost" data-act="wbsave">' + t('save') + '</button></div>' +
      table([{ h: t('customer') }, { h: t('phone') }, { h: t('last_visit') }, { h: t('winback_days_short'), c: 'n' }, { h: '', c: 'act' }], rows.map(function (r) {
        var d = r.seen ? Math.floor((Date.now() - r.seen) / 86400000) : 0;
        return ['<b>' + esc(L(r.c.name)) + '</b>', '<span class="ltr">' + esc(r.c.phone) + '</span>', r.seen ? dts(r.seen) : t('winback_never'), num(d),
          '<a class="btn ghost sm" href="' + esc(waHref(winbackMsg(r.c), r.c.phone)) + '" target="_blank" rel="noopener">' + ic('daily') + t('winback_wa') + '</a>'];
      }), { empty: t('winback_none') }) +
      '<p class="hint">' + t('winback_honest') + '</p></div>';
  }

  /* hooks the first half calls at render time */
  function notifyVoid(no, total, who) { if (!alertSet().void) return; notify(t('alert_void_title'), no + ' \u00b7 ' + SM.moneyTxt(total) + ' \u00b7 ' + who, 'void'); }
  function notifyDiff(diff, no) { if (!alertSet().diff) return; notify(t('alert_diff_title'), t('alert_diff_body', SM.moneyTxt(diff), num(no)), 'diff'); }
  function saveWinback() {
    var el = $('#wb_days'); if (!el) return;
    var dv = Math.round(readNum(el)); if (!(dv > 0)) { toast(t('err_count'), 'warn'); return; }
    DB().settings.winbackDays = Math.min(365, dv); SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  window.__SMX_AL = { cfg: alertSet, label: alertPermLabel, ask: askAlerts, test: testAlert, boot: lowAlert, notifyVoid: notifyVoid, notifyDiff: notifyDiff };
  window.__SMX_WB = { card: winbackCard, save: saveWinback };
  /* a deep link to a view that only exists here (devices, display) was unknown at boot,
     so show it now that it is registered */
  (function () {
    var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    if (h && V[h] && VIEW() !== h) X.show(h);
  })();
})();
