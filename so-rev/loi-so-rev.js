/* Lõi so hai REV (không dùng giao diện, thử được ngoài trình duyệt): bảng vật tư, từng sheet, và file nesting. */
(function (root) {
  'use strict';
  const S = root.SoRev = {};
  const norm = s => String(s == null ? '' : s).toUpperCase().replace(/\s+/g, ' ').trim(), key = s => norm(s).replace(/[^A-Z0-9]/g, '');
  const num = s => { s = String(s == null ? '' : s).replace(/[^\d.,-]/g, ''); if (/,\d{1,2}$/.test(s) && !/\./.test(s)) s = s.replace(',', '.'); const n = parseFloat(s.replace(/,/g, '')); return isFinite(n) ? n : 0; };
  S.key = key; S.num = num;
  const f2 = n => String(Math.round(n * 100) / 100);
  S.sizeOf = r => !r ? '' : r.a && r.b ? f2(r.a) + ' x ' + f2(r.b) : r.dia ? 'Ø' + f2(r.dia) : r.len ? 'L ' + f2(r.len) : '';

  /* ---------- 1. Bảng vật tư ---------- */
  const same = (a, b, t) => Math.abs((+a || 0) - (+b || 0)) <= (t || 0.5);
  function geo(a, b) { // so hình dạng và lỗ chỉ khi cả hai REV đều đọc được chi tiết
    const x = a.det, y = b.det, o = []; if (!x || !y) return o;
    const H = d => (d.holes || []).map(h => h[0]).sort((p, q) => p - q), h1 = H(x), h2 = H(y);
    if (h1.length !== h2.length) o.push('Số lỗ ' + h1.length + ' → ' + h2.length); else if (h1.some((d, i) => !same(d, h2[i], 0.6))) o.push('Cỡ lỗ đổi');
    else { const P = d => (d.holes || []).filter(h => h[1] != null), p = P(x), q = P(y); if (p.length && p.length === q.length && p.some(h => !q.some(k => same(h[0], k[0], 0.6) && same(h[1], k[1], 1.5) && same(h[2], k[2], 1.5)))) o.push('Vị trí lỗ đổi'); }
    if ((x.cut || 0) !== (y.cut || 0)) o.push('Số ô khoét ' + (x.cut || 0) + ' → ' + (y.cut || 0));
    if (x.out && y.out && (x.out.length !== y.out.length || x.out.some(p => !y.out.some(q => same(p[0], q[0], 2) && same(p[1], q[1], 2))))) o.push('Biên dạng đổi');
    return o;
  }
  function what(a, b) {
    const o = []; if (!same(a.thk, b.thk, 0.05)) o.push('Độ dày ' + f2(a.thk) + ' → ' + f2(b.thk));
    if (!same(a.a, b.a) || !same(a.b, b.b) || !same(a.len, b.len) || !same(a.dia, b.dia)) o.push('Kích thước ' + (S.sizeOf(a) || '?') + ' → ' + (S.sizeOf(b) || '?'));
    if ((a.qty == null ? -1 : a.qty) !== (b.qty == null ? -1 : b.qty)) o.push('Số lượng ' + (a.qty == null ? '?' : a.qty) + ' → ' + (b.qty == null ? '?' : b.qty));
    if (key(a.mat) !== key(b.mat)) o.push('Vật liệu ' + (a.mat || '?') + ' → ' + (b.mat || '?'));
    if (key(a.desc) !== key(b.desc)) o.push('Mô tả ' + a.desc + ' → ' + b.desc);
    return o.concat(geo(a, b));
  }
  /** Ghép theo mã; mã lặp lại thì ghép dòng giống nhất trước. Trả [{st: them|bo|doi|giong, item, a, b, what}] */
  S.diffBom = function (A, B) {
    const G = new Map(), put = (r, k) => { const id = key(r.item); if (!G.has(id)) G.set(id, { a: [], b: [] }); G.get(id)[k].push(r); };
    A.forEach(r => put(r, 'a')); B.forEach(r => put(r, 'b')); const out = [];
    G.forEach(g => {
      const left = g.b.slice(), pair = [];
      const cost = (a, b) => what(a, b).length * 10 + Math.abs((a.sheet || 0) - (b.sheet || 0)) / 100;
      const all = []; g.a.forEach((a, i) => left.forEach((b, j) => all.push([cost(a, b), i, j]))); all.sort((x, y) => x[0] - y[0]);
      const ui = {}, uj = {}; all.forEach(([, i, j]) => { if (ui[i] || uj[j]) return; ui[i] = uj[j] = 1; pair.push([g.a[i], left[j]]); });
      pair.forEach(([a, b]) => { const w = what(a, b); out.push({ st: w.length ? 'doi' : 'giong', item: b.item || a.item, a, b, what: w }); });
      g.a.forEach((a, i) => { if (!ui[i]) out.push({ st: 'bo', item: a.item, a, b: null, what: ['REV mới không còn mã này'] }); });
      left.forEach((b, j) => { if (!uj[j]) out.push({ st: 'them', item: b.item, a: null, b, what: ['Mã mới'] }); });
    });
    const o = { bo: 0, doi: 1, them: 2, giong: 3 };
    return out.sort((x, y) => o[x.st] - o[y.st] || String(x.item).localeCompare(String(y.item), 'en', { numeric: true }));
  };

  /* ---------- 2. Từng sheet ---------- */
  const words = p => { const m = new Map(); p.items.forEach(t => { const k = norm(t.s); if (k) m.set(k, (m.get(k) || 0) + 1); }); return m; };
  const sim = (a, b) => { let n = 0, s = 0; a.forEach((c, k) => { n += c; s += Math.min(c, b.get(k) || 0); }); let m = 0; b.forEach(c => { m += c; }); return n + m ? 2 * s / (n + m) : 1; };
  /** Ghép sheet cũ với sheet mới theo nội dung, giữ thứ tự (chèn thêm sheet ở giữa vẫn đúng). Trả [[i cũ | -1, j mới | -1]] */
  S.pairPages = function (A, B) {
    const wa = A.map(words), wb = B.map(words), n = A.length, m = B.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), C = Array.from({ length: n }, () => new Float64Array(m));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const s = Math.abs(i - j) > Math.abs(n - m) + 8 ? 0 : sim(wa[i], wb[j]); C[i][j] = s > 0.35 ? s + (i === j ? 0.02 : 0) : 0; }
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.max(D[i - 1][j], D[i][j - 1], C[i - 1][j - 1] ? D[i - 1][j - 1] + C[i - 1][j - 1] : 0);
    const o = []; let i = n, j = m;
    while (i || j) { if (i && j && C[i - 1][j - 1] && Math.abs(D[i][j] - D[i - 1][j - 1] - C[i - 1][j - 1]) < 1e-9) o.push([--i, --j]); else if (j && (!i || D[i][j - 1] >= D[i - 1][j])) o.push([-1, --j]); else o.push([--i, -1]); }
    return o.reverse();
  };
  const med = L => { L.sort((a, b) => a - b); return L.length ? L[L.length >> 1] : 0; };
  /* bản vẽ in lại có thể lệch cả trang: lấy độ lệch chung từ các chữ chỉ có một lần trên sheet */
  function shift(a, b) { const u = p => { const m = new Map(); p.items.forEach(t => { const k = norm(t.s); m.set(k, m.has(k) ? null : t); }); return m; }, x = u(a), y = u(b), dx = [], dy = []; y.forEach((t, k) => { const o = x.get(k); if (t && o && k.length > 2) { dx.push(t.x - o.x); dy.push(t.y - o.y); } }); return dx.length < 6 ? [0, 0] : [med(dx), med(dy)]; }
  const box = t => t.rot ? [t.x - t.size, t.y - t.w, t.x, t.y] : [t.x, t.y - t.size, t.x + t.w, t.y + t.size * 0.2];
  const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  const near = (a, b, d) => a[0] - d < b[2] && b[0] - d < a[2] && a[1] - d < b[3] && b[1] - d < a[3];
  /* gộp các chữ rời thành câu, các dòng thành một ghi chú */
  function notes(L) {
    let G = L.map(t => ({ box: box(t), t: [t], size: t.size, rot: t.rot }));
    for (let go = true; go;) { go = false; for (let i = 0; i < G.length && !go; i++) for (let j = i + 1; j < G.length; j++) if (G[i].rot === G[j].rot && near(G[i].box, G[j].box, Math.max(G[i].size, G[j].size) * 0.9)) { G[i] = { box: join(G[i].box, G[j].box), t: G[i].t.concat(G[j].t), size: Math.max(G[i].size, G[j].size), rot: G[i].rot }; G.splice(j, 1); go = true; break; } }
    return G.map(g => { const T = g.t.slice().sort((a, b) => g.rot ? (Math.abs(a.x - b.x) > a.size * 0.5 ? a.x - b.x : b.y - a.y) : (Math.abs(a.y - b.y) > a.size * 0.5 ? a.y - b.y : a.x - b.x)); return { text: T.map(t => t.s.trim()).join(' ').replace(/\s+/g, ' '), box: g.box }; }).sort((a, b) => a.box[1] - b.box[1]);
  }
  function lostText(from, to, dx, dy) { const m = new Map(); to.items.forEach(t => { const k = norm(t.s); (m.get(k) || m.set(k, []).get(k)).push(t); }); return from.items.filter(t => { const L = m.get(norm(t.s)); return norm(t.s) && !(L && L.some(u => Math.abs(u.x - t.x - dx) < 4 && Math.abs(u.y - t.y - dy) < 4)); }); }
  function lostSegs(from, to, dx, dy) {
    const g = new Map(), Q = 3, id = (x, y) => x * 100003 + y;
    to.segs.forEach(s => { const x = Math.round((s[0] + s[2]) / 2 / Q), y = Math.round((s[1] + s[3]) / 2 / Q), k = id(x, y); (g.get(k) || g.set(k, []).get(k)).push(s); });
    return from.segs.filter(s => {
      const mx = (s[0] + s[2]) / 2 + dx, my = (s[1] + s[3]) / 2 + dy, len = Math.hypot(s[2] - s[0], s[3] - s[1]); if (len < 0.8) return false; const x = Math.round(mx / Q), y = Math.round(my / Q);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const L = g.get(id(x + i, y + j)); if (L && L.some(u => Math.abs((u[0] + u[2]) / 2 - mx) < 1.6 && Math.abs((u[1] + u[3]) / 2 - my) < 1.6 && Math.abs(Math.hypot(u[2] - u[0], u[3] - u[1]) - len) < 1.6 && Math.abs(Math.abs(u[2] - u[0]) - Math.abs(s[2] - s[0])) < 2)) return false; }
      return true;
    });
  }
  /* nét đổi gom thành ô: dùng lưới 14 điểm nên nhanh cả khi có hàng nghìn nét */
  function patches(segs) {
    const Q = 14, cell = new Map(); segs.forEach(s => { const n = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / Q)); for (let i = 0; i <= n; i++) { const x = Math.floor((s[0] + (s[2] - s[0]) * i / n) / Q), y = Math.floor((s[1] + (s[3] - s[1]) * i / n) / Q), k = x + ',' + y; const c = cell.get(k) || cell.set(k, { x, y, n: 0, b: null }).get(k); if (!i) c.n++; const b = [Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3])]; c.b = c.b ? join(c.b, b) : b; } });
    const seen = new Set(), out = [];
    cell.forEach((c0, k0) => { if (seen.has(k0)) return; const st = [c0]; seen.add(k0); let b = null, n = 0; while (st.length) { const c = st.pop(); b = b ? join(b, c.b) : c.b; n += c.n; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = (c.x + i) + ',' + (c.y + j), d = cell.get(k); if (d && !seen.has(k)) { seen.add(k); st.push(d); } } } out.push({ box: b, n }); });
    return out;
  }
  /** So mọi sheet. marks = các mã trong bảng vật tư, để ghi mã nằm cạnh chỗ sửa. */
  S.diffPages = function (A, B, marks) {
    const P = S.pairPages(A, B), R = [], M = new Set((marks || []).map(norm));
    P.forEach(([i, j]) => {
      if (i < 0) return R.push({ st: 'them', old: 0, neu: j + 1, add: [], del: [], ink: [], inkDel: [] });
      if (j < 0) return R.push({ st: 'bo', old: i + 1, neu: 0, add: [], del: [], ink: [], inkDel: [] });
      const a = A[i], b = B[j], [dx, dy] = shift(a, b);
      if (a.scanned || b.scanned) return R.push({ st: 'scan', old: i + 1, neu: j + 1, add: [], del: [], ink: [], inkDel: [] });
      R.push({ st: 'so', old: i + 1, neu: j + 1, dx, dy, add: lostText(b, a, -dx, -dy), del: lostText(a, b, dx, dy), ink: patches(lostSegs(b, a, -dx, -dy)), inkDel: patches(lostSegs(a, b, dx, dy)) });
    });
    /* chỗ đổi giống nhau trên phần lớn sheet là khung tên (số REV, ngày phát hành): bỏ qua */
    const so = R.filter(r => r.st === 'so'), lim = Math.max(3, so.length * 0.4), cnt = new Map(), kT = t => Math.round(t.x / 12) + ',' + Math.round(t.y / 12), kB = p => 'b' + Math.round((p.box[0] + p.box[2]) / 30) + ',' + Math.round((p.box[1] + p.box[3]) / 30);
    so.forEach(r => { const s = new Set(); r.add.concat(r.del).forEach(t => s.add(kT(t))); r.ink.concat(r.inkDel).forEach(p => s.add(kB(p))); s.forEach(k => cnt.set(k, (cnt.get(k) || 0) + 1)); });
    so.forEach(r => {
      const T = t => (cnt.get(kT(t)) || 0) < lim, I = p => (cnt.get(kB(p)) || 0) < lim && (p.n >= 3 || Math.hypot(p.box[2] - p.box[0], p.box[3] - p.box[1]) > 12);
      r.add = notes(r.add.filter(T)); r.del = notes(r.del.filter(T)); r.ink = r.ink.filter(I); r.inkDel = r.inkDel.filter(I);
      const txt = L => L.map(n => key(n.text)).sort().join('|'), moved = txt(r.add) && txt(r.add) === txt(r.del); r.moved = moved && !r.ink.length && !r.inkDel.length;
      const W = B[r.neu - 1].W, H = B[r.neu - 1].H, inside = p => p.box[2] > 0 && p.box[3] > 0 && p.box[0] < W && p.box[1] < H; r.ink = r.ink.filter(inside); r.inkDel = r.inkDel.filter(inside);
      r.st = r.moved || !(r.add.length || r.del.length || r.ink.length || r.inkDel.length) ? 'giong' : r.add.length || r.del.length || r.ink.concat(r.inkDel).some(p => p.n > 2) ? 'doi' : 'net';
      const big = r.ink.concat(r.inkDel).some(p => p.n > 2); if (big) { r.ink = r.ink.filter(p => p.n > 2); r.inkDel = r.inkDel.filter(p => p.n > 2); }
      const Z = r.add.concat(r.ink).map(n => n.box), Y = r.del.concat(r.inkDel).map(n => n.box), pick = (p, L) => p.items.filter(t => M.has(norm(t.s)) && L.some(z => near(box(t), z, 45))).map(t => norm(t.s));
      r.marks = r.st === 'doi' ? [...new Set(pick(B[r.neu - 1], Z).concat(pick(A[r.old - 1], Y)))] : [];
    });
    return R;
  };

  /* ---------- 3. File nesting (báo cáo tiếng Việt, và Bystronic "Job list") ---------- */
  function lines(p) { const L = []; p.items.slice().sort((a, b) => a.y - b.y || a.x - b.x).forEach(t => { const l = L[L.length - 1]; if (l && Math.abs(l.y - t.y) < 3) l.t.push(t); else L.push({ y: t.y, t: [t] }); }); L.forEach(l => { l.t.sort((a, b) => a.x - b.x); l.s = l.t.map(t => t.s).join(' '); }); return L; }
  const glue = (a, b) => !a ? b : /[-\/&_]$/.test(a) || /^[-\/&_]/.test(b) ? a + b : a + ' ' + b;
  S.titleInfo = function (s) {
    s = norm(s).replace(/\.PDF$/, ''); const t = /\bPL\s*-?\s*(\d+(?:\.\d+)?)/.exec(s), d = /(?:^|\s)(\d{1,2})[\s._]+(\d{1,2})[\s-]*$/.exec(s), g = /\b(S\d{3}\s?[A-Z0-9]*|Q\d{3}[A-Z]*|SS\s?\d{3}L?|A\d{2,3})\b/.exec(s);
    return { thk: t ? +t[1] : 0, jobs: [...new Set((s.match(/JEN[\s-]*\d{4}(?:\s*[-,&+]\s*\d{4}(?!\d))*/g) || []).flatMap(x => x.match(/\d{4}/g).map(n => 'JEN' + n)))], al: (/AL[\s-]*(\d{4})/.exec(s) || [])[1] || '', grade: g ? g[1] : '', rev: (/REV[\s.]*([0-9A-Z]{1,2})\b/.exec(s) || [])[1] || '', dm: d && +d[2] <= 12 && +d[1] <= 31 ? [+d[1], +d[2]] : null };
  };
  /** Trả {file, title, thk, date (ISO), parts:[{name, x, y, need, got}], sheets, warn} */
  S.nest = function (pages, file) {
    const R = { file, title: '', thk: 0, date: '', fmt: '', parts: [], warn: '' }, P = pages.map(lines), txt = P.map(L => L.map(l => l.s).join('\n')).join('\n');
    const add = (name, x, y, need, got) => { name = name.trim(); if (!x || !y) return; const a = Math.max(x, y), b = Math.min(x, y), o = R.parts.find(p => p.name === name && same(p.a, a, 0.2) && same(p.b, b, 0.2)); if (o) { o.got += got; o.need = Math.max(o.need, need); } else R.parts.push({ name, a, b, need, got }); };
    if (/Job list/i.test(txt) && /Part number/i.test(txt)) {
      R.fmt = 'Job list'; const L0 = P[0] || [], i = L0.findIndex(l => /^Job list/i.test(l.s.trim())); R.title = i >= 0 && L0[i + 1] ? L0[i + 1].s.trim() : ''; R.thk = num((/Thickness\s+([\d.,]+)/i.exec(txt) || [])[1]);
      const d = /(\d{1,2})\.(\d{1,2})\.(20\d\d)/.exec(txt); if (d) R.date = d[3] + '-' + d[2].padStart(2, '0') + '-' + d[1].padStart(2, '0');
      let c = null; const end = () => { if (c) add(c.name, c.x, c.y, c.need, c.got); c = null; };
      P.forEach(L => L.forEach(l => {
        const hd = l.t.find(t => /^Part number/i.test(t.s)); if (hd) { end(); c = { x0: 0, name: '', x: 0, y: 0, need: 0, got: 0, on: false }; return; } if (!c) return;
        if (/^Cutting plans/i.test(l.s.trim())) return end();
        const nm = l.t.find(t => /^Name$/i.test(t.s.trim())); if (nm) { c.on = true; c.x0 = nm.x + 30; } if (l.t.some(t => /^Description/i.test(t.s))) c.on = false;
        const right = l.t.find(t => /^(Debi|Dimension|Area|Weight)/i.test(t.s)), rx = right ? right.x - 4 : 1e9;
        if (c.on) c.name = glue(c.name, l.t.filter(t => t !== nm && t.x > c.x0 && t.x < rx).map(t => t.s.trim()).join(' ').trim());
        let m = /Debi\s*\/\s*Credi\s+(\d+)\s*\/\s*(\d+)/i.exec(l.s); if (m) { c.need = +m[1]; c.got = +m[2]; } m = /Dimension X\s+([\d.,]+)/i.exec(l.s); if (m) c.x = num(m[1]); m = /Dimension Y\s+([\d.,]+)/i.exec(l.s); if (m) c.y = num(m[1]);
      })); end();
    } else if (/Thông tin tấm|Kích thước tấm|linh ki/i.test(txt.replace(/\s+/g, ' ')) && /\d+\s*\/\s*\d+/.test(txt)) {
      R.fmt = 'Báo cáo nesting'; R.title = (P[0] && P[0][0] ? P[0][0].s : '').trim(); const d = /(20\d\d)-(\d\d)-(\d\d)/.exec(txt); if (d) R.date = d[0];
      R.thk = num((/dày tấm:\s*([\d.,]+)/i.exec(txt.replace(/\s+/g, ' ').replace(/Đ ộ/g, 'Độ')) || [])[1]); let cyc = 1, col = [160, 335, 425], cur = null; const end = () => { if (cur) { const m = /([\d.,]+)\s*mm\s*\*\s*([\d.,]+)\s*mm/i.exec(cur.size.replace(/\s+/g, '')); if (m) add(cur.name, num(m[1]), num(m[2]), cur.need, cur.got * cur.cyc); } cur = null; };
      P.forEach((L, pi) => { if (cur) end(); L.forEach((l, li) => {
        const t = l.s.replace(/\s+/g, ' '); if (!li && t.trim().slice(0, 12) === R.title.replace(/\s+/g, ' ').slice(0, 12)) return;
        if (/B ?ố c ?ục/i.test(t) || /^\d+ ?\/ ?\d+ .*20\d\d-/.test(t.trim())) return end(); if (/T ?ên linh ki/i.test(t)) { end(); const h = l.t.find(k => /^Hình/i.test(k.s)), w = l.t.find(k => /^tr/i.test(k.s)), n = l.t.filter(k => k.x > (w ? w.x + 60 : 420))[0]; col = [(h ? h.x : 166) - 4, (w ? w.x : 340) - 5, (n ? n.x : 433) - 5]; return; }
        const cy = l.t.map(k => /^công:\s*(\d+)/i.exec(k.s.trim())).find(Boolean); if (cy) { cyc = +cy[1] || 1; return; } if (/:/.test(l.s) && !/\d+\s*\/\s*\d+\s*$/.test(l.s)) return;
        const q = /^(\d+)\s*\/\s*(\d+)$/.exec(l.t.filter(k => k.x >= col[2]).map(k => k.s).join('').trim()), nm = l.t.filter(k => k.x < col[0]).map(k => k.s).join('').trim(), sz = l.t.filter(k => k.x >= col[0] && k.x < col[1]).map(k => k.s).join('').trim();
        if (q) { end(); cur = { name: nm, size: sz, got: +q[1], need: +q[2], cyc }; } else if (cur) { cur.name = glue(cur.name, nm); cur.size += sz; }
      }); }); end();
    } else R.warn = 'Không nhận ra dạng file nesting';
    if (!R.warn && !R.parts.length) R.warn = 'File không ghi tên và cỡ chi tiết';
    const ti = S.titleInfo(R.title || file), fi = S.titleInfo(file); R.jobs = [...new Set(ti.jobs.concat(fi.jobs))]; R.al = ti.al || fi.al; R.thk = R.thk || ti.thk || fi.thk; R.rev = ti.rev || fi.rev; R.name = R.title || file.replace(/\.pdf$/i, '');
    return R;
  };
  /** Một chi tiết nesting có phải mã r của bản vẽ không: 'ma' (đúng tên), 'co' (đúng độ dày và khổ), '' (không). */
  S.isPart = function (r, p, thk) {
    if (!r || r.kind !== 'plate' || (thk && r.thk && !same(thk, r.thk, 0.05))) return '';
    const it = key(r.item), size = r.a && r.b && same(r.a, p.a, 2) && same(r.b, p.b, 2) || r.dia && same(r.dia, p.a, 2) && same(r.dia, p.b, 2), m = /(\d{4})-S\d+[A-Z]?-([\d&,\/]+)/.exec(norm(p.name).replace(/\s/g, ''));
    if (it && /[A-Z]/.test(it) && norm(p.name).split(/[^A-Z0-9]+/).includes(it)) return size ? 'ma' : 'ma?';
    if (m && /^\d+$/.test(it) && key(r.dwg).endsWith(m[1])) { if (m[2].split(/[&,]/).some(x => x.split('/')[0] === it)) return size ? 'ma' : 'ma?'; return ''; }
    return size ? 'co' : '';
  };
  /** Nối kết quả so REV với các file nesting. Ghi vào từng dòng: nest = [{f, p, how, side}], tt = kết luận, lv = red|warn|ok|'' */
  S.link = function (D, N, revDate) {
    const jen = new Set(D.flatMap(d => (norm((d.b || d.a).dwg).match(/JEN[\s-]*\d{4}/g) || []).map(key)));
    N.forEach(f => { f.parts.forEach(p => { p.hit = []; }); f.other = !!(jen.size && f.jobs && f.jobs.length && !f.jobs.some(j => jen.has(j))); }); // nesting của JEN khác thì không tính, dù khổ tấm trùng
    N = N.filter(f => !f.other);
    D.forEach(d => {
      d.nest = []; const pl = (d.b || d.a).kind === 'plate' || (d.a && d.a.kind === 'plate'); d.lv = ''; d.tt = ''; if (!pl) return;
      N.forEach(f => f.parts.forEach(p => { const x = S.isPart(d.a, p, f.thk), y = S.isPart(d.b, p, f.thk), sure = h => h === 'ma' || h === 'co'; if (!x && !y) return; const side = sure(x) && sure(y) ? 'ca' : sure(y) ? 'moi' : sure(x) ? 'cu' : 'ma?'; d.nest.push({ f, p, how: (y || x)[0] === 'm' ? 'ma' : 'co', side }); p.hit.push(d.item); }));
      if (d.nest.some(n => n.how === 'ma')) d.nest = d.nest.filter(n => n.how === 'ma');
      const cu = d.nest.filter(n => n.side === 'cu'), moi = d.nest.filter(n => n.side === 'moi' || n.side === 'ca'), unk = d.nest.filter(n => n.side === 'ma?'), got = L => L.reduce((s, n) => s + n.p.got, 0), cut = L => L.some(n => n.f.cut && n.f.cut.cut > 0) ? 'cắt' : 'nesting', late = n => !revDate || !n.f.date || n.f.date >= revDate, set = (lv, tt) => { d.lv = lv; d.tt = tt; };
      if (!N.length) return;
      if (d.st === 'bo') return d.nest.length ? set('red', 'Đã ' + cut(d.nest) + ' ' + got(d.nest) + ', REV mới bỏ mã này') : set('', 'Chưa thấy trong nesting');
      if (d.st === 'them') return moi.length ? set('ok', 'Đã ' + cut(moi) + ' ' + got(moi)) : set('warn', 'Chưa nesting');
      if (cu.length) return set('red', 'Đã ' + cut(cu) + ' ' + got(cu) + ' theo REV cũ' + (moi.length ? ', đã có thêm bản theo REV mới' : ''));
      if (unk.length && !moi.length) return set('warn', 'Có trong nesting nhưng khổ khác bản vẽ, xem lại');
      if (!moi.length) return set(d.st === 'doi' ? 'warn' : '', 'Chưa thấy trong nesting');
      const need = d.b.qty || 0, g = got(moi), sl = need && g < need ? ', cần ' + need : '';
      if (d.st === 'doi' && !moi.every(late)) return set('warn', 'Đã ' + cut(moi) + ' ' + g + ' trước ngày có REV mới, kiểm lại phần đổi' + sl);
      set(sl ? 'warn' : 'ok', 'Đã ' + cut(moi) + ' ' + g + sl);
    });
    return D;
  };

  /* ---------- 4. File QUẢN LÝ CUTTING: số tấm yêu cầu, đã cắt của từng file nesting ---------- */
  const flat = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
  S.cutRows = function (sheets) {
    const C = { dept: /^phong$/, job: /^ma du an$/, desc: /^mieu ta/, thk: /chieu day/, need: /^so (tam|part) yeu cau/, cut: /^da cat/, st: /^tinh trang$/ }, out = [];
    sheets.forEach(s => {
      let h = null, r0 = 0; for (let i = 0; i < Math.min(15, s.rows.length) && !h; i++) { const f = s.rows[i].map(flat); if (f.indexOf('stt') < 0) continue; h = {}; r0 = i; Object.keys(C).forEach(k => { h[k] = f.findIndex(x => C[k].test(x)); }); }
      if (!h || h.desc < 0 || h.cut < 0 || h.need < 0) return;
      s.rows.slice(r0 + 1).forEach(r => { const d = String(r[h.desc] == null ? '' : r[h.desc]).trim(); if (!d || (h.dept >= 0 && !/PSD/i.test(String(r[h.dept])))) return; out.push({ desc: d, key: key(d), job: h.job >= 0 ? String(r[h.job]) : '', thk: h.thk >= 0 ? num(r[h.thk]) : 0, need: num(r[h.need]), cut: num(r[h.cut]), done: h.st >= 0 && /^close/i.test(String(r[h.st]).trim()) }); });
    });
    return out;
  };
  S.linkCut = function (N, rows) { N.forEach(f => { const ks = [key(f.name), key(f.file.replace(/\.pdf$/i, ''))].filter(k => k.length > 8), L = rows.filter(r => r.key.length > 8 && ks.some(k => k === r.key || (Math.min(k.length, r.key.length) >= 14 && (k.startsWith(r.key) || r.key.startsWith(k)))) && (!r.thk || !f.thk || same(r.thk, f.thk, 0.05))); f.cut = L.length ? { need: L.reduce((s, r) => s + r.need, 0), cut: L.reduce((s, r) => s + r.cut, 0), done: L.every(r => r.done) } : null; }); };
})(typeof window !== 'undefined' ? window : globalThis);
