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

/* ================= app4 part 6: ideas 140 (gift card), 142 (deposit), 143 (instalments) ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 6: no __SMX3'); return; }
  var SM = X.SM, V = X.V, esc = X.esc, money = X.money, num = X.num, toast = X.toast, rerender = X.rerender,
      A = X3.A, DB = X3.DB, pname = X3.pname;
  window.__SMX4V = 55;

  function list(k) { var d = DB(); d[k] = d[k] || []; return d[k]; }
  function custs() { return (DB().customers || []).map(function (c) { return c.name || c.nm || c.id; }); }

  /* ---------- 140: gift cards ---------- */
  function giftCard() {
    var g = list('giftcards');
    var rows = g.slice().reverse().slice(0, 8).map(function (c) {
      return '<tr><td class="ltr">' + esc(c.code) + '</td><td>' + money(c.amt) + '</td><td><b>' + money(c.left) + '</b></td><td>' + esc(c.note || '') + '</td></tr>';
    }).join('');
    var left = SM.r2(g.reduce(function (a, c) { return a + (c.left || 0); }, 0));
    return '<div class="card"><div class="cardhead"><h3>' + A('كارت هدية', 'Gift card') + '</h3><span class="bdg">' + money(left) + '</span></div>' +
      '<p class="hint">' + A('كارت برصيد لعميل أو كهدية. الكود بيتصرف منه في الكاشير.', 'A card with a balance; the code is spent at the till.') + '</p>' +
      '<div class="inrow"><label>' + A('المبلغ', 'Amount') + '<input class="inp" id="x3gcAmt" type="number" step="0.5" style="width:100px"></label>' +
      '<label>' + A('ملاحظة', 'Note') + '<input class="inp" id="x3gcNote" placeholder="' + A('هدية / اسم العميل', 'gift / customer') + '"></label>' +
      '<button class="btn pri" data-x3gc="issue">' + A('أصدر كارت', 'Issue card') + '</button></div>' +
      '<div class="inrow" style="margin-top:6px"><label>' + A('تصريف من كارت', 'Spend from a card') + '<input class="inp ltr" id="x3gcCode" placeholder="GC-1001"></label>' +
      '<label>' + A('المبلغ', 'Amount') + '<input class="inp" id="x3gcUse" type="number" step="0.5" style="width:100px"></label>' +
      '<button class="btn ghost" data-x3gc="use">' + A('اخصم', 'Deduct') + '</button></div>' +
      (rows ? '<table class="tb" style="width:100%;margin-top:8px"><thead><tr><th>' + A('الكود', 'Code') + '</th><th>' + A('الرصيد الأصلي', 'Issued') + '</th><th>' + A('الباقي', 'Left') + '</th><th>' + A('ملاحظة', 'Note') + '</th></tr></thead><tbody>' + rows + '</tbody></table>' : '') +
      '</div>';
  }

  /* ---------- 142: deposit on an order ---------- */
  function depCard() {
    var ds = list('deposits');
    var rows = ds.slice().reverse().slice(0, 8).map(function (d) {
      var rest = SM.r2((d.total || 0) - (d.paid || 0));
      return '<tr><td>' + esc(d.cust) + '</td><td>' + esc(d.what || '') + '</td><td>' + money(d.total) + '</td><td>' + money(d.paid) + '</td><td>' +
        (rest > 0 ? '<b>' + money(rest) + '</b> <button class="btn ghost sm" data-x3dep="' + esc(d.id) + '">' + A('تحصيل الباقي', 'Collect rest') + '</button>'
          : '<span class="bdg ok">' + A('خلص', 'settled') + '</span>') + '</td></tr>';
    }).join('');
    return '<div class="card"><div class="cardhead"><h3>' + A('عربون على الطلب', 'Deposit on an order') + '</h3></div>' +
      '<p class="hint">' + A('العميل بيدفع عربون ويحجز طلب، والباقي وقت الاستلام.', 'The customer pays a deposit now and the rest on pickup.') + '</p>' +
      '<div class="inrow"><label>' + A('العميل', 'Customer') + '<input class="inp" id="x3dpCust" placeholder="' + A('اسم العميل', 'customer name') + '"></label>' +
      '<label>' + A('الطلب', 'Order') + '<input class="inp" id="x3dpWhat" placeholder="' + A('مثال: 2 كرتونة مياه', 'e.g. 2 water boxes') + '"></label>' +
      '<label>' + A('الإجمالي', 'Total') + '<input class="inp" id="x3dpTotal" type="number" step="0.5" style="width:100px"></label>' +
      '<label>' + A('العربون', 'Deposit') + '<input class="inp" id="x3dpPaid" type="number" step="0.5" style="width:100px"></label>' +
      '<button class="btn pri" data-x3dep="add">' + A('سجّل عربون', 'Record deposit') + '</button></div>' +
      (rows ? '<table class="tb" style="width:100%;margin-top:8px"><thead><tr><th>' + A('العميل', 'Customer') + '</th><th>' + A('الطلب', 'Order') + '</th><th>' + A('الإجمالي', 'Total') + '</th><th>' + A('مدفوع', 'Paid') + '</th><th>' + A('الباقي', 'Due') + '</th></tr></thead><tbody>' + rows + '</tbody></table>' : '') +
      '</div>';
  }

  /* ---------- 143: instalments ---------- */
  function instCard() {
    var is = list('instalments');
    var rows = is.slice().reverse().slice(0, 8).map(function (p) {
      var n = p.count || 1, paidN = Math.round((p.paid || 0) / (p.total / n || 1));
      var rest = SM.r2((p.total || 0) - (p.paid || 0));
      return '<tr><td>' + esc(p.cust) + '</td><td>' + money(p.total) + '</td><td>' + num(paidN) + ' / ' + num(n) + '</td><td><b>' + money(rest) + '</b></td><td>' +
        (rest > 0 ? '<button class="btn ghost sm" data-x3inst="' + esc(p.id) + '">' + A('دفعة', 'Pay one') + '</button>' : '<span class="bdg ok">' + A('خلص', 'settled') + '</span>') + '</td></tr>';
    }).join('');
    return '<div class="card"><div class="cardhead"><h3>' + A('تقسيط على دفعات', 'Instalments') + '</h3></div>' +
      '<p class="hint">' + A('مبلغ على العميل يتقسم دفعات، وتتابع الباقي.', 'Split what a customer owes into payments and track the rest.') + '</p>' +
      '<div class="inrow"><label>' + A('العميل', 'Customer') + '<input class="inp" id="x3inCust"></label>' +
      '<label>' + A('المبلغ', 'Total') + '<input class="inp" id="x3inTotal" type="number" step="1" style="width:110px"></label>' +
      '<label>' + A('عدد الدفعات', 'Payments') + '<input class="inp" id="x3inCount" type="number" step="1" value="4" style="width:90px"></label>' +
      '<button class="btn pri" data-x3inst="add">' + A('ابدأ تقسيط', 'Start plan') + '</button></div>' +
      (rows ? '<table class="tb" style="width:100%;margin-top:8px"><thead><tr><th>' + A('العميل', 'Customer') + '</th><th>' + A('المبلغ', 'Total') + '</th><th>' + A('دفعات', 'Paid') + '</th><th>' + A('الباقي', 'Left') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>' : '') +
      '</div>';
  }

  var oc = V.customers.render;
  V.customers.render = function () { return oc.apply(this, arguments) + giftCard() + depCard() + instCard(); };

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3gc],[data-x3dep],[data-x3inst]') : null; if (!b) return;
    e.preventDefault();
    var gc = b.getAttribute('data-x3gc'), dp = b.getAttribute('data-x3dep'), it = b.getAttribute('data-x3inst');
    var d = DB();
    if (gc === 'issue') {
      var amt = +((document.getElementById('x3gcAmt') || {}).value || 0);
      if (!(amt > 0)) { toast(A('اكتب مبلغ', 'Enter an amount'), 'warn'); return; }
      var g = list('giftcards');
      var code = 'GC-' + (1000 + g.length + 1);
      g.push({ id: SM.id('gc', 'gc'), code: code, amt: SM.r2(amt), left: SM.r2(amt), ts: Date.now(), note: ((document.getElementById('x3gcNote') || {}).value || '').trim() });
      SM.save(); toast(A('الكارت اتصلح: ', 'Card issued: ') + code, 'ok'); rerender();
    }
    if (gc === 'use') {
      var codeIn = ((document.getElementById('x3gcCode') || {}).value || '').trim().toUpperCase();
      var use = +((document.getElementById('x3gcUse') || {}).value || 0);
      var card = (d.giftcards || []).filter(function (c) { return String(c.code).toUpperCase() === codeIn; })[0];
      if (!card) { toast(A('مفيش كارت بالكود ده', 'No card with that code'), 'warn'); return; }
      if (!(use > 0) || use > card.left) { toast(A('المبلغ أكبر من رصيد الكارت', 'Amount is more than the card balance'), 'warn'); return; }
      card.left = SM.r2(card.left - use); card.lastUse = Date.now();
      SM.save(); toast(A('اتخصم ', 'Deducted ') + money(use), 'ok'); rerender();
    }
    if (dp === 'add') {
      var c1 = ((document.getElementById('x3dpCust') || {}).value || '').trim();
      var w1 = ((document.getElementById('x3dpWhat') || {}).value || '').trim();
      var t1 = +((document.getElementById('x3dpTotal') || {}).value || 0);
      var p1 = +((document.getElementById('x3dpPaid') || {}).value || 0);
      if (!c1 || !(t1 > 0) || !(p1 > 0)) { toast(A('اكتب العميل والإجمالي والعربون', 'Enter customer, total and deposit'), 'warn'); return; }
      list('deposits').push({ id: SM.id('dp', 'dp'), cust: c1, what: w1, total: SM.r2(t1), paid: SM.r2(p1), ts: Date.now() });
      SM.save(); toast(A('العربون اتسجل', 'Deposit recorded'), 'ok'); rerender();
    }
    if (dp && dp !== 'add') {
      var dd = (d.deposits || []).filter(function (x) { return x.id === dp; })[0];
      if (dd) { dd.paid = dd.total; dd.doneAt = Date.now(); SM.save(); toast(A('اتحصّل الباقي', 'Rest collected'), 'ok'); rerender(); }
    }
    if (it === 'add') {
      var c2 = ((document.getElementById('x3inCust') || {}).value || '').trim();
      var t2 = +((document.getElementById('x3inTotal') || {}).value || 0);
      var n2 = +((document.getElementById('x3inCount') || {}).value || 1);
      if (!c2 || !(t2 > 0) || !(n2 > 0)) { toast(A('اكتب العميل والمبلغ وعدد الدفعات', 'Enter customer, amount and count'), 'warn'); return; }
      list('instalments').push({ id: SM.id('in', 'in'), cust: c2, total: SM.r2(t2), count: Math.round(n2), paid: 0, ts: Date.now() });
      SM.save(); toast(A('التقسيط اتسجل', 'Plan started'), 'ok'); rerender();
    }
    if (it && it !== 'add') {
      var pp = (d.instalments || []).filter(function (x) { return x.id === it; })[0];
      if (pp) {
        var step = SM.r2(pp.total / (pp.count || 1));
        pp.paid = SM.r2(Math.min(pp.total, (pp.paid || 0) + step));
        SM.save(); toast(A('اتسجلت دفعة ', 'Payment recorded ') + money(step), 'ok'); rerender();
      }
    }
  });
})();

