/* Sahly Super — app4: ideas 150, 153 and 156. Loaded after app3.js and uses
   the helpers app3 exposes on window.__SMX3 so app3 stays under the editor limit. */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js: app3.js did not expose __SMX3'); return; }
  var SM = X.SM, V = X.V, t = X.t, esc = X.esc, money = X.money, num = X.num, L = X.L, toast = X.toast,
      qtyS = X.qtyS, rerender = X.rerender, badge = X.badge, A = X3.A, kpi = X3.kpi, DB = X3.DB, pname = X3.pname;

  /* ================= 150: the invoice as a WhatsApp image ================= */
  function payAr(k) {
    var m = { cash: A('كاش', 'Cash'), card: A('بطاقة', 'Card'), wallet: A('محفظة', 'Wallet'), instapay: A('إنستاباي', 'InstaPay'), credit: A('آجل', 'Credit') };
    return m[k] || k;
  }
  function drawInvoiceImage(s) {
    var W = 760, pad = 26, rows = s.lines || [], H = 250 + rows.length * 32 + 150;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'), sh = DB().settings || {};
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.direction = 'rtl'; g.textAlign = 'right';
    g.fillStyle = '#12213a'; g.font = 'bold 27px system-ui, sans-serif';
    g.fillText(L(sh.name) || '', W - pad, 46);
    g.fillStyle = '#5a6b85'; g.font = '15px system-ui, sans-serif';
    g.fillText(L(sh.addr) || '', W - pad, 72);
    g.fillText(sh.phone || '', W - pad, 94);
    g.strokeStyle = '#12213a'; g.lineWidth = 2; g.beginPath(); g.moveTo(pad, 112); g.lineTo(W - pad, 112); g.stroke();
    g.fillStyle = '#12213a'; g.font = 'bold 19px system-ui, sans-serif';
    g.fillText(A('فاتورة', 'Invoice') + ' ' + s.no, W - pad, 142);
    g.fillStyle = '#5a6b85'; g.font = '14px system-ui, sans-serif';
    g.fillText(SM.dtF(s.ts), W - pad, 166);
    var y = 200;
    rows.forEach(function (l) {
      g.fillStyle = '#12213a'; g.font = '16px system-ui, sans-serif'; g.textAlign = 'right';
      g.fillText(L(l.name), W - pad, y);
      g.fillStyle = '#5a6b85'; g.font = '14px system-ui, sans-serif';
      g.fillText(qtyS(l.qty) + ' × ' + money(l.price), W - 330, y);
      g.fillStyle = '#12213a'; g.font = 'bold 15px system-ui, sans-serif'; g.textAlign = 'left';
      g.fillText(money(l.amt != null ? l.amt : l.net), pad, y);
      g.strokeStyle = '#eef1f6'; g.lineWidth = 1; g.beginPath(); g.moveTo(pad, y + 10); g.lineTo(W - pad, y + 10); g.stroke();
      y += 32;
    });
    y += 12;
   the helpers app3 exposes on window.__SMX3 so app3 stays under the editor limit. */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js: app3.js did not expose __SMX3'); return; }
  var SM = X.SM, V = X.V, t = X.t, esc = X.esc, money = X.money, num = X.num, L = X.L, toast = X.toast,
      qtyS = X.qtyS, rerender = X.rerender, badge = X.badge, A = X3.A, kpi = X3.kpi, DB = X3.DB, pname = X3.pname;

  /* ================= 150: the invoice as a WhatsApp image ================= */
  function payAr(k) {
    var m = { cash: A('كاش', 'Cash'), card: A('بطاقة', 'Card'), wallet: A('محفظة', 'Wallet'), instapay: A('إنستاباي', 'InstaPay'), credit: A('آجل', 'Credit') };
    return m[k] || k;
  }
  function drawInvoiceImage(s) {
    var W = 760, pad = 26, rows = s.lines || [], H = 250 + rows.length * 32 + 150;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'), sh = DB().settings || {};
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.direction = 'rtl'; g.textAlign = 'right';
    g.fillStyle = '#12213a'; g.font = 'bold 27px system-ui, sans-serif';
    g.fillText(L(sh.name) || '', W - pad, 46);
    g.fillStyle = '#5a6b85'; g.font = '15px system-ui, sans-serif';
    g.fillText(L(sh.addr) || '', W - pad, 72);
    g.fillText(sh.phone || '', W - pad, 94);
    g.strokeStyle = '#12213a'; g.lineWidth = 2; g.beginPath(); g.moveTo(pad, 112); g.lineTo(W - pad, 112); g.stroke();
    g.fillStyle = '#12213a'; g.font = 'bold 19px system-ui, sans-serif';
    g.fillText(A('فاتورة', 'Invoice') + ' ' + s.no, W - pad, 142);
    g.fillStyle = '#5a6b85'; g.font = '14px system-ui, sans-serif';
    g.fillText(SM.dtF(s.ts), W - pad, 166);
    var y = 200;
    rows.forEach(function (l) {
      g.fillStyle = '#12213a'; g.font = '16px system-ui, sans-serif'; g.textAlign = 'right';
      g.fillText(L(l.name), W - pad, y);
      g.fillStyle = '#5a6b85'; g.font = '14px system-ui, sans-serif';
      g.fillText(qtyS(l.qty) + ' × ' + money(l.price), W - 330, y);
      g.fillStyle = '#12213a'; g.font = 'bold 15px system-ui, sans-serif'; g.textAlign = 'left';
      g.fillText(money(l.amt != null ? l.amt : l.net), pad, y);
      g.strokeStyle = '#eef1f6'; g.lineWidth = 1; g.beginPath(); g.moveTo(pad, y + 10); g.lineTo(W - pad, y + 10); g.stroke();
      y += 32;
    });
    y += 12;
    function tot(label, val, big) {
      g.textAlign = 'right'; g.font = (big ? 'bold 21px' : '16px') + ' system-ui, sans-serif'; g.fillStyle = '#12213a';
      g.fillText(label, W - pad, y);
      g.textAlign = 'left'; g.fillText(val, pad, y);
      y += big ? 34 : 26;
    }
    tot(A('الإجمالي', 'Total'), money(s.total), true);
    if (s.tax > 0) tot(A('منها ضريبة', 'VAT inside'), money(s.tax), false);
    tot(A('الدفع', 'Paid'), Object.keys(s.pay || {}).filter(function (k) { return s.pay[k]; }).map(payAr).join(' + ') || '-', false);
    g.fillStyle = '#5a6b85'; g.font = '14px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(L(sh.footer) || '', W / 2, y + 18);
    g.fillText(s.no, W / 2, y + 40);
    return cv;
  }
  function addImageBtn() {
    var bar = document.getElementById('printBar'); if (!bar || document.getElementById('x3img')) return;
    var doc = document.getElementById('pfDoc'); if (!doc) return;
    var el = doc.querySelector('.dno b.ltr'); if (!el) return;
    var no = (el.textContent || '').trim();
    var sale = (DB().sales || []).filter(function (s) { return s.no === no; })[0];
    if (!sale) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'x3img'; b.className = 'fbtn';
    b.textContent = A('صورة واتساب', 'WhatsApp image');
    b.addEventListener('click', function () {
      var cv = drawInvoiceImage(sale);
      cv.toBlob(function (blob) {
        if (!blob) { toast(A('مش قادر أعمل الصورة', 'Could not build the image'), 'warn'); return; }
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = sale.no + '.png';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        toast(A('الصورة اتحفظت — ارفقها في واتساب', 'Image saved — attach it in WhatsApp'), 'ok');
      }, 'image/png');
    });
    bar.appendChild(b);
  }
  var oldPf = X.pfOpen;
  X.pfOpen = function () { var r = oldPf.apply(X, arguments); setTimeout(addImageBtn, 60); return r; };
  var mo = new MutationObserver(function () { if (document.getElementById('printBar')) addImageBtn(); });
  mo.observe(document.body, { childList: true, subtree: true });

  /* ================= 153: a report prepared on a schedule ================= */
  function schedSet() {
    var s = DB().settings;
    s.sched = s.sched || { on: false, at: '08:00', last: '' };
    if (!s.sched.at) s.sched.at = '08:00';
    return s.sched;
  }
  function dayAgg() {
    var d = DB(), now = new Date(), s0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var rev = 0, n = 0, cash = 0;
    (d.sales || []).forEach(function (s) {
      if (s.status !== 'done' || s.ts < s0) return;
      rev = SM.r2(rev + s.total); n++; cash = SM.r2(cash + ((s.pay && s.pay.cash) || 0));
    });
    var low = (d.products || []).filter(function (p) { return p.active !== false && SM.stock(p.id) <= (p.min || d.settings.lowDefault || 10); }).length;
    var exp = (d.products || []).filter(function (p) { var t2 = p.exp ? new Date(p.exp + 'T23:59:59').getTime() : 0; return t2 && t2 - Date.now() < 7 * 86400e3 && t2 > Date.now() - 86400e3; }).length;
    return { rev: rev, n: n, cash: cash, low: low, exp: exp };
  }
  function reportText() {
    var a = dayAgg(), sh = DB().settings || {};
    return (L(sh.name) || '') + ' — ' + SM.dtF(Date.now()) + '\n'
      + A('مبيعات النهاردة', 'Sales today') + ': ' + money(a.rev) + ' (' + num(a.n) + ' ' + A('فاتورة', 'invoices') + ')\n'
      + A('كاش من المبيعات', 'Cash from sales') + ': ' + money(a.cash) + '\n'
      + A('أصناف تحت الحد', 'Items under minimum') + ': ' + num(a.low) + '\n'
      + A('قرب انتهاء الصلاحية (7 أيام)', 'Expiring in 7 days') + ': ' + num(a.exp) + '\n'
      + A('التقرير من سيستم سهلي', 'Sent from the Sahly system');
  }
  function schedDue() {
    var c = schedSet(); if (!c.on) return false;
    var now = new Date(), hm = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
    return c.last !== SM.todayStr() && hm >= c.at;
  }
  function schedCard() {
    if (!schedDue()) return '';
    var txt = reportText(), sh = DB().settings || {}, at = schedSet().at;
    return '<div class="card" id="x3sched"><div class="cardhead"><h3>' + A('التقرير المجدول جاهز', 'Your scheduled report is ready') + '</h3>' + badge(A('كل يوم ' + at, 'daily at ' + at), 'ok') + '</div>' +
      '<p class="hint">' + A('اتجهز لوحده في الوقت اللي اخترته. ابعته على واتساب أو علّم عليه كمقروء.', 'Prepared by itself at the time you chose. Send it on WhatsApp or mark it done.') + '</p>' +
      '<pre class="repbox" style="white-space:pre-wrap;font-size:13px;background:#f6f8fb;padding:10px;border-radius:8px">' + esc(txt) + '</pre>' +
      '<div class="inrow"><a class="btn pri" target="_blank" rel="noopener" href="' + esc(X.waHref(sh.phone || '', txt)) + '">' + A('إرسال على واتساب', 'Send on WhatsApp') + '</a>' +
      '<button class="btn ghost" data-x3sched="done">' + A('تم', 'Done') + '</button></div></div>';
  }
  function schedSettings() {
    var c = schedSet();
    return '<div class="card"><div class="cardhead"><h3>' + A('تقرير مجدول', 'Scheduled report') + '</h3></div>' +
      '<p class="hint">' + A('اختار ميعاد، والسيستم يجهّز ملخص اليوم لوحده في الوقت ده كل يوم.', 'Pick a time and the system prepares the day summary by itself at that time every day.') + '</p>' +
      '<div class="inrow"><label style="display:inline-flex;align-items:center;gap:8px"><input type="checkbox" data-x3sched="on"' + (c.on ? ' checked' : '') + '> ' + A('شغّل التقرير اليومي', 'Turn the daily report on') + '</label>' +
      '<label class="fld"><span>' + A('الساعة', 'Time') + '</span><input type="time" id="x3sched_at" value="' + esc(c.at) + '"></label></div></div>';
  }
  var oldSet = V.settings.render;
  V.settings.render = function () { return oldSet.apply(this, arguments) + schedSettings(); };

  /* ================= 156: the summary before the shop opens ================= */
  function morningCard() {
    var d = DB(), sh = SM.openShift(), tt = sh ? SM.shiftTotals(sh) : null;
    var low = (d.products || []).filter(function (p) { return p.active !== false && SM.stock(p.id) <= (p.min || d.settings.lowDefault || 10); });
    var exp = (d.products || []).filter(function (p) { var t2 = p.exp ? new Date(p.exp + 'T23:59:59').getTime() : 0; return t2 && t2 - Date.now() < 7 * 86400e3 && t2 > Date.now() - 86400e3; });
    var pend = (d.custOrders || []).filter(function (o) { return o.status === 'waiting'; }).length;
    var cash = tt ? SM.r2((tt.cash || 0) + (sh.opening || 0)) : 0;
    var top = low.slice().sort(function (a, b) { return SM.stock(a.id) - SM.stock(b.id); }).slice(0, 4);
    return '<div class="card"><div class="cardhead"><h3>' + A('قبل ما تفتح المحل', 'Before you open') + '</h3>' + badge(SM.dtF(Date.now()).split(' ')[0], '') + '</div>' +
      '<div class="kpis">' +
      kpi(A('كاش الدرج', 'Cash in drawer'), money(cash), sh ? A('وردية مفتوحة', 'shift open') : A('مفيش وردية', 'no open shift')) +
      kpi(A('أصناف تحت الحد', 'Under minimum'), num(low.length), low.length ? A('محتاجة طلب', 'need ordering') : A('تمام', 'all good'), low.length ? 'warn' : 'pos') +
      kpi(A('قرب انتهاء الصلاحية', 'Expiring in 7 days'), num(exp.length), exp.length ? A('تبيعها الأول', 'sell these first') : A('مفيش', 'none'), exp.length ? 'warn' : '') +
      kpi(A('طلبات معلقة', 'Pending orders'), num(pend), pend ? A('مستنية تجهيز', 'waiting') : A('مفيش', 'none')) + '</div>' +
      (top.length ? '<p class="hint">' + A('أول أصناف تخلص: ', 'First to run out: ') + top.map(function (p) { return pname(p) + ' (' + qtyS(SM.stock(p.id)) + ')'; }).join(' · ') + '</p>' : '') +
      '</div>';
  }
  var oldDash = V.dash.render;
  V.dash.render = function () { return morningCard() + schedCard() + oldDash.apply(this, arguments); };
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3sched]') : null; if (!b) return;
    if (b.getAttribute('data-x3sched') === 'done') { schedSet().last = SM.todayStr(); SM.save(); toast(A('اتعلم كمقروء', 'Marked done'), 'ok'); rerender(); }
  });
  document.addEventListener('change', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-x3sched');
    if (k === 'on') { schedSet().on = !!e.target.checked; SM.save(); toast(A('اتحفظ', 'Saved'), 'ok'); rerender(); return; }
    if (e.target.id === 'x3sched_at') { schedSet().at = e.target.value || '08:00'; SM.save(); toast(A('اتحفظ', 'Saved'), 'ok'); rerender(); }
  });
})();
