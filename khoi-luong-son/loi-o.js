/* Tìm spec sơn của Job trên ổ O:. CHỈ ĐỌC: quyền thư mục xin ở chế độ 'read', không có lệnh ghi nào lên ổ O:.
   Dùng chung thư mục đã chọn ở trang Đọc ổ O: và Weld Map (IndexedDB 'o-job', khoá 'root'). */
(function (G) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports, O = {}, flat = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[_]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const jens = s => { const o = [], t = String(s || '').replace(/_/g, ' '), re = /JEN[\s-]*(\d{4})((?:\s*[-,&+]\s*(?:JEN[\s-]*)?\d{4}(?!\d))*)/gi; let m; while ((m = re.exec(t))) { const a = [+m[1]]; (m[2].match(/[-,&+]\s*(?:JEN[\s-]*)?\d{4}/gi) || []).forEach(x => { const n = +x.match(/\d{4}/)[0], p = a[a.length - 1]; if (/^-/.test(x) && n > p && n - p <= 30) for (let i = p + 1; i <= n; i++) a.push(i); else a.push(n); }); a.forEach(n => { if (!o.includes(n)) o.push(n); }); } return o; };
  const al = s => (/AL[\s_-]*(\d{4})(?!\d)/i.exec(String(s || '')) || [])[1] || '', rev = n => { const m = /rev(?:ision)?\.?\s*([0-9a-z]{1,2})\b/i.exec(String(n).replace(/_/g, ' ')) || /_(0\d)(?=_|\.)/.exec(n); return m ? /^\d+$/.test(m[1]) ? +m[1] + 100 : m[1].toUpperCase().charCodeAt(0) - 64 : 0; };
  const key = n => flat(n).replace(/\.\w+$/, '').replace(/\brev(ision)?\.?\s*[0-9a-z]{1,2}\b|\b0\d\b|\(\d+\)|\bsigned\b|\bapproved\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  O.jens = jens; O.al = al;
  /** files: [{p:'AL-…\\thư mục\\tên', m, h}] → tài liệu sơn nên đọc, xếp sẵn. docs: số spec chung được nhắc trong Painting summary */
  O.pick = function (files, jen, docs) {
    const C = []; files.forEach(f => {
      const a = f.p.split('\\'), name = a[a.length - 1], n = flat(name), dir = flat(a.slice(1, -1).join('\\')), last = a.length > 2 ? flat(a[a.length - 2]) : ''; if (!/\.(pdf|xlsx|xlsm)$/i.test(name) || /^~\$/.test(name) || /(^|\\)\s*(old|superseded|void|archive|bak|backup)/.test(dir)) return;
      const own = /paint|coating|\bson\b|surface (prep|treat)/.test(n), cite = (docs || []).some(d => n.replace(/[^a-z0-9]/g, '').includes(d.toLowerCase())), tds = /(data ?sheet|\btds\b|\bpds\b)/.test(n) && (own || /paint|coating|\bson\b/.test(dir)); if (!own && !cite && !tds) return;
      if (!cite && /request|yeu cau|phieu|\brq\b|report|bao cao|transmittal|submitdocument|\bmto\b|\bitp\b|inspection|kiem tra|mua |purchase|\bpo\b|\bdft\b|\bcert|\bcoc\b|msds|\bsds\b|an toan|weld ?map|\bdwg\b/.test(n)) return;
      const J = jens(name).length ? jens(name) : jens(a.slice(1).join(' ')); if (jen && J.length && !J.includes(+jen)) return; const kind = /summary|schedule|matrix|tong hop/.test(n) ? 'summary' : cite || /spec|general/.test(n) ? 'book' : tds || /procedure|quy trinh/.test(n) ? 'tds' : 'khac';
      C.push({ p: f.p, name, m: f.m || 0, h: f.h, kind, J, sc: ({ summary: 40, khac: 20, book: 15, tds: 10 })[kind] + (jen && J.includes(+jen) ? 8 : 0) + (/paint|son\b|coating/.test(last) ? 2 : 0), k: key(name) + '|' + J.join() }); });
    const B = new Map(); C.forEach(c => { const o = B.get(c.k); if (!o || rev(c.name) > rev(o.name) || rev(c.name) === rev(o.name) && c.m > o.m) B.set(c.k, c); }); return [...B.values()].sort((a, b) => b.sc - a.sc || rev(b.name) - rev(a.name) || b.m - a.m);
  };

  const db = () => new Promise((ok, no) => { const r = indexedDB.open('o-job', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), get = k => db().then(d => new Promise(ok => { const q = d.transaction('h').objectStore('h').get(k); q.onsuccess = () => { d.close(); ok(q.result || null); }; q.onerror = () => { d.close(); ok(null); }; })).catch(() => null), put = (k, v) => db().then(d => new Promise(ok => { const t = d.transaction('h', 'readwrite'); t.objectStore('h').put(v, k); t.oncomplete = t.onerror = () => { d.close(); ok(); }; })).catch(() => { });
  let R = null;
  /** Đọc được ổ O: chưa, không hỏi gì: 'ok' | 'perm' đã chọn thư mục, cần bấm cho phép | 'none' chưa chọn thư mục | 'no' trình duyệt không hỗ trợ */
  O.san = async function () { if (R) return 'ok'; if (typeof window.showDirectoryPicker !== 'function') return 'no'; const h = await get('root'); if (!h) return 'none'; if (await h.queryPermission({ mode: 'read' }) !== 'granted') return 'perm'; R = h; return 'ok'; };
  /** Thư mục gốc các Job trên ổ O:. Gọi từ một lần bấm để được hỏi quyền xem */
  O.root = async function (ask) {
    if (R) return R; const h = await get('root'); if (h) { let p = await h.queryPermission({ mode: 'read' }); if (p !== 'granted' && ask) p = await h.requestPermission({ mode: 'read' }); if (p === 'granted') return R = h; if (!ask) return null; throw new Error('chưa được phép xem thư mục trên ổ O:'); }
    if (!ask) return null; if (typeof window.showDirectoryPicker !== 'function') throw new Error('trình duyệt này không mở được thư mục, dùng Chrome hoặc Edge trên máy công ty'); const n = await window.showDirectoryPicker({ id: 'ongoing', mode: 'read' }); await put('root', n); return R = n;
  };
  O.tops = async root => { const L = []; for await (const e of root.values()) if (e.kind === 'directory' && al(e.name)) L.push(e.name); return L.sort((a, b) => b.localeCompare(a, 'en', { numeric: true })); };
  const snap = async root => { const s = await get('aepa-snap'); return s && s.files && s.root === root.name && Date.now() - s.at < 3 * 864e5 ? Object.keys(s.files).map(p => ({ p, m: s.files[p][1] || 0 })) : null; };
  const walk = async (root, top, say) => { const out = [], st = [[await root.getDirectoryHandle(top), top, 0]], pr = s => /paint|coating|son\b|spec|procedure|quy trinh|tai lieu|document|qc/.test(flat(s)) ? 1 : 0; let n = 0; while (st.length && n < 40000) { const [d, p, k] = st.pop(), sub = []; try { for await (const e of d.values()) { if (++n % 400 === 0 && say) say(n); if (e.kind === 'directory') { if (k < 7 && !/^(\.|\$|~|old|superseded|backup|bak|archive|void)/i.test(e.name)) sub.push([e, p + '\\' + e.name, k + 1]); } else if (/\.(pdf|xlsx|xlsm)$/i.test(e.name)) out.push({ p: p + '\\' + e.name, m: 0, h: e }); } } catch (x) { } sub.sort((a, b) => pr(a[1]) - pr(b[1])); st.push(...sub); } return out; };
  /** Tìm thư mục AL có JEN này: theo tên thư mục AL, theo danh sách đã quét, rồi theo thư mục con */
  O.guess = async function (root, tops, jen, so) { if (!jen) return ''; let t = tops.find(x => jens(x).includes(+jen)); if (t) return t; const T = so ? tops.filter(x => al(x) === String(so)) : []; if (T.length === 1) return T[0]; const F = await snap(root); if (F) { const c = {}; F.forEach(f => { const a = f.p.split('\\'); if (jens(a.slice(1).join(' ')).includes(+jen)) c[a[0]] = (c[a[0]] || 0) + 1; }); t = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; if (t && tops.includes(t)) return t; } for (const x of tops) try { for await (const e of (await root.getDirectoryHandle(x)).values()) if (jens(e.name).includes(+jen)) return x; } catch (e) { } return ''; };
  O.list = async function (root, top, say, moi) { const F = moi ? [] : ((await snap(root)) || []).filter(f => f.p.split('\\')[0] === top); if (F.length && O.pick(F, '').length) return F; return walk(root, top, say); };
  O.file = async (root, c) => { if (c.h) return c.h.getFile(); const a = c.p.split('\\'); let d = root; for (let i = 0; i < a.length - 1; i++) d = await d.getDirectoryHandle(a[i]); return (await d.getFileHandle(a[a.length - 1])).getFile(); };
  if (NODE) module.exports = O; else G.ODOC = O;
})(typeof self !== 'undefined' ? self : globalThis);
