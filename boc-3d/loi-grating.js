/* Bóc tấm grating từ mô hình 3D: kích thước bao, lỗ khoét, hướng và cỡ bearing bar; so với bản AFC rồi giao cho tool Grating vẽ. */
(function (G) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports, GRA = {}, r1 = v => Math.round(v * 10) / 10, near = (a, b, e) => Math.abs(a - b) <= (e || 1.5);
  /** Hình một tấm nhìn từ trên xuống. T: tam giác [x,y,z]*3 (mm); ax = trục ngang, trục đứng của mặt bằng; trả {W,L,thk,cuts,bb,bar,pitch,cb,cbp} */
  GRA.panel = function (T, ax) {
    ax = ax || [[1, 0, 0], [0, 1, 0]]; const [U, V] = ax, N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], d = (a, i) => a[0] * T[i] + a[1] * T[i + 1] + a[2] * T[i + 2], n = T.length / 3, P = new Float64Array(n * 3), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) [U, V, N].forEach((a, k) => { const v = d(a, i * 3); P[i * 3 + k] = v; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; });
    const W = r1(hi[0] - lo[0]), L = r1(hi[1] - lo[1]), thk = r1(hi[2] - lo[2]), w = Math.ceil(W - 0.01), h = Math.ceil(L - 0.01); if (!(W > 20 && L > 20) || w * h > 4e7) return null;
    const M = new Uint8Array(w * h), F = [{}, {}], S = [new Set([0, W]), new Set([0, L])];
    for (let i = 0; i < n * 3; i += 9) {
      const p = [0, 1, 2].map(k => [P[i + k * 3] - lo[0], P[i + k * 3 + 1] - lo[1], P[i + k * 3 + 2] - lo[2]]), a = [0, 1, 2].map(k => p[1][k] - p[0][k]), b = [0, 1, 2].map(k => p[2][k] - p[0][k]), m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], q = Math.hypot(...m); if (q < 1e-6) continue;
      const z0 = Math.min(p[0][2], p[1][2], p[2][2]), z1 = Math.max(p[0][2], p[1][2], p[2][2]);
      for (let k = 0; k < 2; k++) if (Math.abs(m[k]) / q > 0.9999) { const at = r1(p[0][k]), f = F[k][(m[k] > 0 ? '+' : '-') + at] || (F[k][(m[k] > 0 ? '+' : '-') + at] = { at, s: m[k] > 0 ? 1 : -1, A: 0, z0: 1e9, z1: -1e9 }); f.A += q / 2; f.z0 = Math.min(f.z0, z0); f.z1 = Math.max(f.z1, z1); S[k].add(at); }
      if (m[2] / q > 0.9) { // mặt trên: tô vào lưới 1 mm
        const y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])));
        for (let y = y0; y <= y1; y++) { const c = Math.min(L - 1e-6, y + 0.5), X = []; for (let k = 0; k < 3; k++) { const A = p[k], B = p[(k + 1) % 3]; if ((A[1] <= c) !== (B[1] <= c)) X.push(A[0] + (c - A[1]) / (B[1] - A[1]) * (B[0] - A[0])); } if (X.length < 2) continue; const x0 = Math.max(0, Math.round(Math.min(...X))), x1 = Math.min(w, Math.round(Math.max(...X))); for (let x = x0; x < x1; x++) M[y * w + x] = 1; }
      }
    }
    // thanh chịu lực: nhóm mặt đứng cao hết chiều dày, cách đều, nhiều nhất
    const bars = F.map((f, k) => { const full = Object.values(f).filter(o => o.z1 - o.z0 > 0.8 * thk && o.A > 0.15 * thk * (k ? W : L)), a = full.filter(o => o.s < 0).map(o => o.at).sort((x, y) => x - y), c = full.filter(o => o.s > 0).map(o => o.at).sort((x, y) => x - y), t = []; a.forEach(x => { const y = c.find(v => v > x + 0.5); if (y && y - x < 25) t.push(r1(y - x)); }); const g = []; for (let i = 1; i < a.length; i++) g.push(r1(a[i] - a[i - 1])); return { n: a.length, t: mode(t), p: mode(g) }; });
    const k = bars[0].n >= bars[1].n ? 0 : 1, B = bars[k], bb = k === 0 ? 'L' : 'W', pit = B.p || 30; if (B.n < 3) return null;
    const cf = Object.values(F[1 - k]).filter(o => o.z1 - o.z0 < 0.8 * thk && o.s < 0).map(o => o.at).sort((x, y) => x - y), cg = []; for (let i = 1; i < cf.length; i++) cg.push(r1(cf[i] - cf[i - 1])); const cp = mode(cg), cs = Object.values(F[1 - k]).filter(o => o.z1 - o.z0 < 0.8 * thk).map(o => r1(o.z1 - o.z0));
    // lấp khe giữa các thanh, còn lại là phần khoét
    const gap = pit * 1.15, fill = (hor) => { const A = hor ? h : w, C = hor ? w : h; for (let i = 0; i < A; i++) { let last = -1; for (let j = 0; j < C; j++) { const q = hor ? i * w + j : j * w + i; if (M[q]) { if (last >= 0 && j - last > 1 && j - last - 1 <= gap) for (let e = last + 1; e < j; e++) M[hor ? i * w + e : e * w + i] = 1; last = j; } } } }; fill(k === 0);
    const cuts = [], snap = (v, s) => { let b = v, e = 1.6; s.forEach(x => { if (Math.abs(x - v) < e) { e = Math.abs(x - v); b = x; } }); return r1(b); }, seen = new Uint8Array(w * h), st = [];
    for (let i0 = 0; i0 < w * h; i0++) { if (M[i0] || seen[i0]) continue; const C = []; st.push(i0); seen[i0] = 1; while (st.length) { const q = st.pop(); C.push(q); const x = q % w, y = (q - x) / w; if (x && !M[q - 1] && !seen[q - 1]) { seen[q - 1] = 1; st.push(q - 1); } if (x < w - 1 && !M[q + 1] && !seen[q + 1]) { seen[q + 1] = 1; st.push(q + 1); } if (y && !M[q - w] && !seen[q - w]) { seen[q - w] = 1; st.push(q - w); } if (y < h - 1 && !M[q + w] && !seen[q + w]) { seen[q + w] = 1; st.push(q + w); } } if (C.length < 100) continue; shape(C); }
    function box(C) { let a = 1e9, b = 1e9, c = -1, e = -1; for (const q of C) { const x = q % w, y = (q - x) / w; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > e) e = y; } return [a, b, c + 1, e + 1]; }
    function rect(b) { const x0 = snap(b[0], S[0]), y0 = snap(b[1], S[1]), x1 = snap(b[2], S[0]), y1 = snap(b[3], S[1]), W1 = x0 <= 0.5, E1 = x1 >= W - 0.5, S1 = y0 <= 0.5, N1 = y1 >= L - 0.5, c = { kind: 'rect', w: r1(x1 - x0), h: r1(y1 - y0) }; if (c.w < 3 || c.h < 3) return; if ((W1 || E1) && (S1 || N1) && !(W1 && E1) && !(S1 && N1)) c.anchor = (S1 ? 'S' : 'N') + (W1 ? 'W' : 'E'); else { c.anchor = 'XY'; c.x = x0; c.y = y0; } cuts.push(c); }
    function shape(C) { const b = box(C), bw = b[2] - b[0], bh = b[3] - b[1], f = C.length / (bw * bh); if (Math.min(bw, bh) < 3) return; if (f > 0.97) return rect(b); const co = (b[0] <= 0 || b[2] >= w) && (b[1] <= 0 || b[3] >= h);
      if (co && f > 0.45 && f < 0.56) { const g = {}; for (const q of C) { const x = q % w; g[x] = (g[x] || 0) + 1; } const K = Object.keys(g).map(Number).sort((x, y) => x - y), lin = K.every((x, i) => Math.abs(g[x] - (b[0] <= 0 ? bh * (1 - (i + 0.5) / K.length) : bh * (i + 0.5) / K.length)) < 3); if (lin) return cuts.push({ kind: 'chamfer', anchor: (b[1] <= 0 ? 'S' : 'N') + (b[0] <= 0 ? 'W' : 'E'), w: bw, h: bh }); }
      if (!co && Math.abs(bw - bh) < 4 && f > 0.74 && f < 0.83) return cuts.push({ kind: 'hole', x: r1((b[0] + b[2]) / 2), y: r1((b[1] + b[3]) / 2), d: Math.round((bw + bh) / 2) });
      // hình bậc: chia thành các dải cùng bề cao; cong thì báo để người xem
      const col = {}; for (const q of C) { const x = q % w, y = (q - x) / w, c = col[x] || (col[x] = [y, y, 0]); if (y < c[0]) c[0] = y; if (y > c[1]) c[1] = y; c[2]++; } const X = Object.keys(col).map(Number).sort((x, y) => x - y), R = []; X.forEach(x => { const c = col[x], l = R[R.length - 1]; if (l && near(l[1], c[0]) && near(l[3], c[1] + 1) && l[2] === x) l[2] = x + 1; else R.push([x, c[0], x + 1, c[1] + 1]); }); const Q = R.filter(r => r[2] - r[0] > 1); if (Q.length > 6) { rect(b); cuts[cuts.length - 1].odd = true; return; } Q.forEach(rect); }
    return { W, L, thk, bb, bar: B.t, pitch: B.p, n: B.n, cb: cs.length ? mode(cs) : 0, cbp: cp, cuts };
  };
  function mode(a) { const m = {}; let b = 0, k = 0; a.forEach(v => { m[v] = (m[v] || 0) + 1; if (m[v] > b) { b = m[v]; k = v; } }); return k; }
  const key = c => c.kind === 'hole' ? ['hole', c.x, c.y, c.d] : c.kind === 'chamfer' ? ['chamfer', c.anchor, c.w, c.h] : null;
  /** Đưa mọi kiểu ghi (theo góc hoặc theo toạ độ) về hình chữ nhật x0,y0,x1,y1 để so */
  GRA.abs = (c, W, L) => { if (c.kind === 'hole') return [c.x - c.d / 2, c.y - c.d / 2, c.x + c.d / 2, c.y + c.d / 2]; const a = c.anchor || 'SW', x = a === 'XY' ? +c.x : /E/.test(a) ? W - c.w : 0, y = a === 'XY' ? +c.y : /N/.test(a) ? L - c.h : 0; return [x, y, x + +c.w, y + +c.h]; };
  GRA.txt = (c, W, L) => c.kind === 'hole' ? 'lỗ Ø' + c.d + ' tại ' + c.x + ', ' + c.y : (c.kind === 'chamfer' ? 'vát ' : 'khoét ') + c.w + 'x' + c.h + ({ SW: ' góc dưới trái', SE: ' góc dưới phải', NW: ' góc trên trái', NE: ' góc trên phải' }[c.anchor] || ' tại ' + r1(GRA.abs(c, W, L)[0]) + ', ' + r1(GRA.abs(c, W, L)[1]));
  /** So 3D với bản AFC, trả danh sách chỗ khác (rỗng = khớp) */
  GRA.diff = function (d, a) {
    const o = [], e = 2; if (!near(d.W, a.W, e) || !near(d.L, a.L, e)) { o.push('kích thước AFC ' + a.W + 'x' + a.L + ', 3D ' + d.W + 'x' + d.L); return o; } if (a.bb && a.bb !== d.bb) o.push('hướng bearing bar AFC ' + (a.bb === 'L' ? 'đứng' : 'ngang') + ', 3D ' + (d.bb === 'L' ? 'đứng' : 'ngang'));
    const A = (a.cuts || []).map(c => ({ c, b: GRA.abs(c, +a.W, +a.L), u: 0 })); (d.cuts || []).forEach(c => { const b = GRA.abs(c, d.W, d.L), m = A.find(q => !q.u && q.c.kind === c.kind && q.b.every((v, i) => near(v, b[i], e))); if (m) m.u = 1; else o.push('3D có ' + GRA.txt(c, d.W, d.L) + ', AFC không thấy'); if (c.odd) o.push(GRA.txt(c, d.W, d.L) + ' là hình cong, đang vẽ theo khung chữ nhật'); }); A.filter(q => !q.u).forEach(q => o.push('AFC có ' + GRA.txt(q.c, +a.W, +a.L) + ', 3D không thấy')); return o;
  };
  if (NODE) module.exports = GRA; else G.GRA = GRA;
})(typeof self !== 'undefined' ? self : globalThis);
