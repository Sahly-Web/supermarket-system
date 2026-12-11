/* Sahly Super — app4: ideas 150, 153 and 156. Loaded after app3.js and uses
   the helpers app3 exposes on window.__SMX3 so app3 stays under the editor limit. */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js: app3.js did not expose __SMX3'); return; }
  var SM = X.SM, V = X.V, t = X.t, esc = X.esc, money = X.money, num = X.num, L = X.L, toast = X.toast,
      qtyS = X.qtyS, rerender = X.rerender, badge = X.badge, A = X3.A, kpi = X3.kpi, DB = X3.DB, pname = X3.pname;
  window.__SMX4V = 47;
  /* moneyT() returns HTML for the page; canvas and WhatsApp text need plain text. */
  function moneyT(n) { return num(n) + (SM.isAr() ? ' ج.م' : ' EGP'); }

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
      g.fillText(qtyS(l.qty) + ' × ' + moneyT(l.price), W - 330, y);
      g.fillStyle = '#12213a'; g.font = 'bold 15px system-ui, sans-serif'; g.textAlign = 'left';
      var amt = l.amt || l.net || (l.qty * l.price) || 0; /* some seed lines store 0 */
      g.fillText(moneyT(amt), pad, y);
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
    tot(A('الإجمالي', 'Total'), moneyT(s.total), true);
    if (s.tax > 0) tot(A('منها ضريبة', 'VAT inside'), moneyT(s.tax), false);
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
      + A('مبيعات النهاردة', 'Sales today') + ': ' + moneyT(a.rev) + ' (' + num(a.n) + ' ' + A('فاتورة', 'invoices') + ')\n'
      + A('كاش من المبيعات', 'Cash from sales') + ': ' + moneyT(a.cash) + '\n'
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
      '<div class="inrow"><a class="btn pri" target="_blank" rel="noopener" href="' + esc(X.waHref(txt, (sh.ownerWa || ''))) + '">' + A('إرسال على واتساب', 'Send on WhatsApp') + '</a>' +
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
      kpi(A('كاش الدرج', 'Cash in drawer'), moneyT(cash), sh ? A('وردية مفتوحة', 'shift open') : A('مفيش وردية', 'no open shift')) +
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


