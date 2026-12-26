/* Khối lượng và diện tích lấy từ mặt B-rep trong STEP: tính đúng theo công thức từng loại mặt, không đo trên lưới tam giác.
   Diện tích sơn = diện tích thô, trừ mặt áp vào nhau ở mối hàn, trừ lòng ống và thép hộp. Tách được mặt trong và mặt ngoài module. */
(function (G) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports, STEP = NODE ? require('../boc-3d/loi-step.js') : G.STEPR, BOC = NODE ? require('../boc-3d/loi-boc.js') : G.BOC;
  const V = STEP.V, M = STEP.M, PI = Math.PI, LU = {};

  /* ---------- một mặt: diện tích đúng (f.ar) và phần đóng góp vào thể tích (f.vo), gốc O ---------- */
  function plane(f, O) {
    const n = BOC.nrm(f), x = f.s.x, y = V.cross(n, x), L = f.loops.map(l => {
      const P = BOC.loopPts(l); let a = 0; for (let i = 0; i < P.length; i++) { const p = V.sub(P[i], f.s.o), q = V.sub(P[(i + 1) % P.length], f.s.o); a += V.dot(p, x) * V.dot(q, y) - V.dot(q, x) * V.dot(p, y); } a /= 2;
      l.es.forEach(({ e, f: fw }) => { if (e.k !== 'C' && e.k !== 'E') return; const m = e.pts.length - 1, d = e.sw / m * (fw ? 1 : -1) * (V.dot(e.ax, n) > 0 ? 1 : -1); a += m * e.r * (e.k === 'E' ? e.r2 : e.r) / 2 * (d - Math.sin(d)); }); return Math.abs(a);
    }).sort((a, b) => b - a); f.ar = L.length ? L.reduce((t, a, i) => t + (i ? -a : a), 0) : 0; f.vo = L.length ? f.ar * V.dot(n, V.sub(f.s.o, O)) / 3 : 0; return true;
  }
  function curved(f, O) { // trụ, côn, xuyến: tích phân theo đường biên trên mặt trải (định lý Green)
    const s = f.s, w = V.sub(s.o, O), ox = V.dot(w, s.x), oy = V.dot(w, s.y), oz = V.dot(w, s.z), t = s.k === 'K' ? Math.tan(s.ang) : 0, T = s.k === 'T';
    const ap = s.k === 'K' && Math.abs(t) > 1e-9 ? -s.r / t : 0;
    const Ga = v => T ? s.r * (s.R * v + s.r * Math.sin(v)) : (s.r * v + t * v * v / 2) / Math.cos(s.ang || 0);
    const Gv = (v, S) => { if (T) { const c2 = v / 2 + Math.sin(2 * v) / 4, si = Math.sin(v); return s.r * ((S + s.R) * (s.R * si + s.r * c2) + oz * (-s.R * Math.cos(v) + s.r * si * si / 2) + s.r * (s.R * v + s.r * si)); } const I1 = s.r * v + t * v * v / 2, R = s.r + t * v; return S * I1 + (Math.abs(t) > 1e-9 ? R * R * R / (3 * t) : s.r * s.r * v) - t * (s.r * v * v / 2 + t * v * v * v / 3 + oz * I1); };
    let A = 0, W = 0, wu = 0, wv = 0; const near = (a, b) => { while (a - b > PI) a -= 2 * PI; while (a - b < -PI) a += 2 * PI; return a; };
    const par = p => { const d = V.sub(p, s.o), x = V.dot(d, s.x), y = V.dot(d, s.y), z = V.dot(d, s.z); return [Math.atan2(y, x), T ? Math.atan2(z, Math.hypot(x, y) - s.R) : z]; };
    const G0a = Ga(ap), step = (a, b) => { const N = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / 0.045)), du = (b[0] - a[0]) / N; if (Math.abs(du) < 1e-12) return; for (let i = 0; i < N; i++) { const v0 = a[1] + (b[1] - a[1]) * i / N, v1 = a[1] + (b[1] - a[1]) * (i + 1) / N, vm = (v0 + v1) / 2, um = a[0] + du * (i + 0.5), S = ox * Math.cos(um) + oy * Math.sin(um); A -= (Ga(vm) - G0a) * du; W -= (Gv(vm, S) - Gv(ap, S)) * du; } };
    for (const l of f.loops) { const P = BOC.loopPts(l); if (P.length < 2) continue; let a = par(P[0]); const st = a; for (let i = 1; i <= P.length; i++) { const q = par(P[i % P.length]); q[0] = near(q[0], a[0]); if (T) q[1] = near(q[1], a[1]); step(a, q); a = q; } wu += Math.round((a[0] - st[0]) / (2 * PI)); if (T) wv += Math.abs(Math.round((a[1] - st[1]) / (2 * PI))); }
    if (T && (wv || wu) || Math.abs(A) < 1e-9) return false; const sg = A > 0 ? 1 : -1; f.ar = Math.abs(A); f.vo = W * sg * (f.same ? 1 : -1) / 3; return true;
  }
  /** Diện tích thô s.ax (mm2), thể tích s.vx (mm3). s.ao: các mặt phải lấy gần đúng theo lưới (mm2) */
  LU.exact = function (s) {
    if (s.ax != null) return s; BOC.mesh(s); const O = s.T[0] || [0, 0, 0]; let A = 0, W = 0; s.ao = 0;
    s.faces.forEach(f => {
      let ok = false; try { ok = f.s.k === 'P' ? plane(f, O) : /^[YKT]$/.test(f.s.k) ? curved(f, O) : false; } catch (e) { ok = false; } if (ok && !(f.ar >= 0 && isFinite(f.ar) && isFinite(f.vo))) ok = false;
      if (!ok) { let a = 0, v = 0; for (let i = f.t0; i < f.t1; i += 3) { const p = V.sub(s.T[i], O), q = V.sub(s.T[i + 1], O), r = V.sub(s.T[i + 2], O); a += V.len(V.cross(V.sub(q, p), V.sub(r, p))) / 2; v += V.dot(p, V.cross(q, r)) / 6; } f.ar = a; f.vo = v; s.ao += a; } A += f.ar; W += f.vo;
    }); s.ax = A; s.vx = Math.abs(W); return s;
  };

  /* ---------- lòng ống, thép hộp: mặt quay vào trục của thanh, song song với trục ---------- */
  const hollow = o => o.sec && /^(RHS|PIPE)$/.test(o.sec.k);
  LU.bore = function (s) {
    if (s.bo != null) return s.bo; LU.exact(s); s.bo = 0; const o = s.o; if (!o || !hollow(o) || !o.u) return 0; const u = o.u, c = s.cg, cp = V.sub(c, V.mul(u, V.dot(c, u))), H = Math.min(o.sec.h || o.sec.D, o.sec.b || o.sec.D) / 2 - 1.2 * o.sec.t;
    s.faces.forEach(f => { let n, p; if (f.s.k === 'P') { n = BOC.nrm(f); if (Math.abs(V.dot(n, u)) > 0.05) return; p = f.s.o; } else if (f.s.k === 'Y') { if (Math.abs(V.dot(f.s.z, u)) < 0.999) return; if (f.same) return; f.bore = true; s.bo += f.ar; return; } else return; const q = V.sub(p, V.mul(u, V.dot(p, u))), d = V.dot(V.sub(q, cp), n); if (d < -0.5 * H) { f.bore = true; s.bo += f.ar; } }); return s.bo;
  };
  const inner = o => o.sec.k === 'PIPE' ? PI / 4 * Math.pow(o.sec.D - 2 * o.sec.t, 2) : (o.sec.h - 2 * o.sec.t) * (o.sec.b - 2 * o.sec.t), ring = o => o.sec.k === 'PIPE' ? PI * (o.sec.D - o.sec.t) * o.sec.t : 2 * o.sec.t * (o.sec.h + o.sec.b - 2 * o.sec.t);
  /** Từng chi tiết: thô, lòng ống, mặt áp ở mối hàn, mặt áp ở chỗ bắt bu lông (mm2). J: chỗ tiếp giáp sau khi người dùng duyệt */
  LU.parts = function (MD, J) {
    MD.parts.forEach(p => { LU.exact(p.s); p.cov = null; p.L = { g: p.s.ax, bore: LU.bore(p.s), weld: 0, bolt: 0 }; });
    J.forEach(j => { if (j.clash) return; const a = MD.parts[j.a], b = MD.parts[j.b], K = j.on ? 'weld' : j.bolts ? 'bolt' : ''; if (!K) return; const ar = j.C.reduce((t, c) => t + c.ar, 0); a.L[K] += ar; b.L[K] += ar;
      if (K === 'weld') [[a, b], [b, a]].forEach(([x, y]) => { if (!hollow(x.o)) return; const u = V.unit(M.dir(x.m, x.o.u)); const q = j.C.filter(c => c.k === 'P' && Math.abs(V.dot(c.n, u)) > 0.99).reduce((t, c) => t + c.ar, 0); if (q <= 0.85 * ring(x.o)) return; y.L.weld += inner(x.o); const H = [0, 0]; H[0] = 1e12; H[1] = -1e12; for (let i = 0; i < x.T.length; i += 3) { const h = (x.T[i] - x.cg[0]) * u[0] + (x.T[i + 1] - x.cg[1]) * u[1] + (x.T[i + 2] - x.cg[2]) * u[2]; if (h < H[0]) H[0] = h; if (h > H[1]) H[1] = h; } (y.cov = y.cov || []).push({ o: x.cg, u, a: H[0], b: H[1], r: Math.sqrt(inner(x.o) / PI) }); }); });
    MD.parts.forEach(p => { const q = p.L; q.weld = Math.min(q.weld, q.g - q.bore); q.net = q.g - q.bore - q.weld; }); return MD;
  };

  /* ---------- mặt trong, mặt ngoài module: bắn tia từ từng mảnh mặt, tia nào ra được khoảng trống thì mặt đó nhìn ra ngoài ---------- */
  function bvh(T) { // T: 9 số một tam giác
    const n = T.length / 9, I = new Uint32Array(n), C = new Float64Array(n * 3); for (let i = 0; i < n; i++) { I[i] = i; for (let k = 0; k < 3; k++) C[i * 3 + k] = (T[i * 9 + k] + T[i * 9 + 3 + k] + T[i * 9 + 6 + k]) / 3; }
    const B = [], N = []; const mk = (a, b) => { const id = N.length; N.push([a, b, -1, -1]); const lo = [1e12, 1e12, 1e12], hi = [-1e12, -1e12, -1e12], cl = [1e12, 1e12, 1e12], ch = [-1e12, -1e12, -1e12]; for (let i = a; i < b; i++) { const t = I[i] * 9; for (let k = 0; k < 3; k++) { for (let j = 0; j < 9; j += 3) { const v = T[t + j + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } const c = C[I[i] * 3 + k]; if (c < cl[k]) cl[k] = c; if (c > ch[k]) ch[k] = c; } } B.push([...lo, ...hi]); if (b - a <= 6) return id; let ax = 0; for (let k = 1; k < 3; k++) if (ch[k] - cl[k] > ch[ax] - cl[ax]) ax = k; if (ch[ax] - cl[ax] < 1e-6) return id; const S = I.subarray(a, b).slice().sort((p, q) => C[p * 3 + ax] - C[q * 3 + ax]); I.set(S, a); const m = (a + b) >> 1; N[id][2] = mk(a, m); N[id][3] = mk(m, b); return id; }; mk(0, n);
    const BB = new Float64Array(B.length * 6); B.forEach((b, i) => BB.set(b, i * 6)); const st = new Int32Array(200);
    return function (o, d, far) { // khoảng cách tới vật gần nhất; dừng ngay khi thấy vật xa hơn far
      const ix = 1 / (d[0] || 1e-12), iy = 1 / (d[1] || 1e-12), iz = 1 / (d[2] || 1e-12); let sp = 0, best = 1e12; st[sp++] = 0; while (sp) { const i = st[--sp], q = i * 6; let a = (BB[q] - o[0]) * ix, b = (BB[q + 3] - o[0]) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a; a = (BB[q + 1] - o[1]) * iy; b = (BB[q + 4] - o[1]) * iy; t0 = Math.max(t0, a < b ? a : b); t1 = Math.min(t1, a < b ? b : a); a = (BB[q + 2] - o[2]) * iz; b = (BB[q + 5] - o[2]) * iz; t0 = Math.max(t0, a < b ? a : b); t1 = Math.min(t1, a < b ? b : a); if (t1 < Math.max(0, t0) || t0 > best) continue; const nd = N[i]; if (nd[2] >= 0) { st[sp++] = nd[2]; st[sp++] = nd[3]; continue; }
        for (let k = nd[0]; k < nd[1]; k++) { const t = I[k] * 9, e1x = T[t + 3] - T[t], e1y = T[t + 4] - T[t + 1], e1z = T[t + 5] - T[t + 2], e2x = T[t + 6] - T[t], e2y = T[t + 7] - T[t + 1], e2z = T[t + 8] - T[t + 2], px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, D = e1x * px + e1y * py + e1z * pz; if (D < 1e-12 && D > -1e-12) continue; const tx = o[0] - T[t], ty = o[1] - T[t + 1], tz = o[2] - T[t + 2], u = (tx * px + ty * py + tz * pz) / D; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / D; if (v < 0 || u + v > 1) continue; const r = (e2x * qx + e2y * qy + e2z * qz) / D; if (r > 1e-3 && r < best) { best = r; if (best > far) return best; } } } return best; };
  }
  LU.THR = 0.1; // mặt có dưới 10% góc nhìn thông ra ngoài thì tính là mặt trong
  /** p.sideIn: tỉ lệ diện tích lộ nằm phía trong (0..1); p.fi: từng mặt. Chỉ cần khi spec tách mặt trong và mặt ngoài. want(p): chi tiết cần xét */
  LU.sides = async function (MD, say, want) {
    let n = 0; MD.parts.forEach(p => { n += p.T.length; }); const T = new Float64Array(n); n = 0; MD.parts.forEach(p => { T.set(p.T, n); n += p.T.length; }); const hit = bvh(T), D = [], ND = 32, STEPA = 15000; for (let i = 0; i < ND; i++) { const z = 1 - (2 * i + 1) / ND, r = Math.sqrt(1 - z * z), a = i * 2.399963 + 0.37; D.push([r * Math.cos(a), r * Math.sin(a), z]); }
    let t0 = Date.now(), k = 0; for (const p of MD.parts) {
      k++; if (want && !want(p)) { p.sideIn = 0; p.fi = null; continue; } let IN = 0, OUT = 0; LU.bore(p.s); p.fi = p.s.faces.map(() => null); const W = p.T, at = j => [W[j * 3], W[j * 3 + 1], W[j * 3 + 2]], fl = M.det(p.m) < 0 ? -1 : 1;
      p.s.faces.forEach((f, fi) => {
        if (f.bore || !(f.ar > 1)) return; const S = []; let acc = STEPA / 2, tot = 0; // mẫu rải đều theo diện tích
        const rec = (a, b, c) => { const g = V.cross(V.sub(b, a), V.sub(c, a)), A = V.len(g) / 2; if (A < 1e-3) return; if (A > STEPA * 1.6) { const P = [a, b, c], l = [V.dist(a, b), V.dist(b, c), V.dist(c, a)], m = l.indexOf(Math.max(...l)), x = P[m], y = P[(m + 1) % 3], z = P[(m + 2) % 3], h = V.mul(V.add(x, y), 0.5); rec(x, h, z); rec(h, y, z); return; } tot += A; acc += A; const q = { a, b, c, g, A }; if (acc >= STEPA) { acc -= STEPA; S.push(q); } else if (!S.length && (!S.b || A > S.b.A)) S.b = q; };
        for (let i = f.t0; i < f.t1; i += 3) rec(at(i), at(i + 1), at(i + 2)); if (!S.length) { if (!S.b) return; S.push(S.b); }
        let vi = 0, vo = 0, hid = 0; S.forEach(q => { const nn = V.mul(q.g, fl / (2 * q.A)), c = V.mul(V.add(V.add(q.a, q.b), q.c), 1 / 3); if ((p.cov || []).some(v => { const d = V.sub(c, v.o), h = V.dot(d, v.u); return Math.abs(V.dot(nn, v.u)) > 0.9 && V.len(V.sub(d, V.mul(v.u, h))) < v.r && h > v.a - 3 && h < v.b + 3; })) { hid++; return; } const o = V.add(c, V.mul(nn, 0.8)); let s = 0, e = 0, near = 0, m = 0; for (const d of D) { const w = V.dot(d, nn); if (w < 0.08) continue; m++; const r = hit(o, d, 60); s += w; if (r > 1e11) e += w; if (r < 3) near++; } if (near > 0.9 * m) { hid++; return; } if (e / s < LU.THR) vi++; else vo++; });
        if (!(vi + vo)) return; const lo = f.ar * (vi + vo) / (vi + vo + hid); p.fi[fi] = vi / (vi + vo); IN += lo * vi / (vi + vo); OUT += lo * vo / (vi + vo);
      });
      p.sideIn = IN + OUT > 0 ? IN / (IN + OUT) : 0; if (Date.now() - t0 > 60) { if (say) say(k / MD.parts.length); await new Promise(r => (globalThis.B3DNGHI || setTimeout)(r)); t0 = Date.now(); }
    } MD.sided = true;
  };
  if (NODE) module.exports = LU; else G.LUONG = LU;
})(typeof self !== 'undefined' ? self : globalThis);
