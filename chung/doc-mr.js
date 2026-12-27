/* Đọc MR dùng chung (v1.0): Heat Trace, Steel Plate Cutting và Phiếu xuất cùng gọi vào đây nên luôn dùng một MR.
   - MR là báo cáo tồn kho có sheet "Main input" (có cột Heat No, Description, Job No). Biên bản MRIR lẻ không phải MR.
   - Luôn lấy báo cáo có NGÀY BÁO CÁO mới nhất: ngày ở tên file (…_25-12-26.xlsm), không có thì ngày nhập / xuất mới nhất
     trong Main input; cùng ngày thì lấy file lưu sau. Không xét theo ngày lưu.
   - MR mới nhất từng đọc được nhớ trên máy này (IndexedDB 'fabtools-mr'), kể cả file mở từ máy hay file đã bị thay khỏi Kho Job.
     Công cụ mở sau dùng lại, khỏi tải lần nữa.
   - Kho Job chỉ đọc, không ghi. Mỗi công cụ tự lấy phần mình cần từ bảng dòng chung (rows). */
(function () {
  'use strict';
  const REPO = window.__JOBS_REPO || 'ducgra98-web/weld-map-jobs', INFO = 'fabtools-mr-info', MAIN = /main\s*input/i;
  const T = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();

  /* ---------- ngày của báo cáo ---------- */
  const okDay = t => t > 1577836800000 && t < Date.now() + 86400000;
  function nameDate(name) {
    let best = 0; const s = String(name || ''), add = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += 2000; const t = new Date(y, m - 1, d); if (m >= 1 && m <= 12 && t.getDate() === d && okDay(+t)) best = Math.max(best, +t); };
    s.replace(/(?:^|\D)(20\d\d)[-._ ](\d{1,2})[-._ ](\d{1,2})(?!\d)/g, (m, y, mo, d) => add(y, mo, d)); if (best) return best;
    s.replace(/(?:^|\D)(\d{1,2})[-._ ](\d{1,2})[-._ ](20\d\d|\d\d)(?!\d)/g, (m, d, mo, y) => add(y, mo, d)); if (best) return best;
    s.replace(/(?:^|\D)(\d\d)(\d\d)(20\d\d)(?!\d)/g, (m, d, mo, y) => add(y, mo, d)); return best;
  }
  const serial = n => new Date(Math.round((n - 25569) * 864e5)); // số ngày của Excel → mốc UTC
  function mainDay(rows, hdr) {
    const at = r => (r || []).findIndex(x => /rec.*iss.*date/i.test(T(x))); let c = at(rows[hdr]), day = 0;
    for (let i = 0; c < 0 && i < Math.min(rows.length, 41); i++) c = at(rows[i]); if (c < 0) return 0;
    for (let i = hdr + 1; i < rows.length; i++) { const v = (rows[i] || [])[c], n = v === '' || v == null ? NaN : +v; if (!(n >= 43831 && n < 80000)) continue; const u = serial(n), t = +new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); if (okDay(t) && t > day) day = t; }
    return day;
  }
  const newer = (a, b) => !b || (a.rd || 0) > (b.rd || 0) || ((a.rd || 0) === (b.rd || 0) && (a.saved || 0) >= (b.saved || 0));

  /* ---------- đọc sheet Main input ---------- */
  const dec = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&');
  const ci = L => { let n = 0; for (const c of L) n = n * 26 + (c.charCodeAt(0) - 64); return n - 1; };
  const texts = x => { const o = [], re = /<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g; let m; while ((m = re.exec(x))) o.push(dec(m[1])); return o.join(''); };
  const RX = {}, attr = (s, k) => (s.match(RX[k] = RX[k] || new RegExp('\\b' + k + '="([^"]*)"')) || [])[1];
  async function unzip(buf) {
    if (window.JSZip) { const z = await window.JSZip.loadAsync(buf); return async p => { const f = z.file(p); return f ? f.async('string') : ''; }; }
    if (window.XLSX && window.XLSX.CFB) { const z = window.XLSX.CFB.read(new Uint8Array(buf), { type: 'array' }), td = new TextDecoder(); return async p => { const f = window.XLSX.CFB.find(z, '/' + p); return f && f.content ? td.decode(new Uint8Array(f.content)) : ''; }; }
    throw new Error('chưa tải được thư viện mở file Excel');
  }
  /* định dạng ngày của ô: ô số mang định dạng ngày được ghi lại ở dates để công cụ hiện đúng ngày */
  function dateStyles(x) {
    const fmt = {}, out = []; let m, re = /<(?:\w+:)?numFmt\b([^>]*)\/?>/g; while ((m = re.exec(x))) fmt[attr(m[1], 'numFmtId')] = dec(attr(m[1], 'formatCode') || '');
    const xf = (x.match(/<(?:\w+:)?cellXfs\b[\s\S]*?<\/(?:\w+:)?cellXfs>/) || [''])[0]; re = /<(?:\w+:)?xf\b([^>]*)>/g;
    while ((m = re.exec(xf))) { const id = +attr(m[1], 'numFmtId') || 0; out.push((id >= 14 && id <= 22) || (id >= 45 && id <= 47) || (fmt[id] ? /[dmy]/i.test(fmt[id].replace(/"[^"]*"|\\.|\[[^\]]*\]|General/gi, '')) : false)); }
    return out;
  }
  async function readXlsx(buf) {
    const rd = await unzip(buf), wb = await rd('xl/workbook.xml'), rels = await rd('xl/_rels/workbook.xml.rels'), rmap = {}; let m, re = /<Relationship\b([^>]*)\/?>/g, name = '', tg = '';
    if (!wb) throw new Error('không phải file Excel .xlsx / .xlsm');
    while ((m = re.exec(rels))) rmap[attr(m[1], 'Id')] = attr(m[1], 'Target');
    re = /<(?:\w+:)?sheet\b([^>]*)\/?>/g; while ((m = re.exec(wb))) { const n = dec(attr(m[1], 'name') || ''), id = (m[1].match(/:id="([^"]*)"/) || [])[1]; if (MAIN.test(n) && rmap[id]) { name = n; tg = rmap[id]; break; } }
    if (!name) return null;
    const ss = [], x = await rd('xl/sharedStrings.xml'); re = /<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g; while ((m = re.exec(x))) ss.push(texts(m[1].replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, '')));
    const ds = dateStyles(await rd('xl/styles.xml')); tg = tg.replace(/^\//, ''); if (!/^xl\//.test(tg)) tg = 'xl/' + tg; tg = tg.replace(/\/\.\//g, '/');
    const s = await rd(tg), raw = [], dates = []; let width = 0, last = 0, rm; { const d = (s.slice(0, 4000).match(/<(?:\w+:)?dimension\b[^>]*\bref="(?:[A-Z]+\d+:)?([A-Z]+)\d+"/) || [])[1]; if (d) width = ci(d) + 1; }
    const rre = /<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g;
    while ((rm = rre.exec(s))) {
      const rn = +attr(rm[1], 'r'), ri = rn ? rn - 1 : last; last = ri + 1; const arr = [], cre = /<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g; let cm, ca = 0;
      while ((cm = cre.exec(rm[2] || ''))) {
        const ref = (cm[1].match(/\br="([A-Z]+)\d+"/) || [])[1], c = ref ? ci(ref) : ca; ca = c + 1;
        const t = (cm[1].match(/\bt="(\w+)"/) || [])[1], b = cm[2] || '', v = (b.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/) || [])[1], num = v != null && (!t || t === 'n') && isFinite(+v);
        arr[c] = t === 's' ? ss[+v] || '' : t === 'inlineStr' ? texts(b) : v == null ? '' : num ? +v : dec(v);
        if (num && ds[+attr(cm[1], 's') || 0]) dates.push(ri, c);
      }
      raw[ri] = Array.from(arr, q => q == null ? '' : q); if (arr.length > width) width = arr.length;
    }
    return { sheet: name, rows: Array.from(raw, r => r || []), dates, width };
  }
  /* .xls đời cũ: chỉ đọc được ở công cụ có sẵn SheetJS (Phiếu xuất); đọc xong được nhớ nên công cụ khác dùng lại được */
  function readXls(buf) {
    const X = window.XLSX; if (!X) { const e = new Error('file .xls đời cũ'); e.xls = 1; throw e; }
    const sn = X.read(buf, { type: 'array', bookSheets: true }).SheetNames.find(n => MAIN.test(n)); if (!sn) return null;
    const ws = X.read(buf, { type: 'array', sheets: [sn], cellNF: true, cellFormula: false, cellHTML: false }).Sheets[sn], R = ws['!ref'] ? X.utils.decode_range(ws['!ref']) : { e: { r: -1, c: -1 } }, rows = [], dates = [];
    for (let r = 0; r <= R.e.r; r++) { const a = []; for (let c = 0; c <= R.e.c; c++) { const o = ws[X.utils.encode_cell({ r, c })]; a.push(!o || o.v == null || o.t === 'z' ? '' : o.v); if (o && o.t === 'n' && o.z && X.SSF.is_date(o.z)) dates.push(r, c); } rows.push(a); }
    return { sheet: sn, rows, dates, width: R.e.c + 1 };
  }
  /* hàng tiêu đề: có Heat No, Description và Job No (hoặc đủ rộng tới cột AF) */
  function headRow(rows) { for (let i = 0; i < Math.min(rows.length, 40); i++) { const r = rows[i] || [], has = re => r.some(c => re.test(T(c))); if (has(/heat/i) && has(/descr/i) && (has(/\bjob\b/i) || r.length > 31)) return i; } return -1; }
  /** Đọc một file: null = không phải MR; .hdr = -1 khi có Main input nhưng không nhận ra hàng tiêu đề. */
  async function read(buf, name) {
    const b = buf instanceof Uint8Array ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf, sig = new Uint8Array(b, 0, Math.min(4, b.byteLength));
    const M = sig[0] === 0x50 && sig[1] === 0x4b ? await readXlsx(b) : readXls(b); if (!M) return null;
    M.hdr = headRow(M.rows); const nd = nameDate(name), day = nd || M.hdr < 0 ? 0 : mainDay(M.rows, M.hdr);
    return Object.assign(M, { rd: nd || day, rdBy: nd ? 'tên file' : day ? 'dòng nhập / xuất mới nhất trong file' : '', buf: b });
  }
  /** Bảng dòng với số viết thành chữ, bỏ đuôi lẻ của số thực (0.30000000000000004 → 0.3). */
  const asText = rows => rows.map(r => r.map(v => typeof v !== 'number' ? v : /\.\d{6,}/.test(String(v)) ? String(Math.round(v * 1e6) / 1e6) : String(v)));
  /** Bảng dòng với ô ngày viết dạng ngày/tháng/năm, mọi hàng đủ số cột. */
  function asSheet(M) {
    const p = n => String(n).padStart(2, '0'), out = M.rows.map(r => { const a = r.slice(); while (a.length < M.width) a.push(''); return a; });
    for (let i = 0; i < M.dates.length; i += 2) { const v = out[M.dates[i]][M.dates[i + 1]]; if (typeof v !== 'number') continue; const d = serial(v); out[M.dates[i]][M.dates[i + 1]] = p(d.getUTCDate()) + '/' + p(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
    out.refW = M.width; return out;
  }

  /* ---------- Kho Job: chỉ đọc ---------- */
  function cfg() { let c = null; try { c = JSON.parse(localStorage.getItem('fabtools-gh') || 'null'); } catch (e) { } c = c || {}; return c.off ? null : { repo: c.repo || REPO, token: c.token || '', api: c.api || 'https://api.github.com', raw: c.raw || 'https://raw.githubusercontent.com' }; }
  const get = (c, path) => c.token ? fetch(c.api + '/repos/' + c.repo + '/contents/' + path.split('/').map(encodeURIComponent).join('/'), { cache: 'no-store', headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github.raw+json' } })
    : fetch(c.raw + '/' + c.repo + '/HEAD/' + path + '?t=' + Date.now(), { cache: 'no-store' });
  const openDb = (name, make) => new Promise(ok => { let r; try { r = indexedDB.open(name, make ? 1 : undefined); } catch (e) { return ok(null); } r.onupgradeneeded = () => { if (make) make(r.result); else try { r.transaction.abort(); } catch (e) { } }; r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
  const all = (d, st) => new Promise(ok => { try { const q = d.transaction(st, 'readonly').objectStore(st).getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); } catch (e) { ok([]); } });
  const online = () => /^https?:/.test(location.protocol) || !!window.__KHO_THU;
  async function listNow() {
    const jobs = new Map(), files = new Map(); let err = ''; if (!online()) return { jobs: [], files: [], err: 'Công cụ đang mở từ file trên máy nên không thấy Kho Job' };
    const d = await openDb('fabtools-jobs'); if (d) { (await all(d, 'jobs')).forEach(j => jobs.set(j.id, j)); (await all(d, 'files')).forEach(f => files.set(f.id, Object.assign({}, f, { local: true, here: !!f.data && !f.remote }))); d.close(); }
    const c = cfg();
    if (c) try {
      const r = await get(c, 'index.json');
      if (r.ok) {
        const o = await r.json(), cf = o.files || {}; Object.values(o.jobs || {}).forEach(j => { if (!jobs.has(j.id)) jobs.set(j.id, j); });
        [...files.values()].forEach(f => { if (!cf[f.id] && !f.here) files.delete(f.id); });
        Object.values(cf).forEach(f => { const l = files.get(f.id); if (!l || (!l.dirty && (f.saved || 0) > (l.saved || 0))) files.set(f.id, Object.assign({}, f)); else l.path = l.path || f.path; });
      } else if (r.status !== 404 || !files.size) err = 'Kho Job chung trả lỗi ' + r.status;
    } catch (e) { err = 'Không nối được Kho Job chung'; }
    return { jobs: [...jobs.values()], files: [...files.values()], err };
  }
  let LP = null, LT = 0;
  /** Danh sách Job và tệp trong Kho Job (máy này + Kho Job chung); gọi liền nhau thì chỉ đọc một lần. */
  function list(fresh) { if (!LP || fresh || Date.now() - LT > 8000) { LT = Date.now(); LP = listNow(); } return LP; }
  async function fileBuf(f) {
    if (f.here && f.data) return f.data.arrayBuffer(); const c = cfg(); if (!c) throw new Error('Kho Job chung đang tắt trên máy này');
    const r = await get(c, f.path || 'jobs/' + f.job + '/' + f.tool + '/' + f.id + '.' + (f.ext || 'xlsx')); if (!r.ok) throw new Error('không tải được (' + r.status + ')'); return r.arrayBuffer();
  }

  /* ---------- MR nhớ trên máy này ---------- */
  const memDb = () => openDb('fabtools-mr', d => d.createObjectStore('mr'));
  const kv = (d, mode, fn) => new Promise(ok => { try { const t = d.transaction('mr', mode), q = fn(t.objectStore('mr')); t.oncomplete = () => { d.close(); ok(q.result || null); }; t.onerror = t.onabort = () => { d.close(); ok(null); }; } catch (e) { ok(null); } });
  let cur = null;
  async function memGet() {
    let d = await memDb(); const id = d && await kv(d, 'readonly', s => s.get('id')); if (cur && (!id || id === cur.k)) return cur; // công cụ khác vừa nhớ MR khác thì lấy bản đó
    d = id && await memDb(); const m = d && await kv(d, 'readonly', s => s.get('cur')); if (m && m.rows) return cur = m;
    d = await openDb('pxk-mr'); const o = d && await kv(d, 'readonly', s => s.get('cur')); // MR mà Phiếu xuất bản trước đã nhớ
    if (o && o.buf) try { const M = await read(o.buf, o.name); if (M && M.hdr >= 0) return cur = Object.assign(M, { k: o.k, name: o.name, saved: o.saved || 0, src: o.src || 'máy' }); } catch (e) { }
    return null;
  }
  async function memPut(m) { const d = await memDb(); if (d) await kv(d, 'readwrite', s => { s.put(m.k, 'id'); return s.put(Object.assign({}, m, { f: null }), 'cur'); }); }
  /** Bỏ MR đã nhớ trên máy này (file mở từ máy, hoặc file không còn trong Kho Job) để về đúng MR đang có trong Kho Job. */
  async function forget() { cur = null; const d = await memDb(); if (d) await kv(d, 'readwrite', s => s.clear()); await new Promise(ok => { let q; try { q = indexedDB.deleteDatabase('pxk-mr'); } catch (e) { return ok(); } q.onsuccess = q.onerror = q.onblocked = () => ok(); }); }
  const load = () => { try { return JSON.parse(localStorage.getItem(INFO) || 'null') || {}; } catch (e) { return {}; } };
  const store = o => { try { localStorage.setItem(INFO, JSON.stringify(o)); } catch (e) { } };
  const keyOf = f => f.id + '|' + (f.saved || 0), lite = m => ({ k: m.k, name: m.name, saved: m.saved || 0, src: m.src, rd: m.rd || 0, rdBy: m.rdBy || '', f: m.f || null });

  let Q = Promise.resolve();
  /** Tìm MR mới nhất. opt.extra = {name, buf, src} file mở từ máy hoặc nhận từ AEPA; opt.fresh = đọc lại từ đầu.
      Trả {best (đủ rows, buf), all (mọi MR, mới nhất trước), skipped (không phải MR), broken (Main input lạ), unread, msg, fail,
      gone (MR đang dùng đã bị thay khỏi Kho Job), away (đang dùng MR ngoài Kho Job dù Kho Job có MR), none, exBad, exOld}. */
  function best(opt) { const p = Q.then(() => run(opt || {})); Q = p.catch(() => { }); return p; }
  async function run(opt) {
    const R = { best: null, all: [], skipped: [], broken: [], unread: [], msg: '', fail: false, gone: false, away: false, none: false, exBad: false, exOld: false }, info = opt.fresh ? {} : load(), mark = info.mark || {}, days = info.days || {}, nm = {}, nd = {};
    const mem = await memGet(); let top = null; const see = m => { R.all.push(m); if (newer(m, top)) top = m; };
    const x = opt.extra;
    if (x) { const o = { k: x.src + '|' + x.name + '|' + x.buf.byteLength, name: x.name, src: x.src, saved: x.saved || Date.now() }; let M = null; try { M = await read(x.buf, x.name); } catch (e) { R.exErr = e.xls ? 'file .xls đời cũ, mở bằng Excel rồi lưu lại dạng .xlsx' : e.message || String(e); } if (M && M.hdr >= 0) see(Object.assign(M, o)); else { R.exBad = true; if (!R.exErr) R.skipped.push(o); } }
    const L = await list(opt.fresh || opt.look), fs = L.files.filter(f => f.tool === 'mr'); R.none = !fs.length && !L.err;
    const K = fs.map(f => { const k = keyOf(f), n = nameDate(f.name); return { f, k, name: f.name, saved: f.saved || 0, src: 'Kho Job', rd: n || (days[k] || {}).rd || 0, rdBy: n ? 'tên file' : (days[k] || {}).by || '', known: !!(n || days[k]) }; }).sort((a, b) => (a.known - b.known) || b.rd - a.rd || b.saved - a.saved);
    const lead = mem && !K.some(m => m.k === mem.k) ? mem.rd || 0 : 0; // MR đã nhớ không còn trong Kho Job
    for (const m of K) {
      if (days[m.k]) nd[m.k] = days[m.k]; const was = mark[m.k];
      if (was === 'x') { nm[m.k] = was; R.skipped.push(m); continue; } if (was === 'h') { nm[m.k] = was; R.broken.push(m); continue; }
      if (mem && mem.k === m.k) { mem.f = m.f; see(mem); continue; }
      if (m.known && ((top && !newer(m, top)) || lead > m.rd)) { R.all.push(m); continue; } // đã biết là cũ hơn, khỏi tải
      let M; try { M = await read(await fileBuf(m.f), m.name); } catch (e) { R.fail = true; R.unread.push(Object.assign(m, { xls: !!e.xls, why: e.xls ? 'file .xls đời cũ: mở Phiếu xuất một lần để đọc, hoặc lưu lại dạng .xlsx' : e.message || String(e) })); continue; }
      if (!M) { nm[m.k] = 'x'; R.skipped.push(m); continue; } if (M.hdr < 0) { nm[m.k] = 'h'; R.broken.push(m); continue; }
      nd[m.k] = { rd: M.rd, by: M.rdBy }; see(Object.assign(M, { k: m.k, name: m.name, saved: m.saved, src: m.src, f: m.f }));
    }
    if (mem && !R.all.includes(mem) && (!top || (mem.rd || 0) > (top.rd || 0))) { R.gone = mem.src === 'Kho Job' && !L.err; mem.f = null; see(mem); }
    store(L.err ? { mark: Object.assign({}, mark, nm), days: Object.assign({}, days, nd) } : { mark: nm, days: nd });
    if (top) { R.best = top; if (!mem || mem.k !== top.k) { cur = top; await memPut(top); } R.all.sort((a, b) => a === top ? -1 : b === top ? 1 : newer(a, b) ? -1 : 1); }
    if (x && !R.exBad) R.exOld = top.k !== x.src + '|' + x.name + '|' + x.buf.byteLength;
    R.away = !!top && top.src !== 'Kho Job' && R.all.some(m => m !== top && m.src === 'Kho Job') || (R.gone && R.all.length > 1);
    const w = [], day = t => t ? ' (ngày ' + new Date(t).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ')' : '';
    R.broken.filter(m => !top || newer(m, top)).forEach(m => w.push('MR ' + m.name + day(m.rd) + ' có sheet Main input nhưng không nhận ra các cột Heat No, Description, Job No nên chưa dùng'));
    R.unread.forEach(m => w.push('Chưa đọc được ' + m.name + day(m.rd) + ': ' + m.why)); if (R.exErr) w.push('Không đọc được ' + x.name + ': ' + R.exErr); if (L.err) w.push(L.err);
    R.msg = w.length ? w.join('. ') + '.' : ''; R.jobs = L.jobs; return R;
  }
  /** Mở một MR trong danh sách all (kể cả bản cũ): trả bản đủ rows, null nếu không phải MR. */
  async function open(m) { if (m.rows) return m; if (cur && cur.k === m.k) return cur; const M = await read(await fileBuf(m.f), m.name); return M && M.hdr >= 0 ? Object.assign(M, { k: m.k, name: m.name, saved: m.saved, src: m.src, f: m.f }) : null; }

  window.DocMR = { ver: '1.0', best, open, forget, read, list, newer, nameDate, asText, asSheet, lite };
})();