/* ================= app4 part 2: ideas 155, 157, 158, 159 ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 2: no __SMX3'); return; }
  var SM = X.SM, V = X.V, esc = X.esc, money = X.money, num = X.num, L = X.L, toast = X.toast,
      A = X3.A, DB = X3.DB, pname = X3.pname;
  window.__SMX4V = 49;

  function isAr() { return SM.isAr(); }
  function moneyT(n) { return num(n) + (isAr() ? ' ج.م' : ' EGP'); }

  /* ---------- 155: every branch side by side ---------- */
  function branchCard() {
    var d = DB(), brs = (d.settings.branches || []); if (!brs.length) return '';
    var s0 = new Date(); s0.setHours(0, 0, 0, 0);
    var t0 = s0.getTime(), w0 = t0 - 6 * 86400e3;
    var rows = brs.map(function (b) {
      var day = 0, n = 0, w = 0;
      (d.sales || []).forEach(function (s) {
        if (s.status !== 'done' || s.branch !== b.id) return;
        if (s.ts >= t0) { day += (s.total || 0); n++; }
        if (s.ts >= w0) { w += (s.total || 0); }
      });
      return { name: L(b.name), day: SM.r2(day), n: n, avg: n ? SM.r2(day / n) : 0, w: SM.r2(w) };
    });
    return '<div class="card"><div class="cardhead"><h3>' + A('لوحة الفروع', 'Branches') + '</h3>' +
      '<span class="bdg">' + num(rows.length) + '</span></div>' +
      '<table class="tb" style="width:100%"><thead><tr><th>' + A('الفرع', 'Branch') + '</th><th>' + A('مبيعات اليوم', 'Today') + '</th><th>' + A('فواتير', 'Invoices') + '</th><th>' + A('متوسط الفاتورة', 'Avg ticket') + '</th><th>' + A('آخر ٧ أيام', 'Last 7 days') + '</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td>' + money(r.day) + '</td><td>' + num(r.n) + '</td><td>' + money(r.avg) + '</td><td>' + money(r.w) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }
  var od = V.dash.render;
  V.dash.render = function () { return od.apply(this, arguments) + branchCard(); };

  /* ---------- 158: tax registration + commercial register on the invoice ---------- */
  function taxLine() {
    var sh = DB().settings || {}, out = [];
    if (sh.taxNo) out.push(A('الرقم الضريبي', 'Tax reg.') + ': ' + sh.taxNo);
    if (sh.crNo) out.push(A('السجل التجاري', 'CR') + ': ' + sh.crNo);
    return out.join(' · ');
  }
  var opf = X.pfOpen;
  X.pfOpen = function () {
    var r = opf.apply(X, arguments);
    setTimeout(function () {
      var doc = document.getElementById('pfDoc'); if (!doc) return;
      if (doc.querySelector('.x3tax')) return;
      var line = taxLine(); if (!line) return;
      var el = document.createElement('div'); el.className = 'x3tax';
      el.style.cssText = 'margin-top:10px;padding-top:8px;border-top:1px dashed #cbd5e1;text-align:center;font-size:12px;color:#5a6b85';
      el.textContent = line; doc.appendChild(el);
    }, 120);
    return r;
  };
  function taxCard() {
    var sh = DB().settings || {};
    return '<div class="card"><div class="cardhead"><h3>' + A('بيانات المصلحة على الفاتورة', 'Business details on the invoice') + '</h3></div>' +
      '<div class="inrow"><label>' + A('الرقم الضريبي', 'Tax registration') + '<input class="inp" data-x3tax="taxNo" value="' + esc(sh.taxNo || '') + '"></label>' +
      '<label>' + A('السجل التجاري', 'Commercial register') + '<input class="inp" data-x3tax="crNo" value="' + esc(sh.crNo || '') + '"></label></div>' +
      '<p class="hint">' + A('بيظهروا تحت الفاتورة المطبوعة.', 'They print under the invoice.') + '</p></div>';
  }
  var os = V.settings.render;
  V.settings.render = function () { return taxCard() + os.apply(this, arguments); };
  document.addEventListener('change', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-x3tax'); if (!k) return;
    DB().settings[k] = (e.target.value || '').trim(); SM.save(); toast(A('اتحفظ', 'Saved'), 'ok');
  });

  /* ---------- 157 + 159: exports ---------- */
  function monthVal() { var sh = DB().settings; sh.x3month = sh.x3month || (function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); })(); return sh.x3month; }
  function dl(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  function cell(v) { v = (v == null ? '' : String(v)); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function row(arr) { return arr.map(cell).join(','); }
  function ymd(ts) { var d = new Date(ts); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function monthOf(ts) { return ymd(ts).slice(0, 7); }

  function monthFile() {
    var d = DB(), m = monthVal(), out = [];
    out.push(row([A('ملف الشهر', 'Month file'), m])); out.push('');
    var byDay = {};
    (d.sales || []).forEach(function (s) {
      if (s.status !== 'done' || monthOf(s.ts) !== m) return;
      var day = ymd(s.ts), b = byDay[day] = byDay[day] || { n: 0, rev: 0, tax: 0, cash: 0 };
      b.n++; b.rev += (s.total || 0); b.tax += (s.tax || 0); b.cash += (s.pay && s.pay.cash) || 0;
    });
    out.push(row([A('ملخص يومي', 'Daily summary')]));
    out.push(row([A('التاريخ', 'Date'), A('فواتير', 'Invoices'), A('مبيعات', 'Sales'), A('ضريبة', 'VAT'), A('كاش', 'Cash')]));
    Object.keys(byDay).sort().forEach(function (k) { var b = byDay[k]; out.push(row([k, b.n, SM.r2(b.rev), SM.r2(b.tax), SM.r2(b.cash)])); });
    out.push('');
    var byP = {};
    (d.sales || []).forEach(function (s) {
      if (s.status !== 'done' || monthOf(s.ts) !== m) return;
      (s.lines || []).forEach(function (l) {
        var k = l.pid || L(l.name), o = byP[k] = byP[k] || { n: L(l.name), q: 0, v: 0 };
        o.q += (l.qty || 0); o.v += (l.amt || l.net || (l.qty * l.price) || 0);
      });
    });
    out.push(row([A('الأكثر بيعًا', 'Top sellers')]));
    out.push(row([A('الصنف', 'Item'), A('كمية', 'Qty'), A('قيمة', 'Value')]));
    Object.keys(byP).map(function (k) { return byP[k]; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 20)
      .forEach(function (o) { out.push(row([o.n, o.q, SM.r2(o.v)])); });
    out.push('');
    out.push(row([A('التالف', 'Waste')]));
    out.push(row([A('التاريخ', 'Date'), A('الصنف', 'Item'), A('كمية', 'Qty'), A('تكلفة', 'Cost')]));
    (d.waste || []).forEach(function (w) {
      if (monthOf(w.ts) !== m) return;
      var p = (d.products || []).filter(function (x) { return x.id === w.pid; })[0];
      out.push(row([ymd(w.ts), p ? pname(p) : w.pid, w.qty, SM.r2((w.cost || 0) * (w.qty || 0))]));
    });
    out.push('');
    var tot = Object.keys(byDay).reduce(function (a, k) { a.rev += byDay[k].rev; a.tax += byDay[k].tax; return a; }, { rev: 0, tax: 0 });
    out.push(row([A('إجمالي المبيعات', 'Total sales'), SM.r2(tot.rev)]));
    out.push(row([A('ضريبة المخرجات', 'Output VAT'), SM.r2(tot.tax)]));
    dl('sahly-month-' + m + '.csv', '\ufeff' + out.join('\r\n'));
    toast(A('الملف اتنزل', 'File downloaded'), 'ok');
  }

  function etaFile() {
    var d = DB(), sh = d.settings || {}, t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var inv = (d.sales || []).filter(function (s) { return s.status === 'done' && s.ts >= t0.getTime(); }).map(function (s) {
      return {
        internalID: s.no,
        dateTimeIssued: new Date(s.ts).toISOString(),
        issuer: { name: L(sh.name) || '', taxRegistrationNumber: sh.taxNo || '', commercialRegister: sh.crNo || '' },
        totalDiscount: SM.r2(s.discV || 0),
        netAmount: SM.r2((s.total || 0) - (s.tax || 0)),
        totalAmount: SM.r2(s.total || 0),
        taxAmount: SM.r2(s.tax || 0),
        items: (s.lines || []).map(function (l) {
          return { description: L(l.name), quantity: l.qty, unitPrice: l.price, netTotal: SM.r2(l.amt || l.net || (l.qty * l.price) || 0), taxAmount: SM.r2(l.tax || 0) };
        })
      };
    });
    dl('eta-invoices-' + SM.todayStr() + '.json', JSON.stringify({
      issuer: { name: L(sh.name) || '', taxRegistrationNumber: sh.taxNo || '', commercialRegister: sh.crNo || '' },
      count: inv.length, invoices: inv
    }, null, 1), 'application/json');
    toast(A('ملف الفواتير اتنزل', 'Invoice file downloaded'), 'ok');
  }

  function exportCard() {
    return '<div class="card"><div class="cardhead"><h3>' + A('تصدير', 'Export') + '</h3></div>' +
      '<div class="inrow"><label>' + A('الشهر', 'Month') + '<input class="inp" type="month" id="x3month" value="' + esc(monthVal()) + '"></label>' +
      '<button class="btn pri" data-x3exp="month">' + A('تنزيل ملف الشهر', 'Download month file') + '</button>' +
      '<button class="btn ghost" data-x3exp="eta">' + A('فواتير اليوم للمنظومة', "Today's invoices (ETA JSON)") + '</button></div>' +
      '<p class="hint">' + A('ملف واحد للمحاسب فيه ملخص كل يوم والأكثر بيعًا والتالف والضريبة، وملف JSON بفواتير اليوم للمنظومة.',
        'One CSV for the accountant plus a JSON file of today\'s invoices.') + '</p></div>';
  }
  var orr = V.reports.render;
  V.reports.render = function () { return exportCard() + orr.apply(this, arguments); };
  document.addEventListener('change', function (e) {
    if (e.target.id !== 'x3month') return;
    DB().settings.x3month = e.target.value; SM.save();
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3exp]') : null; if (!b) return;
    var k = b.getAttribute('data-x3exp');
    if (k === 'month') monthFile();
    if (k === 'eta') etaFile();
  });
})();

/* ================= app4 part 3: idea 161, prep items made of components ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 3: no __SMX3'); return; }
  var SM = X.SM, V = X.V, esc = X.esc, num = X.num, L = X.L, toast = X.toast, rerender = X.rerender,
      A = X3.A, DB = X3.DB, pname = X3.pname;
  window.__SMX4V = 50;

  function prod(id) { return (DB().products || []).filter(function (p) { return p.id === id; })[0]; }
  function recipes() { return (DB().products || []).filter(function (p) { return p.recipe && p.recipe.length; }); }

  /* a prep item never holds stock of its own: the sale takes the components instead */
  var omove = SM.move;
  SM.move = function (pid, l, qty, type, ref, note) {
    var p = prod(pid);
    if (p && p.recipe && p.recipe.length && (type === 'sale' || type === 'return') && qty) {
      var sign = qty < 0 ? -1 : 1;
      p.recipe.forEach(function (c) {
        omove(c.pid, l, SM.r3(sign * Math.abs(qty) * (c.qty || 0)), type, ref, (note ? note + ' · ' : '') + A('مكون', 'component'));
      });
      if (p.keepStock) omove(pid, l, qty, type, ref, note);
      return;
    }
    return omove.apply(SM, arguments);
  };

  function prepCard() {
    var d = DB(), ps = (d.products || []).filter(function (p) { return p.active !== false; });
    var opts = ps.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(pname(p)) + '</option>'; }).join('');
    var list = recipes().map(function (p) {
      var comps = p.recipe.map(function (c, i) {
        var cp = prod(c.pid);
        return '<span class="bdg" style="margin-inline-start:4px">' + esc(cp ? pname(cp) : c.pid) + ' × ' + num(c.qty) +
          ' <a href="#" data-x3prep="del" data-pid="' + esc(p.id) + '" data-i="' + i + '" style="text-decoration:none">×</a></span>';
      }).join('');
      return '<tr><td>' + esc(pname(p)) + '</td><td>' + comps + '</td></tr>';
    }).join('');
    return '<div class="card"><div class="cardhead"><h3>' + A('أصناف التحضير', 'Prep items') + '</h3>' +
      '<span class="bdg">' + num(recipes().length) + '</span></div>' +
      '<p class="hint">' + A('صنف بيتعمل من مكونات (زي ساندويتش أو علبة مشكل). البيع بيخصم من المكونات، مش من الصنف نفسه.',
        'An item built from components: selling it deducts the components, not the item.') + '</p>' +
      '<div class="inrow"><label>' + A('الصنف', 'Item') + '<select class="inp" id="x3prepItem">' + opts + '</select></label>' +
      '<label>' + A('المكون', 'Component') + '<select class="inp" id="x3prepComp">' + opts + '</select></label>' +
      '<label>' + A('الكمية', 'Qty') + '<input class="inp" id="x3prepQty" type="number" step="0.001" value="1" style="width:90px"></label>' +
      '<button class="btn pri" data-x3prep="add">' + A('أضف مكون', 'Add component') + '</button></div>' +
      (list ? '<table class="tb" style="width:100%;margin-top:8px"><thead><tr><th>' + A('الصنف', 'Item') + '</th><th>' + A('المكونات', 'Components') + '</th></tr></thead><tbody>' + list + '</tbody></table>'
        : '<p class="hint">' + A('مفيش أصناف تحضير لسه.', 'No prep items yet.') + '</p>') +
      '</div>';
  }
  var op = V.products.render;
  V.products.render = function () { return op.apply(this, arguments) + prepCard(); };

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3prep]') : null; if (!b) return;
    var k = b.getAttribute('data-x3prep');
    e.preventDefault();
    if (k === 'add') {
      var pi = document.getElementById('x3prepItem'), ci = document.getElementById('x3prepComp'), qi = document.getElementById('x3prepQty');
      if (!pi || !ci) return;
      var p = prod(pi.value), c = prod(ci.value), q = +((qi && qi.value) || 0);
      if (!p || !c) return;
      if (p.id === c.id) { toast(A('الصنف ما ينفعش يكون مكون نفسه', 'An item cannot be its own component'), 'warn'); return; }
      if (!(q > 0)) { toast(A('اكتب كمية أكبر من صفر', 'Enter a quantity above zero'), 'warn'); return; }
      p.recipe = p.recipe || [];
      var had = p.recipe.filter(function (x) { return x.pid === c.id; })[0];
      if (had) had.qty = SM.r3(had.qty + q); else p.recipe.push({ pid: c.id, qty: q });
      SM.save(); toast(A('المكون اتضاف', 'Component added'), 'ok'); rerender();
    }
    if (k === 'del') {
      var pid = b.getAttribute('data-pid'), i = +b.getAttribute('data-i');
      var pp = prod(pid); if (!pp || !pp.recipe) return;
      pp.recipe.splice(i, 1);
      if (!pp.recipe.length) delete pp.recipe;
      SM.save(); toast(A('اتشال', 'Removed'), 'ok'); rerender();
    }
  });
})();

