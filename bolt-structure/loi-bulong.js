/* Dò mối bu lông kết cấu trong bản vẽ AFC (v1.0).
   Đầu vào: các trang đã đọc bằng DocChu. Đầu ra: từng bộ bu lông (bu lông + đai ốc + long đen) theo bảng MTO, kèm tờ và khung gốc để soát.
   Chỉ lấy những gì bản vẽ ghi. Chỗ suy ra (tên mối, gasket) được đánh dấu "gợi ý". */
(function () {
  'use strict';
  const T = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const FAST = /\b(BOLTS?|NUTS?|WASHERS?|SCREWS?|STUDS?)\b/i, isNum = s => /^\d{1,4}$/.test(s);
  /* sửa các khoảng trắng do cách dãn chữ của PDF: "1/ 2"", "TYPE- 1", "6- 3/ 4" */
  const tidy = s => T(s).replace(/(\d)\s*\/\s*(\d)/g, '$1/$2').replace(/(\d)\s*-\s*(\d+\/\d+)/g, '$1-$2').replace(/''/g, '"').replace(/”|“/g, '"').replace(/([A-Z])\s*-\s*(\d)/g, '$1-$2').replace(/\b1\s(\d)\b(?=\s*$)/, (m, d, o, all) => (/^\d \d$/.test(all) ? '1' + d : m)).replace(/\s+([,.)])/g, '$1').replace(/\(\s+/g, '(').trim();

  /* ---------- kẻ bảng ---------- */
  function lines(segs) {
    const V = [], H = []; for (const [x1, y1, x2, y2] of segs) { if (Math.abs(x1 - x2) < 0.6 && Math.abs(y1 - y2) > 9) V.push([(x1 + x2) / 2, Math.min(y1, y2), Math.max(y1, y2)]); else if (Math.abs(y1 - y2) < 0.6 && Math.abs(x1 - x2) > 9) H.push([(y1 + y2) / 2, Math.min(x1, x2), Math.max(x1, x2)]); }
    /* nét ngang chỉ là đường kẻ bảng khi hai đầu chạm nét dọc (loại khung chữ, gạch chân, nét của chữ) */
    V.sort((a, b) => a[0] - b[0]); const cham = (x, y) => { let lo = 0, hi = V.length; while (lo < hi) { const m = (lo + hi) >> 1; if (V[m][0] < x - 2) lo = m + 1; else hi = m; } for (; lo < V.length && V[lo][0] <= x + 2; lo++) if (V[lo][1] - 2 <= y && V[lo][2] + 2 >= y) return true; return false; };
    return { V, H: H.filter(h => cham(h[1], h[0]) && cham(h[2], h[0])) };
  }
  function cellAt(L, x, y) {
    let l = -1, r = 1e9, t = -1, b = 1e9; const e = 1.2;
    for (const [vx, a, c] of L.V) if (a - e <= y && c + e >= y) { if (vx < x && vx > l) l = vx; else if (vx > x && vx < r) r = vx; }
    for (const [hy, a, c] of L.H) if (a - e <= x && c + e >= x) { if (hy < y && hy > t) t = hy; else if (hy > y && hy < b) b = hy; }
    return l < 0 || t < 0 || r > 1e8 || b > 1e8 ? null : { x0: l, y0: t, x1: r, y1: b };
  }
  /* chữ trong một ô: chữ thật được ưu tiên, chữ đọc từ nét chỉ dùng khi ô không có chữ thật */
  function cellText(P, c) {
    let A = P.texts.filter(t => !t.rot && t.x + Math.min(t.w, c.x1 - c.x0) / 2 > c.x0 && t.x + Math.min(t.w, c.x1 - c.x0) / 2 < c.x1 && t.y - t.h * 0.35 > c.y0 && t.y - t.h * 0.35 < c.y1); if (A.some(t => !t.net)) A = A.filter(t => !t.net);
    A.sort((a, b) => a.y - b.y || a.x - b.x); const R = []; A.forEach(t => { const r = R[R.length - 1]; if (r && Math.abs(r.y - t.y) < 0.45 * t.h) { r.L.push(t); } else R.push({ y: t.y, L: [t] }); });
    return { s: tidy(R.map(r => r.L.sort((a, b) => a.x - b.x).map(t => t.s).join(' ')).join(' ')), net: A.some(t => t.net) };
  }
  /** Mọi dòng bu lông, đai ốc, long đen, gasket nằm trong bảng của một trang */
  function rowsOf(P) {
    const L = lines(P.segs), out = [], seen = new Set();
    for (const t of P.texts) {
      if (t.rot || !(FAST.test(t.s) || /GASKET/i.test(t.s)) || t.s.length > 90) continue; const c = cellAt(L, t.x + Math.min(6, t.w / 2), t.y - t.h * 0.35); if (!c || c.y1 - c.y0 > 60 || c.x1 - c.x0 > 520 || c.x1 - c.x0 < 25) continue;
      const k = [c.x0, c.y0, c.x1, c.y1].map(Math.round).join(); if (seen.has(k)) continue; seen.add(k);
      const y = (c.y0 + c.y1) / 2, cells = []; let x = c.x1 + 0.8, n = 0, last = c; while (n++ < 6) { const d = cellAt(L, x, y); if (!d || d.x1 - d.x0 > 420 || Math.abs(d.x0 - last.x1) > 2.5) break; cells.push(Object.assign(cellText(P, d), d)); last = d; x = d.x1 + 0.8; if (cells.length > 5) break; }
      const qi = cells.findIndex(d => isNum(d.s)); if (qi < 0 || qi > 1) continue; const it = cellAt(L, c.x0 - 4, y), item = it && it.x1 - it.x0 < 90 ? cellText(P, it) : { s: '' }, d = cellText(P, c);
      const rest = cells.slice(qi + 1), len = rest[0] ? rest[0].s : '', ui = rest.findIndex((d, i) => i > 0 && /^(inch|nch|mm|No'?s|NOS|EA|-|Sq\.?\s?mm)$/i.test(d.s)), unit = ui > 0 ? rest[ui].s : '', mats = rest.slice(ui > 0 ? ui + 1 : 1).filter(d => d.s && d.s !== '-'), mat = mats[0] ? mats[0].s : '';
      /* ô đọc từ nét mà còn nét chưa nhận ra thì đánh dấu để người dùng so lại */
      const sot = c => (P.sot || []).some(q => q[0] > c.x0 + 1.2 && q[0] < c.x1 - 1.2 && q[1] > c.y0 + 1 && q[1] < c.y1 - 1), dung = [Object.assign({ net: d.net }, c)].concat(cells.slice(0, qi + 2)), nghi = dung.some(c => c.net && sot(c));
      out.push({ nghi, page: P.page, item: item.s.replace(/^\*\s*(\S+)$/, '$1*').replace(/\s*\*$/, '*'), itemY: it ? it.y0 : c.y0, itemX: it ? it.x0 : c.x0, desc: d.s, qty: +cells[qi].s, len, unit, mat, net: d.net || cells[qi].net, box: [it ? it.x0 : c.x0, c.y0, (mats[0] || last).x1, c.y1] });
    }
    return out.sort((a, b) => a.itemX - b.itemX > 40 ? 1 : b.itemX - a.itemX > 40 ? -1 : a.box[1] - b.box[1]);
  }

  /* ---------- đọc cỡ ---------- */
  const FR = s => { const m = /^(?:(\d+)\s*[- ]\s*)?(\d+)\/(\d+)$/.exec(s); return m ? (+(m[1] || 0)) + m[2] / m[3] : /^\d+(\.\d+)?$/.test(s) ? +s : null; };
  function sizeOf(s) { // "3/4"10-UNC SOCKET HEAD BOLT", "1/2" 13 UNC BOLT", "M20 HEX BOLT", "9/16" 13-UNC BOLT", "1" BOLT"
    s = tidy(s); let m; if ((m = /\bM\s?(\d{1,2})\b/.exec(s))) return { size: 'M' + m[1], mm: +m[1], tpi: '' };
    if ((m = /(\d+\s*-\s*\d+\/\d+|\d+\s+\d+\/\d+|\d+\/\d+|\d+)\s*"/.exec(s))) { const v = m[1].replace(/\s*-\s*/, '-').replace(/\s+/, '-'), t = /"\s*Ø?\s*[-xX]?\s*(\d{1,2})\s*-?\s*UN/i.exec(s); return { size: v + '"', inch: FR(v), tpi: t ? t[1] : '' }; } return null;
  }
  function lenOf(len, unit) { // trả về mm (làm tròn lên) và chữ gốc
    const s = tidy(len).replace(/"/g, ' "'), inch = /inch|nch/i.test(unit) || /"/.test(s), v = FR(s.replace(/"/g, '').trim()); if (v == null || !v) return null;
    return inch ? { raw: tidy(len).replace(/"$/, '') + '"', mm: Math.ceil(v * 25.4 - 0.05), inch: v } : { raw: tidy(len) + ' mm', mm: v };
  }
  const kindOf = d => /U-?\s?BOLT/i.test(d) ? 'ubolt' : /TEK|SCREW/i.test(d) ? 'screw' : /SPRING\s*WASHER|LOCK\s*WASHER/i.test(d) ? 'spring' : /TAPER\s*WASHER|BEVEL/i.test(d) ? 'taper' : /STUD/i.test(d) ? 'stud' : /BOLT/i.test(d) ? 'bolt' : /WASHER/i.test(d) ? 'flat' : /NUT/i.test(d) ? 'nut' : /GASKET/i.test(d) ? 'gasket' : '';
  const headOf = d => /U-?\s?BOLT/i.test(d) ? 'U-BOLT' : /TEK/i.test(d) ? 'TEK SCREW' : /SCREW/i.test(d) ? 'SCREW' : /STUD/i.test(d) ? 'STUD BOLT' : /SOCKET/i.test(d) ? 'SOCKET HEAD BOLT' : /HEX/i.test(d) ? 'HEX BOLT' : /MACHINE/i.test(d) ? 'MACHINE BOLT' : 'BOLT';

  /* ---------- ghép thành bộ ---------- */
  function setsOf(R) {
    const out = []; let cur = null, key = '';
    for (const r of R) {
      const k = kindOf(r.desc), it = r.page + '|' + r.item + '|' + Math.round(r.itemY) + '|' + Math.round(r.itemX); if (k === 'gasket' || !k) { cur = null; continue; }
      if (k === 'bolt' || k === 'stud' || k === 'ubolt' || k === 'screw' || !cur || it !== key) { cur = { page: r.page, item: r.item, rows: [], net: false, main: null, nut: null, flat: null, spring: null, taper: null }; out.push(cur); key = it; }
      cur.rows.push(r); if (r.net) cur.net = true; if (['bolt', 'stud', 'ubolt', 'screw'].includes(k)) { cur.main = r; cur.kind = k; } else cur[k] = r;
    }
    return out.map(s => {
      const m = s.main; s.kind = s.kind || 'roi'; const z = sizeOf((m || s.rows[0]).desc) || sizeOf((m || s.rows[0]).len) || {}; Object.assign(s, { size: z.size || '', tpi: z.tpi || '', inch: z.inch, mm: z.mm });
      let L = m ? lenOf(m.len, m.unit) : null; const x = m && /[xX]\s*(.+)$/.exec(tidy(m.len)); if (!L && x) L = lenOf(x[1], /"/.test(x[1]) ? 'inch' : 'mm'); s.len = L; s.qty = m ? m.qty : 0; s.head = m ? headOf(m.desc) : ''; s.mat = m ? m.mat : '';
      s.temp = /\*/.test(s.item); s.pipe = !!(m && /LOCK\s?NUT|FLANGE|A193|B7\b/i.test(m.desc + ' ' + m.mat)); return s;
    });
  }

  /* ---------- gộp các bộ giống nhau, tìm tên mối và gasket gần bóng số ---------- */
  const near = (P, item) => P.texts.filter(t => !t.rot && tidy(t.s).replace(/\s/g, '') === item.replace(/\s/g, ''));
  const RIENG = /^(ITEM|SECTION|DETAIL|VIEW|FRONT|REAR|LEFT|RIGHT|PLAN|TOP VIEW|MATERIAL|SCALE|NOTE|FOR |REFER|TANK|IDEAS|REV|THIRD|AS SHOWN|TYP)|DELETED|SECTION$|T\.O\.S|REFER|LOCATION|A\d VIEW|ENERGY|ENGINEER|DESCRIPTION|\bTHK\b|SCALE|SIDES|CHAMFER|\bHOLE|BEND PLATE|^CL OF|ENTRY|SUPPORTS\s*$/i;
  /* tên hình: chữ to hơn chữ thường, hoặc ngay dưới có dòng SCALE */
  function titles(P) { const A = [], B = P.texts.filter(t => !t.rot && !(t.y > P.h * 0.8 && t.x > P.w * 0.6)).sort((a, b) => a.y - b.y || a.x - b.x);
    B.forEach(t => { const o = A.find(o => o.net === t.net && Math.abs(o.y - t.y) < 1 && Math.abs(o.h - t.h) < 1 && t.x - o.x - o.w > 0 && t.x - o.x - o.w < 1.5 * t.h); if (o) { o.s += ' ' + t.s; o.w = t.x + t.w - o.x; } else A.push(Object.assign({}, t)); });
    const hs = A.map(t => t.h).sort((a, b) => a - b), med = hs[hs.length >> 1] || 6, sc = A.filter(t => /SCALE/i.test(t.s));
    return A.filter(t => /[A-Z]{4}/.test(t.s) && !RIENG.test(T(t.s)) && (t.h > med * 1.25 || sc.some(c => c.y > t.y + 3 && c.y - t.y < 24 && Math.abs(c.x + c.w / 2 - t.x - t.w / 2) < Math.max(40, t.w / 2)))); }
  const tenOk = n => /^(PS-?\d|[A-Z]{2,})/.test(n) && n.length > 3 && !/^(ELEVATION|DETAILS?|PLATE|PIPE)$|\bPLATE\b|\bPIPE$|SECTION/i.test(n);
  const clean = s => T(s.replace(/^ELEVATION\s+/i, '').replace(/\bSUPPORT\b.*$|\bDETAILS?\b.*$|\(.*$/i, '').replace(/[-–:]\s*$/, ''));
  const dist = (a, b) => Math.hypot((a.x + a.w / 2 - b.x - b.w / 2) * 0.8, a.y - b.y);
  function context(pages, set, gask) {
    const N = [], G = new Map(), it = set.item.replace(/\*$/, ''), src = []; if (!it || !/\d/.test(it)) return { names: [], gaskets: [], pages: [] };
    for (const P of pages) {
      if (P.mto && P.mto.has(it) && P.page !== set.page) continue; const B = near(P, it).concat(near(P, it + '*')).filter(b => !(P.page === set.page && set.rows.some(r => b.x > r.box[0] - 1 && b.x < r.box[2] && b.y > r.itemY - 1 && b.y < r.box[3] + 160))); if (!B.length) continue; src.push(P.page);
      const W = titles(P), gs = []; gask.forEach(g => near(P, g.item).forEach(b => gs.push({ g, x: b.x, y: b.y, w: b.w })));
      for (const b of B) { const t = W.map(w => [dist(w, b), w]).sort((p, q) => p[0] - q[0])[0]; if (t && t[0] < 420) { const n = clean(t[1].s); if (tenOk(n) && !N.includes(n)) N.push(n); } gs.map(g => [dist(g, b), g.g]).sort((p, q) => p[0] - q[0]).slice(0, 1).forEach(([d, g]) => { if (d < 330) G.set(g.text, (G.get(g.text) || 0) + 1); }); }
    }
    return { names: N, gaskets: [...G.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]), pages: src };
  }
  const gasketText = r => { const th = /(\d+(?:\.\d+)?)\s*(?:MM)?\s*(?:THK\.?)?\s*GASKET/i.exec(r.desc), m = T(r.mat).replace(/[_ ]?Duro.*$/i, '').replace(/\*+$/, ''); return T(m + (th ? ' ' + th[1] + 'mm' : '')); };
  function analyze(pages) {
    pages.forEach(P => { P.rows = rowsOf(P); P.mto = new Set(P.rows.map(r => r.item.replace(/\*$/, ''))); });
    const rows = [].concat(...pages.map(P => P.rows)), gask = rows.filter(r => kindOf(r.desc) === 'gasket').map(r => ({ item: r.item, page: r.page, text: gasketText(r), row: r })), sets = setsOf(rows);
    sets.forEach(s => { s.ctx = context(pages, s, gask); });
    const all = pages.map(P => P.texts.map(t => t.s).join('\n')).join('\n'), info = {};
    const dn = {}; pages.forEach(P => P.texts.forEach(t => { const m = /\b(JEN\s?\d{4}-[A-Z]{2,4}-[A-Z0-9]*\d{3,4})\b/.exec(t.s); if (m && t.y > P.h * 0.8 && t.x > P.w * 0.6 && !t.net) dn[m[1]] = (dn[m[1]] || 0) + 1; })); info.dwg = (Object.entries(dn).sort((a, b) => b[1] - a[1])[0] || [''])[0];
    info.jen = (/JEN\s?\d{4}/.exec(info.dwg || all) || [''])[0].replace(/\s/, ''); const pj = /\b(AM\d{2}|A\d{3}|PR\d{2}|G\d{3})\b/.exec(all.replace(/_/g, ' ').split('\n').filter(s => /[A-Z]{4}/.test(s) && !/ASTM|ASME|GRADE|TYPE/.test(s)).join('\n')); info.job = pj ? pj[1] : '';
    const hd = /ALL\s+BOLTS[^\n]{0,80}(?:\n[^\n]{0,60})?/i.exec(all); info.finish = hd && /HDG|GALVANI/i.test(all.slice(hd.index, hd.index + 200)) ? 'HDG' : hd && /ZINC/i.test(all.slice(hd.index, hd.index + 200)) ? 'ZINC PLATED' : '';
    info.temp = /TRANSPORTATION\s+PURPOSE/i.test(all); info.blank = pages.filter(P => P.texts.length < 60 && P.segs.length > 200).map(P => P.page);
    return { rows, sets, gask, info };
  }
  /* khóa để gộp: cùng cỡ, dài, vật liệu, loại đầu, có hay không từng loại long đen, gasket */
  const joinKey = s => [s.kind, s.size, s.tpi, s.len ? s.len.mm : '', s.head, s.mat, s.nut ? s.nut.mat : 0, s.flat ? 1 : 0, s.spring ? 1 : 0, s.taper ? 1 : 0].join('|').toUpperCase().replace(/\s/g, '');
  window.BuLong = { analyze, joinKey, sizeOf, lenOf, tidy, kindOf, gasketText, ver: '1.0' };
})();