/* ================= app4 part 7: ideas 84 (sync conflicts) and 162 (multi-currency) ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 7: no __SMX3'); return; }
  var SM = X.SM, V = X.V, esc = X.esc, money = X.money, num = X.num, toast = X.toast, rerender = X.rerender,
      A = X3.A, DB = X3.DB;
  window.__SMX4V = 56;

  /* ---------- 84: what clashed between devices ---------- */
  function conflictCard() {
    var d = DB(), rows = (d.conflicts || []).slice().reverse().slice(0, 8);
    if (!rows.length) return '';
    return '<div class="card"><div class="cardhead"><h3>' + A('تعارضات المزامنة', 'Sync conflicts') + '</h3><span class="bdg">' + num((d.conflicts || []).length) + '</span></div>' +
      '<p class="hint">' + A('لما جهازين يعدّلوا نفس السجل، الأحدث بيتاخد والتاني بيتسجل هنا.',
        'When two devices edit the same record the newest wins and the clash is listed here.') + '</p>' +
      '<table class="tb" style="width:100%"><thead><tr><th>' + A('الوقت', 'When') + '</th><th>' + A('السجل', 'Record') + '</th><th>' + A('الاسم', 'Name') + '</th><th>' + A('اللي اتاخد', 'Kept') + '</th></tr></thead><tbody>' +
      rows.map(function (c) {
        return '<tr><td>' + esc(SM.dtF(c.ts)) + '</td><td class="ltr">' + esc(c.coll) + '/' + esc(c.rec) + '</td><td>' + esc(c.name || '') + '</td><td>' +
          (c.winner === 'remote' ? A('نسخة الجهاز التاني', 'the other device') : A('نسخة الجهاز ده', 'this device')) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- 162: a rate and a converter ---------- */
  function fx() { var s = DB().settings; s.fx = s.fx || { code: 'USD', rate: 48.5, at: '' }; return s.fx; }
  function fxCard() {
    var f = fx(), log = (f.log || []).slice().reverse().slice(0, 5);
    return '<div class="card"><div class="cardhead"><h3>' + A('العملة وسعر الصرف', 'Currency and exchange rate') + '</h3>' +
      '<span class="bdg">' + esc(f.code) + ' = ' + money(f.rate) + '</span></div>' +
      '<p class="hint">' + A('بتشتري بالدولار؟ سجّل السعر وحوّل أي مبلغ للجنيه في ثانية.', 'Buying in dollars? Save the rate and convert any amount to pounds.') + '</p>' +
      '<div class="inrow"><label>' + A('العملة', 'Currency') + '<input class="inp ltr" id="x3fxCode" value="' + esc(f.code) + '" style="width:90px"></label>' +
      '<label>' + A('سعر الصرف', 'Rate') + '<input class="inp" id="x3fxRate" type="number" step="0.01" value="' + esc(f.rate) + '" style="width:110px"></label>' +
      '<button class="btn ghost" data-x3fx="save">' + A('احفظ السعر', 'Save rate') + '</button></div>' +
      '<div class="inrow" style="margin-top:6px"><label>' + A('مبلغ بالعملة', 'Amount in currency') + '<input class="inp" id="x3fxAmt" type="number" step="0.01" style="width:110px"></label>' +
      '<button class="btn pri" data-x3fx="calc">' + A('حوّل للجنيه', 'Convert') + '</button>' +
      '<span id="x3fxOut" style="font-weight:700"></span></div>' +
      (log.length ? '<p class="hint" style="margin-top:8px">' + log.map(function (l) { return esc(l.txt); }).join(' · ') + '</p>' : '') +
      '</div>';
  }

  var os = V.settings.render;
  V.settings.render = function () { return conflictCard() + fxCard() + os.apply(this, arguments); };

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3fx]') : null; if (!b) return;
    e.preventDefault();
    var k = b.getAttribute('data-x3fx'), f = fx();
    if (k === 'save') {
      var code = ((document.getElementById('x3fxCode') || {}).value || '').trim().toUpperCase() || 'USD';
      var rate = +((document.getElementById('x3fxRate') || {}).value || 0);
      if (!(rate > 0)) { toast(A('اكتب سعر صرف صحيح', 'Enter a valid rate'), 'warn'); return; }
      f.code = code; f.rate = SM.r2(rate); f.at = SM.todayStr();
      SM.save(); toast(A('السعر اتحفظ', 'Rate saved'), 'ok'); rerender();
    }
    if (k === 'calc') {
      var amt = +((document.getElementById('x3fxAmt') || {}).value || 0);
      if (!(amt > 0)) { toast(A('اكتب مبلغ', 'Enter an amount'), 'warn'); return; }
      var egp = SM.r2(amt * f.rate);
      f.log = f.log || [];
      f.log.push({ ts: Date.now(), txt: num(amt) + ' ' + f.code + ' = ' + num(egp) + ' ' + A('ج.م', 'EGP') });
      if (f.log.length > 20) f.log.splice(0, f.log.length - 20);
      SM.save();
      var out = document.getElementById('x3fxOut');
      if (out) out.textContent = num(amt) + ' ' + f.code + ' = ' + num(egp) + ' ' + A('ج.م', 'EGP');
      toast(A('اتحسب', 'Converted'), 'ok');
    }
  });
})();


