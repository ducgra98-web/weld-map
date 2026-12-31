/* Đọc bản vẽ dùng chung cho các trang trong bộ công cụ (v1.0).
   - Đọc PDF bằng pdf.js, tách bảng MTO/BOM bằng đúng lõi đọc AFC của Steel Plate Cutting (tải từ ../steel-cutting/).
   - Kho bản vẽ trên máy (IndexedDB 'fabtools-banve'): giữ PDF đã nạp và bảng vật tư đã đọc, theo mã SHA-256 của tệp.
   - Đọc Kho Job (chỉ đọc). Không có lệnh nào gửi bản vẽ ra ngoài. */
(function () {
  'use strict';
  const HERE = (document.currentScript && document.currentScript.src) || location.href, U = p => new URL(p, HERE).href;
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  const js = (src, sri) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; if (sri) { s.integrity = sri; s.crossOrigin = 'anonymous'; } s.onload = ok; s.onerror = () => { s.remove(); no(new Error('không tải được ' + src)); }; document.head.appendChild(s); });

  let pdfP = null, engP = null;
  function pdfLib() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return pdfP = pdfP || (async () => {
      await js(CDN + 'pdf.min.js', 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e');
      const wk = await (await fetch(CDN + 'pdf.worker.min.js', { integrity: 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2' })).text();
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([wk], { type: 'text/javascript' }));
      return window.pdfjsLib;
    })().catch(e => { pdfP = null; throw e; });
  }
  /* Lõi đọc AFC chạy trong một khung ẩn riêng để không đụng biến của trang đang mở */
  let engVer = '';
  function engine() {
    return engP = engP || (async () => {
      const html = await (await fetch(U('../steel-cutting/index.html'), { cache: 'no-cache' })).text();
      const re = /<script>([\s\S]*?)<\/script>/g; let m, code = '';
      while ((m = re.exec(html))) if (/const SPC = \{\}/.test(m[1])) { code = m[1]; break; }
      if (!code) throw new Error('không thấy lõi đọc AFC trong Steel Plate Cutting');
      engVer = (await sha(new TextEncoder().encode(code))).slice(0, 10);
      const f = document.createElement('iframe'); f.hidden = true; f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f);
      const s = f.contentDocument.createElement('script'); s.textContent = code; f.contentDocument.head.appendChild(s);
      if (!f.contentWindow.SPC) throw new Error('không nạp được lõi đọc AFC');
      return f.contentWindow.SPC;
    })().catch(e => { engP = null; throw e; });
  }
  async function sha(buf) { const h = await crypto.subtle.digest('SHA-256', buf); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''); }

  const MUL = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  async function readVectors(page, vp, O) {
    const ol = await page.getOperatorList(), segs = [], stack = [], pics = segs.pics = []; let ctm = [1, 0, 0, 1, 0, 0], lw = 1, pid = 0;
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i];
      if (fn === O.save) stack.push([ctm, lw]);
      else if (fn === O.restore) { const t = stack.pop(); if (t) [ctm, lw] = t; }
      else if (fn === O.transform) ctm = MUL(ctm, a);
      else if (fn === O.setLineWidth) lw = a[0];
      else if (fn === O.paintFormXObjectBegin) { stack.push([ctm, lw]); if (a[0]) ctm = MUL(ctm, a[0]); }
      else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject || fn === O.paintImageMaskXObject || fn === O.paintJpegXObject) { const M = MUL(vp.transform, ctm), X = [M[4], M[4] + M[0], M[4] + M[2], M[4] + M[0] + M[2]], Y = [M[5], M[5] + M[1], M[5] + M[3], M[5] + M[1] + M[3]]; pics.push([Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]); }
      else if (fn === O.paintFormXObjectEnd) { const t = stack.pop(); if (t) [ctm, lw] = t; }
      else if (fn === O.constructPath) {
        const M = MUL(vp.transform, ctm), ew = Math.round(lw * Math.sqrt(Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2])) * 1e5) / 1e5;
        const P = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
        let cur = null, st = null, k = 0; pid++;
        const seg = (p, q) => segs.push([+p[0].toFixed(3), +p[1].toFixed(3), +q[0].toFixed(3), +q[1].toFixed(3), ew, pid]);
        const bez = (p0, c1, c2, p3) => { let prev = p0; for (let n = 1; n <= 6; n++) { const s = n / 6, u = 1 - s, q = [0, 1].map(d => u * u * u * p0[d] + 3 * u * u * s * c1[d] + 3 * u * s * s * c2[d] + s * s * s * p3[d]); seg(prev, q); prev = q; } };
        const co = a[1];
        for (const op of a[0]) {
          if (op === O.moveTo) { cur = st = P(co[k], co[k + 1]); k += 2; }
          else if (op === O.lineTo) { const q = P(co[k], co[k + 1]); k += 2; if (cur) seg(cur, q); cur = q; }
          else if (op === O.curveTo) { const c1 = P(co[k], co[k + 1]), c2 = P(co[k + 2], co[k + 3]), q = P(co[k + 4], co[k + 5]); k += 6; if (cur) bez(cur, c1, c2, q); cur = q; }
          else if (op === O.curveTo2) { const c = P(co[k], co[k + 1]), q = P(co[k + 2], co[k + 3]); k += 4; if (cur) bez(cur, cur, c, q); cur = q; }
          else if (op === O.curveTo3) { const c = P(co[k], co[k + 1]), q = P(co[k + 2], co[k + 3]); k += 4; if (cur) bez(cur, c, q, q); cur = q; }
          else if (op === O.closePath) { if (cur && st && (cur[0] !== st[0] || cur[1] !== st[1])) seg(cur, st); cur = st; }
          else if (op === O.rectangle) { const x = co[k], y = co[k + 1], w = co[k + 2], h = co[k + 3]; k += 4; const p = [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)]; p.forEach((q, n) => seg(q, p[(n + 1) % 4])); cur = st = p[0]; }
        }
      }
    }
    return segs;
  }
  /** Đọc mọi trang: chữ (vị trí, cỡ, hướng) và nét. opt.text = chỉ đọc chữ; opt.vec(chữ) = trang nào cần đọc nét; opt.say(n, tổng). Trả {pages, doc}. */
  async function readPages(name, buf, opt) {
    opt = opt || {}; const L = await pdfLib(), doc = await L.getDocument({ data: new Uint8Array(buf).slice(), isEvalSupported: false }).promise, pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      if (opt.say) opt.say(n, doc.numPages);
      const page = await doc.getPage(n), vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent(), items = [];
      tc.items.forEach(it => {
        if (!it.str || !it.str.trim()) return;
        const m = MUL(vp.transform, it.transform), ang = Math.atan2(m[1], m[0]), size = Math.hypot(m[2], m[3]) || Math.hypot(m[0], m[1]);
        items.push({ s: it.str, x: m[4], y: m[5], size: Math.round(size * 100) / 100, rot: Math.abs(Math.sin(ang)) > 0.7 ? 90 : 0, w: it.width || it.str.length * size * 0.55 });
      });
      const vec = !opt.text && (!opt.vec || opt.vec(items)), segs = vec ? await readVectors(page, vp, L.OPS) : [], boxes = []; // boxes: vùng ảnh và tem ghi chú dán trên bản vẽ
      if (vec) { (segs.pics || []).forEach(b => { if (b[2] - b[0] < 0.6 * vp.width) boxes.push(b.map(v => +v.toFixed(1))); }); delete segs.pics; try { (await page.getAnnotations()).forEach(a => { if (!a.rect || a.subtype === 'Link' || a.subtype === 'Popup') return; const p = vp.convertToViewportRectangle(a.rect), b = [Math.min(p[0], p[2]), Math.min(p[1], p[3]), Math.max(p[0], p[2]), Math.max(p[1], p[3])]; if (b[2] - b[0] < 0.6 * vp.width) boxes.push(b.map(v => +v.toFixed(1))); }); } catch (e) { } }
      pages.push({ file: name, page: n, filePage: n, W: vp.width, H: vp.height, items, segs, boxes, scanned: items.length < 5 });
      page.cleanup();
    }
    if (!opt.keep) { try { doc.destroy(); } catch (e) { } return { pages }; }
    return { pages, doc };
  }

  /* ---------- REV và số bản vẽ theo tên tệp (tên tệp đúng hơn khung tên khi REV mới viết tay đè lên) ---------- */
  function revOf(name) { const m = /rev(?:ision)?[\s._-]*([0-9]{1,2}|[A-Z])(?![A-Z0-9])/i.exec(String(name || '').replace(/_/g, ' ')); return m ? m[1].toUpperCase() : ''; }
  function dwgOf(name) { const s = String(name || '').toUpperCase(), m = /(?:JEN|AL)[\s_-]*\d{4}[A-Z0-9-]*?-(?:DES|DWG|DRG|SK|FAB)-?\d{2,5}/.exec(s) || /(?:JEN|AL)[\s_-]*\d{4}/.exec(s); return m ? m[0].replace(/[\s_]+/g, '-') : ''; }
  const revNo = r => /^\d+$/.test(r) ? +r + 100 : r ? r.charCodeAt(0) - 64 : -1; // REV chữ (A, B…) phát hành trước REV số

  /** Bảng vật tư chuẩn hóa từ lõi đọc AFC. */
  async function bomOf(pages, name) {
    const S0 = await engine(), S = S0.defaultSettings(), A = S0.analyse(pages, S); let P = [];
    try { P = S0.buildPlates(A, S, []); } catch (e) { console.warn('buildPlates', e); }
    return { ver: engVer, rows: rowsFrom(A, P, name) };
  }
  /** Từ kết quả của lõi đọc AFC (A = analyse, P = buildPlates) ra bảng vật tư chung. */
  function rowsFrom(A, P, name) {
    const byRow = new Map(P.map(p => [p.mto, p]));
    return (A.mto || []).map(r => {
      const p = byRow.get(r), g = p && p.geom, a = +r.a || (g && +g.L) || 0, b = +r.b || (g && +g.W) || 0;
      return { item: String(r.item || ''), desc: String(r.desc || ''), raw: String(r.raw || ''), kind: r.kind && r.kind.plate ? 'plate' : r.kind && /profile|pipe/i.test(r.kind.why || '') ? 'profile' : 'other', shape: (r.kind && r.kind.shape) || '',
        thk: +r.thk || 0, a: Math.max(a, b), b: Math.min(a, b), len: +r.len || 0, dia: +r.dia || 0, qty: r.qty == null ? null : +r.qty, unit: r.unit || '', mat: String(r.material || ''), dwg: String(r.drawingNo || dwgOf(name)), page: r.page, sheet: r.sheet || r.page,
        x: r.x, y: r.y, redline: r.redline || '', det: p ? { pages: [...new Set([p.srcPage].concat(p.calloutPages || []))], page: p.srcPage, xy: p.srcXY, holes: (g.holes || []).map(h => [+(+h.d || 0).toFixed(1), h.x == null ? null : +h.x.toFixed(1), h.y == null ? null : +h.y.toFixed(1)]), cut: (g.cutouts || []).length + (g.slots || []).length, out: g.type === 'POLY' && g.poly ? g.poly.map(v => [Math.round(v.x), Math.round(v.y)]) : null, L: +g.L || 0, W: +g.W || 0 } : null };
    });
  }

  /* ---------- Kho bản vẽ trên máy ---------- */
  const DB = 'fabtools-banve', KEEP = 60, MAXB = 700 * 1048576;
  let dbP = null;
  function db() { return dbP = dbP || new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('pdf', { keyPath: 'hash' }); d.createObjectStore('bom', { keyPath: 'hash' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; no(r.error); }; }); }
  const tx = (st, mode, fn) => db().then(d => new Promise((ok, no) => { const t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }));
  const all = st => tx(st, 'readonly', s => s.getAll()).then(x => x || []).catch(() => []);
  const one = (st, k) => tx(st, 'readonly', s => s.get(k)).catch(() => null);
  /* Bản vẽ spool GE của Piping WM mỗi lần nạp vài chục tệp nên để riêng nhóm (grp), không đẩy bản vẽ của công cụ khác ra khỏi kho. */
  const GRP = { n: 400, b: 400 * 1048576 }; let swT = null;
  async function sweep() {
    const L = (await all('pdf')).sort((a, b) => b.at - a.at), c = {};
    for (const r of L) { const g = r.grp || '', o = c[g] = c[g] || { n: 0, b: 0 }; o.b += r.size || 0; if (o.n++ && (o.n > (g ? GRP.n : KEEP) || o.b > (g ? GRP.b : MAXB))) await forget(r.hash); }
  }
  /** Nhớ một bản vẽ vừa nạp: để công cụ khác mở lại mà không phải chọn tệp. */
  async function remember(buf, name, info) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), hash = await sha(u), old = await one('pdf', hash);
    const rec = Object.assign({ hash, name, rev: revOf(name), dwg: dwgOf(name), job: localStorage.getItem('fabtools-curjob') || '', by: {} }, old || {}, { at: Date.now(), size: u.length }); if (name) rec.name = name;
    if (info && info.grp && !old) rec.grp = info.grp; else if (rec.grp && info && info.tool && info.tool !== rec.grp) delete rec.grp;
    if (info && info.job) rec.job = info.job; if (info && info.tool) rec.by = Object.assign({}, rec.by, { [info.tool]: Date.now() }); if (!rec.data) rec.data = new Blob([u], { type: 'application/pdf' });
    await tx('pdf', 'readwrite', s => s.put(rec));
    if (rec.grp) { clearTimeout(swT); swT = setTimeout(() => sweep().catch(() => { }), 1500); } else await sweep(); return rec;
  }
  async function forget(hash) { await tx('pdf', 'readwrite', s => s.delete(hash)); await tx('bom', 'readwrite', s => s.delete(hash)); }
  /** Bảng vật tư của một bản vẽ: đọc một lần, lần sau lấy lại. Lõi đọc AFC đổi thì đọc lại. */
  async function bom(buf, name, opt) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), hash = await sha(u); await engine();
    const c = await one('bom', hash); if (c && c.ver === engVer && !(opt && opt.pages)) return Object.assign({ hash }, c);
    const r = opt && opt.pages && opt.pages.length ? { pages: opt.pages } : await readPages(name, u, opt), B = await bomOf(r.pages, name), rec = { hash, ver: B.ver, name, at: Date.now(), n: r.pages.length, scan: r.pages.filter(p => p.scanned).length, rows: B.rows };
    await putBom(rec); return Object.assign({}, c || {}, rec);
  }
  async function putBom(rec) { const o = await one('bom', rec.hash); await tx('bom', 'readwrite', s => s.put(Object.assign({}, o || {}, rec))).catch(() => { }); }
  /** Bảng vật tư dạng của Weld Map và Heat Trace: {item, desc, qty, size, spec, material, sheets, nonWelded, src}. Bảng đã sửa tay ở Weld Map được ưu tiên. */
  function toWm(rec) {
    if (rec.wm && rec.wm.length) return rec.wm.map(r => Object.assign({}, r));
    const cnt = {}, n2 = v => String(Math.round(v * 100) / 100); rec.rows.forEach(r => { cnt[r.item] = (cnt[r.item] || 0) + 1; });
    const seen = new Set(); return rec.rows.map(r => {
      const size = r.kind === 'plate' ? 'PL' + (r.thk ? n2(r.thk) : '?') + (r.a && r.b ? 'x' + n2(r.b) + 'x' + n2(r.a) : r.dia ? ' Ø' + n2(r.dia) : '') : r.kind === 'profile' ? r.desc + (r.len ? ' L=' + n2(r.len) : '') : r.len ? 'L=' + n2(r.len) : '';
      return { item: r.item, desc: r.desc, qty: r.qty == null ? 0 : r.qty, size, spec: '', material: r.mat, sheets: cnt[r.item] > 1 ? String(r.sheet || r.page) : '', nonWelded: /\b(U-?BOLTS?|BOLTS?|NUTS?|WASHERS?|ANCHORS?|GASKETS?|SCREWS?|STUDS?)\b/i.test(r.desc), src: 'AFC PDF trang ' + r.page + (r.redline ? ', sửa tay ' + r.redline : '') };
    }).filter(r => { const k = r.item + '|' + r.sheets + '|' + r.desc; if (!r.item || seen.has(k)) return false; seen.add(k); return true; });
  }

  /* ---------- Kho Job: chỉ đọc ---------- */
  const KJ = { db: 'fabtools-jobs', gh: 'fabtools-gh', repo: window.__JOBS_REPO || 'ducgra98-web/weld-map-jobs' };
  const kjCfg = () => { let c = null; try { c = JSON.parse(localStorage.getItem(KJ.gh) || 'null'); } catch (e) { } c = c || {}; return c.off ? null : { repo: c.repo || KJ.repo, token: c.token || '', api: c.api, raw: c.raw }; };
  const kjOpen = () => new Promise(ok => { let r; try { r = indexedDB.open(KJ.db); } catch (e) { return ok(null); } r.onupgradeneeded = () => { try { r.transaction.abort(); } catch (e) { } }; r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
  const kjAll = (d, st) => new Promise(ok => { try { const q = d.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); } catch (e) { ok([]); } });
  const kjGet = (c, path) => c.token ? fetch((c.api || 'https://api.github.com') + '/repos/' + c.repo + '/contents/' + path.split('/').map(encodeURIComponent).join('/'), { cache: 'no-store', headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github.raw+json' } })
    : fetch((c.raw || 'https://raw.githubusercontent.com') + '/' + c.repo + '/HEAD/' + path + '?t=' + Date.now(), { cache: 'no-store' });
  /** Danh sách Job và tệp PDF trong Kho Job (máy này + Kho Job chung). */
  async function kjPdfs() {
    const J = new Map(), F = new Map(), d = await kjOpen(); let err = '';
    if (d) { (await kjAll(d, 'jobs')).forEach(j => J.set(j.id, j)); (await kjAll(d, 'files')).forEach(f => { if (f.tool === 'pdf') F.set(f.id, f); }); d.close(); }
    const c = kjCfg();
    if (c) try { const r = await kjGet(c, 'index.json'); if (r.ok) { const o = await r.json(), cf = o.files || {}; [...F.values()].forEach(f => { if (!cf[f.id] && f.remote && !f.data) F.delete(f.id); }); Object.values(o.jobs || {}).forEach(j => { if (!J.has(j.id)) J.set(j.id, j); }); Object.values(cf).forEach(f => { if (f.tool !== 'pdf') return; const l = F.get(f.id); if (!l) F.set(f.id, Object.assign({ remote: true }, f)); else l.path = l.path || f.path; }); } else if (r.status !== 404 || !F.size) err = 'Kho Job chung trả lỗi ' + r.status; } catch (e) { err = 'Không nối được Kho Job chung'; }
    const files = [...F.values()].map(f => ({ id: f.id, job: f.job, jobName: (J.get(f.job) || {}).name || '', name: f.name, folder: f.folder || '', saved: f.saved || 0, size: f.size || 0, afc: /(^|[^A-Z])AFC([^A-Z]|$)/i.test(String(f.folder || '').split('/')[0]), _: f }));
    return { files, jobs: [...J.values()], err };
  }
  async function kjRead(x) {
    const f = x._ || x; if (f.data && !f.remote) return new Uint8Array(await f.data.arrayBuffer());
    const c = kjCfg(); if (!c) throw new Error('Kho Job chung đang tắt trên máy này');
    const r = await kjGet(c, f.path || 'jobs/' + f.job + '/pdf/' + f.id + '.pdf'); if (!r.ok) throw new Error('không tải được ' + f.name + ' từ Kho Job (' + r.status + ')'); return new Uint8Array(await r.arrayBuffer());
  }

  window.BanVe = { pdfLib, engine, sha, readPages, bomOf, rowsFrom, bom, putBom, toWm, engVer: () => engVer, remember, forget, list: () => all('pdf').then(L => L.sort((a, b) => b.at - a.at)), get: h => one('pdf', h), boms: () => all('bom'), kjPdfs, kjRead, revOf, dwgOf, revNo };
})();
