/* Thống kê từ mô hình 3D: khối lượng, diện tích sơn theo từng Item, gom theo hệ sơn, so khối lượng với BOM trên AFC,
   lượng sơn lý thuyết và vài số bóc thêm. Chỉ tính, không đụng tới giao diện (trang.js) và không ghi đi đâu. */
(function (G) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports, rq = (f, g) => NODE ? require(f) : G[g], LU = rq('./loi-luong.js', 'LUONG'), SON = rq('./loi-son.js', 'SON'), BOC = rq('../boc-3d/loi-boc.js', 'BOC');
  const TK = {}, PI = Math.PI, sum = (L, f) => L.reduce((t, x) => t + (f(x) || 0), 0); TK.NONE = { inox: 'Inox, không sơn', hdg: 'Mạ kẽm', 'phụ kiện': 'Bu lông, kẹp', 'phi kim': 'Kính, cao su', 'minh họa': 'Minh họa', khong: 'Không sơn' };
  TK.key = it => it.dwg + '|' + it.no; TK.isPerf = it => /duc lo|perforat/.test(SON._.low(it.names.join(' ') + ' ' + (it.row ? it.row.desc : ''))); const kgm3 = s => s.rho || 7850;

  /* ---------- khối lượng theo BOM: thép hình lấy kg/m ở bảng của Steel Plate Cutting, tấm lấy dài x rộng x dày ---------- */
  let PR = null;
  TK.prf = function (html) { if (PR) return PR; const re = /<script[^>]*>([\s\S]*?)<\/script>/g; let m, code = ''; while ((m = re.exec(html))) if (/const PRF = \{\}/.test(m[1])) { code = m[1]; break; } if (!code) return null; const M = { exports: {} }; try { new Function('module', 'require', code)(M, () => ({})); PR = M.exports; } catch (e) { PR = null; } return PR && PR.parseSection ? PR : (PR = null); };
  TK.bomKg = function (it) { // kg một cái theo dòng BOM; null = BOM không đủ số
    const r = it.row, q = kgm3(it.s); if (!r || !/plate|section|pipe/.test(it.o.kind)) return null;
    if (r.plate) { if (!r.thk) return null; if (r.dia) return { kg: PI * r.dia * r.dia / 4 * r.thk * q * 1e-9, how: 'Tấm tròn Ø' + r.dia + ' x ' + r.thk }; return r.a && r.b ? { kg: r.a * r.b * r.thk * q * 1e-9, how: 'Tấm ' + r.a + ' x ' + r.b + ' x ' + r.thk + ', chưa trừ vát, lỗ', box: true } : null; }
    const p = r.len && PR ? PR.parseSection(r.desc) : null; if (!p) return null; const km = p.kgmFixed || (p.area ? p.area * q * 1e-6 : 0); return km ? { kg: km * r.len / 1000, km, how: (p.kgmFixed ? 'Bảng tra ' : 'Tính theo tiết diện ') + (Math.round(km * 100) / 100) + ' kg/m x ' + r.len + ' mm' } : null;
  };

  /** Bước chậm, làm một lần cho mỗi mô hình: mặt trong, mặt ngoài. Chỉ cần khi spec tách hai hệ */
  TK.sides = async function (MD, say) { if (MD.sided) return; const st = p => /plate|section|pipe/.test(p.o.kind) || p.o.kind === 'other'; await LU.sides(MD, say, st); MD.sided = true; };
  /** rows: dòng hệ sơn; pick: {khoá Item: {o, i}} người dùng chọn (id dòng, 'khong'); perf: % hở của tôn đục lỗ. */
  TK.items = function (MD, items, J, rows, afc, pick, perf) {
    LU.parts(MD, J); const by = new Map(rows.map(r => [String(r.id), r])), op = Math.max(0, Math.min(80, +perf || 0)) / 100;
    return items.filter(it => it.qty && !it.o.demo).map(it => {
      const D = MD.dwgs[it.d], P = it.parts, k = 1 - (TK.isPerf(it) ? op : 0), kg1 = it.s.vx * kgm3(it.s) * 1e-9 * k, R = { key: TK.key(it), it, dwg: it.dwg, no: it.no, qty: it.qty, kg1, kg: kg1 * it.qty, desc: it.row ? it.row.desc : /plate|section|pipe/.test(it.o.kind) ? BOC.desc(it.o) : it.names[0], size: BOC.sizeTxt(it.o), mat: it.row && it.row.mat || it.s.material || '', perf: TK.isPerf(it), g: sum(P, p => p.L.g) / 1e6 * k, bore: sum(P, p => p.L.bore) / 1e6, weld: sum(P, p => p.L.weld) / 1e6 * k, bolt: sum(P, p => p.L.bolt) / 1e6 };
      R.net = Math.max(0, R.g - R.bore - R.weld); const in0 = sum(P, p => p.L.net * (p.sideIn || 0)) / 1e6 * k, a = SON.pick(it, D, rows, afc && afc[D.no]), u = pick && pick[R.key]; R.auto = a; R.st = a.st; R.why = a.why; let o = a.out || null, i = a.in || null, no = a.none || '';
      if (u) { const f = v => v === 'khong' ? null : by.get(String(v)) || null; R.st = 'ban'; R.why = 'Bạn chọn'; no = u.o === 'khong' && (u.i == null || u.i === 'khong') ? 'khong' : ''; o = f(u.o); i = u.i == null ? o : f(u.i); if (!no && !o && !i) R.st = 'hoi'; }
      R.none = no; R.out = o; R.inn = i; R.two = !!(o || i) && o !== i; R.nIn = no ? 0 : R.two ? Math.min(in0, R.net) : 0; R.nOut = no ? 0 : R.net - R.nIn; if (R.two && !u) { R.st = 'suy'; R.why = 'Trong, ngoài tính từ hình 3D: ' + Math.round(100 * (R.net ? R.nIn / R.net : 0)) + '% diện tích nằm trong'; } R.bom = TK.bomKg(it); return R;
    });
  };
  /* ---------- hao hụt sơn theo hình dạng chi tiết: Plate 30, thép hình 50, ống 70 (số của xưởng, sửa được ở bước E) ---------- */
  TK.HAO = { tam: 30, hinh: 50, ong: 70 }; TK.NH = { tam: 'Plate', hinh: 'Thép hình', ong: 'Ống' };
  /** Hình dạng: [tên, nhóm hao hụt mặc định]. chac = nhóm nói rõ; còn lại là tool tự xếp, người dùng đổi được */
  TK.DANG = { tam: ['Tấm, tôn', 'tam', 1], hinh: ['Thép H, I, U, L, T', 'hinh', 1], ong: ['Ống tròn', 'ong', 1], hop: ['Thép hộp (RHS, SHS)', 'hinh'], det: ['Thép dẹt', 'tam'], dac: ['Thép tròn đặc', 'hinh'], grating: ['Grating có sơn', 'hinh'], phu: ['Bu lông, kẹp có sơn', 'hinh'], khac: ['Chưa rõ hình dạng', 'hinh'] };
  TK.dang = function (it) { const o = it.o, k = o.kind, q = o.sec ? o.sec.k : '', t = it.row ? SON._.low(it.row.desc) : ''; if (/^(rhs|shs|hss)\b/.test(t) || q === 'RHS') return 'hop'; if (k === 'pipe' || q === 'PIPE' || /\bsch\b|\bdn ?\d/.test(t) && !/\bthk\b|plate|sheet/.test(t)) return 'ong'; if (k === 'plate') return 'tam'; if (k === 'section') return q === 'FB' ? 'det' : q === 'ROUND' ? 'dac' : 'hinh'; return k === 'grating' ? 'grating' : /^(bolt|clip)$/.test(k) ? 'phu' : 'khac'; };
  /** Xếp nhóm hao hụt cho từng Item. nhD: {hình dạng: nhóm}, nhI: {khoá Item: nhóm} người dùng đổi */
  TK.xep = (L, nhD, nhI) => { L.forEach(x => { x.dang = TK.dang(x.it); x.nh0 = nhD && TK.NH[nhD[x.dang]] ? nhD[x.dang] : TK.DANG[x.dang][1]; x.nh = nhI && TK.NH[nhI[x.key]] ? nhI[x.key] : x.nh0; }); return L; };
  /** Gom theo dòng hệ sơn và theo nhóm không sơn */
  TK.groups = function (L, rows) {
    const S = rows.filter(r => r.kind === 'son').map(r => ({ r, m2: 0, kg: 0, n: 0, it: 0, nh: {} })), by = new Map(S.map(s => [s.r, s])), N = {}, ask = { m2: 0, kg: 0, n: 0, it: 0 }, add = (g, x, m, kg) => { if (g.nh) g.nh[x.nh] = (g.nh[x.nh] || 0) + m; g.m2 += m; g.kg += kg; g.n += x.qty; g.it++; }, afc = new Map();
    L.forEach(x => { if (x.none) { const g = N[x.none] = N[x.none] || { k: x.none, m2: 0, kg: 0, n: 0, it: 0 }; add(g, x, x.g, x.kg); return; } if (!x.out && !x.inn) { add(ask, x, x.net, x.kg); return; } const f = r => by.get(r) || afc.get(r) || (afc.set(r, { r, m2: 0, kg: 0, n: 0, it: 0, nh: {} }), afc.get(r)), w = x.net ? x.nOut / x.net : 1; if (x.nOut || !x.nIn) { if (x.out) add(f(x.out), x, x.nOut, x.kg * w); else add(N.khong = N.khong || { k: 'khong', m2: 0, kg: 0, n: 0, it: 0 }, x, x.nOut, x.kg * w); } if (x.nIn) { if (x.inn) add(f(x.inn), x, x.nIn, x.kg * (1 - w)); else add(N.khong = N.khong || { k: 'khong', m2: 0, kg: 0, n: 0, it: 0 }, x, x.nIn, x.kg * (1 - w)); } });
    return { S: S.concat([...afc.values()]).filter(s => s.it), all: S, N: Object.values(N), ask };
  };
  /** Lít cần cho một lớp sơn: A m², dft µm, vs % chất rắn, L % hao hụt. Thiếu µm hoặc % chất rắn thì null, không đoán */
  TK.lit = (A, dft, vs, L) => dft > 0 && vs > 0 && L >= 0 && L < 100 ? 10 * A * dft / (vs * (100 - L)) : null;
  /** Sơn cần mua. D: từng dòng hệ x lớp x nhóm hao hụt; P: gộp theo tên sơn và màu lớp cuối. hao: {tam, hinh, ong} % */
  TK.paint = function (GR, units, vs, hao) {
    const D = [], M = new Map(), T = s => s.reduce((t, x) => t == null || x == null ? null : t + x, 0); GR.S.forEach(s => s.r.coats.forEach((c, i) => { const last = i === s.r.coats.length - 1, col = last ? (s.r.ral ? 'RAL ' + s.r.ral : s.r.color) || '' : '', p = c.p || '(chưa ghi tên sơn)', pk = SON.pk(p); Object.keys(TK.NH).forEach(nh => { const A = (s.nh[nh] || 0) * units; if (!(A > 1e-9)) return; const q = { r: s.r, c, p, pk, col, nh, A, d: +c.d || 0, vs: +vs[pk] || 0, L: +hao[nh] }; q.lt = TK.lit(A, q.d, q.vs, 0); q.q = TK.lit(A, q.d, q.vs, q.L); D.push(q); }); }));
    D.forEach(d => { const k = d.p + '|' + d.col; if (!M.has(k)) M.set(k, { p: d.p, col: d.col, pk: d.pk, vs: d.vs, D: [] }); M.get(k).D.push(d); });
    const P = [...M.values()].map(q => { q.m2 = sum(q.D, d => d.A); q.thieu = [q.D.some(d => !d.d) ? 'chiều dày µm' : '', q.vs ? '' : '% chất rắn'].filter(Boolean).join(' và '); q.lt = T(q.D.map(d => d.lt)); q.need = T(q.D.map(d => d.q)); q.nh = {}; Object.keys(TK.NH).forEach(n => { const Z = q.D.filter(d => d.nh === n); q.nh[n] = Z.length ? T(Z.map(d => d.q)) : 0; }); return q; }).sort((a, b) => a.p < b.p ? -1 : a.p > b.p ? 1 : a.col < b.col ? -1 : 1); return { D, P };
  };

  /* ---------- bóc thêm ---------- */
  const per = P => { let t = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], c = Math.hypot(q.x - p.x, q.y - p.y); if (!p.b) { t += c; return; } const a = 4 * Math.atan(Math.abs(p.b)), r = c / 2 / Math.sin(a / 2); t += Math.abs(r * a); }); return t; };
  const hole = h => h.slot ? 2 * (h.slot.l - h.slot.w) + PI * h.slot.w : PI * h.d;
  /** Một tấm: chiều dài cắt viền, ô khoét, lỗ (mm) và số lần đục */
  TK.cut = o => { const g = o.geom; if (!g) return null; const out = g.type === 'CIRCLE' ? PI * g.OD : g.type === 'RING' ? PI * (g.OD + g.ID) : g.poly ? per(g.poly) : 2 * (g.L + g.W), cu = sum(g.cutouts, c => c.pts ? per(c.pts) : 2 * (c.w + c.h)), ho = sum(g.holes, hole); return { out, cu, ho, n: 1 + (g.type === 'RING' ? 1 : 0) + g.cutouts.length, nh: g.holes.length }; };
  TK.extra = function (MD, L, J) {
    const C = new Map(), H = new Map(), W = new Map(), B = [];
    L.forEach(x => { const o = x.it.o; if (/grating|bolt|clip|soft/.test(o.kind)) return; if (o.kind === 'plate' && !x.perf) { const c = TK.cut(o); if (c) { const mat = String(x.mat).replace(/^Gr\.?\s*/i, ''), k = o.thk + '|' + mat; let q = C.get(k); if (!q) C.set(k, q = { thk: o.thk, mat, n: 0, kg: 0, m: 0, mh: 0, p: 0, h: 0 }); q.n += x.qty; q.kg += x.kg; q.m += (c.out + c.cu) * x.qty / 1000; q.mh += c.ho * x.qty / 1000; q.p += c.n * x.qty; q.h += c.nh * x.qty; } }
      const hs = o.geom ? o.geom.holes.map(h => ({ d: h.slot ? h.slot.w : h.d, t: h.slot ? Math.round(h.slot.w * 10) / 10 + ' x ' + Math.round(h.slot.l * 10) / 10 + ' (oval)' : 'Ø' + Math.round(h.d * 10) / 10, n: 1 })) : (o.holes || []).map(h => ({ d: h.d, t: 'Ø' + Math.round(h.d * 10) / 10, n: h.n })), kd = o.kind === 'plate' ? 'pl' : 'se'; if (!x.perf) hs.forEach(h => { let q = H.get(h.t); if (!q) H.set(h.t, q = { t: h.t, d: h.d, pl: 0, se: 0 }); q[kd] += h.n * x.qty; }); });
    J.forEach(j => { if (!j.on || j.clash) return; const k = MD.dwgs[j.d].no + '|' + j.type; let q = W.get(k); if (!q) W.set(k, q = { dwg: MD.dwgs[j.d].no, type: j.type, n: 0, m: 0 }); q.n++; q.m += j.L / 1000; });
    const box = P => { const lo = [1e12, 1e12, 1e12], hi = [-1e12, -1e12, -1e12]; P.forEach(p => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.lo[i]); hi[i] = Math.max(hi[i], p.hi[i]); } }); return [0, 1, 2].map(i => Math.round(hi[i] - lo[i])); }, real = MD.parts.filter(p => !p.o.demo);
    MD.dwgs.forEach(D => { const P = D.parts.filter(p => !p.o.demo); if (P.length) B.push({ t: D.no, kg: sum(L.filter(x => x.dwg === D.no), x => x.kg), b: box(P) }); }); if (B.length > 1 && real.length) B.push({ t: 'Cả mô hình', kg: sum(L, x => x.kg), b: box(real), all: true });
    return { cut: [...C.values()].sort((a, b) => a.mat < b.mat ? -1 : a.mat > b.mat ? 1 : a.thk - b.thk), hole: [...H.values()].sort((a, b) => a.d - b.d), weld: [...W.values()], box: B };
  };
  /** So khối lượng theo từng dòng BOM: một dòng BOM có thể gồm nhiều mảnh trong 3D */
  TK.cmp = function (L) {
    const M = new Map(), miss = []; L.forEach(x => { if (!x.bom) { if (/plate|section|pipe/.test(x.it.o.kind)) miss.push(x); return; } const r = x.it.row, k = x.dwg + '|' + r.item + '|' + r.sheet; let q = M.get(k); if (!q) M.set(k, q = { dwg: x.dwg, no: x.no, desc: x.desc, mat: x.mat, q: 0, q3: 0, kg1: x.bom.kg, how: x.bom.how, kg3: 0, box: x.bom.box, L: [], qn: r.qty }); q.q3 += x.qty; q.kg3 += x.kg; q.L.push(x); });
    const R = [...M.values()].map(q => { q.split = !!q.qn && q.q3 > q.qn && q.L.length > 1; q.q = q.qn || q.q3; q.kgb = q.kg1 * q.q; q.d = q.kg3 - q.kgb; q.pc = q.kgb ? q.d / q.kgb : 0; const x = q.L[0], o = x.it.o, big = Math.abs(q.pc) > 0.03; q.note = [q.qn && q.q3 !== q.qn && !q.split ? 'SL trong 3D là ' + q.q3 : '', q.split ? '3D chia ' + q.q3 + ' mảnh' : '', !big ? '' : x.perf ? 'Tôn đục lỗ, 3D có thể không vẽ lỗ' : q.pc > 0 ? 'Kích thước 3D lớn hơn BOM, cần xem' : q.box ? 'BOM tính cả hình chữ nhật, 3D đã trừ vát, khoét' : o.sec && /RHS/.test(o.sec.k) ? '3D có góc bo, khoét' : 'Đầu cắt vát hoặc khoét'].filter(Boolean).join('. '); return q; }); return { R, miss };
  };
  if (NODE) module.exports = TK; else G.TK = TK;
})(typeof self !== 'undefined' ? self : globalThis);