/* ================= app4 part 11: ideas 101 (first-run tour), 119 (weight-difference alert), 95 demo policy (ver 57) ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 11: no __SMX3'); return; }
  var SM = X.SM, A = X3.A, DB = X3.DB;
  window.__SMX4V = 57;
  var doc = document;
  function save() { try { SM.save(); } catch (e) {} }
  function esc(s) { return X.esc ? X.esc(s) : String(s == null ? '' : s); }

  function overlay(html) {
    var ov = doc.createElement('div');
    ov.className = 'x3ov';
    ov.setAttribute('dir', 'rtl');
    ov.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;background:rgba(15,23,42,.55);z-index:9998;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = html;
    doc.body.appendChild(ov);
    return ov;
  }
  function kill(el) { try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) {} }

  /* ---------- 95: a believable discount policy so the manager gate has something to enforce ---------- */
  function seedDiscCap() {
    var d = DB(), sh = d.settings || {};
    if (!sh.demoMode || sh.x3disccap) return;
    sh.x3disccap = 1;
    if (!(+sh.maxDisc > 0)) sh.maxDisc = 10;
    save();
  }

  /* ---------- 119: a real produce order, sold and received by the kilo ---------- */
  function seedProduceOrder() {
    var d = DB(), sh = d.settings || {};
    if (!sh.demoMode || sh.x3prodpo) return;
    sh.x3prodpo = 1;
    var sups = d.suppliers || [];
    var sup = sups.filter(function (s) { return s.name && s.name[0] === 'مزارع الصعيد'; })[0] || sups[0];
    if (!sup) { save(); return; }
    var plan = [['طماطم', 25], ['بطاطس', 30], ['خيار', 15]], lines = [];
    plan.forEach(function (row) {
      var p = (d.products || []).filter(function (x) { return x.name && x.name[0] === row[0] && x.unit === 'kg'; })[0];
      if (p) lines.push({ pid: p.id, qty: row[1], cost: +p.cost || 0 });
    });
    if (!lines.length) { save(); return; }
    d.seq = d.seq || {};
    d.seq.po = (+d.seq.po || 0) + 1;
    d.pos = d.pos || [];
    d.pos.push({
      id: SM.id('po', 'poid'), no: 'PO-' + d.seq.po, ts: Date.now() - 5 * 3600 * 1000, sup: sup.id,
      status: 'ordered', recvAt: null, loc: 'room', lines: lines,
      total: SM.r2(lines.reduce(function (a, l) { return a + l.qty * l.cost; }, 0)), paid: 0, note: 'خضار وفاكهة'
    });
    save();
  }

  /* ---------- 119: weight-difference alert when a kilo item lands different from the order ---------- */
  var pending = [], flushT = null;
  function isWeighted(p) { return !!p && (p.unit === 'kg' || p.unit === 'kilo' || p.unit === 'gm'); }
  function poByNo(no) { return (DB().pos || []).filter(function (x) { return x.no === no; })[0]; }

  function noteWeight(pid, qty, ref) {
    if (!ref) return;
    var p = SM.prod(pid); if (!isWeighted(p)) return;
    var po = poByNo(ref); if (!po) return;
    var line = (po.lines || []).filter(function (l) { return l.pid === pid; })[0];
    if (!line || !(+line.qty > 0) || !(+qty > 0)) return;
    var diff = SM.r3(+qty - +line.qty), pct = Math.abs(diff) / +line.qty * 100;
    if (Math.abs(diff) < 0.2 && pct < 2) return;
    pending.push({ pid: pid, name: X3.pname(p), ordered: +line.qty, got: +qty, diff: diff, cost: +line.cost || 0, po: po });
  }

  function flushWeights() {
    flushT = null;
    if (!pending.length) return;
    var rows = pending.slice(); pending = [];
    var total = SM.r2(rows.reduce(function (a, r) { return a + r.diff * r.cost; }, 0));
    rows.forEach(function (r) {
      r.po.weightDiff = (r.po.weightDiff || []).concat([{ ts: Date.now(), pid: r.pid, ordered: r.ordered, got: r.got, diff: r.diff }]);
      SM.audit('weight_diff', r.name + ' · ' + X.num(r.ordered) + ' → ' + X.num(r.got) + ' ' + A('كجم', 'kg'));
    });
    save();
    var sign = function (v) { return (v > 0 ? '+' : '') + X.num(v); };
    var body = '<div style="background:#fff;border-radius:16px;max-width:520px;width:100%;padding:18px 20px;box-shadow:0 20px 50px rgba(2,6,23,.35);direction:rtl;font-family:inherit">' +
      '<h3 style="margin:0 0 4px;font-size:18px">' + A('فرق في الوزن عند الاستلام', 'Weight difference on receiving') + '</h3>' +
      '<p style="margin:0 0 12px;color:#64748b;font-size:13px">' + A('الوزن اللي وصل مش زي المطلوب. راجع المورد قبل ما تسجّل الفاتورة.', 'The weight that arrived differs from the order. Check with the supplier.') + '</p>' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px">' +
      '<tr style="color:#64748b;text-align:right"><th style="padding:6px 4px">' + A('الصنف', 'Item') + '</th><th style="padding:6px 4px">' + A('المطلوب', 'Ordered') + '</th><th style="padding:6px 4px">' + A('الواصل', 'Received') + '</th><th style="padding:6px 4px">' + A('الفرق', 'Diff') + '</th></tr>' +
      rows.map(function (r) {
        var col = r.diff < 0 ? '#b91c1c' : '#15803d';
        return '<tr style="border-top:1px solid #e2e8f0"><td style="padding:7px 4px">' + r.name + '</td><td style="padding:7px 4px">' + X.num(r.ordered) + '</td><td style="padding:7px 4px">' + X.num(r.got) + '</td><td style="padding:7px 4px;color:' + col + ';font-weight:700">' + sign(r.diff) + ' ' + A('كجم', 'kg') + '</td></tr>';
      }).join('') + '</table>' +
      '<div style="margin-top:12px;padding:10px 12px;border-radius:10px;background:' + (total < 0 ? '#fef2f2' : '#f0fdf4') + ';font-size:13px">' +
      A('أثر الفرق على التكلفة: ', 'Cost impact: ') + '<b>' + X.money(total) + '</b></div>' +
      '<div style="margin-top:14px;text-align:left"><button type="button" data-x3w="ok" style="background:#0f766e;color:#fff;border:0;border-radius:10px;padding:9px 18px;font:inherit;cursor:pointer">' + A('تم', 'Done') + '</button></div></div>';
    var ov = overlay(body);
    ov.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-x3w]') : null;
      if (b || e.target === ov) { kill(ov); try { X.rerender(); } catch (er) {} }
    });
  }

  var origMove = SM.move;
  if (typeof origMove === 'function') {
    SM.move = function (pid, l, qty, type, ref, note) {
      var out = origMove.apply(SM, arguments);
      try {
        if (type === 'receive' && +qty > 0) { noteWeight(pid, qty, ref); if (flushT) clearTimeout(flushT); flushT = setTimeout(flushWeights, 900); }
      } catch (e) {}
      return out;
    };
  }

  /* ---------- 101: a short first-run tour, shown once, replayable ---------- */
  var tourOpen = false;
  var STEPS = [
    { v: 'dash', t: A('الرئيسية', 'Home'), b: A('مبيعات اليوم، الأصناف اللي قرّبت تخلص، وأهم أرقام المحل في شاشة واحدة.', 'Today\'s sales, items about to run out, and the shop\'s key numbers in one screen.') },
    { v: 'pos', t: A('الكاشير', 'Till'), b: A('امسح الباركود أو دوّر على الصنف، الخصم على F4، والدفع على F9.', 'Scan a barcode or search for the item, discount on F4, pay on F9.') },
    { v: 'inventory', t: A('المخزون', 'Stock'), b: A('رصيد كل صنف في المخزن والأرضية، وتنبيهات النقص، وتحويل بين الأماكن.', 'Stock per location, low-stock alerts and transfers.') },
    { v: 'purchases', t: A('المشتريات', 'Purchases'), b: A('أوامر التوريد للموردين، واستلام البضاعة بالوزن، ومتابعة اللي لسه متبقي.', 'Supplier orders, receiving by weight, and what is still outstanding.') }
  ];

  function finishTour(d) { d.settings.x3tour = 1; save(); }

  function showTour(i) {
    var d = DB();
    i = Math.max(0, Math.min(STEPS.length - 1, i || 0));
    var s = STEPS[i];
    try { if (s.v) X.show(s.v); } catch (e) {}
    var last = i === STEPS.length - 1;
    var body = '<div style="background:#fff;border-radius:16px;max-width:480px;width:100%;padding:20px 22px;box-shadow:0 20px 50px rgba(2,6,23,.35);direction:rtl;font-family:inherit">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;color:#64748b;font-size:12px">' +
      '<span>' + A('جولة سريعة', 'Quick tour') + '</span><span>' + X.num(i + 1) + ' / ' + X.num(STEPS.length) + '</span></div>' +
      '<h3 style="margin:10px 0 6px;font-size:20px">' + s.t + '</h3>' +
      '<p style="margin:0 0 18px;color:#334155;font-size:14px;line-height:1.7">' + s.b + '</p>' +
      '<div style="display:flex;gap:8px;justify-content:flex-start">' +
      (last ? '<button type="button" data-x3t="done" style="background:#0f766e;color:#fff;border:0;border-radius:10px;padding:9px 18px;font:inherit;cursor:pointer">' + A('ابدأ', 'Start') + '</button>'
        : '<button type="button" data-x3t="next" style="background:#0f766e;color:#fff;border:0;border-radius:10px;padding:9px 18px;font:inherit;cursor:pointer">' + A('التالي', 'Next') + '</button>') +
      (i > 0 ? '<button type="button" data-x3t="prev" style="background:#f1f5f9;color:#0f172a;border:0;border-radius:10px;padding:9px 14px;font:inherit;cursor:pointer">' + A('السابق', 'Back') + '</button>' : '') +
      '<button type="button" data-x3t="skip" style="background:transparent;color:#64748b;border:0;border-radius:10px;padding:9px 10px;font:inherit;cursor:pointer">' + A('تخطي', 'Skip') + '</button>' +
      '</div></div>';
    var ov = overlay(body);
    tourOpen = true;
    ov.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-x3t]') : null; if (!b) return;
      var k = b.getAttribute('data-x3t');
      kill(ov);
      if (k === 'skip' || k === 'done') { tourOpen = false; finishTour(DB()); try { X.show('dash'); X.rerender(); } catch (er) {} return; }
      showTour(k === 'next' ? i + 1 : i - 1);
    });
  }

  function startTour(force) {
    var d = DB(), sh = d.settings || {};
    if (tourOpen) return;
    if (!force && sh.x3tour) return;
    try { showTour(0); } catch (e) { tourOpen = false; }
  }

  function addTourButton() {
    if (doc.getElementById('x3tourbtn')) return;
    var b = doc.createElement('button');
    b.id = 'x3tourbtn'; b.type = 'button'; b.title = A('جولة تعريفية', 'Quick tour');
    b.innerHTML = '؟';
    b.style.cssText = 'position:fixed;left:14px;bottom:14px;width:34px;height:34px;border-radius:50%;border:1px solid #cbd5e1;background:#fff;color:#0f766e;font:700 16px inherit;cursor:pointer;z-index:900;box-shadow:0 4px 12px rgba(2,6,23,.12)';
    b.addEventListener('click', function () { startTour(true); });
    doc.body.appendChild(b);
  }

  setTimeout(function () {
    try { seedDiscCap(); } catch (e) {}
    try { seedProduceOrder(); } catch (e) {}
    try { addTourButton(); } catch (e) {}
  }, 3000);
  setTimeout(function () { try { startTour(false); } catch (e) {} }, 4200);
})();

