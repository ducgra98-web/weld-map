/* Đọc STEP (ISO 10303-21, AP203/AP214/AP242) thuần JavaScript: khối B-rep, cây lắp ráp, tên, vật liệu, tỉ trọng, màu.
   Không gửi file đi đâu. Dùng được trong trình duyệt, Web Worker và Node. */
(function (G) {
  'use strict';
  const STEP = {};
  class Ref { constructor(i) { this.i = i; } }
  STEP.Ref = Ref;
  /* ---------- chữ trong STEP: \X2\....\X0\, \X\hh, \S\c, '' ---------- */
  STEP.dec = s => String(s).replace(/''/g, "'").replace(/\\X2\\([0-9A-Fa-f]+)\\X0\\/g, (m, h) => h.match(/.{4}/g).map(x => String.fromCharCode(parseInt(x, 16))).join(''))
    .replace(/\\X4\\([0-9A-Fa-f]+)\\X0\\/g, (m, h) => h.match(/.{8}/g).map(x => String.fromCodePoint(parseInt(x, 16))).join('')).replace(/\\X\\([0-9A-Fa-f]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\S\\(.)/g, (m, c) => String.fromCharCode(c.charCodeAt(0) + 128)).replace(/\\P[A-I]?\\/g, '').replace(/\\\\/g, '\\').normalize('NFC');

  /* ---------- tách câu lệnh ---------- */
  function split(txt) {
    const E = new Map(), n = txt.length; let i = txt.indexOf('DATA;'); if (i < 0) i = txt.search(/\bDATA\s*(\([^;]*\))?\s*;/); if (i < 0) throw new Error('File không có phần DATA của STEP');
    i = txt.indexOf(';', i) + 1; let st = i, q = false;
    for (; i < n; i++) {
      const c = txt.charCodeAt(i);
      if (q) { if (c === 39) q = false; continue; }
      if (c === 39) { q = true; continue; }
      if (c === 47 && txt.charCodeAt(i + 1) === 42) { const e = txt.indexOf('*/', i + 2); txt = txt.slice(0, i) + ' '.repeat(e + 2 - i) + txt.slice(e + 2); i = e + 1; continue; }
      if (c !== 59) continue;
      let a = st; st = i + 1; while (a < i && txt.charCodeAt(a) <= 32) a++;
      if (txt.charCodeAt(a) !== 35) { if (txt.startsWith('ENDSEC', a) && txt.indexOf('DATA', i) < 0) break; continue; }
      const eq = txt.indexOf('=', a), id = +txt.slice(a + 1, eq); let b = eq + 1; while (txt.charCodeAt(b) <= 32) b++;
      let t = ''; if (txt.charCodeAt(b) !== 40) { let p = txt.indexOf('(', b); t = txt.slice(b, p).trim().toUpperCase(); b = p; }
      E.set(id, { id, t, raw: [b, i] });
    }
    return { E, txt };
  }
  function parser(txt) {
    let p = 0;
    const ws = () => { while (txt.charCodeAt(p) <= 32) p++; };
    function val() {
      ws(); const c = txt[p];
      if (c === '#') { let a = ++p; while (txt.charCodeAt(p) >= 48 && txt.charCodeAt(p) <= 57) p++; return new Ref(+txt.slice(a, p)); }
      if (c === "'") { let a = ++p; for (; ;) { const e = txt.indexOf("'", p); if (txt[e + 1] === "'") { p = e + 2; continue; } p = e + 1; return STEP.dec(txt.slice(a, e)); } }
      if (c === '(') return list();
      if (c === '$') { p++; return null; } if (c === '*') { p++; return undefined; }
      if (c === '.') { const e = txt.indexOf('.', p + 1), s = txt.slice(p, e + 1); p = e + 1; return s; }
      if (c === '"') { const e = txt.indexOf('"', p + 1), s = txt.slice(p + 1, e); p = e + 1; return s; }
      let a = p; while (p < txt.length && !/[,()\s;]/.test(txt[p])) p++; const s = txt.slice(a, p); ws();
      if (txt[p] === '(' && /^[A-Za-z_]/.test(s)) { const L = list(); return { type: s.toUpperCase(), v: L.length === 1 ? L[0] : L }; }
      return +s;
    }
    function list() { p++; const L = []; for (; ;) { ws(); if (txt[p] === ')') { p++; return L; } if (txt[p] === ',') { p++; continue; } L.push(val()); } }
    function complex() { p++; const O = {}; for (; ;) { ws(); if (txt[p] === ')') { p++; return O; } let a = p; while (txt[p] !== '(' && txt.charCodeAt(p) > 32) p++; const k = txt.slice(a, p).toUpperCase(); ws(); O[k] = list(); } }
    return { at(e) { p = e.raw[0]; if (e.t) return list(); return complex(); } };
  }

  /* ---------- toán ---------- */
  const V = STEP.V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]), unit: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    perp: z => { const a = Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; return V.unit(V.sub(a, V.mul(z, V.dot(a, z)))); }
  };
  /* ma trận 3x4: [x, y, z, o] theo cột */
  const M = STEP.M = {
    id: () => ({ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], o: [0, 0, 0] }),
    pt: (m, p) => [m.x[0] * p[0] + m.y[0] * p[1] + m.z[0] * p[2] + m.o[0], m.x[1] * p[0] + m.y[1] * p[1] + m.z[1] * p[2] + m.o[1], m.x[2] * p[0] + m.y[2] * p[1] + m.z[2] * p[2] + m.o[2]],
    dir: (m, p) => [m.x[0] * p[0] + m.y[0] * p[1] + m.z[0] * p[2], m.x[1] * p[0] + m.y[1] * p[1] + m.z[1] * p[2], m.x[2] * p[0] + m.y[2] * p[1] + m.z[2] * p[2]],
    mul: (a, b) => ({ x: M.dir(a, b.x), y: M.dir(a, b.y), z: M.dir(a, b.z), o: M.pt(a, b.o) }),
    inv: m => { const d = V.dot(m.x, V.cross(m.y, m.z)), r1 = V.mul(V.cross(m.y, m.z), 1 / d), r2 = V.mul(V.cross(m.z, m.x), 1 / d), r3 = V.mul(V.cross(m.x, m.y), 1 / d); const q = { x: [r1[0], r2[0], r3[0]], y: [r1[1], r2[1], r3[1]], z: [r1[2], r2[2], r3[2]], o: [0, 0, 0] }; q.o = V.mul(M.dir(q, m.o), -1); return q; },
    det: m => V.dot(m.x, V.cross(m.y, m.z))
  };

  /** Đọc file STEP. Trả {name, schema, unit, solids:[{id,name,faces,edges,material,density,color}], roots:[{name, sol, kids, m}]}. */
  STEP.read = function (text, opt) {
    opt = opt || {}; const say = opt.say || (() => { });
    if (!/ISO-10303-21/.test(text.slice(0, 400))) throw new Error('Đây không phải file STEP (.stp / .step)');
    const head = text.slice(0, text.indexOf('DATA') > 0 ? text.indexOf('DATA') : 2000), fn = /FILE_NAME\s*\(\s*'((?:[^']|'')*)'/.exec(head), sc = /FILE_SCHEMA\s*\(\s*\(\s*'([^']*)'/.exec(head);
    const sp = split(text), E = sp.E, P = parser(sp.txt);
    const get = r => { const e = E.get(r instanceof Ref ? r.i : r); if (!e) return null; if (!e.a) { e.a = P.at(e); if (!e.t) { e.c = e.a; } } return e; };
    const T = {}; E.forEach(e => { if (e.t) (T[e.t] = T[e.t] || []).push(e.id); else { const c = get(e.id).c; for (const k in c) (T[k] = T[k] || []).push(e.id); } });
    const of = t => (T[t] || []).map(i => get(i));
    say('Đọc xong ' + E.size.toLocaleString('vi') + ' dòng dữ liệu STEP');

    /* đơn vị dài: hệ số về mm */
    const unitK = r => { const e = get(r); if (!e) return 1; const c = e.c || { [e.t]: e.a }; if (c.CONVERSION_BASED_UNIT) { const m = get(c.CONVERSION_BASED_UNIT[1]); const a = m.a || m.c.MEASURE_WITH_UNIT || m.c.LENGTH_MEASURE_WITH_UNIT; const v = a[0]; return (v && v.v != null ? v.v : +v) * unitK(a[1]); } if (c.SI_UNIT) { const p = c.SI_UNIT.filter(x => typeof x === 'string'), pre = p.length > 1 ? p[0] : null; return ({ '.MILLI.': 1, '.CENTI.': 10, '.DECI.': 100, '.KILO.': 1e6, '.MICRO.': 1e-3 }[pre]) || 1000; } return 1; };
    const ctxK = new Map(); const ctxOf = r => { const i = r instanceof Ref ? r.i : 0; if (ctxK.has(i)) return ctxK.get(i); let k = 1; const e = get(r), c = e && e.c; if (c && c.GLOBAL_UNIT_ASSIGNED_CONTEXT) c.GLOBAL_UNIT_ASSIGNED_CONTEXT[0].forEach(u => { const x = get(u); if (x && x.c && x.c.LENGTH_UNIT) k = unitK(u); }); ctxK.set(i, k); return k; };
    const angK = (() => { let k = 1; (T.CONVERSION_BASED_UNIT || []).forEach(i => { const c = get(i).c; if (c && c.PLANE_ANGLE_UNIT && /DEGREE/i.test(c.CONVERSION_BASED_UNIT[0])) k = Math.PI / 180; }); return k; })();

    let K = 1; // hệ số mm của khối đang đọc
    const pt = r => { const c = get(r).a[1]; return [c[0] * K, c[1] * K, (c[2] || 0) * K]; }, dir = r => { const c = get(r).a[1]; return V.unit([c[0], c[1], c[2] || 0]); };
    const ax = r => { const a = get(r).a, z = a[2] ? dir(a[2]) : [0, 0, 1]; let x = a[3] ? dir(a[3]) : V.perp(z); x = V.sub(x, V.mul(z, V.dot(x, z))); x = V.len(x) < 1e-9 ? V.perp(z) : V.unit(x); return { o: pt(a[1]), z, x, y: V.cross(z, x) }; };
    STEP._last = { get, T };

    /* ---------- cung cong ---------- */
    const STEPA = Math.PI / 12;
    function bspl(e) { // đường B-spline (có hoặc không trọng số)
      let deg, cps, mult, kn, w = null;
      if (e.t === 'B_SPLINE_CURVE_WITH_KNOTS') { deg = e.a[1]; cps = e.a[2]; mult = e.a[6]; kn = e.a[7]; }
      else if (e.c && e.c.B_SPLINE_CURVE && e.c.B_SPLINE_CURVE_WITH_KNOTS) { deg = e.c.B_SPLINE_CURVE[0]; cps = e.c.B_SPLINE_CURVE[1]; mult = e.c.B_SPLINE_CURVE_WITH_KNOTS[0]; kn = e.c.B_SPLINE_CURVE_WITH_KNOTS[1]; if (e.c.RATIONAL_B_SPLINE_CURVE) w = e.c.RATIONAL_B_SPLINE_CURVE[0]; }
      else return null;
      const C = cps.map(pt), U = []; kn.forEach((k, i) => { for (let j = 0; j < mult[i]; j++) U.push(k); }); const n = C.length;
      const ev = u => { let k = deg; while (k < n - 1 && u >= U[k + 1]) k++; const d = []; for (let j = 0; j <= deg; j++) { const i = j + k - deg, ww = w ? w[i] : 1; d.push([C[i][0] * ww, C[i][1] * ww, C[i][2] * ww, ww]); } for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) { const i = j + k - deg, al = (u - U[i]) / ((U[i + deg - r + 1] - U[i]) || 1); for (let q = 0; q < 4; q++) d[j][q] = (1 - al) * d[j - 1][q] + al * d[j][q]; } const z = d[deg]; return [z[0] / z[3], z[1] / z[3], z[2] / z[3]]; };
      return { ev, u0: U[deg], u1: U[n], n };
    }
    const curveOf = r => { let e = get(r); while (e && /^(SURFACE_CURVE|SEAM_CURVE|INTERSECTION_CURVE|TRIMMED_CURVE)$/.test(e.t)) e = get(e.a[1]); if (e && e.c && !e.c.B_SPLINE_CURVE) { const k = ['SURFACE_CURVE', 'SEAM_CURVE'].find(x => e.c[x]); if (k) return curveOf(e.c[k][0]); } return e; };
    const ecache = new Map();
    function edge(r) { // EDGE_CURVE → {id, a, b, k:'L'|'C'|'E'|'S', pts, cen, ax, r}
      if (ecache.has(r.i)) return ecache.get(r.i);
      const a = get(r).a, va = pt(get(a[1]).a[1]), vb = pt(get(a[2]).a[1]), same = a[4] !== '.F.', c = curveOf(a[3]); let o = { id: r.i, a: va, b: vb, k: 'L', pts: [va, vb] };
      const closed = V.dist(va, vb) < 1e-6;
      if (c && (c.t === 'CIRCLE' || c.t === 'ELLIPSE')) {
        const A = ax(c.a[1]), r1 = c.a[2] * K, r2 = c.t === 'CIRCLE' ? r1 : c.a[3] * K, ang = p => { const d = V.sub(p, A.o); return Math.atan2(V.dot(d, A.y) / r2, V.dot(d, A.x) / r1); };
        let t0 = ang(va), t1 = ang(vb); if (closed) t1 = t0 + (same ? 2 : -2) * Math.PI; else if (same) { while (t1 <= t0 + 1e-9) t1 += 2 * Math.PI; } else while (t1 >= t0 - 1e-9) t1 -= 2 * Math.PI;
        const n = Math.max(2, Math.ceil(Math.abs(t1 - t0) / STEPA)), pts = [va]; for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; pts.push(V.add(A.o, V.add(V.mul(A.x, r1 * Math.cos(t)), V.mul(A.y, r2 * Math.sin(t))))); } pts.push(vb);
        o = { id: r.i, a: va, b: vb, k: c.t === 'CIRCLE' ? 'C' : 'E', pts, cen: A.o, ax: A.z, r: r1, r2, sw: t1 - t0, closed };
      } else if (c && c.t !== 'LINE') {
        const b = bspl(c); if (b) { const N = Math.max(8, Math.min(64, b.n * 3)), pts = []; for (let i = 0; i <= N; i++) pts.push(b.ev(b.u0 + (b.u1 - b.u0) * i / N)); if (V.dist(pts[0], va) > V.dist(pts[N], va)) pts.reverse(); if (V.dist(pts[0], va) < 0.05 && V.dist(pts[N], vb) < 0.05) { pts[0] = va; pts[N] = vb; } o = { id: r.i, a: va, b: vb, k: 'S', pts, closed }; }
        else if (c.t === 'POLYLINE') { const pts = c.a[1].map(pt); o = { id: r.i, a: va, b: vb, k: 'S', pts, closed }; }
      }
      ecache.set(r.i, o); return o;
    }
    function surface(r) {
      const e = get(r), a = e.a; if (e.c) return { k: 'X' };
      switch (e.t) {
        case 'PLANE': return Object.assign({ k: 'P' }, ax(a[1]));
        case 'CYLINDRICAL_SURFACE': return Object.assign({ k: 'Y', r: a[2] * K }, ax(a[1]));
        case 'CONICAL_SURFACE': return Object.assign({ k: 'K', r: a[2] * K, ang: a[3] * angK }, ax(a[1]));
        case 'TOROIDAL_SURFACE': return Object.assign({ k: 'T', R: a[2] * K, r: a[3] * K }, ax(a[1]));
        case 'SPHERICAL_SURFACE': return Object.assign({ k: 'B', r: a[2] * K }, ax(a[1]));
        case 'SURFACE_OF_LINEAR_EXTRUSION': return { k: 'X' };
        default: return { k: 'X' };
      }
    }
    function brep(r) {
      const e = get(r), shells = []; let faces = [];
      const sh = q => { const s = get(q); if (s.t === 'ORIENTED_CLOSED_SHELL') return sh(s.a[2]); (s.a[1] || []).forEach(f => shells.push(f)); };
      if (e.t === 'MANIFOLD_SOLID_BREP' || e.t === 'FACETED_BREP') sh(e.a[1]); else if (e.t === 'BREP_WITH_VOIDS') { sh(e.a[1]); e.a[2].forEach(sh); } else if (e.t === 'SHELL_BASED_SURFACE_MODEL') e.a[1].forEach(sh);
      const edges = new Map();
      shells.forEach(fr => {
        const f = get(fr); if (!f || !/FACE/.test(f.t)) return; const a = f.a, S = surface(a[2]), same = a[3] !== '.F.', loops = [];
        a[1].forEach(b => {
          const bd = get(b), lp = get(bd.a[1]), bo = bd.a[2] !== '.F.'; if (lp.t === 'VERTEX_LOOP') return; let es;
          if (lp.t === 'POLY_LOOP') { const p = lp.a[1].map(pt); es = p.map((q, i) => ({ e: { id: -1, k: 'L', a: q, b: p[(i + 1) % p.length], pts: [q, p[(i + 1) % p.length]] }, f: true })); }
          else es = lp.a[1].map(o => { const oe = get(o), ed = edge(oe.a[3]); return { e: ed, f: oe.a[4] !== '.F.' }; });
          if (!bo) es = es.slice().reverse().map(x => ({ e: x.e, f: !x.f })); loops.push({ outer: bd.t === 'FACE_OUTER_BOUND', es });
        });
        const F = { id: f.id, s: S, same, loops }; faces.push(F); loops.forEach(l => l.es.forEach(x => { if (x.e.id < 0) return; let q = edges.get(x.e.id); if (!q) edges.set(x.e.id, q = { e: x.e, F: [] }); q.F.push(F); }));
      });
      return { id: e.id, faces, edges: [...edges.values()] };
    }

    /* ---------- khối theo từng representation ---------- */
    const solids = [], repSol = new Map(), repKids = new Map();
    const reps = [].concat(T.ADVANCED_BREP_SHAPE_REPRESENTATION || [], T.FACETED_BREP_SHAPE_REPRESENTATION || [], T.MANIFOLD_SURFACE_SHAPE_REPRESENTATION || [], T.SHAPE_REPRESENTATION || []);
    reps.forEach(i => {
      const e = get(i); if (!e.a) return; K = ctxOf(e.a[2]); const L = [];
      (e.a[1] || []).forEach(r => { const x = get(r); if (!x) return; if (/^(MANIFOLD_SOLID_BREP|FACETED_BREP|BREP_WITH_VOIDS|SHELL_BASED_SURFACE_MODEL)$/.test(x.t)) { const s = brep(r); s.brep = x.id; s.label = x.a[0] || ''; s.rep = i; solids.push(s); L.push(s); } else if (x.t === 'MAPPED_ITEM') { const mp = get(x.a[1]), A = ax(mp.a[0]), B = ax(x.a[2]); (repKids.get(i) || repKids.set(i, []).get(i)).push({ rep: mp.a[1].i, m: M.mul(B, M.inv(A)) }); } });
      if (L.length) repSol.set(i, L); if (solids.length % 60 === 0) say('Đã đọc ' + solids.length + ' khối');
    });
    /* SHAPE_REPRESENTATION_RELATIONSHIP không có phép biến đổi: hai representation là một */
    const eqv = new Map(); const link = (a, b) => { (eqv.get(a) || eqv.set(a, []).get(a)).push(b); (eqv.get(b) || eqv.set(b, []).get(b)).push(a); };
    of('SHAPE_REPRESENTATION_RELATIONSHIP').forEach(e => { if (e.a && e.a[2] && e.a[3]) link(e.a[2].i, e.a[3].i); });
    const group = i => { const S = new Set([i]), Q = [i]; while (Q.length) (eqv.get(Q.pop()) || []).forEach(j => { if (!S.has(j)) { S.add(j); Q.push(j); } }); return S; };

    /* ---------- sản phẩm ---------- */
    const pdName = new Map(), pdRep = new Map();
    const prodOf = pd => { const f = get(get(pd).a[2]), p = get(f.a[2]); return p; };
    of('PRODUCT_DEFINITION').concat(of('PRODUCT_DEFINITION_WITH_ASSOCIATED_DOCUMENTS')).forEach(e => { try { const p = prodOf(e.id); pdName.set(e.id, (p.a[1] || p.a[0] || '').trim()); } catch (x) { pdName.set(e.id, '?'); } });
    of('SHAPE_DEFINITION_REPRESENTATION').forEach(e => { const pds = get(e.a[0]); if (!pds || !pds.a) return; const d = pds.a[2]; if (d && E.get(d.i) && /^PRODUCT_DEFINITION/.test(E.get(d.i).t)) pdRep.set(d.i, e.a[1].i); });
    /* vật liệu, tỉ trọng: PROPERTY_DEFINITION → PROPERTY_DEFINITION_REPRESENTATION → REPRESENTATION */
    const mat = new Map(), rho = new Map(); const pdOf = r => { let e = get(r); if (e && e.t === 'PRODUCT_DEFINITION_SHAPE') e = get(e.a[2]); return e && /^PRODUCT_DEFINITION/.test(e.t) ? e.id : null; };
    of('PROPERTY_DEFINITION_REPRESENTATION').forEach(e => {
      const pr = get(e.a[0]), rp = get(e.a[1]); if (!pr || pr.t !== 'PROPERTY_DEFINITION' || !rp || !rp.a) return; const pd = pr.a[2] ? pdOf(pr.a[2]) : null; if (!pd) return; const nm = (pr.a[0] + ' ' + (pr.a[1] || '')).toLowerCase();
      (rp.a[1] || []).forEach(r => { const x = get(r); if (!x) return; if (/material/.test(nm) && /DESCRIPTIVE_REPRESENTATION_ITEM/.test(x.t || '') && !/density/.test(nm)) mat.set(pd, x.a[1] || x.a[0]); if (/density/.test(nm + ' ' + String((x.a || [])[0] || '').toLowerCase())) { const a = x.a || (x.c && x.c.MEASURE_WITH_UNIT); const v = a && a.find(q => q && q.v != null); if (v) { let d = +v.v; if (d < 30) d *= 1000; rho.set(pd, d); } } });
    });
    of('MATERIAL_DESIGNATION').forEach(e => { (Array.isArray(e.a[1]) ? e.a[1] : [e.a[1]]).forEach(r => { const pd = r && pdOf(r); if (pd && !mat.has(pd)) mat.set(pd, e.a[0]); }); });
    /* màu của khối */
    const col = new Map(); of('STYLED_ITEM').concat(of('OVER_RIDING_STYLED_ITEM')).forEach(e => { const tg = e.a[2] && e.a[2].i; let c = null; const dig = (r, n) => { if (c || n > 7) return; if (Array.isArray(r)) return r.forEach(q => dig(q, n)); if (!(r instanceof Ref)) return; const x = get(r); if (!x) return; if (x.t === 'COLOUR_RGB') { c = [x.a[1], x.a[2], x.a[3]]; return; } if (x.a) x.a.forEach(q => dig(q, n + 1)); }; dig(e.a[1], 0); if (c && tg) col.set(tg, c); });

    /* ---------- cây lắp ráp ---------- */
    const kids = new Map(), isKid = new Set(), cdsr = new Map();
    of('CONTEXT_DEPENDENT_SHAPE_REPRESENTATION').forEach(e => { const pds = get(e.a[1]); if (pds && pds.a[2]) cdsr.set(pds.a[2].i, e.a[0]); });
    const nauos = of('NEXT_ASSEMBLY_USAGE_OCCURRENCE');
    nauos.forEach(e => {
      const pa = e.a[3].i, ch = e.a[4].i; isKid.add(ch); let m = M.id(); const rr = cdsr.get(e.id);
      if (rr) {
        const x = get(rr), c = x.c || {}, rel = c.REPRESENTATION_RELATIONSHIP || x.a, tr = c.REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION; if (tr) {
          const it = get(tr[0]), r1 = rel[2].i, r2 = rel[3].i; if (it && it.t === 'ITEM_DEFINED_TRANSFORMATION') {
            const k1 = ctxOf((get(r1).a || [])[2]), k2 = ctxOf((get(r2).a || [])[2]); K = k1; let A = ax(it.a[2]); K = k2; let B = ax(it.a[3]);
            const chRep = pdRep.get(ch), g = chRep != null ? group(chRep) : new Set(); m = M.mul(B, M.inv(A)); if (!g.has(r1) && g.has(r2)) m = M.inv(m);
          }
        }
      }
      (kids.get(pa) || kids.set(pa, []).get(pa)).push({ pd: ch, m, ref: e.a[5] || '', nm: e.a[1] || '' });
    });
    solids.forEach(s => { s.color = col.get(s.brep) || null; });
    const solOfRep = (rep, m, out, seen) => { if (seen.has(rep)) return; seen.add(rep); group(rep).forEach(j => { seen.add(j); (repSol.get(j) || []).forEach(s => out.push({ s, m })); (repKids.get(j) || []).forEach(k => solOfRep(k.rep, M.mul(m, k.m), out, new Set(seen))); }); };
    /* mối hàn ghi sẵn trong STEP: sản phẩm tên "WELD W1…", hình là đường nét, kèm PROPERTY_DEFINITION 'weld data'. Không phải chi tiết nên tách khỏi cây trước khi bóc */
    const WN = /^WELD[\s_-]+W?(\d+\w*)\b/i, wInfo = new Map(), welds = [];
    of('PROPERTY_DEFINITION_REPRESENTATION').forEach(e => { const pr = get(e.a[0]), rp = get(e.a[1]); if (!pr || pr.t !== 'PROPERTY_DEFINITION' || !/^weld data$/i.test(pr.a[0] || '') || !rp || !rp.a || !pr.a[2]) return; const pd = pdOf(pr.a[2]), o = {}; (rp.a[1] || []).forEach(r => { const x = get(r); if (x && x.t === 'DESCRIPTIVE_REPRESENTATION_ITEM') o[String(x.a[0]).toUpperCase()] = String(x.a[1] == null ? '' : x.a[1]); }); if (pd) wInfo.set(pd, o); });
    const wLines = pd => { const rep = pdRep.get(pd), O = []; if (rep == null) return O; group(rep).forEach(i => { const e = get(i); if (!e || !e.a) return; K = ctxOf(e.a[2]); const dig = r => { const x = get(r); if (!x || !x.a) return; if (x.t === 'POLYLINE') O.push(x.a[1].map(pt)); else if (/^GEOMETRIC_(CURVE_)?SET$/.test(x.t)) x.a[1].forEach(dig); }; (e.a[1] || []).forEach(dig); }); return O; };
    const weldCut = (n, m, top) => { const w = M.mul(m, n.m); n.kids = n.kids.filter(k => { const h = WN.exec(k.name); if (!h || k.kids.length) return true; const d = wInfo.get(k.pd) || {}, t = M.mul(w, k.m); k.solids.forEach(x => { x.s.weld = true; }); welds.push({ w: h[1], id: 'W' + h[1], items: d.ITEM || '', type: d.TYPE || '', size: d.SIZE || '', qty: +d.QTY || 0, sheet: +d.SHEET || 0, src: d.SOURCE || '', solid: k.solids.length > 0, top: top || n.name, lines: wLines(k.pd).map(L => L.map(p => M.pt(t, p))) }); return false; }); n.kids.forEach(k => weldCut(k, w, top || k.name)); };
    const used = new Set();
    const node = (pd, m, depth, trail) => { const rep = pdRep.get(pd), sl = []; if (rep != null) solOfRep(rep, M.id(), sl, new Set()); sl.forEach(x => { used.add(x.s); if (!x.s.name) { x.s.name = pdName.get(pd) || x.s.label; x.s.material = mat.get(pd) || ''; x.s.density = rho.get(pd) || 0; x.s.pd = pd; } }); return { name: pdName.get(pd) || '', pd, m, solids: sl, kids: depth > 30 || trail.indexOf(pd) >= 0 ? [] : (kids.get(pd) || []).map(k => node(k.pd, k.m, depth + 1, trail.concat(pd))) }; };
    let roots = [...pdName.keys()].filter(i => !isKid.has(i)).map(i => node(i, M.id(), 0, [])).filter(function f(n) { return n.solids.length || n.kids.some(f); });
    roots.forEach(n => weldCut(n, M.id(), ''));
    const rest = solids.filter(s => !used.has(s)); if (rest.length) { rest.forEach((s, i) => { s.name = s.label || 'Khối ' + (i + 1); s.material = ''; s.density = 0; }); roots.push({ name: roots.length ? 'Khối rời' : (fn ? STEP.dec(fn[1]) : 'STEP'), m: M.id(), solids: rest.map(s => ({ s, m: M.id() })), kids: [] }); }
    return { name: fn ? STEP.dec(fn[1]) : '', schema: sc ? sc[1] : '', origin: (/FILE_NAME\([^;]*?'([^']*ShapeKit[^']*)'/.exec(head) || [])[1] || '', solids: solids.filter(s => !s.weld), welds, roots, nOcc: nauos.length };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = STEP; else G.STEPR = STEP;
})(typeof self !== 'undefined' ? self : globalThis);
