/* Sửa bản AFC trước khi làm Weld Map: bỏ hẳn các khung không liên quan mối hàn (nét, chữ), thêm trang cuối cùng khung tên cho bảng Weld Map chung. */
(function (G) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports, PX = {}, L = () => NODE ? require('../weld-map/lib/pdf-lib.min.js') : G.PDFLib;
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]], at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  /* tách từ của nội dung trang: [chữ, đầu, cuối, có phải lệnh] */
  function* toks(s) {
    let i = 0; const n = s.length, ws = c => c === 32 || c === 10 || c === 13 || c === 9 || c === 12 || c === 0, dl = c => c === 40 || c === 41 || c === 60 || c === 62 || c === 91 || c === 93 || c === 123 || c === 125 || c === 47 || c === 37;
    while (i < n) { let c = s.charCodeAt(i); if (ws(c)) { i++; continue; } if (c === 37) { while (i < n && s.charCodeAt(i) !== 10 && s.charCodeAt(i) !== 13) i++; continue; } const a = i;
      if (c === 40) { let d = 0; do { const q = s.charCodeAt(i); if (q === 92) i++; else if (q === 40) d++; else if (q === 41) d--; i++; } while (d && i < n); yield [s.slice(a, i), a, i, 0]; continue; }
      if (c === 60 && s.charCodeAt(i + 1) !== 60) { i = s.indexOf('>', i) + 1 || n; yield [s.slice(a, i), a, i, 0]; continue; }
      if ((c === 60 || c === 62) && s.charCodeAt(i + 1) === c) { i += 2; yield [s.slice(a, i), a, i, 0]; continue; }
      if (c === 91 || c === 93 || c === 123 || c === 125 || c === 41 || c === 62) { i++; yield [s[a], a, i, 0]; continue; }
      i++; while (i < n) { c = s.charCodeAt(i); if (ws(c) || dl(c)) break; i++; } const t = s.slice(a, i); yield [t, a, i, /^[A-Za-z'"]/.test(t) && t !== 'true' && t !== 'false' && t !== 'null' ? 1 : 0];
    }
  }
  /** Bỏ mọi nét, chữ, hình mà out(x0, y0, x1, y1, loại) trả true (tọa độ PDF). Trả {s, n} hoặc null nếu trang có kiểu dữ liệu không tách được */
  PX.filter = function (s, out, xobj) {
    let m = [1, 0, 0, 1, 0, 0], st = [], A = [], ap = 0, res = [], keep = 0, n = 0, tm = m, tl = m, ld = 0, arr = 0; let P = null, sub = null, pa = -1; const num = k => +A[A.length - k] || 0;
    const cut = (a, b, t) => { res.push(s.slice(keep, a), t || ' '); keep = b; }, pt = (x, y) => { const q = at(m, x, y); sub.x0 = Math.min(sub.x0, q[0]); sub.y0 = Math.min(sub.y0, q[1]); sub.x1 = Math.max(sub.x1, q[0]); sub.y1 = Math.max(sub.y1, q[1]); };
    const nw = a => { sub = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, a, b: a }; (P = P || []).push(sub); };
    for (const [t, a, b, op] of toks(s)) {
      if (!op) { if (!A.length && !arr) ap = a; if (t === '[') arr++; if (t === ']') arr--; A.push(t); continue; } const a0 = A.length ? ap : a;
      switch (t) {
        case 'BI': return null;
        case 'q': st.push([m, ld]); break; case 'Q': if (st.length) [m, ld] = st.pop(); break; case 'cm': m = mul([num(6), num(5), num(4), num(3), num(2), num(1)], m); break;
        case 'm': nw(a0); pt(num(2), num(1)); sub.b = b; break;
        case 'l': case 'v': case 'y': case 'c': if (!sub) nw(a0); for (let k = A.length; k >= 2; k -= 2) pt(num(k), num(k - 1)); sub.b = b; break;
        case 're': { nw(a0); const x = num(4), y = num(3), w = num(2), h = num(1); pt(x, y); pt(x + w, y); pt(x, y + h); pt(x + w, y + h); sub.b = b; break; }
        case 'h': if (sub) sub.b = b; break;
        case 'W': case 'W*': if (P) P.clip = 1; break;
        case 'n': P = sub = null; break;
        case 'S': case 's': case 'f': case 'F': case 'f*': case 'B': case 'B*': case 'b': case 'b*': if (P && !P.clip) { const D = P.map(q => out(q.x0, q.y0, q.x1, q.y1, 'p')); if (D.every(x => x)) { cut(P[0].a, b); n++; } else P.forEach((q, i) => { if (D[i]) { cut(q.a, q.b); n++; } }); } P = sub = null; break;
        case 'BT': tm = tl = [1, 0, 0, 1, 0, 0]; break; case 'Tm': tm = tl = [num(6), num(5), num(4), num(3), num(2), num(1)]; break; case 'TL': ld = num(1); break;
        case 'Td': tm = tl = mul([1, 0, 0, 1, num(2), num(1)], tl); break; case 'TD': ld = -num(1); tm = tl = mul([1, 0, 0, 1, num(2), num(1)], tl); break; case 'T*': tm = tl = mul([1, 0, 0, 1, 0, -ld], tl); break;
        case 'Tj': case 'TJ': case "'": case '"': { if (t === "'" || t === '"') tm = tl = mul([1, 0, 0, 1, 0, -ld], tl); const q = at(mul(tm, m), 0, 0); if (out(q[0], q[1], q[0], q[1], 't')) { cut(a0, b, t === "'" || t === '"' ? ' T* ' : ' '); n++; } break; }
        case 'Do': { const o = xobj && xobj(A[A.length - 1]); if (o) { let k = [1e9, 1e9, -1e9, -1e9]; const M = o.m ? mul(o.m, m) : m; [[0, 1], [0, 3], [2, 1], [2, 3]].forEach(([i, j]) => { const q = at(M, o.b[i], o.b[j]); k = [Math.min(k[0], q[0]), Math.min(k[1], q[1]), Math.max(k[2], q[0]), Math.max(k[3], q[1])]; }); if (out(k[0], k[1], k[2], k[3], 'x')) { cut(a0, b); n++; } } break; }
      } A.length = 0; arr = 0;
    }
    res.push(s.slice(keep)); return { s: res.join(''), n, d: st.length };
  };
  const lat = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return s; }, byt = s => { const u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
  function read(doc, page) { const { PDFName, PDFArray, PDFRawStream, decodePDFRawStream } = L(), c = page.node.Contents(); if (!c) return ''; const S = c instanceof PDFArray ? Array.from({ length: c.size() }, (_, i) => c.lookup(i)) : [c]; return S.map(q => { if (q instanceof PDFRawStream) return lat(decodePDFRawStream(q).decode()); if (q.getUnencodedContents) return lat(q.getUnencodedContents()); throw new Error('nội dung trang'); }).join('\n'); }
  const write = (doc, page, s) => page.node.set(L().PDFName.of('Contents'), doc.context.register(doc.context.flateStream(byt(s))));
  function xob(doc, page) { const { PDFName, PDFDict } = L(), R = page.node.Resources(), X = R && R.lookupMaybe(PDFName.of('XObject'), PDFDict); return nm => { try { const o = X && X.lookup(PDFName.of(nm.slice(1))); if (!o) return null; const d = o.dict, ar = k => { const q = d.lookup(PDFName.of(k)); return q ? q.asArray().map(v => doc.context.lookup(v).asNumber()) : null; }; return String(d.get(PDFName.of('Subtype'))) === '/Image' ? { b: [0, 0, 1, 1] } : { b: ar('BBox') || [0, 0, 1, 1], m: ar('Matrix') }; } catch (e) { return null; } }; }
  const inn = (z, x0, y0, x1, y1) => x0 >= z[0] && y0 >= z[1] && x1 <= z[2] && y1 <= z[3];
  /** boxes: {số tờ: [[x0,y0,x1,y1] tọa độ từ trên xuống]}; add: {from: tờ lấy khung tên, n, zone:[khung trong], tb:[x0,y0] góc trên trái khung tên, cell: ô số tờ} */
  PX.edit = async function (bytes, boxes, add) {
    const P = L(), doc = await P.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }), pg = doc.getPages(), info = { cut: 0, cover: 0 };
    const adds = []; if (add && add.n) { const c = await doc.copyPages(doc, Array.from({ length: add.n }, () => add.from - 1)); c.forEach(q => adds.push(doc.addPage(q))); }
    for (const k of Object.keys(boxes || {})) { const B = boxes[k]; if (!B.length) continue; const page = pg[k - 1], b = page.getMediaBox(), H = b.y + b.height, Z = B.map(q => [q[0] + b.x, H - q[3], q[2] + b.x, H - q[1]]), hit = Z.map(() => 0); let r = null; try { r = PX.filter(read(doc, page), (x0, y0, x1, y1) => { const i = Z.findIndex(z => inn(z, x0, y0, x1, y1)); if (i >= 0) hit[i]++; return i >= 0; }, xob(doc, page)); } catch (e) { r = null; } if (r && r.n) { write(doc, page, r.s); info.cut += r.n; } Z.forEach((z, i) => { if (!r || !hit[i]) { page.drawRectangle({ x: z[0], y: z[1], width: z[2] - z[0], height: z[3] - z[1], color: P.rgb(1, 1, 1) }); info.cover++; } });
      const an = page.node.Annots(); if (an) for (let i = an.size() - 1; i >= 0; i--) { try { const d = an.lookup(i), q = d.lookup(P.PDFName.of('Rect')).asArray().map(v => v.asNumber()); if (Z.some(z => inn(z, Math.min(q[0], q[2]), Math.min(q[1], q[3]), Math.max(q[0], q[2]), Math.max(q[1], q[3])))) an.remove(i); } catch (e) { /* bỏ qua */ } } }
    if (adds.length) { const F = await doc.embedFont(P.StandardFonts.Helvetica); adds.forEach((page, i) => { page.node.delete(P.PDFName.of('Annots')); const b = page.getMediaBox(), W = b.width, H = b.height, z = add.zone, t = add.tb, c = add.cell, iny = (x0, y0, x1, y1) => { x0 -= b.x; x1 -= b.x; const a = b.y + H - y1, d = b.y + H - y0; if (c && x0 >= c[0] && x1 <= c[2] && a >= c[1] && d <= c[3]) return true; if (x1 - x0 > 0.6 * W && (a < 0.06 * H || d > 0.94 * H) || d - a > 0.6 * H && (x0 < 0.06 * W || x1 > 0.95 * W)) return false; const cx = (x0 + x1) / 2, cy = (a + d) / 2; if (cx < z[0] || cx > z[2] || cy < z[1] || cy > z[3]) return false; return !(x0 >= t[0] - 2 && a >= t[1] - 2); };
        let r = null; try { r = PX.filter(read(doc, page), iny, xob(doc, page)); } catch (e) { r = null; } if (r) write(doc, page, r.s); else { write(doc, page, ''); page.drawRectangle({ x: b.x + z[0], y: b.y + H - z[3], width: z[2] - z[0], height: z[3] - z[1], borderColor: P.rgb(0, 0, 0), borderWidth: 1 }); }
        if (c && r) { const s = adds.length > 1 ? 'WM ' + (i + 1) + '/' + adds.length : 'WM', sz = Math.min(8, (c[3] - c[1]) * 0.7); page.drawText(s, { x: b.x + (c[0] + c[2]) / 2 - F.widthOfTextAtSize(s, sz) / 2, y: b.y + H - (c[1] + c[3]) / 2 - sz * 0.35, size: sz, font: F }); } }); }
    return { bytes: new Uint8Array(await doc.save({ useObjectStreams: false })), info };
  };
  /** Thay khung tên cũ của từng tờ bằng khung mẫu, dời NOTES vào ô bên trái khung tên, thêm n tờ trắng có khung để đặt bảng.
      R[i] = {inn, cut, notes, t:[tỉ lệ, dx, dy]} theo tọa độ từ trên xuống; V(i, N): giá trị khung tên. Trả null nếu có tờ không tách được */
  PX.frame = async function (bytes, R, KH, V, n) {
    const P = L(), doc = await P.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }), pg = doc.getPages(), info = { cut: 0, cover: 0, frame: 0 }, W0 = pg[pg.length - 1].getWidth(), H0 = pg[pg.length - 1].getHeight(), f3 = v => String(Math.round(v * 1000) / 1000), N = pg.length + n;
    const fr = async (page, i) => { const F = await fr.f(), b = page.getMediaBox(), sx = b.width / KH.W, sy = b.height / KH.H, col = c => c ? P.rgb(0, 0.5, 0) : P.rgb(0, 0, 0); let s = 'q 0 0 0 RG 0 0 0 rg 1 J 1 j '; KH.items(V(i, N)).forEach(e => { if (e.k === 'L') { s += (e.c === 'B' ? '1.1' : e.c === 'L' ? '0.4' : '0.3') + ' w '; const p = e.p; for (let k = 0; k < p.length; k += 2) s += f3(b.x + p[k] * sx) + ' ' + f3(b.y + p[k + 1] * sy) + (k ? ' l ' : ' m '); s += e.cl ? 's ' : 'S '; } else if (e.k === 'C') { const r = e.r * sy, x = b.x + e.x * sx, y = b.y + e.y * sy; for (let k = 0; k <= 20; k++) s += f3(x + r * Math.cos(k * Math.PI / 10)) + ' ' + f3(y + r * Math.sin(k * Math.PI / 10)) + (k ? ' l ' : ' m '); s += 'S '; } }); s += 'Q';
      const c = doc.context.register(doc.context.flateStream(byt(s))); page.node.addContentStream(c); KH.items(V(i, N)).forEach(e => { if (e.k !== 'T') return; const z = e.h * KH.EM * sy, g = e.b ? F[1] : F[0], w = g.widthOfTextAtSize(e.s, z); page.drawText(e.s, { x: b.x + e.x * sx - (e.al === 'C' ? w / 2 : 0), y: b.y + e.y * sy, size: z, font: g, color: col(e.lab) }); }); info.frame++; }; let FF = null; fr.f = async () => FF || (FF = [await doc.embedFont(P.StandardFonts.Helvetica), await doc.embedFont(P.StandardFonts.HelveticaBold)]);
    for (let i = 0; i < pg.length; i++) { const page = pg[i], r = R[i], b = page.getMediaBox(), H = b.y + b.height, up = z => [z[0] + b.x, H - z[3], z[2] + b.x, H - z[1]], I = up(r.inn), Z = r.cut.map(up), Nn = r.notes && up(r.notes), ST = [], an = page.node.Annots(); if (an) { for (let k = 0; k < an.size(); k++) try { const d = an.lookup(k); if (String(d.get(P.PDFName.of('Subtype'))) === '/Stamp') { const q = d.lookup(P.PDFName.of('Rect')).asArray().map(v => v.asNumber()); ST.push([q[0] - 5, q[1] - 5, q[2] + 5, q[3] + 5]); } } catch (e) { /* bỏ qua */ } page.node.delete(P.PDFName.of('Annots')); }
      const s0 = read(doc, page), X = xob(doc, page); let big = false; const body = PX.filter(s0, (x0, y0, x1, y1, k) => { if (k === 'x' && (x1 - x0) * (y1 - y0) > 0.5 * b.width * b.height) { big = true; return false; } if (k === 'x' && ST.some(z => inn(z, x0, y0, x1, y1))) return true; if (x0 < I[0] + 0.6 || x1 > I[2] - 0.6 || y0 < I[1] + 0.6 || y1 > I[3] - 0.6) return true; return Z.some(z => inn(z, x0, y0, x1, y1)) || !!Nn && inn(Nn, x0, y0, x1, y1); }, X); if (!body || big || page.getRotation().angle % 360) return null; info.cut += body.n;
      const [s, tx, ty] = r.t, cm = (k, dx, dy) => 'q ' + f3(k) + ' 0 0 ' + f3(k) + ' ' + f3(dx) + ' ' + f3(dy) + ' cm\n', end = q => '\n' + 'Q '.repeat(q.d) + 'Q\n'; let out = cm(s, tx + b.x * (1 - s), H - H * s - ty) + body.s + end(body);
      if (Nn) { const q = PX.filter(s0, (x0, y0, x1, y1) => !inn(Nn, x0, y0, x1, y1), X); if (q) { const sx = b.width / KH.W, sy = b.height / KH.H, B = [b.x + (KH.NOTE[0] + 5) * sx, b.y + (KH.INNER[1] + 3) * sy, b.x + (KH.NOTE[1] - 4) * sx, b.y + (KH.TOP - 3) * sy], k = Math.min(1, (B[2] - B[0]) / (Nn[2] - Nn[0]), (B[3] - B[1]) / (Nn[3] - Nn[1])); out += cm(k, B[0] - Nn[0] * k, B[3] - Nn[3] * k) + q.s + end(q); } }
      write(doc, page, out); await fr(page, i); }
    for (let i = 0; i < n; i++) { const page = doc.addPage([W0, H0]); await fr(page, pg.length + i); }
    return { bytes: new Uint8Array(await doc.save({ useObjectStreams: false })), info };
  };
  if (NODE) module.exports = PX; else G.PX = PX;
})(typeof self !== 'undefined' ? self : globalThis);
