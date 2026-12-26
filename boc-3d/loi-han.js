/* Tìm chỗ tiếp giáp giữa các chi tiết trong mô hình 3D và SUY RA mối hàn có thể có.
   Chạm nhau không có nghĩa là hàn: mọi mối ở đây đều là đề xuất, phải có người xác nhận. */
(function (G) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports, STEP = NODE ? require('./loi-step.js') : G.STEPR, BOC = NODE ? require('./loi-boc.js') : G.BOC;
  const V = STEP.V, M = STEP.M, HAN = {}, r1 = v => Math.round(v * 10) / 10, PI = Math.PI;
  HAN.GAP = 1.0; HAN.CLASH = 1.0;
  const dirM = (m, v) => M.dir ? M.dir(m, v) : V.sub(M.pt(m, v), M.pt(m, [0, 0, 0]));

  /* ---------- trải cây lắp ráp thành danh sách chi tiết đặt trong toạ độ chung ---------- */
  HAN.place = function (R) {
    const cnt = n => n.solids.length + n.kids.reduce((a, k) => a + cnt(k), 0); let tops = R.roots;
    while (tops.length === 1 && !tops[0].solids.length && tops[0].kids.length === 1) tops = tops[0].kids; let sh = M.id();
    if (tops.length === 1) { sh = tops[0].m; const k = tops[0]; const big = k.kids.filter(x => cnt(x) > 1); tops = big.length ? big.map(x => ({ n: x, m: sh })) : [{ n: k, m: M.id() }]; const loose = big.length ? k.kids.filter(x => cnt(x) <= 1) : []; if (loose.length || (big.length && k.solids.length)) tops.push({ n: { name: k.name + ' - chi tiết rời', m: M.id(), solids: k.solids, kids: loose }, m: sh }); }
    else tops = tops.map(x => ({ n: x, m: M.id() }));
    const parts = [], dwgs = tops.map((t, i) => {
      const nm = t.n.name, c = /([A-Z]{2,4}[- ]?\d{3,5}(?:[-_][A-Z]{2,4})?[-_]\d{3,4})/i.exec(BOC.fold(nm)), D = { i, name: nm, no: c ? c[1].toUpperCase() : '', title: nm.replace(/^\s*[A-Z0-9_-]+\s*[-–:]\s*/i, '').trim() || nm, parts: [] };
      const walk = (n, m, sub) => { const w = M.mul(m, n.m || M.id()); n.solids.forEach(x => { const p = { k: parts.length, s: x.s, m: x.m ? M.mul(w, x.m) : w, d: i, sub }; parts.push(p); D.parts.push(p); }); n.kids.forEach(k => walk(k, w, cnt(k) > 1 && k.solids.length + k.kids.length > 1 ? k.name : sub)); };
      walk(t.n, t.m, ''); return D;
    });
    parts.forEach(p => { p.o = p.s.o || (p.s.o = BOC.classify(p.s)); p.o.name = p.o.name || p.s.name; const T = p.s.T; let lo = [1e12, 1e12, 1e12], hi = [-1e12, -1e12, -1e12]; for (let i = 0; i < T.length; i++) { const q = M.pt(p.m, T[i]); for (let k = 0; k < 3; k++) { if (q[k] < lo[k]) lo[k] = q[k]; if (q[k] > hi[k]) hi[k] = q[k]; } } let W = null; Object.defineProperty(p, 'T', { get() { if (!W) { W = new Float64Array(T.length * 3); for (let i = 0; i < T.length; i++) { const q = M.pt(p.m, T[i]); W[i * 3] = q[0]; W[i * 3 + 1] = q[1]; W[i * 3 + 2] = q[2]; } } return W; } }); p.lo = lo; p.hi = hi; p.cg = M.pt(p.m, p.s.cg); });
    return { parts, dwgs };
  };

  /* ---------- mặt phẳng, mặt trụ trong toạ độ chung ---------- */
  const box = P => { const lo = [1e12, 1e12, 1e12], hi = [-1e12, -1e12, -1e12]; P.forEach(q => { for (let k = 0; k < 3; k++) { if (q[k] < lo[k]) lo[k] = q[k]; if (q[k] > hi[k]) hi[k] = q[k]; } }); return { lo, hi }; };
  const hit = (a, b, g) => a.lo[0] - g < b.hi[0] && b.lo[0] - g < a.hi[0] && a.lo[1] - g < b.hi[1] && b.lo[1] - g < a.hi[1] && a.lo[2] - g < b.hi[2] && b.lo[2] - g < a.hi[2];
  function geo(p) {
    if (p.G) return p.G; const G = p.G = { P: [], Y: [] };
    p.s.faces.forEach(f => {
      if (f.s.k === 'P') { const n = V.unit(dirM(p.m, BOC.nrm(f))), L = f.loops.map(l => BOC.loopPts(l).map(q => M.pt(p.m, q))).filter(l => l.length > 2); if (!L.length) return; let bi = 0, ba = -1; L.forEach((l, i) => { const b = box(l), a = V.dist(b.lo, b.hi); if (a > ba) { ba = a; bi = i; } }); if (bi) { const t = L[0]; L[0] = L[bi]; L[bi] = t; } const b = box(L[0]); G.P.push({ f, n, d: V.dot(n, L[0][0]), L, lo: b.lo, hi: b.hi }); }
      else if (f.s.k === 'Y') { const z = V.unit(dirM(p.m, f.s.z)), o = M.pt(p.m, f.s.o), L = f.loops.map(l => BOC.loopPts(l).map(q => M.pt(p.m, q))).filter(l => l.length > 1); if (!L.length) return; const all = [].concat(...L), b = box(all); let a = 1e12, c = -1e12; all.forEach(q => { const t = V.dot(V.sub(q, o), z); a = Math.min(a, t); c = Math.max(c, t); }); G.Y.push({ f, z, o, r: f.s.r, out: f.same, a, c, L, lo: b.lo, hi: b.hi }); }
    });
    return G;
  }
  HAN.geo = geo; HAN._ = {};
  const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const inFace = (Q, x, y) => { if (!inside(Q[0], x, y)) return false; for (let i = 1; i < Q.length; i++) if (inside(Q[i], x, y)) return false; return true; };
  const dEdge = (Q, x, y) => { let d = 1e12; for (const P of Q) for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], ux = b[0] - a[0], uy = b[1] - a[1], l = ux * ux + uy * uy; let t = l ? ((x - a[0]) * ux + (y - a[1]) * uy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const e = Math.hypot(x - a[0] - t * ux, y - a[1] - t * uy); if (e < d) d = e; } return d; };
  function clipArea(A, B) { // diện tích phần chung của hai tam giác
    const s = (B[1][0] - B[0][0]) * (B[2][1] - B[0][1]) - (B[1][1] - B[0][1]) * (B[2][0] - B[0][0]); if (Math.abs(s) < 1e-12) return 0; let P = A;
    for (let i = 0; i < 3 && P.length; i++) { const a = B[i], b = B[(i + 1) % 3], O = [], sd = q => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) * (s > 0 ? 1 : -1); for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length], u = sd(p), v = sd(q); if (u >= 0) O.push(p); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); O.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } P = O; }
    let ar = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; ar += p[0] * q[1] - q[0] * p[1]; } return Math.abs(ar) / 2;
  }
  const hollow = p => /^(RHS|SHS|PIPE)/.test(p.o.sec || p.o.des || '');

  /* ---------- hai mặt phẳng úp vào nhau: diện tích chạm, đường biên chỗ chạm ---------- */
  function planar(a, fa, b, fb, out) {
    const n = fa.n, u = V.perp(n), v = V.cross(n, u), uv = q => [V.dot(q, u), V.dot(q, v)], A = fa.L.map(l => l.map(uv)), B = fb.L.map(l => l.map(uv));
    const bb = Q => { let x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12; Q[0].forEach(q => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }); return [x0, y0, x1, y1]; }, p = bb(A), q = bb(B), x0 = Math.max(p[0], q[0]), y0 = Math.max(p[1], q[1]), x1 = Math.min(p[2], q[2]), y1 = Math.min(p[3], q[3]); if (x1 - x0 < 0.5 || y1 - y0 < 0.5) return;
    const tri = (pt, f) => { const T = []; for (let i = f.f.t0; i < f.f.t1; i += 3) { const W = pt.T, t = [uv([W[i * 3], W[i * 3 + 1], W[i * 3 + 2]]), uv([W[i * 3 + 3], W[i * 3 + 4], W[i * 3 + 5]]), uv([W[i * 3 + 6], W[i * 3 + 7], W[i * 3 + 8]])]; if (Math.max(t[0][0], t[1][0], t[2][0]) > x0 && Math.min(t[0][0], t[1][0], t[2][0]) < x1 && Math.max(t[0][1], t[1][1], t[2][1]) > y0 && Math.min(t[0][1], t[1][1], t[2][1]) < y1) T.push(t); } return T; }, TA = tri(a, fa), TB = tri(b, fb); let ar = 0; for (const s of TA) for (const t of TB) ar += clipArea(s, t); if (ar < 12) return;
    const seg = []; let li = 0, lo = 0; const walk = (Q, L3, X, Y, hol, own) => Q.forEach((P, k) => {
      if (k) { const b = box(L3[k]); if (hol || V.dist(b.lo, b.hi) < 140) return; } let cur = null; const end = () => { if (cur && cur.l > 1) seg.push(cur); cur = null; };
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], a3 = L3[k][i], b3 = L3[k][(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; if (Math.max(a[0], b[0]) < x0 - 0.5 || Math.min(a[0], b[0]) > x1 + 0.5 || Math.max(a[1], b[1]) < y0 - 0.5 || Math.min(a[1], b[1]) > y1 + 0.5) { end(); continue; } const N = Math.max(1, Math.min(400, Math.ceil(l / 4))), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
        for (let j = 0; j < N; j++) { const t = (j + 0.5) / N, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let c = 0; const on = dEdge(Y, x, y) < 0.35; if (on) { if (own) { const s = inFace(X, x + nx * 0.8, y + ny * 0.8) ? 1 : -1; if (inFace(Y, x + s * nx * 0.8, y + s * ny * 0.8)) c = 2; } } else if (inFace(Y, x, y)) c = 1; const p0 = V.add(a3, V.mul(V.sub(b3, a3), j / N)), p1 = V.add(a3, V.mul(V.sub(b3, a3), (j + 1) / N)), dl = l / N; if (!c) { end(); continue; } if (c === 1) li += dl; else lo += dl; if (cur && cur.c === c && V.dist(cur.p[cur.p.length - 1], p0) < 0.01) { const m = cur.p.length; if (m > 1 && j > 0 && cur.line === i) cur.p[m - 1] = p1; else cur.p.push(p1); cur.line = i; cur.l += dl; } else { end(); cur = { c, p: [p0, p1], l: dl, line: i }; } } } end();
    });
    walk(A, fa.L, A, B, hollow(a), true); walk(B, fb.L, B, A, hollow(b), false); const w = 2 * ar / Math.max(1, li + lo); out.push({ k: 'P', ar, li, lo, seg, n, w });
  }
  /* ---------- trụ lồng trong lỗ, hoặc tấm khoét cong ôm ống ---------- */
  function round(a, ya, b, yb, out) {
    if (ya.out === yb.out || Math.abs(ya.r - yb.r) > HAN.GAP || Math.abs(V.dot(ya.z, yb.z)) < 0.9999) return; const d = V.sub(yb.o, ya.o), q = V.dot(d, ya.z); if (V.len(V.sub(d, V.mul(ya.z, q))) > HAN.GAP) return; const s = V.dot(ya.z, yb.z) > 0 ? 1 : -1, c = [q + s * yb.a, q + s * yb.c].sort((x, y) => x - y), z0 = Math.max(ya.a, c[0]), z1 = Math.min(ya.c, c[1]); if (z1 - z0 < 0.5) return; const hole = ya.out ? yb : ya, seg = []; let li = 0;
    hole.L.forEach(l => { let cur = null; const N = l.length; const end = () => { if (cur && cur.l > 1) seg.push(cur); cur = null; }; for (let i = 0; i < N; i++) { const p = l[i], r = l[(i + 1) % N], m = V.mul(V.add(p, r), 0.5), t = V.dot(V.sub(m, ya.o), ya.z), along = Math.abs(V.dot(V.unit(V.sub(r, p)), ya.z)); if (along > 0.9 || t < z0 - 0.6 || t > z1 + 0.6) { end(); continue; } const e = V.dist(p, r); li += e; if (cur) { cur.p.push(r); cur.l += e; } else cur = { c: 1, p: [p, r], l: e }; } end(); }); if (li < 3) return; out.push({ k: 'Y', ar: li * (z1 - z0) / 2, li, lo: 0, seg, n: ya.z, w: z1 - z0, dia: 2 * hole.r });
  }
  /* ---------- lấn vào nhau: điểm trên cạnh của khối này nằm sâu trong khối kia ---------- */
  function clash(a, b) {
    const lo = [0, 1, 2].map(k => Math.max(a.lo[k], b.lo[k])), hi = [0, 1, 2].map(k => Math.min(a.hi[k], b.hi[k])); if (hi.some((h, k) => h - lo[k] < HAN.CLASH)) return 0; let best = 0, n = 0; const test = (p, q) => {
      const T = q.T, near = []; for (let i = 0; i < T.length; i += 9) { let ok = true; for (let k = 0; k < 3 && ok; k++) { if (k === 0) continue; if (Math.max(T[i + k], T[i + 3 + k], T[i + 6 + k]) < lo[k] - 1 || Math.min(T[i + k], T[i + 3 + k], T[i + 6 + k]) > hi[k] + 1) ok = false; } if (ok) near.push(i); }
      for (const e of p.s.edges) { const P = e.e.pts; for (let i = 0; i + 1 < P.length; i++) { const A = M.pt(p.m, P[i]), B = M.pt(p.m, P[i + 1]), l = V.dist(A, B); if (Math.max(A[0], B[0]) < lo[0] || Math.min(A[0], B[0]) > hi[0] || Math.max(A[1], B[1]) < lo[1] || Math.min(A[1], B[1]) > hi[1] || Math.max(A[2], B[2]) < lo[2] || Math.min(A[2], B[2]) > hi[2]) continue; const N = Math.max(1, Math.min(300, Math.ceil(l / 6))); for (let j = 0; j < N; j++) { const t = (j + 0.5) / N, x = V.add(A, V.mul(V.sub(B, A), t)); if (x[0] < lo[0] - 0.01 || x[0] > hi[0] + 0.01 || x[1] < lo[1] - 0.01 || x[1] > hi[1] + 0.01 || x[2] < lo[2] - 0.01 || x[2] > hi[2] + 0.01) continue; if (n++ > 4000) return; const y = x[1] + 1.37e-3, z = x[2] + 2.11e-3; let c = 0; for (const i of near) { const a1 = T[i + 1], a2 = T[i + 2], b1 = T[i + 4] - a1, b2 = T[i + 5] - a2, d1 = T[i + 7] - a1, d2 = T[i + 8] - a2, D = b1 * d2 - b2 * d1; if (D < 1e-9 && D > -1e-9) continue; const u = ((y - a1) * d2 - (z - a2) * d1) / D; if (u < 0 || u > 1) continue; const v = (b1 * (z - a2) - b2 * (y - a1)) / D; if (v < 0 || u + v > 1) continue; if (T[i] + u * (T[i + 3] - T[i]) + v * (T[i + 6] - T[i]) > x[0]) c++; } if (!(c & 1)) continue; const g = depth(q, x); if (g > best) { best = g; if (best > 3) return; } } } }
    }; test(a, b); if (best <= 3) test(b, a); return best > HAN.CLASH ? best : 0;
  }
  function depth(q, x) { let d = 1e12; for (const f of geo(q).P) { const g = Math.abs(V.dot(f.n, x) - f.d); if (g < d) { let ok = true; for (let k = 0; k < 3; k++) if (x[k] < f.lo[k] - d || x[k] > f.hi[k] + d) ok = false; if (ok) d = g; } } for (const f of geo(q).Y) { const e = V.sub(x, f.o), t = V.dot(e, f.z); if (t < f.a - 1 || t > f.c + 1) continue; const g = Math.abs(V.len(V.sub(e, V.mul(f.z, t))) - f.r); if (g < d && [0, 1, 2].every(k => x[k] > f.lo[k] - g - 0.1 && x[k] < f.hi[k] + g + 0.1)) d = g; } return d; }

  HAN._.clash = clash; HAN._.depth = depth;
  /* ---------- lỗ bu lông trùng tâm giữa hai chi tiết ---------- */
  function holesOf(p) { if (p.H) return p.H; const H = []; geo(p).Y.forEach(y => { if (y.out || y.r < 3 || y.r > 40) return; if (!H.some(h => Math.abs(V.dot(h.z, y.z)) > 0.999 && V.len(V.cross(V.sub(h.o, y.o), y.z)) < 0.1 && Math.abs(h.r - y.r) < 0.1)) H.push(y); }); return p.H = H; }
  function sameHoles(a, b) { let n = 0; for (const h of holesOf(a)) for (const g of holesOf(b)) if (Math.abs(V.dot(h.z, g.z)) > 0.999 && V.len(V.cross(V.sub(h.o, g.o), h.z)) < 1.5) { const m = V.dot(V.sub(g.o, h.o), h.z), s = V.dot(h.z, g.z) > 0 ? 1 : -1, c = [m + s * g.a, m + s * g.c].sort((x, y) => x - y); if (c[0] < h.c + 60 && c[1] > h.a - 60) { n++; break; } } return n; }

  const WELDABLE = { plate: 1, section: 1, pipe: 1, other: 1 };
  HAN.can = p => !!WELDABLE[p.o.kind] && !/bu long|dai oc|stud|vong dem|washer|bolt|nut\b|gioang|kinh |cao su|rockwool|bong khoang|insul/i.test(BOC.fold(p.o.name).replace(/lo stud|co ta ro|ta ro/ig, ''));
  /** Dò toàn mô hình. Trả { joints:[{a,b,...}], clashes, bolted } */
  function* scanG(MD) {
    const P = MD.parts, C = P.filter(HAN.can), S = C.slice().sort((x, y) => x.lo[0] - y.lo[0]), joints = [], clashes = [], bolted = []; let pr = 0;
    for (let i = 0; i < S.length; i++) {
      const a0 = S[i]; if ((i % 24) === 0) yield i / S.length;
      for (let j = i + 1; j < S.length && S[j].lo[0] <= a0.hi[0] + HAN.GAP; j++) {
        const b0 = S[j]; if (!hit(a0, b0, HAN.GAP)) continue; pr++; const a = a0.k < b0.k ? a0 : b0, b = a === a0 ? b0 : a0, out = [], ga = geo(a), gb = geo(b);
        for (const fa of ga.P) { if (!hit(fa, b, HAN.GAP + 0.2)) continue; for (const fb of gb.P) if (V.dot(fa.n, fb.n) < -0.9998 && Math.abs(fa.d + fb.d) < HAN.GAP && hit(fa, fb, HAN.GAP + 0.2)) planar(a, fa, b, fb, out); }
        for (const ya of ga.Y) { if (!hit(ya, b, 1)) continue; for (const yb of gb.Y) if (hit(ya, yb, 1)) round(a, ya, b, yb, out); }
        const cl = clash(a, b); if (cl) { clashes.push({ a: a.k, b: b.k, depth: r1(cl) }); }
        if (!out.length) continue; const li = out.reduce((t, x) => t + x.li, 0), lo = out.reduce((t, x) => t + x.lo, 0), ar = out.reduce((t, x) => t + x.ar, 0), L = li + lo; if (L < 8) continue;
        const J = { a: a.k, b: b.k, C: out, li, lo, ar, len: L, clash: cl, cross: a.d !== b.d }; const nh = sameHoles(a, b); if (nh) { J.bolts = nh; bolted.push(J); continue; } joints.push(J);
      }
    }
    return { joints, clashes, bolted, pairs: pr };
  };
  HAN.scan = MD => { const g = scanG(MD); let r; do r = g.next(); while (!r.done); return r.value; };
  HAN.scanAsync = async (MD, say) => { const g = scanG(MD); let r, t = Date.now(); while (!(r = g.next()).done) if (Date.now() - t > 60) { if (say) say(r.value); await new Promise(q => (globalThis.B3DNGHI || setTimeout)(q)); t = Date.now(); } return r.value; };
  if (NODE) module.exports = HAN; else G.HAN = HAN;
})(typeof self !== "undefined" ? self : globalThis);