/* ================= app4 part 4: ideas 154 (shop is quiet) and 163 (seasonal prices) ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 4: no __SMX3'); return; }
  var SM = X.SM, V = X.V, esc = X.esc, money = X.money, num = X.num, L = X.L, toast = X.toast, rerender = X.rerender,
      A = X3.A, DB = X3.DB, pname = X3.pname;
  window.__SMX4V = 51;

  function ymd(ts) { var d = new Date(ts); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /* ---------- 154: tell the owner when the shop goes quiet ---------- */
  function quietCard() {
    var d = DB(), sh = SM.openShift ? SM.openShift() : null;
    if (!sh) return '';
    var now = Date.now(), s0 = new Date(); s0.setHours(0, 0, 0, 0);
    var t0 = s0.getTime();
    var done = (d.sales || []).filter(function (s) { return s.status === 'done' && s.ts >= t0; });
    var last = done.length ? Math.max.apply(null, done.map(function (s) { return s.ts; })) : 0;
    var gapMin = last ? Math.round((now - last) / 60000) : 0;
    var quietFor = last ? gapMin : Math.round((now - Math.max(t0, (sh.ts || t0))) / 60000);
    if (quietFor < 90) return '';
    /* only inside the shop's own opening window, so it never cries wolf overnight */
    var oT = String((d.settings || {}).openTime || '08:00');
    var oh = parseInt(oT.split(':')[0], 10), om = parseInt(oT.split(':')[1] || '0', 10);
    if (!isFinite(oh)) oh = 8;
    var nowD = new Date(), sinceOpen = (nowD.getHours() * 60 + nowD.getMinutes() - (oh * 60 + (isFinite(om) ? om : 0)) + 1440) % 1440;
    if (sinceOpen > 600) return '';
    /* what a normal day looks like by this hour, from the last 7 days */
    var nowH = new Date().getHours(), sum = 0, days = 0;
    for (var i = 1; i <= 7; i++) {
      var a = new Date(t0 - i * 86400e3); a.setHours(0, 0, 0, 0);
      var b = new Date(a.getTime()); b.setHours(nowH + 1, 0, 0, 0);
      var tot = 0, any = false;
      (d.sales || []).forEach(function (s) {
        if (s.status !== 'done' || s.ts < a.getTime() || s.ts >= b.getTime()) return;
        tot += (s.total || 0); any = true;
      });
      if (any) { sum += tot; days++; }
    }
    var usual = days ? SM.r2(sum / days) : 0;
    var today = SM.r2(done.reduce(function (x, s) { return x + (s.total || 0); }, 0));
    return '<div class="card" style="border:2px solid #f0b429"><div class="cardhead"><h3>' + A('المحل واقف', 'The shop is quiet') + '</h3>' +
      '<span class="bdg warn">' + num(quietFor) + ' ' + A('دقيقة', 'min') + '</span></div>' +
      '<p class="hint">' + A('مفيش فاتورة من ' + num(quietFor) + ' دقيقة والوردية مفتوحة.', 'No invoice for ' + num(quietFor) + ' minutes while the shift is open.') + '</p>' +
      '<div class="kpis">' +
      X3.kpi(A('مبيعات النهاردة', 'Sales today'), money(today), A('من أول اليوم', 'since midnight')) +
      X3.kpi(A('المعتاد لحد دلوقتي', 'Usual by now'), money(usual), A('متوسط ٧ أيام', '7-day average'), 'warn') +
      '</div></div>';
  }
  var od = V.dash.render;
  V.dash.render = function () { return quietCard() + od.apply(this, arguments); };

  /* ---------- 163: seasonal prices ---------- */
  function seasonOn(p, ts) {
    if (!p || !p.season || !p.season.length) return null;
    var day = ymd(ts || Date.now());
    for (var i = 0; i < p.season.length; i++) {
      var s = p.season[i];
      if (day >= s.from && day <= s.to) return s;
    }
    return null;
  }
  var ou = SM.unitPrice;
  SM.unitPrice = function (p, tier, d) {
    var s = seasonOn(p, d || Date.now());
    if (s) return +s.price;
    return ou.apply(SM, arguments);
  };

  function seasonCard() {
    var ps = (DB().products || []).filter(function (p) { return p.active !== false; });
    var opts = ps.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(pname(p)) + '</option>'; }).join('');
    var rows = [];
    ps.forEach(function (p) {
      (p.season || []).forEach(function (s, i) {
        var live = seasonOn(p) === s;
        rows.push('<tr><td>' + esc(pname(p)) + '</td><td>' + money(+s.price) + '</td><td>' + esc(s.from) + ' → ' + esc(s.to) + '</td><td>' +
          (live ? '<span class="bdg ok">' + A('شغال دلوقتي', 'active now') + '</span>' : '') +
          ' <a href="#" data-x3season="del" data-pid="' + esc(p.id) + '" data-i="' + i + '">×</a></td></tr>');
      });
    });
    var today = ymd(Date.now()), later = ymd(Date.now() + 30 * 86400e3);
    return '<div class="card"><div class="cardhead"><h3>' + A('أسعار المواسم', 'Seasonal prices') + '</h3><span class="bdg">' + num(rows.length) + '</span></div>' +
      '<p class="hint">' + A('سعر مختلف لصنف في فترة (رمضان، العيد). الكاشير بيحسب السعر الموسمي لوحده في الفترة دي.',
        'A different price for a date range; the till uses it automatically inside the range.') + '</p>' +
      '<div class="inrow"><label>' + A('الصنف', 'Item') + '<select class="inp" id="x3seasonItem">' + opts + '</select></label>' +
      '<label>' + A('السعر', 'Price') + '<input class="inp" id="x3seasonPrice" type="number" step="0.01" style="width:100px"></label>' +
      '<label>' + A('من', 'From') + '<input class="inp" id="x3seasonFrom" type="date" value="' + today + '"></label>' +
      '<label>' + A('إلى', 'To') + '<input class="inp" id="x3seasonTo" type="date" value="' + later + '"></label>' +
      '<button class="btn pri" data-x3season="add">' + A('أضف سعر موسمي', 'Add seasonal price') + '</button></div>' +
      (rows.length ? '<table class="tb" style="width:100%;margin-top:8px"><thead><tr><th>' + A('الصنف', 'Item') + '</th><th>' + A('السعر', 'Price') + '</th><th>' + A('الفترة', 'Range') + '</th><th></th></tr></thead><tbody>' + rows.join('') + '</tbody></table>' : '') +
      '</div>';
  }
  var op = V.products.render;
  V.products.render = function () { return op.apply(this, arguments) + seasonCard(); };

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3season]') : null; if (!b) return;
    e.preventDefault();
    var k = b.getAttribute('data-x3season');
    if (k === 'add') {
      var si = document.getElementById('x3seasonItem'), pi = document.getElementById('x3seasonPrice'),
          fi = document.getElementById('x3seasonFrom'), ti = document.getElementById('x3seasonTo');
      var p = (DB().products || []).filter(function (x) { return x.id === (si && si.value); })[0];
      var price = +((pi && pi.value) || 0), from = (fi && fi.value) || '', to = (ti && ti.value) || '';
      if (!p) return;
      if (!(price > 0)) { toast(A('اكتب سعر أكبر من صفر', 'Enter a price above zero'), 'warn'); return; }
      if (!from || !to || from > to) { toast(A('راجع تواريخ الفترة', 'Check the date range'), 'warn'); return; }
      p.season = p.season || [];
      p.season.push({ from: from, to: to, price: SM.r2(price) });
      SM.save(); toast(A('السعر الموسمي اتضاف', 'Seasonal price added'), 'ok'); rerender();
    }
    if (k === 'del') {
      var pid = b.getAttribute('data-pid'), i = +b.getAttribute('data-i');
      var pp = (DB().products || []).filter(function (x) { return x.id === pid; })[0];
      if (!pp || !pp.season) return;
      pp.season.splice(i, 1);
      if (!pp.season.length) delete pp.season;
      SM.save(); toast(A('اتشال', 'Removed'), 'ok'); rerender();
    }
  });
})();

