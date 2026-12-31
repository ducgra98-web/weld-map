/* Đọc bảng vật tư (MTO / BOM) trên bản vẽ AFC theo đường kẻ ô (v1.0). Heat Trace dùng, bổ sung cho lõi đọc AFC của Steel Plate Cutting:
   - bảng nối sang tờ sau hoặc sang cột bên phải mà không ghi lại tiêu đề,
   - ô có chữ xuống dòng, và một số mục gồm nhiều dòng (bu lông, đai ốc, vòng đệm).
   Mỗi dòng: {item, desc, qty, thk, a, b, dia, len, size, unit, mat, page, x, y}. Chỉ đọc, không gửi gì ra ngoài. */
(function () {
  'use strict';
  const MARK = /^(?:[A-Z]{1,4}-?\d{1,3}[A-Z]?|\d{1,3}[A-Z]?)$/, UNIT = /^(?:sq\.?\s*mm|sq\.?\s*m|mm2?|m2?|no'?\.?s?\.?|nos\.?|ea|pcs?\.?|sets?|kgs?|-+)$/i;
  const ROLE = [['item', /^(?:ITEM|MARK|S\.?\s*NO|STT|POS)\b/i], ['qty', /QUANTITY|QTY|Q'?\s*TY|SỐ LƯỢNG/i], ['size', /LENGTH|LENGHT|AREA|\bSIZE\b|DIMENSION/i], ['unit', /^UNITS?\b/i], ['mat', /MATERIAL|GRADE/i], ['desc', /SPECIFICATION|DESCRIPTION|MEMBER/i]];
  const num = s => { const n = parseFloat(s); return isFinite(n) ? n : 0; };

  /* chữ → từng từ, có tâm */
  function words(pg) {
    const o = [];
    pg.items.forEach(it => {
      if (it.rot || !it.s || !it.s.trim() || it.x < 0 || it.y < 0 || it.x > pg.W || it.y > pg.H) return;
      const n = it.s.length, w = it.w || n * it.size * 0.55, re = /\S+/g; let m;
      while ((m = re.exec(it.s))) { const x = it.x + w * m.index / n, ww = w * m[0].length / n; o.push({ s: m[0], x, w: ww, cx: x + ww / 2, y: it.y, cy: it.y - it.size * 0.35, size: it.size }); }
    });
    const seen = new Set(); return o.filter(w => { const k = w.s + '|' + Math.round(w.x) + '|' + Math.round(w.y); return !seen.has(k) && seen.add(k); }); // chữ in đè hai lần chỉ lấy một
  }
  /* đường kẻ dọc / ngang, nối các đoạn thẳng hàng */
  function lines(pg) {
    const V = [], H = [], add = (L, p, a, b) => { if (a > b) { const t = a; a = b; b = t; } L.push([p, a, b]); };
    pg.segs.forEach(s => { const dx = Math.abs(s[0] - s[2]), dy = Math.abs(s[1] - s[3]); if (dx < 0.5 && dy > 2) { if (s[0] >= 0 && s[0] <= pg.W) add(V, s[0], s[1], s[3]); } else if (dy < 0.5 && dx > 2 && s[1] >= 0 && s[1] <= pg.H) add(H, s[1], s[0], s[2]); });
    const join = L => { L.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const o = []; let g = []; const flush = () => { g.sort((p, q) => p[1] - q[1]); let c = null; g.forEach(l => { if (c && l[1] <= c[2] + 1.5) c[2] = Math.max(c[2], l[2]); else o.push(c = l.slice()); }); g = []; }; L.forEach(l => { if (g.length && l[0] - g[0][0] > 0.7) flush(); g.push(l); }); flush(); return o; };
    return { V: join(V), H: join(H) };
  }
  /* số Rev trong hình tam giác cạnh chỗ sửa (không phải số liệu của ô) */
  function revMarks(pg, ws) {
    const sl = pg.segs.filter(s => { const dx = Math.abs(s[0] - s[2]), dy = Math.abs(s[1] - s[3]); return dx > 3 && dy > 5 && dy < 30 && dx < 30; }), out = new Set();
    ws.filter(w => /^[0-9A-Z]$/.test(w.s)).forEach(w => { let L = 0, R = 0; sl.forEach(s => { const y0 = Math.min(s[1], s[3]), y1 = Math.max(s[1], s[3]); if (w.cy < y0 || w.cy > y1) return; const x = s[0] + (s[2] - s[0]) * (w.cy - s[1]) / (s[3] - s[1]), k = (s[2] - s[0]) / (s[3] - s[1]); if (x < w.cx && x > w.cx - 16 && k < 0) L = 1; if (x > w.cx && x < w.cx + 16 && k > 0) R = 1; }); if (L && R) out.add(w); });
    return out;
  }
  const cellText = L => { const a = L.slice().sort((p, q) => p.y - q.y), rows = []; a.forEach(w => { const r = rows[rows.length - 1]; if (r && w.y - r.y < w.size * 0.5) r.l.push(w); else rows.push({ y: w.y, l: [w] }); }); return rows.map(r => r.l.sort((p, q) => p.x - q.x).reduce((t, w, i, a) => t + (i && w.x - a[i - 1].x - a[i - 1].w > w.size * 0.16 ? ' ' : '') + w.s, '')).join(' ').trim(); };

  function blocks(pg) {
    if (!pg.segs || !pg.segs.length) return [];
    const ws = words(pg), rev = revMarks(pg, ws), W = ws.filter(w => !rev.has(w)), { V, H } = lines(pg); if (V.length < 3 || H.length < 3) return [];
    /* chữ có khung nền riêng nên chỉ tính đường kẻ dài: ngang phủ hết đoạn [x0,x1] và dài từ 90, dọc phủ hết chiều cao hàng [y0,y1] */
    const uniq = L => { const o = []; L.sort((a, b) => a - b).forEach(x => { if (!o.length || x - o[o.length - 1] > 2) o.push(x); }); return o; };
    const xsAt = (y0, y1) => uniq(V.filter(v => v[1] - 1 <= y0 && v[2] + 1 >= y1).map(v => v[0])), ysAt = (x0, x1) => uniq(H.filter(h => h[2] - h[1] >= 90 && h[1] - 1 <= x0 && h[2] + 1 >= x1).map(h => h[0]));
    const around = (L, v) => { let a = null, b = null; L.forEach(q => { if (q <= v) a = q; else if (b == null) b = q; }); return a == null || b == null ? null : [a, b]; };
    const inBox = (x0, x1, y0, y1) => W.filter(w => w.cx > x0 && w.cx < x1 && w.cy > y0 && w.cy < y1), G = [], done = new Set();
    W.filter(w => MARK.test(w.s)).forEach(m => {
      const r = around(ysAt(m.x, m.x + m.w), m.cy); if (!r || r[1] - r[0] < 6 || r[1] - r[0] > 260) return;
      const xs = xsAt(r[0] + 2, r[1] - 2), c = around(xs, m.cx); if (!c || c[1] - c[0] > 90) return;
      const cols = [c[0], c[1]]; for (let i = xs.indexOf(c[1]) + 1; i < xs.length; i++) { const p = cols[cols.length - 1]; if (xs[i] - p > 280) break; const t = ysAt(p + 2, xs[i] - 2); if (!t.some(y => Math.abs(y - r[0]) < 2) && !t.some(y => Math.abs(y - r[1]) < 2)) break; cols.push(xs[i]); }
      if (cols.length < 5) return; const id = Math.round(c[0]) + '|' + Math.round(r[0]); if (done.has(id)) return; done.add(id);
      const first = inBox(c[0], c[1], r[0], r[1]).sort((p, q) => p.y - q.y || p.x - q.x); if (first[0] !== m) return;
      let b = [...G].find(g => g.cols.length === cols.length && g.cols.every((x, i) => Math.abs(x - cols[i]) < 3)); if (!b) G.push(b = { page: pg.page, cols, rows: [] });
      b.rows.push({ m, r, rest: first.slice(1).map(w => w.s).join(' ') });
    });
    /* hàng bị thiếu hoặc thừa nét kẻ dọc (nét đứt, đám mây sửa Rev) thì theo cột của bảng chứa nó */
    G.slice().sort((p, q) => p.rows.length - q.rows.length).forEach(b => { const T = G.filter(g => g !== b && g.rows.length >= 3 && g.rows.length > b.rows.length * 2 && Math.abs(g.cols[0] - b.cols[0]) < 3 && Math.abs(g.cols[1] - b.cols[1]) < 3).sort((p, q) => q.rows.length - p.rows.length)[0]; if (T && b.rows.every(x => T.rows.some(y => Math.abs(y.r[1] - x.r[0]) < 3 || Math.abs(y.r[0] - x.r[1]) < 3 || b.rows.length > 1))) { T.rows.push(...b.rows); b.rows = []; } });
    return G.filter(b => b.rows.length).map(b => {
      const { cols } = b; b.rows.sort((p, q) => p.r[0] - q.r[0]); const top = b.rows[0].r[0], out = [];
      b.rows.forEach(({ m, r, rest }) => {
        const ys = [r[0], ...ysAt(cols[1] + 2, cols[3] - 2).filter(y => y > r[0] + 2 && y < r[1] - 2), r[1]];
        for (let i = 0; i + 1 < ys.length; i++) { const t = cols.slice(1, -1).map((x, j) => cellText(inBox(x, cols[j + 2], ys[i], ys[i + 1]))); if (rest && !i) t[0] = (rest + ' ' + t[0]).trim(); out.push({ item: m.s, sub: ys.length > 2 ? i + 1 : 0, y0: ys[i], y1: ys[i + 1], x: m.x, y: m.y, t }); }
      }); b.rows = out;
      const r = around(ysAt(cols[1] + 2, cols[2] - 2), top - 3);
      if (r && r[1] - r[0] < 60) { const h = cols.slice(0, -1).map((x, i) => cellText(inBox(x, cols[i + 1], r[0], r[1]))), role = h.map(s => (ROLE.find(([, re]) => re.test(s)) || [''])[0]); if (role[0] === 'item' && role.includes('qty') && role.includes('desc') && (role.includes('size') || role.includes('unit') || role.includes('mat')) && new Set(role.filter(Boolean)).size === role.filter(Boolean).length) b.role = role; }
      return b;
    });
  }
  /* bảng không có tiêu đề: lấy vai trò cột của bảng có tiêu đề cùng số cột, hoặc theo dạng 6 cột quen dùng; chỉ nhận khi nội dung đúng vai trò */
  const fits = (b, role) => { const q = role.indexOf('qty') - 1, u = role.indexOf('unit') - 1; if (q < 0) return false; const L = b.rows.filter(r => r.t.some(Boolean) && !/DELETED/i.test(r.t.join(' '))); if (!L.length) return false; const ok = L.filter(r => /^(\d+|-+)$/.test(r.t[q] || '') && (u < 0 || UNIT.test((r.t[u] || '').trim()) || !r.t[u])).length; return ok >= Math.max(1, L.length * 0.7); };
  function read(pages) {
    const B = []; pages.forEach(pg => blocks(pg).sort((p, q) => p.cols[0] - q.cols[0] || p.rows[0].y0 - q.rows[0].y0).forEach(b => B.push(b)));
    const heads = B.filter(b => b.role && fits(b, b.role)), out = [], used = [], seen = new Set();
    B.forEach(b => {
      let role = heads.includes(b) ? b.role : null, how = 'tiêu đề';
      if (!role && !b.role) { const w = b.cols, h = heads.filter(q => q.cols.length === w.length && fits(b, q.role)).sort((p, q) => Math.abs(p.page - b.page) - Math.abs(q.page - b.page))[0]; if (h) { role = h.role; how = 'nối tiếp bảng tờ ' + h.page; } else if (w.length === 7 && b.rows.length >= 3) { const r = ['item', 'desc', 'qty', 'size', 'unit', 'mat']; if (fits(b, r) && b.rows.filter(x => UNIT.test(x.t[3] || '') && !/^-+$/.test(x.t[3])).length >= b.rows.length * 0.6) { role = r; how = 'dạng 6 cột'; } } }
      if (!role) return; const g = k => role.indexOf(k) - 1, at = (r, k) => g(k) < 0 ? '' : r.t[g(k)] || '';
      const sig = b.rows.map(r => r.item + '|' + r.t.join('|')).join('#'); if (seen.has(sig)) return; seen.add(sig); used.push({ page: b.page, n: b.rows.length, how });
      b.rows.forEach(r => out.push(row(r, b, { desc: at(r, 'desc'), qty: at(r, 'qty'), size: at(r, 'size'), unit: at(r, 'unit'), mat: at(r, 'mat') })));
    });
    return { rows: out, tables: used };
  }
  function row(r, b, c) {
    const o = { item: r.item, sub: r.sub, desc: c.desc, qty: /^\d+(\.\d+)?$/.test(c.qty) ? +c.qty : null, size: c.size, unit: c.unit.replace(/\s+/g, ''), mat: c.mat, page: b.page, x: r.x, y: r.y, thk: 0, a: 0, b: 0, dia: 0, len: 0 };
    const s = c.size.toUpperCase().replace(/[×*]/g, 'X').replace(/\s*X\s*/g, 'X'), N = '(\\d+(?:\\.\\d+)?)'; let m;
    if ((m = s.match(new RegExp('^(?:Ø|DIA\\.?)\\s*' + N + '\\b')))) o.dia = +m[1];
    else if ((m = s.match(new RegExp('^' + N + 'X' + N + '(?:\\s|$)')))) { o.a = Math.max(+m[1], +m[2]); o.b = Math.min(+m[1], +m[2]); }
    else if ((m = s.match(new RegExp('^' + N + '\\s*(?:MM)?(?:\\s|$)')))) o.len = +m[1];
    if ((m = c.desc.match(/(\d+(?:\.\d+)?)\s*(?:MM)?\s*\.?\s*THI?K/i)) || (m = c.desc.match(/\bPL\.?\s*(\d+(?:\.\d+)?)\b/i))) o.thk = num(m[1]);
    return o;
  }
  /** Trang có vẻ chứa bảng vật tư: đủ 4 số mục khác nhau thẳng một cột. */
  function maybe(items) { const c = new Map(); items.forEach(i => { if (i.rot) return; const s = i.s.trim().split(/\s+/)[0]; if (!MARK.test(s)) return; const k = Math.round(i.x / 8); [k, k + 1].forEach(q => { if (!c.has(q)) c.set(q, new Set()); c.get(q).add(s); }); }); return [...c.values()].some(s => s.size >= 4) || /TAKE\s*-?\s*OFF|BILL\s+OF|PARTS?\s+LIST|MATERIAL\s+LIST/i.test(items.map(i => i.s).join(' ')); }
  window.BangAfc = { read, blocks, maybe, words, lines };
})();
