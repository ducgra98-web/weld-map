/* Mối siết, lực siết theo Table 1, dụng cụ, kiểm tra (v1.0). Không tự điền lực thực tế, ngày hay dụng cụ. */
(function () {
  'use strict';
  const T = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim(), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  /* Table 1 của tool Bolt Tightening: khoảng Nm, 100% lấy giá trị trên */
  const COLS = { GR8: 'SAE J429 Gr.8 / A354 BD', B7: 'ASTM A193 Gr.B7', B8M: 'ASTM A193 Gr.B8M' };
  const ROWS = [['1/4"', .25, [6.8, 8.1], [6.8, 8.1], [5.4, 6.8]], ['5/16"', .3125, [12.2, 14.9], [12.2, 14.9], [10.8, 13.6]], ['3/8"', .375, [23, 28.5], [19, 23], [14.9, 19]], ['1/2"', .5, [71, 76], [58, 61], [49, 50]], ['5/8"', .625, [133, 142], [110, 115], [92, 94]], ['3/4"', .75, [218, 241], [182, 195], [151, 159]], ['7/8"', .875, [342, 376], [283, 304], [236, 247]], ['1"', 1, [496, 552], [410, 446], [340, 362]], ['1-1/8"', 1.125, [721, 822], [594, 664], [491, 538]], ['1-1/4"', 1.25, [948, 1090], [777, 881], [640, 715]], ['1-3/8"', 1.375, [1288, 1494], [1055, 1208], [868, 979]], ['1-1/2"', 1.5, [1629, 1898], [1332, 1535], [1094, 1245]]].map(r => ({ name: r[0], d: r[1], GR8: r[2], B7: r[3], B8M: r[4] }));
  /* Table 1 không ghi F3125 Gr 490; người dùng chọn cột B7 cho loại này (29/12/2026), như báo cáo mẫu JEN2022 */
  const la490 = m => /F3125/i.test(m || '') && /(^|\D)490(\D|$)/.test(m || '');
  const colOf = m => { m = String(m || '').toUpperCase(); return /\bB8M\b/.test(m) ? 'B8M' : /A354|\bBD\b|J429\s*GR(ADE)?\.?\s*8/.test(m) ? 'GR8' : /A193/.test(m) && /\bB7\b|\bB16\b/.test(m) || /\bB7\b/.test(m) || la490(m) ? 'B7' : ''; };
  const rowOf = s => { const z = window.BuLong.sizeOf(s || ''); if (!z || !z.inch) return ''; const r = ROWS.find(r => Math.abs(r.d - z.inch) < .002); return r ? r.name : ''; };
  const val = (c, r) => { const x = ROWS.find(q => q.name === r); return x && x[c] ? x[c][1] : ''; };
  const rd = v => v === '' || v == null || isNaN(v) ? '' : v >= 5 ? Math.round(v) : Math.round(v * 10) / 10;
  const keyOf = j => T(j.bmat).toUpperCase() + '|' + T(j.bsize);
  /** Lực yêu cầu của một nhóm vật liệu + cỡ: {col,row,v100,src}. src: 'bang' tự tra khớp cả vật liệu lẫn cỡ, 'chon' người dùng chọn, 'quy' cột B7 đã chọn cho F3125 Gr 490, 'tay' gõ số */
  function torque(P, key) {
    const m = (P.luc || {})[key] || {}, [mat, size] = key.split('|'), ac = colOf(mat), ar = rowOf(size), col = m.col !== undefined ? m.col : ac, row = m.row !== undefined ? m.row : ar, tay = m.tay !== undefined && m.tay !== '' ? +m.tay : '';
    const v = tay !== '' ? tay : val(col, row); return { col, row, ac, ar, v100: v, r100: rd(v), r70: rd(v === '' ? '' : v * .7), r30: rd(v === '' ? '' : v * .3), src: tay !== '' ? 'tay' : v === '' ? '' : m.col !== undefined || m.row !== undefined ? m.mau ? 'mau' : 'chon' : la490(mat) && colOf(mat.replace(/490/g, '')) !== 'B7' ? 'quy' : 'bang', gan: v !== '' && tay === '' && (row !== ar) };
  }
  function applyTorque(P) { P.joints.forEach(j => { if (j.khoaLuc) return; const t = torque(P, keyOf(j)); j.r30 = t.r30; j.r70 = t.r70; j.r100 = t.r100; }); }
  /* mở dự án cũ: chỉ điền mối chưa có lực yêu cầu, không đổi số đã có */
  function buLuc(P) { let n = 0; P.joints.forEach(j => { if (j.khoaLuc || j.r100 !== '') return; const t = torque(P, keyOf(j)); if (t.r100 === '') return; j.r30 = t.r30; j.r70 = t.r70; j.r100 = t.r100; n++; }); return n; }
  /* cách hai báo cáo mẫu đã chọn cho cỡ không có trong bảng: M16 lấy dòng 5/8", M20 lấy dòng 3/4", 9/16" lấy dòng 1/2" */
  function nhuMau(P) { let n = 0; P.luc = P.luc || {}; new Set(P.joints.map(keyOf)).forEach(k => { const [mat, size] = k.split('|'), t = torque(P, k); if (t.v100 !== '') return; const col = t.ac || (/A325/.test(mat) ? 'GR8' : ''), row = t.ar || ({ M16: '5/8"', M20: '3/4"', '9/16"': '1/2"' })[size] || ''; if (col && row) { P.luc[k] = { col, row, mau: 1 }; n++; } }); applyTorque(P); return n; }

  /** Từ kết quả đọc bản vẽ tạo danh sách mối */
  function build(A, doc, P) {
    const o = P.opt, G = new Map(), out = [], B = window.BuLong;
    A.sets.forEach(s => {
      const k = o.gop && s.main ? B.joinKey(s) : 'x' + out.length; let j = G.get(k);
      if (j) { ['nut', 'flat', 'spring', 'taper'].forEach(q => { if (s[q] && j.set[q]) j.set[q].qty += s[q].qty; }); j.set.qty += s.qty; j.qty = j.set.qty; j.src.push(src(s, doc)); j.goiY.ten = uniq(j.goiY.ten.concat(s.ctx.names)); j.goiY.gas = uniq(j.goiY.gas.concat(s.ctx.gaskets)); j.net = j.net || s.net; j.temp = j.temp || s.temp; return; }
      const set = JSON.parse(JSON.stringify(Object.assign({}, s, { rows: undefined, ctx: undefined, main: s.main ? { mat: s.main.mat } : null })));
      j = { id: uid(), set, kind: s.kind, on: s.kind === 'bolt' && !s.pipe, pipe: s.pipe, temp: s.temp, net: s.net, src: [src(s, doc)], goiY: { ten: s.ctx.names.slice(), gas: s.ctx.gaskets.slice() }, doc: doc.id, dwg: doc.dwg || '', bmat: s.mat, bsize: s.size, qty: s.qty || '', nut: !!s.nut, name: '', vitri: '', gasket: '', date: '', tool: '', cert: '', recal: '', xw: false, xm: false, r30: '', r70: '', r100: '', a30: '', a70: '', a100: '', note: '', sua: {} };
      out.push(j); G.set(k, j);
    });
    out.forEach(j => { if (j.src.length <= 3 && j.goiY.ten.length) { j.name = j.goiY.ten.join(' + '); j.goi = { name: 1 }; } j.goi = j.goi || {}; if (j.goiY.gas.length === 1) { j.gasket = j.goiY.gas[0]; j.goi.gasket = 1; } else if (!j.goiY.gas.length) { j.gasket = 'N/A'; j.goi.gasket = 1; } });
    out.forEach(j => retext(j, P)); return out;
  }
  const uniq = L => [...new Set(L)], src = (s, d) => ({ doc: d.id, page: s.page, item: s.item, qty: s.qty, box: s.rows.reduce((b, r) => [Math.min(b[0], r.box[0]), Math.min(b[1], r.box[1]), Math.max(b[2], r.box[2]), Math.max(b[3], r.box[3])], [1e9, 1e9, 0, 0]), nghi: s.rows.some(r => r.nghi), dong: s.rows.map(r => [r.desc, r.qty, r.len && r.len !== '-' ? r.len + (r.unit && !/^No|^-/i.test(r.unit) ? ' ' + r.unit : '') : '', r.mat].filter(x => x !== '').join(' | ')), pages: s.ctx.pages });
  /* viết lại câu chữ theo mẫu đang chọn, chừa ô người dùng đã sửa */
  function retext(j, P) { if (!j.set) return; const t = window.BaoCao.texts(j.set, P.opt); ['washer', 'boltnut', 'size'].forEach(k => { if (!j.sua[k]) j[k] = t[k]; }); }

  const toolOf = (P, id) => P.tools.find(t => T(t.id).toUpperCase() === T(id).toUpperCase());
  function setTool(P, j, id) { const t = toolOf(P, id); j.tool = t ? t.id : T(id); if (t) { j.cert = t.cert || ''; j.recal = t.recal || ''; } }
  const hop = (t, j) => j.r100 !== '' && +t.max >= +j.r100 && +t.min <= +j.r100;
  /** Danh sách cần xem trước khi xuất: [mức, id mối hoặc '', câu] ; mức: loi | canh */
  function check(P) {
    const L = [], J = P.joints.filter(j => j.on), add = (m, j, s) => L.push([m, j ? j.id : '', s]), h = P.header, tay = (j, i) => (j.name || 'Mối ' + (i + 1));
    if (!P.joints.length) { add('loi', null, 'Chưa có mối nào. Nạp bản vẽ ở bước A hoặc thêm mối ở bước B.'); return L; } if (!J.length) add('loi', null, 'Chưa tích mối nào để đưa vào báo cáo (bước B).');
    [['report', 'Số báo cáo'], ['project', 'Project'], ['item', 'Item Name']].forEach(([k, n]) => { if (!T(h[k])) add('loi', null, n + ' còn trống (bước D).'); });
    J.forEach((j, i) => {
      const n = tay(j, i), d = j.date || P.date, a = ['a30', 'a70', 'a100'].map(k => j[k]), r = ['r30', 'r70', 'r100'].map(k => j[k]);
      if (!T(j.name)) add('loi', j, n + ': chưa có tên mối.'); if (j.goi && (j.goi.name || j.goi.gasket)) add('canh', j, n + ': ' + [j.goi.name && 'tên', j.goi.gasket && 'gasket'].filter(Boolean).join(' và ') + ' là gợi ý từ bản vẽ, cần soát rồi bấm Đã soát.'); if (!T(j.gasket)) add('loi', j, n + ': gasket còn trống' + (j.goiY && j.goiY.gas.length > 1 ? ' (bản vẽ có ' + j.goiY.gas.join(', ') + ' gần mối này)' : '') + '.');
      if (!T(j.size)) add('loi', j, n + ': cỡ bu lông còn trống.'); if (j.qty === '' || !+j.qty) add('loi', j, n + ': số lượng còn trống.'); if (!T(j.washer)) add('canh', j, n + ': long đen còn trống.');
      if (P.opt.mau !== 'B' && !T(P.opt.finish) && !/HDG|ZINC|GALV/i.test(j.washer + j.boltnut)) add('canh', j, n + ': bản vẽ không ghi lớp phủ (mạ kẽm, HDG), nhập ở bước D nếu cần ghi.');
      if (r.some(v => v === '')) add('loi', j, n + ': chưa có lực yêu cầu, chọn dòng của Table 1 hoặc nhập số ở bước C.'); if (a.some(v => v === '')) add('loi', j, n + ': chưa có lực thực tế, bạn nhập hoặc xác nhận ở bước C.'); else if (r.every(v => v !== '') && a.some((v, k) => +v < +r[k])) add('canh', j, n + ': lực thực tế thấp hơn lực yêu cầu.');
      if (!d) add('loi', j, n + ': chưa có ngày siết.'); if (!j.xw && !j.xm) add('canh', j, n + ': chưa đánh dấu loại dụng cụ (Torque wrench, Multi torque).');
      const t = toolOf(P, j.tool); if (!T(j.tool)) add('loi', j, n + ': chưa chọn dụng cụ siết.'); else { if (!T(j.cert)) add('loi', j, n + ': thiếu số giấy hiệu chuẩn.'); if (!T(j.recal)) add('loi', j, n + ': thiếu ngày hiệu chuẩn lại.'); if (d && j.recal && /^\d{4}-/.test(j.recal) && d > j.recal) add('loi', j, n + ': ngày siết sau ngày hết hạn hiệu chuẩn của ' + j.tool + '.'); if (t && t.calDate && d && d < t.calDate && t.cert === j.cert) add('canh', j, n + ': ngày siết trước ngày hiệu chuẩn của giấy ' + j.cert + '.');
        if (t && j.r100 !== '' && (+t.max < +j.r100 || +t.min > +j.r100)) add('loi', j, n + ': ' + t.id + ' đo ' + t.min + ' đến ' + t.max + ' Nm, không đo được ' + j.r100 + ' Nm.'); else if (t && j.r30 !== '' && +t.min > +j.r30) add('canh', j, n + ': lượt 30% (' + j.r30 + ' Nm) thấp hơn dải đo của ' + t.id + ' (từ ' + t.min + ' Nm).'); }
      if (j.src && j.src.some(s => s.nghi)) add('canh', j, n + ': bảng trên bản vẽ có nét chữ chưa đọc hết, so lại với hình bản vẽ.'); if (j.temp) add('canh', j, n + ': có item đánh dấu * (chỉ dùng khi vận chuyển, phải tháo trước khi chạy).');
    });
    if (!P.photos.length) add('canh', null, 'Chưa có ảnh siết bu lông (bước E).'); if (!P.opt.ren) add('canh', null, 'Chưa xác nhận câu về ren sạch và thò ít nhất 3 ren (bước D), báo cáo sẽ không có câu này.'); if (!P.opt.boi) add('canh', null, 'Chưa xác nhận đã bôi ' + (P.opt.chatBoi || 'mỡ') + ' (bước D), báo cáo sẽ không có câu này.');
    return L;
  }
  window.MoiSiet = { COLS, ROWS, colOf, rowOf, torque, applyTorque, buLuc, nhuMau, keyOf, build, retext, toolOf, setTool, hop, check, rd, uid, ver: '1.0' };
})();