/* ================= app4 part 12: idea 79 — printer profiles for every paper size (ver 58) ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 12: no __SMX3'); return; }
  var SM = X.SM, A = X3.A, DB = X3.DB;
  window.__SMX4V = 58;
  var doc = document;

  /* every profile is one real printer/paper combination */
  var PROFILES = [
    { k: 't58', ar: 'حرارية ٥٨ مم', en: 'Thermal 58 mm', fmt: 't58', w: 58, m: 2 },
    { k: 't80', ar: 'حرارية ٨٠ مم', en: 'Thermal 80 mm', fmt: 't80', w: 80, m: 3 },
    { k: 'a4', ar: 'ورق A4', en: 'A4 sheet', fmt: 'a4', w: 210, h: 297, m: 12 },
    { k: 'a5', ar: 'ورق A5', en: 'A5 sheet', fmt: 'a5', w: 148, h: 210, m: 8 },
    { k: 'lbl50', ar: 'ملصق ٥٠×٣٠ مم', en: 'Label 50x30', fmt: 'roll', lbl: '50x30', w: 50, h: 30 },
    { k: 'lbl40', ar: 'ملصق ٤٠×٣٠ مم', en: 'Label 40x30', fmt: 'roll', lbl: '40x30', w: 40, h: 30 },
    { k: 'lbl60', ar: 'ملصق ٦٠×٤٠ مم', en: 'Label 60x40', fmt: 'roll', lbl: '60x40', w: 60, h: 40 }
  ];
  var PRINTERS = [
    ['Xprinter XP-58', 'حرارية ٥٨ مم', 't58'],
    ['Xprinter XP-80', 'حرارية ٨٠ مم', 't80'],
    ['Epson TM-T20', 'حرارية ٨٠ مم', 't80'],
    ['Epson TM-T82', 'حرارية ٨٠ مم', 't80'],
    ['Bixolon SRP-350', 'حرارية ٨٠ مم', 't80'],
    ['Rongta RP80', 'حرارية ٨٠ مم', 't80'],
    ['Gprinter GP-58', 'حرارية ٥٨ مم', 't58'],
    ['Gprinter GP-80', 'حرارية ٨٠ مم', 't80'],
    ['Zebra (طابعة ملصقات)', 'ملصق ٥٠×٣٠ أو ٦٠×٤٠ مم', 'lbl50'],
    ['HP / Canon / Epson عادية', 'ورق A4 أو A5', 'a4']
  ];
  function prof(k) {
    for (var i = 0; i < PROFILES.length; i++) if (PROFILES[i].k === k) return PROFILES[i];
    return PROFILES[0];
  }
  function cur() { return DB().settings.printer || 't80'; }
  function scale() { return +DB().settings.printScale || 100; }

  /* ---------- the card in settings ---------- */
  function cardHTML() {
    var d = DB(), p = prof(cur()), sc = scale();
    return '<div class="card" id="x3prncard"><h3>' + A('الطابعات ومقاسات الورق', 'Printers and paper sizes') + '</h3>' +
      '<div class="grid2">' +
      X.field(A('الطابعة / المقاس', 'Printer / size'), '<select id="x3prn">' + PROFILES.map(function (x) { return '<option value="' + x.k + '"' + (x.k === p.k ? ' selected' : '') + '>' + A(x.ar, x.en) + '</option>'; }).join('') + '</select>') +
      X.field(A('حجم الخط في الطباعة', 'Print font scale'), '<select id="x3prnScale">' + [90, 100, 110, 120].map(function (v) { return '<option value="' + v + '"' + (v === sc ? ' selected' : '') + '>' + X.num(v) + '%</option>'; }).join('') + '</select>') +
      '</div>' +
      '<p class="hint">' + A('المقاس المختار هو اللي بيتطبع عليه الإيصال والفاتورة والملصق والتقارير. لو الطباعة طلعت مقصوصة، جرّب مقاس أضيق أو صغّر حجم الخط.', 'The chosen profile is what the receipt, invoice, label and reports print on. If it comes out clipped, pick a narrower paper or a smaller font scale.') + '</p>' +
      '<table class="tbl" style="margin-top:6px"><thead><tr><th>' + A('الطابعة', 'Printer') + '</th><th>' + A('المقاس اللي بتاخده', 'Paper it takes') + '</th><th></th></tr></thead><tbody>' +
      PRINTERS.map(function (r) {
        return '<tr><td><b>' + r[0] + '</b></td><td>' + r[1] + '</td><td class="act"><button type="button" class="btn ghost sm" data-x3p="' + r[2] + '">' + A('اختيار', 'Use') + '</button></td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="hint">' + A('الطابعات دي هي الأكثر استخدامًا في المحلات الصغيرة في مصر. اختار اللي عندك وهو هيظبط المقاس لوحده.', 'These are the printers most used in small shops in Egypt. Pick yours and the paper size follows.') + '</p></div>';
  }

  function placeCard() {
    if (doc.getElementById('x3prncard')) return;
    var scope = doc.querySelector('[data-view="settings"]');
    if (!scope) return;
    var first = scope.querySelector('.card');
    if (!first || !first.parentNode) return;
    var t = doc.createElement('div');
    t.innerHTML = cardHTML();
    first.parentNode.insertBefore(t.firstChild, first);
  }

  function savePrefs(k, sc) {
    var d = DB();
    if (k) { d.settings.printer = k; var p = prof(k); if (p.lbl) d.settings.lblSize = p.lbl; }
    if (sc) d.settings.printScale = sc;
    try { SM.save(); } catch (e) {}
  }

  doc.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'x3prn') { savePrefs(t.value, 0); X.toast(A('المقاس اتحفظ: ', 'Saved: ') + A(prof(t.value).ar, prof(t.value).en), 'ok'); }
    if (t.id === 'x3prnScale') { savePrefs(0, +t.value); X.toast(A('حجم الخط: ', 'Font scale: ') + t.value + '%', 'ok'); }
  }, true);

  doc.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3p]') : null; if (!b) return;
    var k = b.getAttribute('data-x3p');
    savePrefs(k, 0);
    var sel = doc.getElementById('x3prn'); if (sel) sel.value = k;
    X.toast(A('الطابعة اتظبطت على ', 'Printer set to ') + A(prof(k).ar, prof(k).en), 'ok');
  }, true);

  /* ---------- make every print preview start on the chosen profile ---------- */
  function applyProfile() {
    var root = doc.getElementById('printRoot');
    if (!root) return;
    var d = DB(), p = prof(cur());
    /* font scale */
    var st = doc.getElementById('x3prnStyle');
    if (!st) { st = doc.createElement('style'); st.id = 'x3prnStyle'; doc.head.appendChild(st); }
    var base = p.fmt === 't58' ? 10 : (p.fmt === 't80' ? 11 : 12);
    st.textContent = '#printRoot #pfDoc{font-size:' + (base * scale() / 100).toFixed(2) + 'px}' +
      '#printRoot[data-k=t58] .doc .dhead .sm{font-size:9px}#printRoot[data-k=t58] .doc .dtot .r{font-size:9.5px}' +
      /* labels: keep the barcode and the price inside the die-cut, no inline-svg baseline gap */
      '#printRoot #pfDoc .lbl .bcsvg{display:block;flex:0 0 auto}#printRoot #pfDoc .lbl>*{min-height:0}' +
      '#printRoot #pfDoc .lbl .lp,#printRoot #pfDoc .lbl .lc{flex:0 0 auto}';
    /* switch to the profile's format once per preview */
    if (root.getAttribute('data-x3pr') === p.k + ':' + p.fmt) return;
    var btn = root.querySelector('[data-pf="' + p.fmt + '"]');
    if (!btn) return;
    root.setAttribute('data-x3pr', p.k + ':' + p.fmt);
    if (!btn.classList.contains('on')) btn.click();
  }

  var obs = new MutationObserver(function () {
    try { applyProfile(); } catch (e) {}
    try { if (doc.body && doc.body.getAttribute('data-view') === 'settings') placeCard(); } catch (e) {}
  });
  obs.observe(doc.body, { childList: true, subtree: true });

  var show = X.show;
  X.show = function (name, keep) { var out = show.apply(X, arguments); try { setTimeout(placeCard, 60); } catch (e) {} return out; };

  setTimeout(placeCard, 3200);
  setTimeout(placeCard, 6000);
})();

