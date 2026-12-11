/* Minimal QR encoder: byte mode, ECC level M, versions 1-10. Returns {size, m (rows of 0/1), mask}. */
var QR = (function () {
  var TAB = {
    1:{data:16,blocks:[[26,16]]}, 2:{data:28,blocks:[[44,28]]}, 3:{data:44,blocks:[[70,44]]},
    4:{data:64,blocks:[[50,32],[50,32]]}, 5:{data:86,blocks:[[67,43],[67,43]]},
    6:{data:108,blocks:[[43,27],[43,27],[43,27],[43,27]]}, 7:{data:124,blocks:[[49,31],[49,31],[49,31],[49,31]]},
    8:{data:154,blocks:[[60,38],[60,38],[61,39],[61,39]]},
    9:{data:182,blocks:[[58,36],[58,36],[58,36],[59,37],[59,37]]},
    10:{data:216,blocks:[[69,43],[69,43],[69,43],[69,43],[70,44]]}
  };
  var ALIGN = {1:[],2:[6,18],3:[6,22],4:[6,26],5:[6,30],6:[6,34],7:[6,22,38],8:[6,24,42],9:[6,26,46],10:[6,28,50]};
  var EXP = new Array(512), LOG = new Array(256);
  (function () { var x = 1, i; for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function mul(a, b) { if (!a || !b) return 0; return EXP[LOG[a] + LOG[b]]; }
  function genPoly(n) {
    var g = [1], i, j, ng;
    for (i = 0; i < n; i++) {
      ng = new Array(g.length + 1).fill(0);
      for (j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); }
      g = ng;
    }
    return g;
  }
  function rs(data, n) {
    var g = genPoly(n), res = new Array(n).fill(0), i, j, f;
    for (i = 0; i < data.length; i++) {
      f = data[i] ^ res[0];
      res.shift(); res.push(0);
      if (f) for (j = 0; j < n; j++) res[j] ^= mul(g[j + 1], f);
    }
    return res;
  }
  function utf8(s) {
    var out = [], i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c < 128) out.push(c);
      else if (c < 2048) { out.push(192 | (c >> 6), 128 | (c & 63)); }
      else if (c < 55296 || c > 57343) { out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63)); }
      else { i++; c = 0x10000 + (((c & 1023) << 10) | (s.charCodeAt(i) & 1023)); out.push(240 | (c >> 18), 128 | ((c >> 12) & 63), 128 | ((c >> 6) & 63), 128 | (c & 63)); }
    }
    return out;
  }
  function bitsToBytes(bits) {
    var out = [], i, b;
    for (i = 0; i < bits.length; i += 8) { b = 0; for (var j = 0; j < 8; j++) b = (b << 1) | (bits[i + j] || 0); out.push(b); }
    return out;
  }
  function encodeData(bytes) {
    var v, need, cc, totalBits, i;
    for (v = 1; v <= 10; v++) {
      cc = v <= 9 ? 8 : 16;
      totalBits = 4 + cc + bytes.length * 8;
      if (totalBits <= TAB[v].data * 8) break;
    }
    if (v > 10) throw new Error('qr too long');
    var bits = [];
    function push(val, n) { for (var k = n - 1; k >= 0; k--) bits.push((val >> k) & 1); }
    push(4, 4); push(bytes.length, cc);
    for (i = 0; i < bytes.length; i++) push(bytes[i], 8);
    var cap = TAB[v].data * 8;
    for (i = 0; i < 4 && bits.length < cap; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    var data = bitsToBytes(bits);
    var pad = [0xEC, 0x11], p = 0;
    while (data.length < TAB[v].data) { data.push(pad[p % 2]); p++; }
    /* blocks */
    var blocks = [], off = 0, maxD = 0, maxE = 0;
    TAB[v].blocks.forEach(function (b) {
      var d = data.slice(off, off + b[1]); off += b[1];
      var e = rs(d, b[0] - b[1]);
      maxD = Math.max(maxD, d.length); maxE = Math.max(maxE, e.length);
      blocks.push({ d: d, e: e });
    });
    var out = [], bi, j;
    for (j = 0; j < maxD; j++) for (bi = 0; bi < blocks.length; bi++) if (blocks[bi].d[j] != null) out.push(blocks[bi].d[j]);
    for (j = 0; j < maxE; j++) for (bi = 0; bi < blocks.length; bi++) if (blocks[bi].e[j] != null) out.push(blocks[bi].e[j]);
    return { v: v, cw: out };
  }
  function bchFormat(mask) {
    var d = (0 << 3) | mask, g = 0x537, val = d << 10, i;
    for (i = 14; i >= 10; i--) if ((val >> i) & 1) val ^= g << (i - 10);
    return ((d << 10) | val) ^ 0x5412;
  }
  function bchVersion(v) {
    var val = v << 12, g = 0x1f25, i;
    for (i = 17; i >= 12; i--) if ((val >> i) & 1) val ^= g << (i - 12);
    return (v << 12) | val;
  }
  function make(v, cw, mask) {
    var size = 17 + 4 * v, m = [], f = [], i, j;
    for (i = 0; i < size; i++) { m.push(new Array(size).fill(0)); f.push(new Array(size).fill(0)); }
    function set(r, c, val, fn) { if (r < 0 || c < 0 || r >= size || c >= size) return; m[r][c] = val; if (fn !== false) f[r][c] = 1; }
    function finder(r, c) {
      for (var a = -1; a <= 7; a++) for (var b = -1; b <= 7; b++) {
        var rr = r + a, cc = c + b; if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        var on = (a >= 0 && a <= 6 && (b === 0 || b === 6)) || (b >= 0 && b <= 6 && (a === 0 || a === 6)) || (a >= 2 && a <= 4 && b >= 2 && b <= 4);
        set(rr, cc, on ? 1 : 0);
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0 ? 1 : 0); set(i, 6, i % 2 === 0 ? 1 : 0); }
    var al = ALIGN[v];
    al.forEach(function (r) {
      al.forEach(function (c) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) return;
        for (var a = -2; a <= 2; a++) for (var b = -2; b <= 2; b++) {
          var on = Math.max(Math.abs(a), Math.abs(b)) !== 1;
          set(r + a, c + b, on ? 1 : 0);
        }
      });
    });
    set(4 * v + 9, 8, 1);
    var fmt = bchFormat(mask);
    var p1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    for (i = 0; i < 15; i++) set(p1[i][0], p1[i][1], (fmt >> (14 - i)) & 1);
    for (i = 0; i < 7; i++) set(size - 1 - i, 8, (fmt >> (14 - i)) & 1);
    for (i = 7; i < 15; i++) set(8, size - 15 + i, (fmt >> (14 - i)) & 1);
    if (v >= 7) {
      var vi = bchVersion(v);
      for (i = 0; i < 18; i++) {
        var bit = (vi >> i) & 1, a2 = Math.floor(i / 3), b2 = i % 3;
        set(size - 11 + b2, a2, bit); set(a2, size - 11 + b2, bit);
      }
    }
    /* data placement */
    var idx = 0, total = cw.length * 8, up = true;
    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var k = 0; k < size; k++) {
        var row = up ? size - 1 - k : k;
        for (var s = 0; s < 2; s++) {
          var cc2 = col - s;
          if (f[row][cc2]) continue;
          var b3 = 0;
          if (idx < total) b3 = (cw[idx >> 3] >> (7 - (idx & 7))) & 1;
          idx++;
          m[row][cc2] = b3;
        }
      }
      up = !up;
    }
    /* mask */
    for (i = 0; i < size; i++) for (j = 0; j < size; j++) {
      if (f[i][j]) continue;
      var on = false;
      switch (mask) {
        case 0: on = (i + j) % 2 === 0; break;
        case 1: on = i % 2 === 0; break;
        case 2: on = j % 3 === 0; break;
        case 3: on = (i + j) % 3 === 0; break;
        case 4: on = (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0; break;
        case 5: on = (i * j) % 2 + (i * j) % 3 === 0; break;
        case 6: on = ((i * j) % 2 + (i * j) % 3) % 2 === 0; break;
        case 7: on = ((i + j) % 2 + (i * j) % 3) % 2 === 0; break;
      }
      if (on) m[i][j] ^= 1;
    }
    return m;
  }
  function penalty(m) {
    var size = m.length, p = 0, i, j, run, dark = 0, k;
    for (i = 0; i < size; i++) {
      run = 1;
      for (j = 1; j < size; j++) { if (m[i][j] === m[i][j - 1]) run++; else { if (run >= 5) p += 3 + (run - 5); run = 1; } }
      if (run >= 5) p += 3 + (run - 5);
      run = 1;
      for (j = 1; j < size; j++) { if (m[j][i] === m[j - 1][i]) run++; else { if (run >= 5) p += 3 + (run - 5); run = 1; } }
      if (run >= 5) p += 3 + (run - 5);
    }
    for (i = 0; i < size - 1; i++) for (j = 0; j < size - 1; j++) {
      var c = m[i][j];
      if (c === m[i][j + 1] && c === m[i + 1][j] && c === m[i + 1][j + 1]) p += 3;
    }
    var pat1 = [1,0,1,1,1,0,1,0,0,0,0], pat2 = [0,0,0,0,1,0,1,1,1,0,1];
    function match(get, len) {
      var n = 0;
      for (var a = 0; a + 11 <= len; a++) {
        var ok1 = true, ok2 = true;
        for (k = 0; k < 11; k++) { var v = get(a + k); if (v !== pat1[k]) ok1 = false; if (v !== pat2[k]) ok2 = false; }
        if (ok1) n += 40; if (ok2) n += 40;
      }
      return n;
    }
    for (i = 0; i < size; i++) {
      p += match((function (r) { return function (x) { return m[r][x]; }; })(i), size);
      p += match((function (c2) { return function (x) { return m[x][c2]; }; })(i), size);
    }
    for (i = 0; i < size; i++) for (j = 0; j < size; j++) dark += m[i][j];
    var pct = dark * 100 / (size * size), prev = Math.floor(pct / 5) * 5, next = prev + 5;
    p += Math.min(Math.abs(prev - 50) / 5, Math.abs(next - 50) / 5) * 10;
    return p;
  }
  function make2(text, forceMask) {
    var enc = encodeData(utf8(text)), best = null, bestP = Infinity, i, mm;
    if (forceMask != null) return { size: 17 + 4 * enc.v, v: enc.v, m: make(enc.v, enc.cw, forceMask), mask: forceMask };
    for (i = 0; i < 8; i++) {
      mm = make(enc.v, enc.cw, i);
      var pp = penalty(mm);
      if (pp < bestP) { bestP = pp; best = { size: 17 + 4 * enc.v, v: enc.v, m: mm, mask: i }; }
    }
    return best;
  }
  return { make: make2, penalty: penalty, _enc: encodeData, _utf8: utf8 };
})();
if (typeof module !== 'undefined') module.exports = QR;
