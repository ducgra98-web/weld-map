/* Gom chi tiết thành mục (item), đối chiếu với MTO trên bản vẽ AFC nếu có, và gom chỗ tiếp giáp thành số mối hàn W. */
(function (G) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports, STEP = NODE ? require('./loi-step.js') : G.STEPR, BOC = NODE ? require('./loi-boc.js') : G.BOC, HAN = NODE ? require('./loi-han.js') : G.HAN;
  const V = STEP.V, M = STEP.M, MUC = {}, r1 = v => Math.round(v * 10) / 10, F = BOC.fold, n0 = BOC.n0;
  const dirM = (m, v) => V.sub(M.pt(m, v), M.pt(m, [0, 0, 0]));

  /* ---------- chữ ký để biết hai chi tiết có giống nhau không ---------- */
  function sig(o) {
    if (o.kind === 'plate' && o.geom) {
      const g = o.geom, R = v => Math.round(v), H = g.holes.map(h => ({ x: h.x, y: h.y, d: h.slot ? 's' + R(h.slot.w) + '/' + R(h.slot.l) : 'd' + r1(h.d) })).concat(g.cutouts.map(c => ({ x: c.x + c.w / 2, y: c.y + c.h / 2, d: 'c' + R(c.w * c.h / 10) }))), L = g.L, W = g.W, V4 = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => H.map(h => R(a > 0 ? h.x : L - h.x) + ',' + R(b > 0 ? h.y : W - h.y) + h.d).sort().join(';'));
      if (Math.abs(L - W) < 0.6) [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b]) => V4.push(H.map(h => R(a > 0 ? h.y : W - h.y) + ',' + R(b > 0 ? h.x : L - h.x) + h.d).sort().join(';')));
      return ['P', o.thk, r1(L), r1(W), g.type, Math.round(o.area / 50), o.shape === 'BENT' ? o.bends.map(b => b.ang).sort().join() : '', V4.sort()[0]].join('|');
    }
    if (o.des) return ['S', o.des, Math.round(o.len * 2) / 2, (o.end || []).slice().sort().join(), (o.holes || []).map(h => h.d + 'x' + h.n).sort().join(), Math.round(o.wt * 20)].join('|');
    return [o.kind, F(o.name), (o.size || []).map(Math.round).join('x')].join('|');
  }
  const ORD = { section: 0, pipe: 1, plate: 2, other: 3, grating: 4, clip: 5, bolt: 6, soft: 7 };
  /* ---------- chìa khoá so với dòng MTO ---------- */
  function secKey(s) { // "RHS 80X50X4" -> "RHS:80x50x4"; "HW200" -> "H:200"
    const U = F(s).toUpperCase().replace(/×|\*/g, 'X').replace(/\bV(?=\d+X\d+X\d)/, 'L').replace(/\b(RHS|SHS)\./, '$1').replace(/\s+/g, ' '); let m;
    if ((m = U.match(/\b(HW|HM|HN|H)\s*-?\s*(\d{3})(?:\s*X\s*(\d{2,3}))?/))) return 'H:' + m[2] + 'x' + (m[3] || m[2]);
    if ((m = U.match(/\bI\s*-?\s*BEAM[\s-]*(\d{2})\s*([AB]?)/)) || (m = U.match(/\bI\s*(\d{2})\s*([AB]?)\b/))) return 'I:' + m[1] + (m[2] || '');
    if ((m = U.match(/\b(?:CH|CHANNEL|C)\s*-?\s*(\d{1,2}(?:\.\d)?)\s*([AB])\b/)) || (m = U.match(/\bCH\s*-?\s*(\d{1,2}(?:\.\d)?)()\b/))) return 'CH:' + m[1] + (m[2] || '');
    if ((m = U.match(/\b(RHS|SHS|BOX|L|FB|C|EA|UA|ANGLE)\s*-?\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)(?:\s*X\s*(\d+(?:\.\d+)?))?/))) { const k = /SHS|BOX/.test(m[1]) ? 'RHS' : /EA|UA|ANGLE/.test(m[1]) ? 'L' : m[1], a = [+m[2], +m[3]].sort((x, y) => y - x); if (m[4]) return k + ':' + a.join('x') + 'x' + +m[4]; return k + ':' + a.join('x'); }
    if ((m = U.match(/\b(\d{2,3})\s*(?:DIA|NB|DN)\b/)) && /PIPE|SCH|TRUNNION/.test(U)) return 'PIPE:' + m[1]; if ((m = U.match(/(?:DN|NB)\s*(\d+)/)) && /PIPE|SCH|TRUNNION/.test(U)) return 'PIPE:' + m[1]; if ((m = U.match(/(\d+(?:\s*\d\/\d)?)\s*"/)) && /PIPE|SCH|NB/.test(U)) { const dn = { '1/2': 15, 1: 25, 2: 50, 3: 80, 4: 100, 6: 150, 8: 200, 10: 250, 12: 300 }[m[1]]; if (dn) return 'PIPE:' + dn; }
    if ((m = U.match(/(?:PIPE|DIA|Ø|OD)\s*(\d+(?:\.\d+)?)/)) && /PIPE/.test(U)) { const d = +m[1]; for (const k in BOC.PIPE) if (Math.abs(BOC.PIPE[k][0] - d) < 0.7) return 'PIPE:' + k; } return '';
  }
  MUC.secKey = secKey;
  const sizeOf = o => { const g = o.geom; if (!g) return null; return g.OD ? [g.OD, g.OD] : [Math.max(g.L, g.W), Math.min(g.L, g.W)]; };
  const rowSize = r => r.dia != null ? [r.dia, r.dia] : r.a != null && r.b != null ? [Math.max(r.a, r.b), Math.min(r.a, r.b)] : null;

  /** Số mục như vòng tròn trên AFC, bỏ phần tờ: S5-18 -> 18 */
  MUC.mark = no => String(no).replace(/^S\d+-/, '');
  /** Thứ tự mục: theo tờ rồi theo số trên AFC; mục AFC không có (X-1, X-2) xếp cuối */
  MUC.rank = it => (/^X-/.test(it.no) ? 1e7 : it.row ? (it.row.sheet || 0) * 1e4 : 0) + (parseInt(MUC.mark(it.no).replace(/^X-/, '')) || 0);
  /** rows: dòng MTO đọc từ PDF AFC (không bắt buộc). Trả items, report. */
  MUC.build = function (MD, rows) {
    const items = [], report = [], noOf = D => D.no || 'STP-DWG-' + String(D.i + 1).padStart(3, '0');
    MD.dwgs.forEach(D => {
      D.no = noOf(D); const cls = new Map(); D.parts.forEach(p => { const k = sig(p.o) + '|' + (p.s.material || ''); let c = cls.get(k); if (!c) cls.set(k, c = { o: p.o, s: p.s, parts: [], ord: p.k, names: new Set() }); c.parts.push(p); c.names.add(p.o.name); });
      const C = [...cls.values()], R = (rows || []).filter(r => String(r.dwg || r.drawingNo || '').toUpperCase() === D.no); D.hasAfc = R.length > 0; const list = [];
      const add = (c, parts, no, row, note) => { const it = { no: String(no), d: D.i, dwg: D.no, o: c.o, s: c.s, parts, qty: parts.length, row: row || null, note: note || [], names: [...c.names] }; parts.forEach(p => { p.it = it; }); list.push(it); return it; };
      if (R.length) {
        const sheets = new Set(R.map(r => r.sheet)), marks = R.map(r => String(r.item).replace(/^.*-/, '')), dup = new Set(marks).size < marks.length, sm = R.length === new Set(R.map(r => r.sheet + '|' + String(r.item).replace(/^.*-/, ''))).size;
        const cnt = {}; marks.forEach(m => { cnt[m] = (cnt[m] || 0) + 1; }); const num = r => { const m = String(r.item).replace(/^.*-/, ''); return cnt[m] > 1 && sm ? 'S' + r.sheet + '-' + m : m; }; // số trên AFC; số dùng lại ở nhiều tờ thì thêm tờ như tool Cutting: S5-18
        const W = R.map((r, i) => ({ r, i, no: num(r), key: r.plate ? '' : secKey(r.desc), thk: r.thk, sz: rowSize(r), len: r.len, need: r.qty || 0, got: 0 })); W.forEach(w => { if (!w.need && w.r.qty == null) { w.need = 1e6; w.noq = true; } });
        C.forEach(c => { c.free = c.parts.slice().sort((a, b) => a.k - b.k); c.key = c.o.des ? secKey(c.o.des) : ''; c.sz = sizeOf(c.o); });
        const fam = k => k.split(/[:x]/).slice(0, 2).join(':'), dia = t => { const u = F(t).toUpperCase(), m = u.match(/\bM(\d+)\b/) || u.match(/(\d+(?:\/\d+)?)\s*(?:"|INCH)/); return m ? m[1] : ''; };
        const score = (w, c, lv) => { // null = không khớp; nhỏ = sát
          const u = F(w.r.desc).toUpperCase(), nm = F(c.o.name).toUpperCase(), k = c.o.kind; let q;
          if (k === 'grating') return /GRATING/.test(u) && !/CLIP|BOLT/.test(u) && ((q = nm.match(/GRATING\s*(\d+)/)) || c.o.item ? (q ? q[1] : c.o.item) === String(w.r.item).replace(/^.*-/, '') : lv > 0) ? 0 : null;
          if (k === 'clip') return /CLIP/.test(u) ? 0 : null; if (k === 'soft') return /GASKET|SEAL|RUBBER/.test(u) && /GIOANG|GASKET|RUBBER/.test(nm) || /GLASS/.test(u) && /KINH|GLASS/.test(nm) ? 1 : null;
          if (k === 'bolt') return /BOLT|NUT|SCREW|STUD/.test(u) && !(/STUD/.test(u) !== /STUD/.test(nm) && /STUD/.test(u + nm)) && dia(u) && dia(u) === dia(nm) ? 1 : lv > 1 && /BOLT|SCREW/.test(u) && !dia(u) && w.need === c.parts.length ? 2 : null; if (k === 'other') return lv > 1 && /ROD|HANDLE|BAR/.test(u) && /TAY NAM|ROD|HANDLE|THEP TRON/.test(nm) ? 1 : null;
          if (lv > 1 && c.key && w.key && w.key !== c.key && w.len != null && c.o.len != null && fam(w.key) === fam(c.key) && Math.abs(w.len - c.o.len) < 1.2) return 60;
          if (c.sz && c.o.thk != null) { if (w.thk == null || Math.abs(w.thk - c.o.thk) > 0.3) return null; if (!w.sz) return lv > 1 ? 50 : null; const a = Math.abs(w.sz[0] - c.sz[0]), b = Math.abs(w.sz[1] - c.sz[1]); return lv === 0 ? (a <= 1.5 && b <= 1.5 ? a + b : null) : (a + b <= Math.max(12, (lv > 1 ? 0.22 : 0.05) * (w.sz[0] + w.sz[1])) ? a + b : null); }
          if (c.key && c.o.len != null) { if (!w.key || (w.key !== c.key && !(w.key.startsWith(c.key + 'x') || c.key.startsWith(w.key + 'x') || w.key.replace(/[AB]$/, '') === c.key.replace(/[AB]$/, '')))) return null; if (w.len == null) return lv > 1 ? 50 : null; const d = Math.abs(w.len - c.o.len); return lv === 0 ? (d <= 1.2 ? d : null) : (d <= (lv > 1 ? 80 : 26) && d <= Math.max(6, 0.2 * w.len) ? d : null); } return null;
        };
        const sub = (w, c) => { const m = c.parts.map(p => /sheet\s*(\d+)/i.exec(p.sub || '')).filter(Boolean)[0]; return m ? (+m[1] === w.r.sheet ? 0 : 1) : 0; }; const byName = (w, c) => c.o.item && c.o.item === w.no ? -1 : 0;
        for (let lv = 0; lv < 3; lv++) { const P = []; W.forEach(w => { if (w.got >= w.need && lv < 2) return; C.forEach(c => { if (!c.free.length) return; const s = score(w, c, lv); if (s != null) P.push({ w, c, s: s + sub(w, c) * 1000 + byName(w, c) * 500 }); }); }); P.sort((a, b) => (a.s < 0 ? -1 : a.s >= 1000 ? 1 : 0) - (b.s < 0 ? -1 : b.s >= 1000 ? 1 : 0) || (lv ? a.s - b.s : 0) || a.w.i - b.w.i || a.c.ord - b.c.ord); P.forEach(({ w, c }) => { const n = Math.min(w.need - w.got, c.free.length); if (n <= 0) return; const t = c.free.splice(0, n); w.got += n; (w.C = w.C || []).push([c, t, lv]); }); }
        // phần dư cùng loại: nhập vào dòng MTO khớp sát nhất, ghi rõ là nhiều hơn MTO
        C.forEach(c => { if (!c.free.length) return; let b = null; W.forEach(w => { if (w.C && w.C.some(x => x[0] === c)) b = b || w; }); if (!b) W.forEach(w => { const s = score(w, c, 0); if (s != null) b = b || w; }); if (b) { const t = c.free.splice(0); b.got += t.length; (b.C = b.C || []).push([c, t, 0]); } });
        // một dòng tôn trên MTO, mô hình chia nhiều mảnh cùng bề dày
        W.forEach(w => { if (w.C || !w.r.plate || w.thk == null || !w.sz) return; const L = C.filter(c => c.free.length && c.o.kind === 'plate' && Math.abs(c.o.thk - w.thk) < 0.11 && c.o.area < 1.3 * w.sz[0] * w.sz[1] && c.o.geom.L > 100); if (!L.length) return; const ar = L.reduce((t, c) => t + c.o.area * c.free.length, 0); if (ar < 0.3 * w.sz[0] * w.sz[1] * w.need) return; w.C = L.map(c => [c, c.free.splice(0), 0]); w.split = w.C.reduce((t, x) => t + x[1].length, 0); w.ar = ar; });
        W.forEach(w => { const tag = D.no + ' mục ' + String(w.r.item).replace(/^[^-]*-/, '').replace(/^S(\d+)-/, 'S$1 / '); if (!w.C) { const why = /GASKET|INSULAT|GLASS|BOLT|NUT|WASHER|STUD|SCREW|RIVET|CLIP|GRATING|HINGE|LOCK|SEAL|ROCKWOOL|FOAM/i.test(w.r.desc) ? 'phụ kiện' : ''; report.push({ t: 'missing', d: D.i, dwg: D.no, sheet: w.r.sheet, mark: String(w.r.item).replace(/^.*-/, ''), tag, r: w.r, minor: !!why }); return; }
          w.C.forEach(([c, t, lv], i) => { const note = []; const steel = /plate|section|pipe/.test(c.o.kind); if (lv && steel) note.push(c.o.len != null ? 'MTO ghi ' + (w.key !== c.key ? w.r.desc + ' ' : '') + 'dài ' + w.len + ', mô hình ' + (w.key !== c.key ? c.o.des + ' ' : '') + c.o.len : 'MTO ghi ' + (w.sz || []).map(n0).join(' x ') + ', mô hình ' + (c.sz || []).map(n0).join(' x ')); const it = add(c, t, i ? w.no + (i < 27 ? String.fromCharCode(64 + i) : 'Z' + i) : w.no, w.r, note); it.diff = lv > 0 && steel; it.first = !i; if (i) it.note.push('Cùng mục ' + w.no + ' trên MTO nhưng hình khác'); });
          const q = w.C.reduce((a, x) => a + x[1].length, 0); if (w.split) { report.push({ t: 'split', d: D.i, dwg: D.no, sheet: w.r.sheet, mark: String(w.r.item).replace(/^.*-/, ''), tag, r: w.r, afc: w.need + ' tấm ' + w.sz.map(n0).join(' x '), mdl: w.split + ' mảnh, tổng ' + (w.ar / 1e6).toFixed(2) + ' m2' }); return; } if (q !== w.need && !w.noq) report.push({ t: 'qty', minor: w.C.every(x => /soft|bolt|clip/.test(x[0].o.kind)), d: D.i, dwg: D.no, sheet: w.r.sheet, mark: String(w.r.item).replace(/^.*-/, ''), tag, r: w.r, afc: w.need, mdl: q }); w.C.forEach(([c, t, lv]) => { if (lv && /plate|section|pipe/.test(c.o.kind) && (c.o.len != null ? w.len != null : w.sz)) report.push({ t: 'size', d: D.i, dwg: D.no, sheet: w.r.sheet, mark: String(w.r.item).replace(/^.*-/, ''), tag, r: w.r, afc: c.o.len != null ? (w.key !== c.key ? w.r.desc + ' ' : '') + 'L=' + w.len : (w.sz || []).map(n0).join(' x ') || '-', mdl: (w.key !== c.key && c.o.des ? c.o.des + ' ' : '') + BOC.sizeTxt(c.o) }); }); if ((q === w.need || w.noq) && w.C.every(x => !x[2] || !/plate|section|pipe/.test(x[0].o.kind) || !w.sz && w.len == null)) w.ok = true; });
        const acc = w => /GASKET|INSULAT|GLASS|BOLT|NUTS?\b|WASHER|STUD|SCREW|RIVET|CLIP|HINGE|LOCK|SEAL|ROCKWOOL|FOAM/i.test(w.r.desc) && !w.r.plate; D.okRows = W.filter(w => w.ok && !acc(w)).length; D.rows = W.filter(w => !acc(w)).length; let x = 1; C.forEach(c => { if (c.free.length) { const p = c.free.splice(0), it = add(c, p, 'X-' + x++, null, ['Không thấy trong MTO của ' + D.no]); it.extra = true; report.push({ t: 'extra', d: D.i, dwg: D.no, tag: D.no + ' mục ' + it.no, it, minor: !/plate|section|pipe/.test(c.o.kind) }); } });
      } else {
        const named = C.filter(c => c.o.item), ok = named.length > C.length * 0.6; C.sort((a, b) => ok ? (a.o.item ? 0 : 1) - (b.o.item ? 0 : 1) || (parseInt(a.o.item) || 0) - (parseInt(b.o.item) || 0) || a.ord - b.ord : ORD[a.o.kind] - ORD[b.o.kind] || (a.o.des ? (a.o.des < b.o.des ? -1 : a.o.des > b.o.des ? 1 : b.o.len - a.o.len) : 0) || (b.o.thk || 0) - (a.o.thk || 0) || (b.o.area || 0) - (a.o.area || 0) || a.ord - b.ord);
        const used = {}; let n = 1; C.forEach(c => { let no; if (ok && c.o.item) { no = c.o.item; used[no] = (used[no] || 0) + 1; if (used[no] > 1) no += 'ABCDEFGHIJ'[used[no] - 2] || '_' + used[no]; n = Math.max(n, parseInt(c.o.item) + 1); } else no = n++; add(c, c.parts, no, null, []); });
      }
      list.sort((a, b) => MUC.rank(a) - MUC.rank(b) || (a.no < b.no ? -1 : 1)); D.items = list; items.push(...list);
    });
    return { items, report };
  };

  /** Chi tiết giống hệt nhau nằm ở nhiều tờ: chia lại theo cụm đang tiếp giáp, để mục của tờ nào về đúng tờ đó. */
  MUC.settle = function (MD, Q) {
    const nb = new Map(), add = (a, b, w) => { let q = nb.get(a); if (!q) nb.set(a, q = new Map()); q.set(b, (q.get(b) || 0) + w); }; Q.joints.concat(Q.bolted || []).forEach(J => { add(J.a, J.b, 1); add(J.b, J.a, 1); }); let moved = 0;
    MD.dwgs.forEach(D => {
      const by = new Map(); (D.items || []).forEach(it => { if (!it.row || !it.parts.length) return; const o = it.o, g = o.geom, k = o.kind === 'plate' && g ? 'P' + o.thk + '|' + Math.round(Math.max(g.L, g.W)) + '|' + Math.round(Math.min(g.L, g.W)) : o.des ? o.des.split(' (')[0] + '|' + Math.round(o.len) : o; let L = by.get(k); if (!L) by.set(k, L = []); L.push(it); }); const pools = [...by.values()].filter(L => new Set(L.map(i => i.row.sheet)).size > 1); if (!pools.length) return;
      const free = new Map(), sh = new Map(), anc = {}, all = []; pools.forEach(L => { const c = L.map(i => ({ it: i, n: i.parts.length, got: [] })); all.push(...c); L.forEach(i => i.parts.forEach(p => free.set(p.k, { p, c }))); }); D.parts.forEach(p => { if (p.it && p.it.row && !free.has(p.k)) { sh.set(p.k, p.it.row.sheet); (anc[p.it.row.sheet] = anc[p.it.row.sheet] || []).push(p.cg); } });
      while (free.size) { let b = null; free.forEach(f => f.c.forEach(c => { if (c.got.length >= c.n) return; let v = 0; (nb.get(f.p.k) || new Map()).forEach((w, k) => { if (sh.get(k) === c.it.row.sheet) v += w; }); const A = anc[c.it.row.sheet]; let d = 4e3; if (A) A.forEach(q => { d = Math.min(d, Math.hypot(q[0] - f.p.cg[0], q[1] - f.p.cg[1], q[2] - f.p.cg[2])); }); v += 0.9 * (1 - Math.min(1, d / 4e3)); if (!b || v > b.v + 1e-9) b = { v, f, c }; })); if (!b) break; const { f, c } = b, s = c.it.row.sheet; free.delete(f.p.k); c.got.push(f.p); sh.set(f.p.k, s); (anc[s] = anc[s] || []).push(f.p.cg); if (f.p.it !== c.it) moved++; }
      all.forEach(c => { c.it.parts = c.got; c.it.qty = c.got.length; if (c.got.length && !c.got.some(p => p.o === c.it.o)) { c.it.o = c.got[0].o; c.it.s = c.got[0].s; } c.it.names = [...new Set(c.got.map(p => p.o.name))]; c.got.forEach(p => { p.it = c.it; }); });
    }); return moved;
  };

  /* ---------- file ghi chú kèm mô hình: dòng nào nói tới mục nào ---------- */
  MUC.notes = function (txt) {
    const N = []; let dw = '', sh = 0; String(txt || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach(l => { const h = l.match(/^\s*(?:JEN\d+-)?([A-Z]{3})[-_](\d{4})\s*:?\s*$/); if (h) { dw = h[1] + '-' + h[2]; sh = 0; return; } if (/^[^a-zà-ỹ]{8,}$/.test(l.trim()) && !/^-/.test(l.trim())) { dw = ''; sh = 0; } const s = l.match(/\bsheet\s*(\d+)/i) || l.match(/^\W*S(\d+)\b/); const d2 = l.match(/([A-Z]{3})-(\d{4})/); const E = { l: l.trim().replace(/^-\s*/, ''), dw: dw || (d2 ? d2[0] : ''), sh: s ? +s[1] : 0, m: new Set(), sm: [] }; let cs = E.sh; const re = /\bsheet\s*(\d+)|\bS(\d+)\b|m[ụu]c\s*((?:\d+[A-Z]?)(?:\s*(?:,|\/|và|-|đến)\s*(?:m[ụu]c\s*)?\d+[A-Z]?(?!\s*(?:thanh|mm|THK|x)))*)/gi; let m; while ((m = re.exec(l))) { if (m[1] || m[2]) { cs = +(m[1] || m[2]); continue; } const a = m[3].match(/\d+[A-Z]?/gi); a.forEach(x => { E.m.add(x); E.sm.push(cs + '/' + x); }); } if (E.l && E.m.size) N.push(E); }); return N;
  };
  MUC.explain = function (rep, N) { if (!N || !N.length) return ''; const key = rep.dwg.replace(/^.*?([A-Z]{3}-\d{4})$/, '$1'), e = N.find(n => n.dw === key && n.sm.some(x => x === rep.sheet + '/' + rep.mark)) || N.find(n => n.dw === key && n.sm.some(x => x === '0/' + rep.mark)); return e ? e.l : ''; };

  /* ---------- mối hàn ---------- */
  function tAt(p, n) { const o = p.o; if (o.kind === 'plate') return o.thk; const q = o.sec; if (!q) return null; if (q.k === 'I') { const std = Object.values(BOC.HW).find(z => Math.abs(z[0] - q.h) < 1 && Math.abs(z[1] - q.b) < 1); return q.tw || (std && std[2]); } return q.tw || q.t || null; }
  const along = (p, n) => p.o.u ? Math.abs(V.dot(V.unit(dirM(p.m, p.o.u)), n)) : 0;
  const isTon = p => p.o.kind === 'plate' && p.o.thk <= 3.2 && p.o.geom && p.o.geom.L * p.o.geom.W > 1e5;
  /** Mỗi chỗ tiếp giáp → loại mối, độ tin, có đưa vào Weld Map không */
  MUC.welds = function (MD, Q) {
    const hasBolt = MD.parts.some(p => p.o.kind === 'bolt'), all = Q.joints.concat(Q.bolted); all.forEach(J => {
      const a = MD.parts[J.a], b = MD.parts[J.b], r = J.L = J.li + J.lo, C = J.C.slice().sort((x, y) => y.ar - x.ar)[0]; J.why = []; J.on = true; J.conf = 2; const na = F(a.o.name) + ' ' + F(b.o.name), hinge = p => /ban le|hinge/i.test(F(p.o.name));
      const round = J.C.every(c => c.k === 'Y'); J.allAround = round || J.C.length === 1 && (a.o.kind === 'pipe' || b.o.kind === 'pipe');
      if (round || J.li > 0.55 * r) J.type = 'Fillet'; else if (J.li > 0.18 * r) J.type = 'Fillet + Groove'; else J.type = 'Butt';
      if (J.type === 'Fillet + Groove' && !J.C.some(c => along(a, c.n) > 0.9 || along(b, c.n) > 0.9)) J.type = 'Fillet'; if (J.type === 'Fillet + Groove' && r < 300 && !/^H|^I|^C/.test((a.o.des || '') + (b.o.des || ''))) J.type = 'Fillet';
      if (J.type === 'Butt' && along(a, C.n) < 0.3 && along(b, C.n) < 0.3 && C.w > 25) { J.type = 'Fillet'; J.conf = 1; J.why.push('Hai mặt phẳng mép nhau'); }
      J.ta = tAt(a, C.n); J.tb = tAt(b, C.n); const ton = isTon(a) || isTon(b);
      if (J.bolts) { J.conf = 0; const base = /tam de|\bde\b|tam san|base|floor|deck/i.test(na); J.on = base; J.why.push('Có ' + J.bolts + ' lỗ trùng tâm: có thể là bu lông'); }
      if (ton) { J.conf = Math.min(J.conf, 1); J.why.push('Tôn mỏng: có thể hàn đính, đinh tán hoặc vít'); }
      if (J.C.every(c => c.ar < 60) && !(Math.min(J.ta || 99, J.tb || 99) <= 6 && C.w >= 0.5 * Math.min(J.ta || 99, J.tb || 99) && r >= 8 * Math.min(J.ta || 99, J.tb || 99))) J.small = true; /* thép mỏng thì chỗ chạm nhỏ là bình thường */
      if (/tam van chuyen|tam thoi|temporary|thao roi|removable/i.test(na)) { J.conf = Math.min(J.conf, 1); J.why.push('Chi tiết tạm hoặc tháo rời'); }
      if (hinge(a) && hinge(b)) { J.on = false; J.conf = 0; J.why.push('Hai lá bản lề'); } if (/kep|clip|clamp|u-?bolt/i.test(na)) { J.on = false; J.conf = 0; J.why.push('Kẹp'); }
      if (a.o.demo || b.o.demo) { J.on = false; J.conf = 0; J.why.push('Chi tiết minh hoạ'); }
      if (J.clash) { J.on = false; J.conf = 0; J.why.push('Hai chi tiết lấn vào nhau ' + J.clash.toFixed(1) + ' mm: va chạm, không phải mối hàn'); }
      if (J.cross) { J.conf = Math.min(J.conf, 1); J.on = false; J.why.push('Hai chi tiết thuộc hai bản vẽ khác nhau'); } J.d = Math.max(a.d, b.d); if (!J.cross) J.d = a.d;
    });
    /* chỗ chạm nhỏ của hai Item đã có chỗ chạm lớn thì theo chỗ chạm lớn, không tách riêng */
    const key = J => [MD.parts[J.a].it, MD.parts[J.b].it].map(i => i ? i.dwg + '|' + i.no : '?').sort().join('||'), big = new Map(); all.forEach(J => { if (J.small || J.clash) return; const k = key(J), q = big.get(k); if (!q || J.L > q.L) big.set(k, J); });
    all.forEach(J => { if (!J.small) return; const q = big.get(key(J)); if (q) { J.type = q.type; if (q.on) { J.joined = true; return; } } J.conf = Math.min(J.conf, 1); J.why.push('Diện tích chạm rất nhỏ'); }); return all;
  };
  /** Mối hàn ghi sẵn trong STEP: gán số W, Item, kiểu mối cho chỗ tiếp giáp có đường WELD chạy trùng lên. Trả {n, ok, lost, extra}; extra: chỗ tiếp giáp mà STEP không ghi W */
  MUC.given = function (MD, J, welds) {
    const L = (welds || []).map(w => { const S = []; w.lines.forEach(P => { for (let i = 1; i < P.length; i++) S.push([P[i - 1], P[i]]); }); return { w, S, n: 0 }; }), R = { n: L.length, ok: 0, lost: [], extra: [] }; if (!L.length) return R;
    const near = (p, S) => S.some(([a, b]) => { const u = V.sub(b, a), l = V.dot(u, u), t = l ? Math.max(0, Math.min(1, V.dot(V.sub(p, a), u) / l)) : 0; return V.len(V.sub(p, V.add(a, V.mul(u, t)))) < 1.5; }), num = p => ((p.it && p.it.row ? String(p.it.row.item).replace(/^.*-/, '') : p.o.item || p.it && p.it.no || '') + '').replace(/(\d)[A-Z]$/, '$1'), PR = G.MAU || (NODE ? require('./loi-mau.js') : null), D = new Set();
    J.forEach(j => { if (j.clash) return; const Q = []; j.C.forEach(c => c.seg.forEach(s => { for (let i = 1; i < s.p.length; i++) { const a = s.p[i - 1], b = s.p[i], n = Math.min(12, Math.max(1, Math.ceil(V.dist(a, b) / 40))); for (let k = 0; k < n; k++) Q.push(V.add(a, V.mul(V.sub(b, a), (k + 0.5) / n))); } })); if (!Q.length) return; const key = [num(MD.parts[j.a]), num(MD.parts[j.b])].sort().join('-'); const Q2 = j.cross ? [j.a, j.b].map(k => [num(MD.parts[k]), 'X'].sort().join('-')) : []; let b = null; L.forEach(x => { if (!x.S.length) return; const h = Q.filter(p => near(p, x.S)).length / Q.length; if (h < 0.5) return; const q = PR && x.w.items ? PR.pairs(x.w.items).S : null, hop = q && (q.has(key) || Q2.some(k => q.has(k))); /* hai mối khác nhau có thể chung một mép: Item đọc được mà không khớp thì không nhận */ if (q && !hop && /^\d+-\d+$/.test(key)) return; const s = h + (hop ? 1 : 0); if (!b || s > b.s) b = { s, x }; }); if (!b) return; const w = b.x.w; b.x.n++; j.wid = w.w; j.wd = w; j.on = true; j.conf = 2; j.why = []; if (/^(Fillet|Groove|Butt|Fillet \+ Groove)$/.test(w.type)) j.type = w.type; D.add(j.d); });
    L.forEach(x => { if (x.n) R.ok++; else R.lost.push(x.w); }); J.forEach(j => { if (j.wid || !j.on || !D.has(j.d)) return; j.on = false; j.conf = 0; j.why = ['STP có ghi mối hàn nhưng không ghi W ở chỗ tiếp giáp này']; R.extra.push(j); }); return R;
  };
  /** Số W trong một bản vẽ. Cùng cặp profile, cùng kiểu mối (g.cp) thì chung một số W ở mọi tờ. STP ghi sẵn số W: W chung lấy số nhỏ nhất trong các mối gom vào, mối không ghi số đánh tiếp sau số lớn nhất */
  MUC.num = L => {
    const by = new Map(), wn = w => parseInt(w) || 1e6; let n = 0; L.forEach((g, i) => { const k = g.cp != null ? g.ty + '|' + g.cp : g.wid ? 'W' + g.wid : i; let q = by.get(k); if (!q) by.set(k, q = { G: [], W: [] }); q.G.push(g); (g.cp != null ? g.J.map(j => j.wid) : [g.wid]).forEach(w => { if (w) { q.W.push(w); n = Math.max(n, parseInt(w) || 0); } }); });
    const Q = [...by.values()], used = new Set(); Q.forEach(q => { if (q.W.length) q.w = q.W.reduce((a, b) => wn(b) < wn(a) || wn(b) === wn(a) && b < a ? b : a); }); Q.sort((a, b) => (a.w ? 0 : 1) - (b.w ? 0 : 1)).forEach(q => { let w = q.w; if (!w || used.has(w)) w = q.W.filter(x => !used.has(x))[0] || ++n; used.add(w); let m = 0; q.G.forEach((g, i) => { g.w = w; g.k = i; g.p0 = m; m += g.qty; }); q.G.forEach(g => { g.pn = m; g.kn = q.G.length; }); }); return L;
  };
  /** Gom các chỗ giống nhau thành một số W. mode: 'group' | 'single' */
  MUC.group = function (MD, J, mode) {
    const by = new Map(), noBase = p => p.it ? p.it : null; J.forEach((j, i) => { const a = noBase(MD.parts[j.a]), b = noBase(MD.parts[j.b]); if (!a || !b) return; let x = a, y = b; if (x.d === y.d && (MUC.rank(x) > MUC.rank(y) || (MUC.rank(x) === MUC.rank(y) && x.no > y.no))) { x = b; y = a; } const gw = j.wid && !MD.dwgs[j.d].afc, k = gw ? 'W|' + j.d + '|' + j.wid : mode === 'single' && !j.wid ? 'j' + i : [j.d, x.dwg, x.no, y.dwg, y.no, j.type, j.on ? 1 : 0, j.conf, j.wid || ''].join('|'); let g = by.get(k); if (g && !j.wid && mode !== 'single') { let n = 0; while (g && !j.joined && Math.abs(g.L - j.L) > Math.max(15, 0.1 * g.L)) g = by.get(k + '#' + ++n); if (n && !g) { by.set(k + '#' + n, g = { d: j.d, a: x, b: y, type: j.type, L: r1(j.L), ta: x === a ? j.ta : j.tb, tb: x === a ? j.tb : j.ta, J: [], on: j.on, conf: j.conf, why: j.why, cross: j.cross, all: j.allAround }); } } if (!g) by.set(k, g = { d: j.d, a: x, b: y, type: j.type, L: r1(j.L), ta: x === a ? j.ta : j.tb, tb: x === a ? j.tb : j.ta, J: [], on: j.on, conf: j.conf, why: j.why, cross: j.cross, all: j.allAround }); if (gw && !g.wid) { g.wid = j.wid; g.wd = j.wd; } g.J.push(j); });
    const g = [...by.values()]; g.forEach(x => { x.qty = x.J.length; x.items = MUC.mark(x.a.no) + '-' + MUC.mark(x.b.no); x.len = r1(x.J.reduce((t, j) => t + j.L, 0) / x.J.length); if (x.wid) { x.items = x.wd.items || x.items; x.qty = x.wd.qty || x.qty; } }); g.sort((p, q) => p.d - q.d || (q.on ? 1 : 0) - (p.on ? 1 : 0) || MUC.rank(p.a) - MUC.rank(q.a) || MUC.rank(p.b) - MUC.rank(q.b)); return g;
  };
  if (NODE) module.exports = MUC; else G.MUC = MUC;
})(typeof self !== "undefined" ? self : globalThis);