/* ================= app4 part 13: idea 37 — phone notifications, prepared and switched off (ver 59) ================= */
(function () {
  'use strict';
  var X = window.__SMX, X3 = window.__SMX3;
  if (!X || !X3) { if (window.console) console.warn('app4.js part 13: no __SMX3'); return; }
  var SM = X.SM, A = X3.A, DB = X3.DB;
  window.__SMX4V = 59;
  var doc = document;

  function cfg() {
    var d = DB();
    d.settings.notify = d.settings.notify || { on: false, lowStock: true, expiry: true, dayEnd: false, permissionAsked: false };
    return d.settings.notify;
  }
  function perm() { try { return (window.Notification && window.Notification.permission) || 'unsupported'; } catch (e) { return 'unsupported'; } }
  function permAr() {
    var p = perm();
    return p === 'granted' ? A('الإذن ممنوح', 'Permission granted')
      : p === 'denied' ? A('الإذن مرفوض من المتصفح', 'Blocked by the browser')
      : p === 'unsupported' ? A('المتصفح ده مش بيدعم التنبيهات', 'This browser has no notifications')
      : A('الإذن لسه ماتطلبش', 'Permission not asked yet');
  }

  /* the alert path: everything goes through here, and it stays silent while the switch is off */
  function notify(title, body, tag) {
    var c = cfg();
    if (!c.on) return false;
    if (perm() !== 'granted') return false;
    try {
      var n = new Notification(title, { body: body, tag: tag || 'smx', dir: 'rtl', lang: 'ar', icon: 'icon-192.png' });
      n.onclick = function () { try { window.focus(); n.close(); } catch (e) {} };
      return true;
    } catch (e) { return false; }
  }
  window.__SMX_NOTIFY = notify;

  /* what would be worth a phone alert: low stock and items about to expire */
  function checkNow(silent) {
    var d = DB(), out = [];
    (d.products || []).forEach(function (p) {
      if (!p.active) return;
      var q = SM.stockTotal(p.id), min = +p.min || 0;
      if (min > 0 && q <= min) out.push(A('ناقص: ', 'Low: ') + X.L(p.name) + ' — ' + X.num(q));
    });
    var soon = (SM.expiringSoon ? SM.expiringSoon(7) : []) || [];
    soon.slice(0, 3).forEach(function (b) { out.push(A('قرب ينتهي: ', 'Expiring: ') + X.L((SM.prod(b.pid) || {}).name || ['', '']) + ' — ' + X.num(b.qty)); });
    if (!silent && out.length) notify(A('سهلي ماركت', 'Sahly Market'), out.slice(0, 3).join(' · '), 'lowstock');
    return out;
  }

  function cardHTML() {
    var c = cfg(), p = perm();
    return '<div class="card" id="x3ntfcard"><h3>' + A('تنبيهات على الموبايل', 'Phone notifications') + '</h3>' +
      '<label class="chk full"><input type="checkbox" id="x3ntfOn"' + (c.on ? ' checked' : '') + '> ' + A('شغّل التنبيهات على الموبايل', 'Turn on phone notifications') + '</label>' +
      '<p class="hint">' + A('التنبيهات متوقفة افتراضيًا. لما تشغّلها، المتصفح هيطلب إذن من موبايلك، ولو رفضت مش هيوصلك حاجة. بنبعتلك تنبيه لما صنف يقرّب يخلص أو لما صلاحية صنف تقرب.', 'Notifications are off by default. When you turn them on, the browser asks your phone for permission; if you refuse, nothing is sent. You get an alert when an item runs low or nears its expiry date.') + '</p>' +
      '<div class="kvs"><div><span>' + A('حالة الإذن', 'Permission') + '</span><b id="x3ntfPerm">' + permAr() + '</b></div>' +
      '<div><span>' + A('الحالة', 'State') + '</span><b id="x3ntfState">' + (c.on ? A('شغالة', 'On') : A('متوقفة', 'Off')) + '</b></div></div>' +
      '<div class="rowbtns" style="display:flex;gap:8px;margin-top:8px">' +
      '<button type="button" class="btn ghost sm" data-x3n="ask">' + A('اطلب إذن التنبيهات', 'Ask for permission') + '</button>' +
      '<button type="button" class="btn ghost sm" data-x3n="test">' + A('جرّب تنبيه', 'Test an alert') + '</button>' +
      '<button type="button" class="btn ghost sm" data-x3n="list">' + A('إيه اللي هيتبعت دلوقتي', 'What would be sent now') + '</button>' +
      '</div>' +
      '<p class="hint" id="x3ntfMsg" style="margin-top:8px"></p></div>';
  }

  function place() {
    if (doc.getElementById('x3ntfcard')) return;
    var scope = doc.querySelector('[data-view="settings"]');
    if (!scope) return;
    var prn = doc.getElementById('x3prncard');
    var host = prn ? prn : scope.querySelector('.card');
    if (!host || !host.parentNode) return;
    var t = doc.createElement('div');
    t.innerHTML = cardHTML();
    host.parentNode.insertBefore(t.firstChild, host.nextSibling);
  }

  function msg(s) { var el = doc.getElementById('x3ntfMsg'); if (el) el.textContent = s; }

  doc.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3n]') : null; if (!b) return;
    var k = b.getAttribute('data-x3n'), c = cfg();
    if (k === 'ask') {
      c.permissionAsked = true; try { SM.save(); } catch (er) {}
      if (!window.Notification) { msg(A('المتصفح ده مش بيدعم التنبيهات. افتح سهلي ماركت من متصفح الموبايل (كروم أو سفاري).', 'This browser has no notifications. Open the app from your phone browser.')); return; }
      try {
        window.Notification.requestPermission().then(function (r) {
          var el = doc.getElementById('x3ntfPerm'); if (el) el.textContent = permAr();
          msg(r === 'granted' ? A('تمام، الإذن اتاخد. شغّل المفتاح فوق عشان التنبيهات تبدأ.', 'Permission granted. Turn the switch on to start.')
            : r === 'denied' ? A('الإذن اترفض. لازم تسمح بالتنبيهات من إعدادات المتصفح للموقع ده.', 'Permission refused. Allow notifications for this site in your browser settings.')
            : A('لسه محتاج موافقتك على إذن التنبيهات.', 'Still needs your permission.'));
        });
      } catch (er) { msg(A('مش قادر أطلب الإذن من الشاشة دي.', 'Could not ask for permission here.')); }
    }
    if (k === 'test') {
      if (!c.on) { msg(A('المفتاح متوقف. شغّل التنبيهات الأول وبعدين جرّب.', 'The switch is off. Turn notifications on first.')); return; }
      var ok = notify(A('سهلي ماركت', 'Sahly Market'), A('دي تجربة تنبيه — كده هيوصلك لما صنف يخلص.', 'Test alert — this is how a low-stock alert looks.'));
      msg(ok ? A('اتبعت تنبيه تجريبي.', 'Test alert sent.') : A('الإذن لسه مش ممنوح، فالتنبيه ماتبعتش.', 'Permission is not granted, so nothing was sent.'));
    }
    if (k === 'list') {
      var l = checkNow(true);
      msg(l.length ? l.slice(0, 6).join(' · ') : A('مفيش حاجة تستاهل تنبيه دلوقتي.', 'Nothing worth alerting right now.'));
    }
  }, true);

  doc.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || t.id !== 'x3ntfOn') return;
    var c = cfg(); c.on = !!t.checked;
    if (c.on && perm() === 'default') { c.permissionAsked = true; try { window.Notification && window.Notification.requestPermission().then(function () { var el = doc.getElementById('x3ntfPerm'); if (el) el.textContent = permAr(); }); } catch (er) {} }
    try { SM.save(); } catch (er) {}
    var st = doc.getElementById('x3ntfState'); if (st) st.textContent = c.on ? A('شغالة', 'On') : A('متوقفة', 'Off');
    X.toast(c.on ? A('التنبيهات اتشغلت', 'Notifications on') : A('التنبيهات اتوقفت', 'Notifications off'), c.on ? 'ok' : 'warn');
  }, true);

  var obs = new MutationObserver(function () {
    try { if (doc.body && doc.body.getAttribute('data-view') === 'settings') place(); } catch (e) {}
  });
  obs.observe(doc.body, { childList: true, subtree: true });
  setTimeout(place, 3400);
})();
