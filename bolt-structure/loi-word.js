/* Câu chữ theo hai mẫu báo cáo và xuất tệp Word .docx (v1.1). Cần JSZip và mau-word.js. */
(function () {
  'use strict';
  const T = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim(), Q = s => T(s).replace(/"/g, '”');
  const X = s => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* ---------- câu chữ ---------- */
  const vl = m => /^(NO'?\.?S?|EA|PCS?|SET)\.?$/i.test(T(m)) ? '' : T(m); /* U-bolt: cột vật liệu chỉ ghi đơn vị */
  const themLop = (m, f) => T(m + (f && !/HDG|ZINC|GALV/i.test(m) ? ' (' + f + ')' : ''));
  /** chép đúng mô tả và tiêu chuẩn của một dòng MTO; dòng không có mô tả thì ghép cỡ với tên gọi */
  const dong = (r, sz, ten, f) => r ? themLop(Q((T(r.desc) || T(sz + ' ' + ten)) + ' ' + vl(r.mat)), f) : '';
  /** s: một bộ bu lông của BuLong; o: {mau, finish, lenRaw} */
  function texts(s, o) {
    const f = T(o.finish), sz = Q(s.size), L = s.len ? (o.lenRaw ? Q(s.len.raw) : s.len.mm + 'mm') : '';
    return {
      washer: [dong(s.flat, sz, 'WASHER', f), dong(s.spring, sz, 'SPRING WASHER', f), dong(s.taper, sz, 'TAPER WASHER', f)].filter(Boolean).join(', '),
      boltnut: [dong(s.main && Object.assign({ mat: s.mat }, s.main), sz, s.head || 'BOLT', f), dong(s.nut, sz, 'NUT', f)].filter(Boolean).join(', '),
      size: o.mau === 'B' ? sz + (L ? 'X' + L.toUpperCase() : '') : T(sz + (s.tpi ? ' ' + s.tpi + 'UNC' : '') + (L ? ' x ' + L : ''))
    };
  }
  const sizeLine = (j, mau) => mau === 'B' ? T(j.size) + (j.qty !== '' && j.qty != null ? ' '.repeat(81) + 'Qty.: ' + j.qty + ' Ea' : '') : T(j.size) + (j.qty !== '' && j.qty != null ? ' - ' + j.qty + ' EA' : '');
  const dmy = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : s || ''; };
  const jointLine = j => T(j.name) + (T(j.vitri) ? ' (Q’ty: ' + T(j.vitri) + ' nos)' : '');
  /** các dòng Remark của một mối: chỉ gồm điều người dùng đã xác nhận */
  const cauRen = j => j.nut ? 'Found that the bolt and nut threads are free from dirt and rust and have at least 3 threads extending beyond the nut.' : 'Found that the bolt threads are free from dirt and rust.';
  function remarks(j, P, total) {
    const L = []; if (j.ren) L.push(cauRen(j));
    const n = photoPages(P); if (n) L.push('Refer to Page ' + (n === 1 ? total : (total - n + 1) + ' to ' + total) + ' of ' + total + ' for the photos.');
    if (j.boi && T(j.chatBoi)) L.push(T(j.chatBoi) + ' have been applied for all bolts.'); T(j.note) && L.push(T(j.note)); return L;
  }
  /* bề rộng chữ Times New Roman (phần nghìn cỡ chữ), để tên người ký vừa một dòng */
  const RONG = {}; [['A', 722], ['BC', 667], ['DGHKNOQUVXY', 722], ['EL', 611], ['F', 556], ['I', 333], ['J', 389], ['M', 889], ['P', 556], ['R', 667], ['S', 556], ['T', 611], ['W', 944], ['Z', 611], ['acez', 444], ['bdghknopquvxy', 500], ['fr', 333], ['ijlt', 278], ['m', 778], ['s', 389], ['w', 722], [' .,', 250], ['-', 333], ['()', 333], ['0123456789', 500]].forEach(([c, w]) => [...c].forEach(x => { RONG[x] = w; }));
  const rongChu = s => [...String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/Đ/g, 'D').replace(/đ/g, 'd')].reduce((a, c) => a + (RONG[c] || 722), 0) / 1000;
  /** cỡ chữ (pt) để cả ba tên cùng nằm trên một dòng; o: bề rộng ba ô (pt) */
  const coTen = (ten, o, max) => { const c = Math.min(max, ...ten.map((t, i) => { const w = rongChu(T(t)); return w ? o[i] * .97 / w : max; })); return Math.max(6, Math.floor(c * 2) / 2); };
  const photoPages = P => P.photos.length ? Math.ceil(P.photos.length / 6) : P.opt.toAnhTrong ? 1 : 0;
  const onJ = P => P.joints.filter(j => j.on);
  function sheets(P) { const J = onJ(P), n = J.length + photoPages(P); return { J, total: n }; }
  function values(P, j, i, total, o0) {
    const h = P.header, o = P.opt, d = dmy(j.date || P.date), v = { DAUDE: h.daude || h.project, PROJECT: h.project, REPORT: h.report, ITEM: h.item, SHEET: i + 1, TOTAL: total, DRAWING: j.dwg || h.dwg, DATE: d, JOINT: jointLine(j), GASKET: j.gasket, WASHER: j.washer, BOLTNUT: j.boltnut, SIZE: sizeLine(j, o.mau),
      XW: j.xw ? 'x' : '', XM: j.xm ? 'x' : '', R30: j.r30, R70: j.r70, R100: j.r100, TOOL: j.tool, CERT: j.cert, RECAL: dmy(j.recal), A30: j.a30, A70: j.a70, A100: j.a100 }; if (o0 && o0.trong) v.A30 = v.A70 = v.A100 = ''; /* chưa tích đã siết ngoài xưởng thì ô lực thực tế để trống */
    for (let k = 0; k < 3; k++) { v['ORG' + (k + 1)] = o.org[k] || ''; v['NAME' + (k + 1)] = o.ten[k] || ''; v['SDATE' + (k + 1)] = o.ngayKy ? d : ''; } return v;
  }

  /* ---------- Word ---------- */
  const fill = (x, v) => x.replace(/\{\{([A-Z]+\d*)\}\}/g, (m, k) => (k in v ? X(v[k]) : m));
  const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  async function docx(P, o) {
    const M = window.MAU_WORD[P.opt.mau === 'B' ? 'B' : 'A'], zip = await JSZip.loadAsync(b64(M.zip)), { J, total } = sheets(P), out = []; if (!J.length) throw new Error('chưa chọn mối nào để đưa vào báo cáo');
    /* ô Remark vừa 3 đến 4 dòng, dài hơn thì tự nở; tên người ký thu chữ cho vừa một dòng */
    const hang = (x, k, f) => { const i = x.indexOf(k), a = Math.max(x.lastIndexOf('<w:tr>', i), x.lastIndexOf('<w:tr ', i)), b = x.indexOf('</w:tr>', i); return x.slice(0, a) + f(x.slice(a, b)) + x.slice(b); }, co = Math.round(coTen(P.opt.ten, [149, 150, 203], 12) * 2);
    const moiW = hang(hang(M.joint, '{{REMARK}}', t => t.replace(/<w:trHeight w:val="\d+"\/>/, '<w:trHeight w:val="1200"/>').replace('<w:vAlign w:val="center"/>', '<w:vAlign w:val="top"/>')), '{{NAME1}}', t => t.replace(/<w:(sz|szCs) w:val="24"\/>/g, '<w:$1 w:val="' + co + '"/>').replace(/<w:vAlign /g, '<w:noWrap/><w:vAlign '));
    let pid = 100, numXml = ''; const br = '<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:br w:type="page"/></w:r></w:p>', ids = s => s.replace(/(<(?:wp:docPr|pic:cNvPr) id=")\d+/g, (m, a) => a + ++pid);
    J.forEach((j, i) => {
      let x = moiW; const R = remarks(j, P, total), re = /<w:p>(?:(?!<\/w:p>)[\s\S])*\{\{REMARK\}\}[\s\S]*?<\/w:p>/, rp = re.exec(x)[0], num = 600 + i;
      numXml += '<w:num w:numId="' + num + '"><w:abstractNumId w:val="' + M.abs + '"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>';
      x = x.replace(re, () => R.map(t => rp.replace('{{REMARK}}', () => X(t)).replace('{{NUM}}', num)).join('') || rp.replace('{{REMARK}}', '').replace(/<w:numPr>[\s\S]*?<\/w:numPr>/, ''));
      out.push(ids(fill(x, values(P, j, i, total, o))));
    });
    const np = photoPages(P); let rels = await zip.file('word/_rels/document.xml.rels').async('string'), rid = 900;
    for (let p = 0; p < np; p++) {
      const v = { REPORT: P.header.report, SHEET: J.length + p + 1, TOTAL: total }, img = {};
      for (let k = 0; k < 6; k++) {
        const a = P.photos[p * 6 + k]; v['CAP' + (k + 1)] = a ? (a.cap || P.opt.cap) : ''; if (!a) { img[k + 1] = ''; continue; }
        const id = 'rId' + ++rid, png = /^data:image\/png/.test(a.data), name = 'anh' + (p * 6 + k + 1) + (png ? '.png' : '.jpeg'); zip.file('word/media/' + name, b64(a.data.split(',')[1])); rels = rels.replace('</Relationships>', '<Relationship Id="' + id + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + name + '"/></Relationships>');
        const H = (M.h[k >> 1] - 130) * 635, W = 3190000, s = Math.min(W / a.w, H / a.h), cx = Math.round(a.w * s), cy = Math.round(a.h * s), n = ++pid;
        img[k + 1] = '<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + n + '" name="Anh ' + (p * 6 + k + 1) + '"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + n + '" name="' + name + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + id + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>';
      }
      out.push(fill(M.photo, v).replace(/<w:t[^>]*>\{\{IMG(\d)\}\}<\/w:t>/g, (m, k) => img[k] || ''));
    }
    /* bảng pic/a cần khai báo tên miền: mẫu đã khai ở đầu tài liệu hoặc trong từng hình */
    let head = M.head; [['a', 'http://schemas.openxmlformats.org/drawingml/2006/main'], ['pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture'], ['a14', 'http://schemas.microsoft.com/office/drawing/2010/main']].forEach(([p, u]) => { if (!head.includes('xmlns:' + p + '=')) head = head.replace(/>$/, ' xmlns:' + p + '="' + u + '">'); });
    zip.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + head + '<w:body>' + out.map((t, i) => t + (i < out.length - 1 ? br : '<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:p>')).join('') + M.sect + '</w:body></w:document>');
    zip.file('word/_rels/document.xml.rels', rels); const nx = await zip.file('word/numbering.xml').async('string'); zip.file('word/numbering.xml', /<w:numIdMacAtCleanup/.test(nx) ? nx.replace(/<w:numIdMacAtCleanup/, () => numXml + '<w:numIdMacAtCleanup') : nx.replace('</w:numbering>', () => numXml + '</w:numbering>'));
    return zip.generateAsync({ type: typeof Blob !== 'undefined' && JSZip.support.blob ? 'blob' : 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  /* ---------- xem trước bằng HTML, dùng cho in / lưu PDF ---------- */
  function html(P, o) {
    const cT = coTen(P.opt.ten, [143, 143, 195], 11), { J, total } = sheets(P), e = X, B = P.opt.mau === 'B', logo = window.LOGO_BAOCAO ? '<img src="' + window.LOGO_BAOCAO + '" alt="logo">' : '';
    const O = J.map((j, i) => { const v = values(P, j, i, total, o), g = k => e(v[k]) || '&nbsp;', R = remarks(j, P, total);
      return '<div class="to"><table class="bc"><colgroup><col style="width:17%"><col style="width:13%"><col style="width:13.5%"><col style="width:16.5%"><col style="width:15.5%"><col style="width:24.5%"></colgroup>' +
        '<tr style="height:12mm"><td rowspan="2" class="c lg">' + logo + '</td><td colspan="' + (B ? 4 : 5) + '" class="c b">' + g('DAUDE') + '</td>' + (B ? '<td rowspan="2" class="c lg">' + logo + '</td>' : '') + '</tr><tr style="height:8mm"><td colspan="' + (B ? 4 : 5) + '" class="c b">BOLT TIGHTENING REPORT</td></tr>' +
        '<tr><td colspan="4">PROJECT : ' + g('PROJECT') + '</td><td colspan="2">ReportNo: ' + g('REPORT') + '</td></tr><tr><td colspan="4">Item Name: ' + g('ITEM') + '</td><td colspan="2">Sheet: ' + (i + 1) + '/' + total + '</td></tr><tr><td colspan="4">Drawing: ' + g('DRAWING') + '</td><td colspan="2">Date: ' + g('DATE') + '</td></tr>' +
        '<tr><td colspan="6">Joint No.: ' + g('JOINT') + '</td></tr><tr class="cao"><td colspan="6">Gasket material: ' + g('GASKET') + '</td></tr><tr class="cao"><td colspan="6">Washer: ' + g('WASHER') + '</td></tr><tr class="cao"><td colspan="6">Bolt and Nut: ' + g('BOLTNUT') + '</td></tr><tr class="cao"><td colspan="6">Bolt size:<br>' + (B ? '<span class="kc"><span>' + e(T(j.size)) + '</span><span>' + (j.qty !== '' && j.qty != null ? 'Qty.: ' + e(j.qty) + ' Ea' : '') + '</span></span>' : g('SIZE')) + '</td></tr>' +
        '<tr><td colspan="3">Equipment</td><td colspan="3" class="c">Required Torque Value [Nm]</td></tr><tr><td colspan="2">Torque wrench</td><td>Multi torque</td><td class="c">30%</td><td class="c">70%</td><td class="c">100%</td></tr><tr><td colspan="2">' + g('XW') + '</td><td>' + g('XM') + '</td><td class="c">' + g('R30') + '</td><td class="c">' + g('R70') + '</td><td class="c">' + g('R100') + '</td></tr>' +
        '<tr><td colspan="3">' + (B ? 'ID/Serial No.: ' : 'ID: ') + g('TOOL') + '</td><td colspan="3" class="c">Actual Torque Value [Nm]</td></tr><tr><td colspan="3">Calibration Certificate: ' + g('CERT') + '</td><td class="c">30%</td><td class="c">70%</td><td class="c">100%</td></tr><tr><td colspan="3">Recalibration date: ' + g('RECAL') + '</td><td class="c tt">' + g('A30') + '</td><td class="c tt">' + g('A70') + '</td><td class="c tt">' + g('A100') + '</td></tr>' +
        '<tr class="rm"><td colspan="6">Remark:<ol>' + R.map(t => '<li>' + e(t) + '</li>').join('') + '</ol></td></tr><tr>' + [1, 2, 3].map(k => '<td colspan="2" class="c b">' + g('ORG' + k) + '</td>').join('') + '</tr><tr>' + [1, 2, 3].map(k => '<td colspan="2" class="c tk" style="font-size:' + cT + 'pt">' + g('NAME' + k) + '</td>').join('') + '</tr><tr class="ky">' + '<td colspan="2">Signature:</td>'.repeat(3) + '</tr><tr>' + [1, 2, 3].map(k => '<td colspan="2">Date: ' + g('SDATE' + k) + '</td>').join('') + '</tr></table></div>'; });
    const np = photoPages(P); for (let p = 0; p < np; p++) O.push('<div class="to"><table class="bc anh"><tr><td>ReportNo: ' + e(P.header.report) + '</td><td>Sheet: ' + (J.length + p + 1) + '/' + total + '</td></tr>' + [0, 1, 2].map(r => '<tr class="im">' + [0, 1].map(c => { const a = P.photos[p * 6 + r * 2 + c]; return '<td class="c">' + (a ? '<img src="' + a.data + '" alt="">' : '') + '</td>'; }).join('') + '</tr><tr>' + [0, 1].map(c => { const a = P.photos[p * 6 + r * 2 + c]; return '<td class="c">' + (a ? e(a.cap || P.opt.cap) : '&nbsp;') + '</td>'; }).join('') + '</tr>').join('') + '</table></div>');
    return O;
  }
  window.BaoCao = { texts, sizeLine, jointLine, remarks, values, sheets, docx, html, dmy, photoPages, cauRen, coTen, ver: '1.1' };
})();
