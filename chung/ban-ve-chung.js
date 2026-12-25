/* Nạp bản vẽ một lần (v1.0): bản vẽ PDF nạp ở Weld Map, Steel Plate Cutting hay Grating được nhớ trên máy này,
   mở công cụ khác thì bấm một nút là dùng lại, không phải chọn tệp. Bảng vật tư đọc một lần, các công cụ dùng chung.
   Cần nạp trước: chung/doc-ban-ve.js. Không đổi cách nạp tệp sẵn có của từng công cụ. */
(function () {
  'use strict';
  const B = window.BanVe, T = window.__JOB_TOOL || { id: window.__BVC_TOOL || '' }, ID = T.id; if (!B || !ID || !window.indexedDB) return;
  const NAME = { 'weld-map': 'Weld Map', 'steel-cutting': 'Steel Plate Cutting', grating: 'Grating', 'heat-trace': 'Heat Trace', 'so-rev': 'Đối chiếu REV' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* PDF không phải bản vẽ (nesting, WPS, MRIR, phiếu) thì không nhớ */
  const isDwg = n => /\.pdf$/i.test(n || '') && !/^\s*PL\s?\d|nest|\bWPS\b|\bPQR\b|MRIR|MRIV|phi[eế]u|_signed/i.test(String(n).replace(/_/g, ' '));
  const tryf = f => { try { return f(); } catch (e) { return undefined; } };

  /* ---------- từng công cụ: đang trống không, dùng bản vẽ thế nào ---------- */
  const openPdf = async rec => { mine.set(rec.name, rec.hash); await T.openPdf(new Uint8Array(await rec.data.arrayBuffer()), rec.name); };
  const AD = {
    'weld-map': { inputs: ['inPdf'], empty: () => tryf(() => !pdfDoc), use: openPdf },
    'steel-cutting': { inputs: ['fin'], empty: () => tryf(() => !ST.pages.length && !ST.plates.length), use: openPdf },
    grating: { inputs: ['inPdf'], empty: () => !document.querySelector('#tbl tbody tr'), use: openPdf },
    'heat-trace': { inputs: [], empty: () => tryf(() => !S.bom.length), use: useBom, verb: 'Lấy bảng vật tư' }
  }[ID]; if (!AD) return;
  const mine = new Map(); // tên tệp → mã, của các bản vẽ nạp trong lần mở trang này

  async function keep(name, buf) { if (!isDwg(name)) return null; const r = await B.remember(buf, name, { tool: ID }); mine.set(name, r.hash); hide(); return r; }
  document.addEventListener('change', e => { const t = e.target; if (!t || t.type !== 'file' || AD.inputs.indexOf(t.id) < 0) return; [...(t.files || [])].forEach(f => { if (isDwg(f.name)) f.arrayBuffer().then(b => keep(f.name, b)).catch(() => { }); }); }, true);
  if (AD.inputs.length) document.addEventListener('drop', e => { [...((e.dataTransfer && e.dataTransfer.files) || [])].forEach(f => { if (isDwg(f.name)) f.arrayBuffer().then(b => keep(f.name, b)).catch(() => { }); }); }, true);
  if (T.openPdf) { const o = T.openPdf; T.openPdf = function (b, n) { const u = b instanceof Uint8Array ? b : new Uint8Array(b); keep(n, u.slice()).catch(() => { }); return o.call(T, b, n); }; }

  /* ---------- bảng vật tư chung ---------- */
  /* Steel Plate Cutting vừa đọc xong thì ghi luôn, công cụ khác khỏi đọc lại */
  async function fromCutting(A, P, pages) {
    if (!A || !pages.length) return; await B.engine(); const files = [...new Set(pages.map(p => p.file))];
    for (const f of files) { const hash = mine.get(f), pg = pages.filter(p => p.file === f); if (!hash || !pg.some(p => p.segs && p.segs.length)) continue; const lo = Math.min(...pg.map(p => p.page)) - 1, in_ = r => r.page > lo && r.page <= lo + pg.length;
      const rows = B.rowsFrom({ mto: A.mto.filter(in_) }, P.filter(p => p.mto && in_(p.mto)), f); rows.forEach(r => { r.page -= lo; if (r.det) { r.det.pages = r.det.pages.map(x => x - lo); r.det.page -= lo; } });
      await B.putBom({ hash, ver: B.engVer(), name: f, at: Date.now(), n: pg.length, scan: pg.filter(p => p.scanned).length, rows }); }
  }
  /* Weld Map: nhớ cả PDF nằm trong dự án .json, và bảng BOM người dùng đã sửa */
  if (ID === 'weld-map') {
    let last = null, sig = '', busy = false;
    setInterval(async () => {
      if (busy) return; const u = tryf(() => pdfBytes), nm = tryf(() => S.drawing.fileName) || ''; if (!u || !nm) return; busy = true;
      try {
        if (u !== last) { last = u; sig = ''; if (!mine.has(nm) && u.length) await keep(nm, u.slice()); }
        const h = mine.get(nm), b = tryf(() => S.bom) || [], g = b.length + '|' + JSON.stringify(b); if (h && b.length > 3 && g !== sig) { const first = !sig; sig = g; if (!first || b.some(x => !/^AFC PDF/.test(x.src || ''))) await B.putBom({ hash: h, name: nm, wm: JSON.parse(JSON.stringify(b)), wmAt: Date.now() }); }
      } catch (e) { } busy = false;
    }, 4000);
  }
  /** Bảng vật tư của bản vẽ theo dạng Weld Map; đọc PDF nếu chưa ai đọc. */
  async function bomFor(rec, say) {
    const c = (await B.boms()).find(b => b.hash === rec.hash); if (c && c.wm && c.wm.length) return B.toWm(c); if (c && c.rows && c.rows.length) return B.toWm(c);
    const r = await B.bom(await rec.data.arrayBuffer(), rec.name, { say: (n, t) => say && say('Đang đọc trang ' + n + '/' + t) }); return B.toWm(r);
  }
  async function useBom(rec, say) {
    const rows = await bomFor(rec, say); if (!rows.length) throw new Error('không thấy bảng vật tư trong bản vẽ này');
    if (S.bom.length && !confirm('Thay bảng vật tư đang có (' + S.bom.length + ' item) bằng bảng của ' + rec.name + '? Mối hàn của file Weld Map đang mở cũng được bỏ.')) return false;
    loadWM({ bom: rows, welds: [], drawing: { no: rec.dwg || '', rev: rec.rev || '', fileName: rec.name, title: '', pages: 1 } }, rec.name + ' (bảng vật tư dùng chung)');
  }

  /* ---------- giao diện: thanh nhỏ góc trái dưới và hộp danh sách ---------- */
  const st = document.createElement('style'); st.textContent = '#bvcBar{position:fixed;left:14px;bottom:14px;z-index:9000;max-width:min(560px,calc(100vw - 28px));background:#0f1d33;color:#fff;border:1px solid #3d557c;border-radius:9px;padding:9px 12px;font:13px/1.45 "Segoe UI",Arial,sans-serif;box-shadow:0 6px 22px #0006}#bvcBar b{color:#fff}#bvcBar .r{display:flex;gap:7px;flex-wrap:wrap;margin-top:7px}#bvcBar button,#bvcDlg button{all:unset;box-sizing:border-box;cursor:pointer;padding:5px 11px;border:1px solid #51678c;border-radius:5px;font:inherit;color:#fff;background:#1c2f4e}#bvcBar button.p,#bvcDlg button.p{background:#1f6fd0;border-color:#1f6fd0}#bvcBar button:focus-visible,#bvcDlg button:focus-visible{outline:2px solid #9cc3ff;outline-offset:1px}#bvcBar button[disabled],#bvcDlg button[disabled]{opacity:.5;cursor:default}' +
    '#bvcDlg{border:1px solid #3d557c;border-radius:10px;background:#0f1d33;color:#fff;width:min(780px,94vw);max-height:84vh;padding:0;font:13px/1.45 "Segoe UI",Arial,sans-serif}#bvcDlg::backdrop{background:#0009}#bvcDlg .h{display:flex;gap:10px;align-items:center;padding:11px 14px;border-bottom:1px solid #2c4164;position:sticky;top:0;background:#0f1d33}#bvcDlg .h b{flex:1;font-size:14px;color:#fff}#bvcDlg .c{padding:4px 14px 14px}#bvcDlg .i{display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid #24385a}#bvcDlg .i>div{flex:1;min-width:0;word-break:break-word}#bvcDlg .m{color:#a9b9d3;font-size:12px}#bvcDlg .w{color:#ffc86b}.bvc-btn{margin-left:6px}';
  document.head.appendChild(st);
  let bar = null; function hide() { if (bar) { bar.remove(); bar = null; } }
  const by = r => Object.keys(r.by || {}).sort((a, b) => r.by[b] - r.by[a]).map(k => NAME[k] || k);
  async function use(rec, btn, out) {
    btn.disabled = true; const t0 = btn.textContent; btn.textContent = 'Đang mở…';
    try { const ok = await AD.use(rec, t => { btn.textContent = t; }); if (ok !== false) { rec = await B.remember(await rec.data.arrayBuffer(), rec.name, { tool: ID }); hide(); const d = document.getElementById('bvcDlg'); if (d) d.close(); } } catch (e) { out.textContent = 'Không dùng được: ' + (e.message || e); }
    btn.disabled = false; btn.textContent = t0;
  }
  async function offer() {
    if (!AD.empty() || /[?&]job(pdf|file)=/.test(location.search)) return; const seen = sessionStorage.getItem('bvc-x') || '', job = localStorage.getItem('fabtools-curjob') || '', L = (await B.list()).filter(r => r.data && Date.now() - r.at < 14 * 864e5 && seen.indexOf(r.hash) < 0 && isDwg(r.name));
    const r = L.filter(x => job && x.job === job)[0] || L[0]; if (!r || !AD.empty() || bar) return; const w = by(r)[0];
    bar = document.createElement('div'); bar.id = 'bvcBar'; bar.setAttribute('role', 'status'); bar.innerHTML = '<div>Bản vẽ đã nạp' + (w ? ' ở ' + esc(w) : '') + ': <b>' + esc(r.name) + '</b></div><div class="r"><button class="p" data-u>' + (AD.verb || 'Dùng ở đây') + '</button>' + (L.length > 1 ? '<button data-l>Chọn bản khác (' + (L.length - 1) + ')</button>' : '') + '<button data-x>Bỏ qua</button></div><div class="o"></div>'; document.body.appendChild(bar);
    bar.querySelector('[data-u]').onclick = e => use(r, e.target, bar.querySelector('.o')); bar.querySelector('[data-x]').onclick = () => { sessionStorage.setItem('bvc-x', seen + L.map(x => x.hash).join(',')); hide(); }; const l = bar.querySelector('[data-l]'); if (l) l.onclick = show;
  }
  async function show() {
    let d = document.getElementById('bvcDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'bvcDlg'; document.body.appendChild(d); }
    const L = (await B.list()).filter(r => r.data), M = new Map((await B.boms()).map(b => [b.hash, b])), top = {}; L.forEach(r => { if (r.dwg && r.rev) top[r.dwg] = Math.max(top[r.dwg] || -9, B.revNo(r.rev)); });
    d.innerHTML = '<div class="h"><b>Bản vẽ dùng chung trên máy này</b><button data-c>Đóng</button></div><div class="c">' + (L.length ? L.map((r, i) => { const b = M.get(r.hash), k = b && b.rows ? ['plate', 'profile'].map(x => b.rows.filter(q => q.kind === x).length) : null, old = r.dwg && r.rev && /-\d+$/.test(r.dwg) && B.revNo(r.rev) < top[r.dwg];
      return '<div class="i"><div>' + esc(r.name) + (old ? '<div class="w">Đã có REV mới hơn của bản vẽ này trong danh sách.</div>' : '') + '<div class="m">' + [by(r).length ? 'Đã nạp ở ' + esc(by(r).join(', ')) : '', b && b.wm ? 'Bảng vật tư đã sửa ở Weld Map: ' + b.wm.length + ' mã' : k ? 'Bảng vật tư ' + b.rows.length + ' mã: ' + k[0] + ' tấm, ' + k[1] + ' thép hình' : 'Chưa tách bảng vật tư'].filter(Boolean).join('. ') + '</div></div><button class="p" data-u="' + i + '">' + (AD.verb || 'Dùng ở đây') + '</button><button data-d="' + i + '" title="Bỏ khỏi danh sách này, tệp gốc còn nguyên">Bỏ</button></div>'; }).join('') : '<p class="m">Chưa có bản vẽ nào. Nạp PDF ở Weld Map, Steel Plate Cutting hoặc Grating thì bản vẽ hiện ở đây.</p>') + '<div class="o w"></div><p class="m">Bản vẽ chỉ nằm trong trình duyệt của máy này, không gửi đi đâu. Danh sách giữ 60 bản gần nhất.</p></div>';
    d.onclick = async e => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.c !== undefined) return d.close(); if (t.dataset.u !== undefined) return use(L[+t.dataset.u], t, d.querySelector('.o')); if (t.dataset.d !== undefined) { await B.forget(L[+t.dataset.d].hash); show(); } }; if (!d.open) d.showModal();
  }
  /* nút mở danh sách, đặt cạnh nút mở PDF của công cụ */
  function button() { if (document.getElementById('bvcBtn')) return; const at = document.querySelector({ 'weld-map': '#aPdf', grating: '[data-pick="pdf"]', 'steel-cutting': '#drop button.pri', 'heat-trace': '#wmFile' }[ID]); if (!at) return; const b = document.createElement('button'); b.id = 'bvcBtn'; b.type = 'button'; b.className = 'bvc-btn'; b.textContent = '📐 Bản vẽ dùng chung'; b.title = 'Bản vẽ đã nạp ở công cụ khác trên máy này'; b.onclick = e => { e.preventDefault(); show(); }; at.insertAdjacentElement('afterend', b); }
  window.BanVeChung = { fromCutting: (A, P, pages) => fromCutting(A, P, pages).catch(() => { }), bomFor, show, hashOf: n => mine.get(n) };
  setTimeout(() => { button(); if (ID === 'steel-cutting') setInterval(button, 1500); offer().catch(() => { }); }, 1200);
})();