/* ================= app4 part 5: demo data repair + believable examples (ver 52) ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 5: no __SMX3'); return; }
  var SM = X.SM, A = X3.A, DB = X3.DB;
  window.__SMX4V = 54;

  /* older seed rows stored a zero line amount and a zero total; repair them in place */
  function repairSales() {
    var d = DB(), touched = 0;
    (d.sales || []).forEach(function (s) {
      var sum = 0, fixed = false;
      (s.lines || []).forEach(function (l) {
        var v = +l.amt || +l.net || 0;
        if (!v && l.qty && l.price) { v = SM.r2(l.qty * l.price); l.amt = v; if (!l.net) l.net = v; fixed = true; }
        sum += v;
      });
      if (!s.total && sum > 0) { s.sub = SM.r2(sum); s.total = SM.r2(sum + (+s.tax || 0)); fixed = true; }
      if (fixed) touched++;
    });
    if (touched) SM.save();
    return touched;
  }

  /* one believable example of each new feature, demo mode only, never twice */
  function seedExamples() {
    var d = DB(), sh = d.settings || {};
    if (!sh.demoMode) return;
    if (sh.x3examples) return;
    var changed = false;
    var has = function (nm) { return (d.products || []).filter(function (p) { return p.name && p.name[0] === nm; })[0]; };
    var bread = has('عيش بلدي 5 أرغفة'), cheese = has('جبنة بيضاء 500 جم'), nuts = has('مكسرات مشكلة 250 جم');
    var sand = has('ساندويتش جبنة');
    if (!sand && bread && cheese) {
      sand = {
        id: 'pdl1', code: '6221000990011', name: ['ساندويتش جبنة', 'Cheese sandwich'], cat: 'bakery', unit: 'pc',
        cost: 6.5, price: 15, tax: false, min: 5, minF: 2, minR: 3, sup: cheese.sup || '', active: true, exp: '',
        recipe: [{ pid: bread.id, qty: 1 }, { pid: cheese.id, qty: 0.05 }]
      };
      d.products.push(sand);
      d.stock[sand.id] = { floor: 0, room: 0 };
      changed = true;
    }
    /* two believable branches so the owner's branch screen has something real to show */
    if (!(d.settings.branches || []).length) {
      d.settings.branches = [{ id: 'br1', name: ['فرع الدقي', 'Dokki'] }, { id: 'br2', name: ['فرع الهرم', 'Haram'] }];
      changed = true;
    }
    if (!(d.sales || []).some(function (s) { return s.branch; })) {
      (d.sales || []).forEach(function (s, i) { s.branch = i % 2 ? 'br2' : 'br1'; });
      changed = true;
    }
    if (nuts && !(nuts.season && nuts.season.length)) {
      nuts.season = [{ from: '2027-02-01', to: '2027-03-20', price: 125, label: 'رمضان' }];
      changed = true;
    }
    sh.x3examples = 1;
    SM.save();
    return changed;
  }

  setTimeout(function () { try { repairSales(); } catch (e) {} try { X.rerender(); } catch (e) {} }, 900);
  /* after the app's own seed has settled, so the examples land on the final data */
  setTimeout(function () {
    try { repairSales(); } catch (e) {}
    try { seedExamples(); } catch (e) {}
    try { X.rerender(); } catch (e) {}
  }, 2600);
})();
