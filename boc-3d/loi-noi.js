/* Nối kết quả bóc 3D sang tool Weld Map và tool Steel Plate Cutting (mở cùng trang web), rồi xuất file bằng chính hai tool đó. */
(function (G) {
  'use strict';
  const NODE = typeof module !== 'undefined' && module.exports, BOC = NODE ? require('./loi-boc.js') : G.BOC, VE = NODE ? require('./loi-ve.js') : G.VE, NOI = {}, r1 = v => Math.round(v * 10) / 10, asc = VE.asc;
  NOI.WM = '../weld-map/'; NOI.SC = '../steel-cutting/';
  const b64 = u => { if (NODE) return Buffer.from(u).toString('base64'); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const okThk = t => t == null ? '?' : String(r1(t));
  /** Dự án Weld Map của một bản vẽ */
  NOI.wmProject = function (D, groups, opt) {
    opt = opt || {}; const size = it => { const o = it.o, g = o.geom; if (o.kind === 'plate') return g.OD ? 'Ø' + r1(g.OD) + 'x' + BOC.n0(o.thk) + ' THK' : r1(g.L) + 'x' + r1(g.W) + 'x' + BOC.n0(o.thk) + ' THK'; if (o.len) return (o.des || '') + ' x ' + o.len + ' LG'; return (o.size || []).map(r1).join('x'); };
    const bom = D.items.map(it => ({ item: it.no, desc: it.o.des ? asc(it.o.des) : asc(BOC.desc(it.o)), qty: it.qty, size: size(it), spec: '', material: it.s.material || '', nonWelded: /bolt|soft|clip|grating/.test(it.o.kind), src: '3D STEP' }));
    const welds = groups.filter(g => g.on && g.page).sort((a, b) => a.w - b.w).map(g => { const sty = g.type === 'Fillet' ? 'fillet' : g.type === 'Butt' ? 'vgroove' : 'fillet+bevel', rem = ['Suy từ 3D, chưa xác nhận'].concat(g.why || []); if (g.hidden) rem.push('Mối khuất trong hình, mũi tên chỉ gần đúng'); return { uid: 'stp' + D.i + '_' + g.w, id: 'W' + g.w, sheet: g.page, items: g.items, jointType: g.type, style: sty, process: '', size: '', sizeBasis: '', length: String(Math.round(g.len)), lengthBasis: 'Chiều dài mép tiếp giáp đo trên mô hình 3D – kiểm tra', qty: g.qty, qtyVerified: false, groupType: 'Individual', matA: g.a.s.material || '', matB: g.b.s.material || '', matAuto: true, itemsAuto: true, thk: okThk(g.ta) + ' / ' + okThk(g.tb), thkAuto: true, engConf: false, engConfNote: '', origin: '3D STEP', remarks: rem.join('. '), symbol: { kind: sty, size: '', bothSides: false, allAround: !!g.all, typ: false }, bubble: g.bubble, targets: g.targets }; });
    const tables = {}, tb = {}; for (let s = 1; s <= D.nPages; s++) { const w = s >= D.weld0; tables[s] = { x: 789, y: VE.H - 40, show: w, scope: 'sheet' }; tb[s] = { x: 30, y: 80, show: false }; }
    return { format: 'JEN-AEC-TP-WELDMAP', appVersion: opt.wmVer || '', savedAt: new Date().toISOString(), drawing: { no: D.no, rev: D.rev || '0', title: D.titleEn, fileName: D.fileName, pages: D.nPages, project: asc(opt.project || ''), client: '' }, weldMap: { no: D.no + '-WM', rev: '0', notes: 'Lap tu mo hinh 3D (STEP). Moi han la de xuat, can nguoi co chuyen mon xac nhan.' }, settings: { prefix: 'W', pad: 1, defaultSize: '6', color: '#000000', scale: opt.scale || 0.82, shape: 'box', showSymbols: false, showPts: true }, bom, welds, tables, titleBlocks: tb, pdfBase64: b64(D.pdf), view: { sheet: Math.min(D.nPages, D.weld0 || 1) } };
  };

  /* ---------- mở tool ở khung ẩn hoặc thẻ mới, đợi nạp xong ---------- */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  NOI.ready = async function (w, test, ms) { const t = Date.now(); while (Date.now() - t < (ms || 60000)) { try { if (w.document && w.document.readyState === 'complete' && w.eval(test)) return true; } catch (e) { } await wait(150); } throw new Error('Tool mở quá lâu hoặc không tải được thư viện (cần có mạng ở lần mở đầu)'); };
  NOI.frame = function (url) { const f = document.createElement('iframe'); f.src = url; f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1400px;height:900px;border:0;visibility:hidden'; document.body.appendChild(f); return f; };
  const WMOK = 'typeof loadProjectText==="function"&&!!window.PDFLib&&!!window.pdfjsLib&&!!window.__app', SCOK = 'typeof loadSnapshot==="function"&&typeof SPC==="object"&&!!window.ExcelJS&&!!window.jspdf&&!!window.JSZip&&!!window.pdfjsLib';
  NOI.WMOK = WMOK; NOI.SCOK = SCOK;
  NOI.loadWM = async function (w, proj) { proj.appVersion = w.eval('APP_VERSION'); w.__stp = JSON.stringify(proj); await w.eval('(async()=>{await loadProjectText(window.__stp,true,"STEP");delete window.__stp;if(typeof szRefill==="function")szRefill();refreshAll();return S.welds.length})()'); };
  /** Dữ liệu cho Steel Plate Cutting: trang chữ (bảng MTO), hình tấm lấy thẳng từ 3D */
  NOI.scData = function (MD, opt) {
    const pages = [], files = [], bytes = {}, geo = {}, ends = {}; let n = 0; MD.dwgs.forEach(D => { if (!D.pages) return; files.push({ name: D.fileName, pages: D.nPages }); bytes[D.fileName] = D.pdf; D.pages.forEach((p, i) => { n++; pages.push({ file: D.fileName, page: n, filePage: i + 1, W: VE.W, H: VE.H, items: p.t.map(t => Object.assign({}, t)), segs: [] }); }); D.items.forEach(it => { if (it.o.end) ends[D.no + '|' + it.no] = it.o.end; if (it.o.kind !== 'plate') return; const o = it.o, g = JSON.parse(JSON.stringify(o.geom)), rem = []; if (o.warn) rem.push(...o.warn); if (it.note) rem.push(...it.note); if (o.shape === 'BENT') rem.push('Tôn chấn: hình trải phẳng theo mặt ngoài, CHƯA trừ độ giãn uốn; góc chấn ' + (o.bends || []).map(b => Math.round(b.ang * 10) / 10 + '°').join(', ')); geo[D.no + '|' + it.no] = { geom: g, thk: o.thk, shape: o.shape, bends: o.bends, rem, mat: it.s.material || '', name: asc(it.o.name) }; }); });
    return { name: opt.name, files, pages, bytes, geo, ends };
  };
  NOI.loadSC = async function (w, d) {
    w.__stp = JSON.stringify({ name: d.name, files: d.files, pages: d.pages, geo: d.geo, ends: d.ends }); w.__stpB = d.bytes;
    return await w.eval(`(async()=>{const d=JSON.parse(window.__stp),B={};for(const k in window.__stpB){const u=window.__stpB[k];B[k]=new Uint8Array(u).buffer}delete window.__stp;delete window.__stpB;
      const S=SPC.defaultSettings(),A=SPC.analyse(d.pages,S),plates=[],miss=[];
      for(const r of A.mto){if(!r.kind.plate)continue;const q=d.geo[r.drawingNo+'|'+r.mark];if(!q){miss.push(r.item);continue}q.used=1;
        const bent=q.shape==='BENT';plates.push({item:r.item,mark:r.item,desc:r.desc,material:q.mat||r.material||'',thk:q.thk,qty:r.qty,drawingNo:r.drawingNo,rev:r.rev,sheet:r.sheet,srcPage:r.page,srcXY:[r.x,r.y],mtoPage:r.page,mtoXY:[r.x,r.y],calloutPages:[],shape:q.shape||r.kind.shape,det:null,plan:null,mto:r,geom:q.geom,geomSource:'3D STEP model: '+q.name,confidence:bent?0.6:0.95,status:'DRAFT',approvedBy:'',approvedAt:'',remarks:q.rem,bend:{legs:'',angle:bent&&q.bends?q.bends.map(b=>Math.round(b.ang*10)/10).join(', '):'',rIn:'',k:'',n:bent&&q.bends?String(q.bends.length):''},locked:true})}
      S.prf=Object.assign(PRF.defaultSettings(),S.prf||{});for(const r of A.mto){const e=d.ends[r.drawingNo+'|'+r.mark];if(e)S.prf.endCuts[r.item]={a:e[0],b:e[1]}}const left=Object.keys(d.geo).filter(k=>!d.geo[k].used);
      await loadSnapshot({name:d.name,files:d.files,pages:d.pages,plates,dxfPlates:[],S,log:['Dữ liệu lấy từ mô hình 3D (STEP): '+plates.length+' mục tấm'],approver:'',bytes:B});
      return JSON.stringify({plates:plates.length,mto:A.mto.length,miss,left,prof:(typeof PRF==='object'&&PRF.rows?(()=>{try{return PRF.rows(ST.A,ST.S).length}catch(e){return -1}})():-1)})})()`).then(JSON.parse);
  };
  /** Bắt các file mà tool định tải về */
  NOI.catch = function (w) { const F = []; w.__stpF = F; w.eval('download=async function(b,n,t){window.__stpF.push({n:n,b:b instanceof Blob?b:new Blob([b],{type:t||""})})}'); return F; };
  NOI.exportAll = async function (MD, groups, opt, say, zip) {
    say = say || (() => { }); let done = 0; const rep = { wm: {}, sc: null, err: [] };
    const fw = NOI.frame(NOI.WM); try { const w = fw.contentWindow; await NOI.ready(w, WMOK); w.eval('autosave=function(){};window.onbeforeunload=null'); const F = NOI.catch(w);
      for (const D of MD.dwgs) { const G2 = groups.filter(g => g.d === D.i && g.on); if (!G2.length) continue; say('Weld Map: ' + D.no); const p = NOI.wmProject(D, groups.filter(g => g.d === D.i), opt); await NOI.loadWM(w, p); F.length = 0;
        const u = await w.eval('buildPdf(Array.from({length:' + D.nPages + '},(_,i)=>i+1),false,false,true,false)'); const dir = 'WELDMAP/' + D.no + '/'; zip.file(dir + D.no + '_WELDMAP.pdf', new Uint8Array(u)); await w.eval('exportXlsx(null)'); w.eval('exportCsv()'); await wait(50); F.forEach(f => zip.file(dir + f.n, f.b)); rep.wm[D.no] = { welds: p.welds.length, pages: D.nPages, files: F.map(f => f.n) }; delete p.savedAt; zip.file(dir + D.no + '_PROJECT.json', w.eval('JSON.stringify(Object.assign(JSON.parse(JSON.stringify(S)),{pdfBase64:bytesToB64(pdfBytes),view:{sheet:curSheet}}))')); done++; }
    } catch (e) { rep.err.push('Weld Map: ' + (e.message || e)); } finally { fw.remove(); }
    const fs = NOI.frame(NOI.SC); try { const w = fs.contentWindow; await NOI.ready(w, SCOK); say('Cutting: nạp dữ liệu'); const F = NOI.catch(w); rep.sc = await NOI.loadSC(w, NOI.scData(MD, opt));
      const run = async (m, x) => { say('Cutting: ' + m); await wait(20); try { await w.eval('(async()=>{' + x + '})()'); await wait(80); } catch (e) { rep.err.push('Cutting ' + m + ': ' + (e.message || e)); } };
      await run('Excel', 'XL.all()'); await run('bản vẽ tấm PDF', 'EXP.pdf(allPlates().filter(p=>SHEET.plateLoops(p)),"review")'); await run('DXF từng tấm', 'await EXP.dxfZip(allPlates(),"review")'); await run('DXF có kích thước', 'EXP.cad(allPlates())'); if (rep.sc.prof > 0) { await run('thép hình Excel', 'XL.profiles()'); await run('thép hình PDF', 'PRFX.dwgPdf()'); await run('thép hình DXF', 'PRFX.dwgDxf()'); } await run('dự án', 'UI.exportProjectFile()');
      for (let i = 0; i < 40 && F.length < 5; i++) await wait(150); rep.sc.files = F.map(f => f.n); F.forEach(f => zip.file('CUTTING/' + f.n, f.b));
    } catch (e) { rep.err.push('Cutting: ' + (e.message || e)); } finally { fs.remove(); } return rep;
  };
  if (NODE) module.exports = NOI; else G.NOI = NOI;
})(typeof self !== "undefined" ? self : globalThis);
