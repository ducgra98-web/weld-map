/* ---------------- PDF export (pdf-lib): original vector sheets + overlay ---------------- */
function winAnsi(font,s){const cs=new Set(font.getCharacterSet());let o='';for(const ch0 of String(s==null?'':s)){let ch=ch0;if(!cs.has(ch.codePointAt(0))){const m={'≥':'>=','≤':'<=','–':'-','—':'-','Ø':'O','∅':'O','‘':"'",'’':"'",'“':'"','”':'"','→':'->','đ':'d','Đ':'D'}[ch];if(m!=null){o+=m;continue}ch=ch.normalize('NFD').replace(/[̀-ͯ]/g,'');ch=[...ch].filter(c=>cs.has(c.codePointAt(0))).join('')||'?'}o+=ch}return o}
function hexRgb(h){const m=String(h).replace('#','');const n=parseInt(m.length===3?m.split('').map(c=>c+c).join(''):m,16);return PDFLib.rgb(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255)}
function fitText(f,s,size,maxW){let t=winAnsi(f,s);if(!maxW||f.widthOfTextAtSize(t,size)<=maxW)return t;while(t.length>2&&f.widthOfTextAtSize(t+'..',size)>maxW)t=t.slice(0,-1);return t+'..'}
function drawPrims(page,P,F,FB){
  P.forEach(p=>{
    if(p.t==='line')page.drawLine({start:{x:p.x1,y:p.y1},end:{x:p.x2,y:p.y2},thickness:p.w,color:hexRgb(p.c)});
    else if(p.t==='circle')page.drawCircle({x:p.x,y:p.y,size:p.r,borderWidth:p.w,borderColor:hexRgb(p.c),color:p.fill?hexRgb(p.fill):undefined});
    else if(p.t==='rect')page.drawRectangle({x:p.x,y:p.y,width:p.w,height:p.h,borderWidth:p.w2,borderColor:hexRgb(p.c),color:p.fill?hexRgb(p.fill):undefined});
    else if(p.t==='poly'){const d='M '+p.pts.map(q=>q[0]+' '+(-q[1])).join(' L ')+' Z';page.drawSvgPath(d,{x:0,y:0,borderWidth:p.w,borderColor:hexRgb(p.c),color:p.fill?hexRgb(p.fill):undefined})}
    else if(p.t==='text'){const f=p.bold?FB:F,s=fitText(f,p.s,p.size,p.maxW),wd=f.widthOfTextAtSize(s,p.size);let x=p.x;if(p.anchor==='middle')x-=wd/2;else if(p.anchor==='end')x-=wd;page.drawText(s,{x,y:p.y,size:p.size,font:f,color:hexRgb(p.c)})}
  });
}
function fileBase(){return String(S.drawing.no||'WELD-MAP').replace(/[^\w.\-]+/g,'_')+(S.drawing.rev?'_Rev'+String(S.drawing.rev).replace(/[^\w.\-]+/g,'_'):'')}
async function exportPdf(){
  if(!window.PDFLib)return ask('Không xuất được PDF','Thư viện pdf-lib không tải được. Excel, CSV, JSON vẫn xuất được.');
  if(!pdfBytes)return toast('Mở bản vẽ PDF ở bước A trước','err');
  const pages=[...document.querySelectorAll('#fPages [data-pg]')].filter(c=>c.checked).map(c=>+c.dataset.pg);
  if(!pages.length)return toast('Chưa chọn tờ nào để xuất','warn');
  prog(.4,'Đang tạo PDF…');
  try{const out=await buildPdf(pages,$('fTB').checked,$('fSum').checked,$('fTbl').checked,$('fCad').checked);
    const name=`${fileBase()}_${pages.length===liveSheets().length?'ALL':'SH'+pages.join('-')}.pdf`;
    download(new Blob([out],{type:'application/pdf'}),name);prog(0,'Đã xuất PDF');toast('Đã xuất PDF: '+name,'ok',5000)}
  catch(e){console.error(e);prog(0,'Lỗi');ask('Xuất PDF lỗi',esc(e.message||e))}
}
async function buildPdf(pages,withTB,withSum,withTbl,withCad){
  const {PDFDocument,StandardFonts}=PDFLib;
  const src=await PDFDocument.load(pdfBytes,{ignoreEncryption:true});const doc=await PDFDocument.create();
  const F=await doc.embedFont(StandardFonts.Helvetica),FB=await doc.embedFont(StandardFonts.HelveticaBold);
  for(const s of pages)if(isExtra(s))await extraEnsure(s);
  const real=pages.filter(p=>!isExtra(p)),cp=await doc.copyPages(src,real.map(p=>p-1)),copied=pages.map(p=>isExtra(p)?null:cp[real.indexOf(p)]);
  copied.forEach((pg0,i)=>{const sh=pages[i];let pg=pg0;if(!pg0||(withCad&&S.cad&&S.cad[sh]&&S.cad[sh].edited))pg=cadToPdfPage(doc,sh,F);else doc.addPage(pg0);
    if(withTbl)drawPrims(pg,tablePrims(sh),F,FB);
    if(withTB)drawPrims(pg,tbPrims(sh,true),F,FB);
    sortWelds(S.welds.filter(w=>w.sheet===sh&&w.bubble)).forEach(w=>drawPrims(pg,annoPrims(w),F,FB));
  });
  /* v2.45: bỏ tờ WELD MAP TABLE cuối file */
  await cadEmbedImages(doc);
  doc.setTitle(`Weld Map for ${S.drawing.no} Rev.${S.drawing.rev}`);doc.setProducer('JEN-AEC-TP Weld Map Generator '+APP_VERSION);doc.setCreator('JEN-AEC-TP Weld Map Generator');
  return await doc.save();
}
/* A3 table page(s) in the reference format */
function summaryPages(doc,F,FB){
  const W=1190.55,H=841.89,M=34,K=1.9,cols=WM_COLS.map(c=>[c[0],c[1]*K]),TW=cols.reduce((a,c)=>a+c[1],0),x0=(W-TW)/2,RH=13,fs=8,blk='#000000',navy='#0f2744';
  const rows=wmRows('all');const pagesOut=[];let page,y;
  const st=S.weldMap.reviewStatus,stTxt='PREPARED: '+(S.weldMap.preparedBy||'-')+'   CHECKED: '+(S.weldMap.checkedBy||'-')+'   DATE: '+(S.weldMap.date||'-');
  const T=(s,x,yy,o)=>{o=o||{};const f=o.b?FB:F,sz=o.s||fs,t=fitText(f,s,sz,o.mw);let xx=x;const wd=f.widthOfTextAtSize(t,sz);if(o.a==='m')xx-=wd/2;else if(o.a==='e')xx-=wd;page.drawText(t,{x:xx,y:yy,size:sz,font:f,color:hexRgb(o.c||blk)})};
  function header(){
    page=doc.addPage([W,H]);pagesOut.push(page);y=H-M;
    page.drawRectangle({x:M-10,y:M-10,width:W-2*M+20,height:H-2*M+20,borderWidth:1.2,borderColor:hexRgb(navy)});
    T('WELD MAP TABLE - STRUCTURE',x0,y-16,{b:1,s:15,c:navy});
    T(stTxt,x0+TW,y-16,{b:1,s:8.5,a:'e',c:'#333333'});
    T(`${S.weldMap.no} Rev.${S.weldMap.rev}   |   Base drawing ${S.drawing.no} Rev.${S.drawing.rev} - ${S.drawing.title}`,x0,y-30,{s:8.5,c:'#333333'});
    T(`Prepared: ${S.weldMap.preparedBy||'-'}   Checked: ${S.weldMap.checkedBy||'-'}   Date: ${S.weldMap.date||'-'}`,x0,y-42,{s:8,c:'#333333'});
    y-=54;const h1=13,h2=13;let x=x0;
    cols.forEach((c,i)=>{const isN=i>=4&&i<=8;
      if(!isN){page.drawRectangle({x,y:y-h1-h2,width:c[1],height:h1+h2,color:hexRgb('#eeeeee'),borderColor:hexRgb(blk),borderWidth:0.6});const L=c[0].split('\n');L.forEach((s,j)=>T(s,x+c[1]/2,y-h1-h2/2-3+(L.length-1)*4.5-j*9,{b:1,a:'m'}))}
      else{page.drawRectangle({x,y:y-h1-h2,width:c[1],height:h2,color:hexRgb('#eeeeee'),borderColor:hexRgb(blk),borderWidth:0.6});T(c[0],x+c[1]/2,y-h1-h2+4,{b:1,a:'m'})}
      x+=c[1]});
    const nx=x0+cols.slice(0,4).reduce((a,c)=>a+c[1],0),nw=cols.slice(4,9).reduce((a,c)=>a+c[1],0);
    page.drawRectangle({x:nx,y:y-h1,width:nw,height:h1,color:hexRgb('#eeeeee'),borderColor:hexRgb(blk),borderWidth:0.6});T('NDT',nx+nw/2,y-h1+4,{b:1,a:'m'});
    y-=h1+h2;
  }
  header();
  rows.forEach(r=>{if(y-RH<M+70)header();let x=x0;
    r.cells.forEach((c,i)=>{page.drawRectangle({x,y:y-RH,width:cols[i][1],height:RH,borderColor:hexRgb(blk),borderWidth:0.5});
      const red=(i===3&&/TBC/.test(c))||(i===2&&c==='TBC');T(String(c),i===0||i===3?x+4:x+cols[i][1]/2,y-RH+4,{b:i===1,a:i===0||i===3?'s':'m',mw:cols[i][1]-6,c:red?'#b0122b':blk});x+=cols[i][1]});
    y-=RH});
  if(!rows.length){T('(no welds)',x0+4,y-RH+4);y-=RH}
  const tp=totPts(rows.map(r=>r.w));y-=14;
  if(y<M+80){header()}
  T(`TOTAL: ${wCount(rows.map(r=>r.w))} WELD No. / ${tp} ${posOn()?'POS':'WELD POINTS'}`,x0,y,{b:1,s:8.5});y-=12;
  const cnt=fn=>{const m=new Map();rows.forEach(r=>{const k=fn(r.w);m.set(k,(m.get(k)||0)+(+r.w.qty||0))});return [...m.entries()].map(e=>e[0]+': '+e[1]+(posOn()?' POS':' pts')).join('   ')};
  T('BY WELD TYPE - '+cnt(w=>weldTypeCode(w.jointType)),x0,y,{s:7.5,mw:TW});y-=10;
  T('BY SHEET - '+cnt(w=>'SHEET '+w.sheet),x0,y,{s:7.5,mw:TW});y-=12;
  const notes=['NDT extents are as entered by the user per the approved project ITP; blank = not entered. Nothing is pre-filled by the tool.','WPS "TBC" = WPS not yet assigned.',posOn()?'Remark = number of POS (weld positions) of the Weld No. on that sheet, shown as "(n POS)" under the box on the drawing. One Weld No. = same profile pair and same weld type.':'Remark = number of weld points identified by the Weld No. (shown as "(nPoint)" under the box on the drawing).'].concat(S.weldMap.notes?['NOTE: '+S.weldMap.notes]:[]);
  notes.forEach(n=>{const words=winAnsi(F,n).split(/\s+/);let line='';words.forEach(wd=>{const t=line?line+' '+wd:wd;if(F.widthOfTextAtSize(t,7.5)>TW){if(y<M+10)header();T(line,x0,y,{s:7.5,c:'#333333'});y-=9.5;line=wd}else line=t});if(line){if(y<M+10)header();T(line,x0,y,{s:7.5,c:'#333333'});y-=9.5}});
  pagesOut.forEach((p,i)=>{const t=`WELD MAP TABLE  ${i+1} OF ${pagesOut.length}`;p.drawText(t,{x:W-M-F.widthOfTextAtSize(t,7.5),y:M-4,size:7.5,font:F,color:hexRgb('#333333')})});
}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);window.__lastDownload={name,size:blob.size,blob}}

/* ---------------- XLSX (SpreadsheetML written by hand, zipped with JSZip) ---------------- */
function xe(s){return String(s==null?'':s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function colL(i){let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
const XS={def:0,hdr:1,txt:2,ctr:3,title:4,wrap:5,bold:6,red:7,ctrb:8,sub:9};
function sheetXml(sh){
  const rows=sh.rows.map((r,ri)=>`<row r="${ri+1}"${sh.heights&&sh.heights[ri]?` ht="${sh.heights[ri]}" customHeight="1"`:''}>`+r.map((c,ci)=>{if(c==null)return '';const o=typeof c==='object'?c:{v:c};const ref=colL(ci)+(ri+1),s=o.s!=null?` s="${o.s}"`:'';
    if(o.v===''||o.v==null)return `<c r="${ref}"${s}/>`;if(typeof o.v==='number'&&isFinite(o.v))return `<c r="${ref}"${s}><v>${o.v}</v></c>`;return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(o.v)}</t></is></c>`}).join('')+'</row>').join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'+
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"'+(sh.sel?' tabSelected="1"':'')+'>'+(sh.freeze?`<pane ySplit="${sh.freeze-1}" topLeftCell="A${sh.freeze}" activePane="bottomLeft" state="frozen"/>`:'')+'</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>'+
    (sh.cols?'<cols>'+sh.cols.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')+'</cols>':'')+
    '<sheetData>'+rows+'</sheetData>'+(sh.merges&&sh.merges.length?`<mergeCells count="${sh.merges.length}">`+sh.merges.map(m=>`<mergeCell ref="${m}"/>`).join('')+'</mergeCells>':'')+
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="8" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
}
const XSTYLES='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
 '<fonts count="5"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFB3261E"/><name val="Arial"/></font><font><i/><sz val="9"/><color rgb="FF555555"/><name val="Arial"/></font></fonts>'+
 '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7E6E6"/><bgColor indexed="64"/></patternFill></fill></fills>'+
 '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>'+
 '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">'+
 '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
 '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'+
 '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>'+
 '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
 '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'+
 '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>'+
 '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'+
 '<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
 '<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
 '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="0"/></xf>'+
 '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
async function makeXlsx(sheets){
  if(!window.JSZip)throw new Error('JSZip library not loaded');
  const z=new JSZip();
  z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')+'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
  z.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
  z.file('docProps/core.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(S.weldMap.no)} Weld Map</dc:title><dc:creator>JEN-AEC-TP Weld Map Generator ${APP_VERSION}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/,'Z')}</dcterms:created></cp:coreProperties>`);
  z.file('xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>`<sheet name="${xe(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets>'+(sheets[0].printTitles?`<definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${xe(sheets[0].name)}'!$${sheets[0].printTitles}</definedName></definedNames>`:'')+'</workbook>');
  z.file('xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')+`<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml',XSTYLES);
  sheets.forEach((s,i)=>z.file(`xl/worksheets/sheet${i+1}.xml`,sheetXml(s)));
  return await z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',compression:'DEFLATE'});
}
function registerRows(){
  const head=['No.','Weld No.','Sheet No.','Item','Weld Location','Drawing Ref.','Joint Type','Weld Type','Weld Process','Weld Size (mm)','Size Basis','Weld Length','Length Basis','Qty (points)','Qty Verified','Group','Material A','Material B','Thickness (mm)','Pipe OD (mm)','WPS No.','WPS Applicability','WPS Override','Override Reason','VT','MT','PT','RT','UT','QC Status','QC Issues','Origin','Remarks','Leader Points','Box X (pt)','Box Y (pt)','BOM Item','BOM QTY','Points / piece','Expected points','Point vs BOM','BOM Item 2','BOM QTY 2','Points / piece 2','Expected points 2','Point vs BOM 2','BOM Item 3','BOM QTY 3','Points / piece 3','Expected points 3','Point vs BOM 3'];
  const NX=Math.max(3,...S.welds.map(bomNSlots));for(let k=4;k<=NX;k++)head.push('BOM Item '+k,'BOM QTY '+k,'Points / piece '+k,'Expected points '+k,'Point vs BOM '+k);
  const rows=sortWelds(S.welds).map((w,i)=>{const wc=wpsCheck(w),st=weldStatus(w);return [i+1,w.id,shOf(w.sheet),w.items,w.location,w.drawingRef,w.jointType,weldTypeCode(w.jointType),w.process,w.size,w.sizeBasis,w.length,w.lengthBasis,+w.qty||1,w.qtyVerified?'YES':'NO',w.groupType,w.matA,w.matB,w.thk,w.pipeOD,wpsLabel(w)||'WPS TO BE CONFIRMED',wcLabel(wc.status),w.wpsOverride?'YES':'NO',w.wpsOverrideReason,w.vt,w.mt,w.pt,w.rt,w.ut,st,weldIssues(w).map(x=>x.msg).join(' | '),w.origin,w.remarks,(w.targets||[]).length,w.bubble?w.bubble.x:'',w.bubble?w.bubble.y:''].concat((()=>{const bc=bomCheck(w);return Array.from({length:NX},(_,k)=>k+1).flatMap(sl=>{const bc=bomCheck(w,sl);return [bc.item||'',bc.b?bc.b.qty:'',bc.per?(bc.tot?bc.per+' (total)':bc.per):'',bc.exp!=null?bc.exp:'',bc.status==='OK'?'OK':bc.status==='SKIP'?'NOT CHECKED':'CHECK: '+bc.msg]})})())});
  return {head,rows};
}
async function exportXlsx(sheetFilter){
  try{prog(.4,'Đang tạo Excel…');
  const scope=sheetFilter?'sheet':'all',rows=wmRows(scope,sheetFilter),st=S.weldMap.reviewStatus;
  const stTxt='PREPARED: '+(S.weldMap.preparedBy||'-')+'   CHECKED: '+(S.weldMap.checkedBy||'-')+'   DATE: '+(S.weldMap.date||'-');
  const H=XS.hdr,R=[];
  R.push([{v:'WELD MAP - STRUCTURE'+(sheetFilter?' (SHEET '+shOf(sheetFilter)+')':''),s:XS.title}]);
  R.push([{v:`Base drawing: ${S.drawing.no}   Rev. ${S.drawing.rev}   -   ${S.drawing.title}`}]);
  R.push([{v:'Item',s:H},{v:'Weld No.',s:H},{v:'Weld Type',s:H},{v:'WPS',s:H},{v:'NDT',s:H},{v:'',s:H},{v:'',s:H},{v:'',s:H},{v:'',s:H},{v:'Sheet No',s:H},{v:'Remark',s:H}]);
  R.push([{v:'',s:H},{v:'',s:H},{v:'',s:H},{v:'',s:H},{v:'VT',s:H},{v:'MT',s:H},{v:'PT',s:H},{v:'RT',s:H},{v:'UT',s:H},{v:'',s:H},{v:'',s:H}]);
  rows.forEach(r=>R.push(r.cells.map((c,i)=>({v:c,s:(i===3&&/TBC/.test(c))||(i===2&&c==='TBC')?XS.red:i===1?XS.ctrb:i===0||i===3?XS.txt:XS.ctr}))));
  const tp=totPts(rows.map(r=>r.w));
  R.push([]);R.push([{v:`TOTAL: ${wCount(rows.map(r=>r.w))} WELD No. / ${tp} ${posOn()?'POS':'WELD POINTS'}`,s:XS.bold}]);
  ['NDT extents as entered per the approved project ITP; blank = not entered (not pre-filled by the tool).','WPS "TBC" = WPS not yet assigned or its applicability to the base material not yet confirmed.',posOn()?'Remark = number of POS (weld positions) of the Weld No. on that sheet. One Weld No. = same profile pair and same weld type. Each POS is listed in sheet POS.':'Remark = number of weld points identified by the Weld No.'].concat(S.weldMap.notes?['NOTE: '+S.weldMap.notes]:[]).forEach(n=>R.push([{v:n,s:XS.sub}]));
  R.push([{v:`Generated: ${new Date().toISOString().slice(0,10)} (JEN-AEC-TP Weld Map Generator ${APP_VERSION})`,s:XS.sub}]);
  const merges=['A1:K1','A2:K2','A3:A4','B3:B4','C3:C4','D3:D4','E3:I3','J3:J4','K3:K4'];
  const reg=registerRows();
  const regSheet={name:'REGISTER',cols:[5,9,9,14,40,22,14,9,12,9,24,10,20,8,8,12,14,14,12,10,26,18,9,20,7,7,7,7,7,22,60,9,50,10,60,7,9,9],freeze:2,
    rows:[reg.head.map(h=>({v:h,s:H}))].concat(reg.rows.map(r=>r.map((c,i)=>({v:c,s:[4,30,32,34].includes(i)?XS.wrap:XS.txt}))))};
  const cnt=fn=>{const m=new Map();S.welds.forEach(w=>{const k=fn(w),o=m.get(k)||{n:0,p:0,s:new Set()};o.s.add(nhKey(w));o.n=o.s.size;o.p+=(+w.qty||0);m.set(k,o)});return [...m.entries()].sort((a,b)=>String(a[0]).localeCompare(String(b[0]),undefined,{numeric:true}))};
  const SR=[[{v:'WELD MAP SUMMARY',s:XS.title}],[{v:`Base drawing: ${S.drawing.no}   Rev. ${S.drawing.rev}`}],[]];
  [['By sheet',cnt(w=>'Sheet '+shOf(w.sheet))],...(posOn()?[['By weld No. (same profile pair, same weld type)',cnt(w=>w.id)]]:[]),['By weld type',cnt(w=>weldTypeCode(w.jointType))],['By WPS',cnt(w=>wpsLabel(w)||'WPS TO BE CONFIRMED')],['By QC status',cnt(w=>{const s=weldStatus(w);return s==='ENG'?'ENGINEERING CONFIRMATION REQUIRED':s})]].forEach(([t,m])=>{
    SR.push([{v:t,s:H},{v:'Weld No.',s:H},{v:posOn()?'POS':'Points',s:H}]);m.forEach(e=>SR.push([{v:e[0],s:XS.txt},{v:e[1].n,s:XS.ctr},{v:e[1].p,s:XS.ctr}]));SR.push([])});
  SR.push([{v:'TOTAL',s:XS.ctrb},{v:wCount(S.welds),s:XS.ctrb},{v:totPts(S.welds),s:XS.ctrb}]);
  const blob=await makeXlsx([{name:'WELD MAP',sel:true,cols:[16,9,10,30,7,7,7,7,7,11,12],freeze:5,merges,rows:R,heights:{0:22},printTitles:'3:$4'},regSheet,{name:'SUMMARY',cols:[40,12,12],rows:SR},...(posOn()?[posXlsxSheet(H,XS)]:[]),profXlsxSheet(H,XS),wtXlsxSheet(H,XS)]);
  const name=`${fileBase()}_WELD_MAP${sheetFilter?'_SH'+sheetFilter:''}.xlsx`;download(blob,name);prog(0,'Đã xuất Excel');toast('Đã xuất Excel: '+name,'ok',5000);return blob;
  }catch(e){console.error(e);prog(0,'Lỗi');toast('Xuất Excel lỗi: '+(e.message||e),'err',8000)}
}
/* ---------------- CSV ---------------- */
function exportCsv(){
  const q=v=>{v=v==null?'':String(v);const inj=/^[=+\-@]/.test(v);return /[",\r\n;]/.test(v)||inj?'"'+(inj?"'":'')+v.replace(/"/g,'""')+'"':v};
  const reg=registerRows();
  const meta=[['Base drawing',S.drawing.no+' Rev '+S.drawing.rev+' - '+S.drawing.title],['Exported',new Date().toISOString()],['Notes',S.weldMap.notes||'']];
  const csv='﻿'+[reg.head.map(q).join(','),...reg.rows.map(r=>r.map(q).join(',')),'',...meta.map(m=>m.map(q).join(','))].join('\r\n');
  const name=`${fileBase()}_REGISTER.csv`;download(new Blob([csv],{type:'text/csv;charset=utf-8'}),name);toast('Đã xuất CSV: '+name,'ok');
}
/* ---------------- project save / load ---------------- */
async function saveProjectOld(){
  let inc=true;
  if(pdfBytes){const v=await ask('Lưu dự án',`<label class="chk" style="color:var(--ink)"><input type="checkbox" id="incPdf" checked> Lưu kèm file PDF bản vẽ (${(pdfBytes.length/1048576).toFixed(1)} MB) để mở lại là có đủ các tờ.</label>`,[{label:'Lưu',cls:'pri',value:b=>({inc:b.querySelector('#incPdf').checked})},{label:'Huỷ',value:null}]);if(!v)return;inc=v.inc}
  const o=clone(S);o.savedAt=new Date().toISOString();o.appVersion=APP_VERSION;o.view={sheet:curSheet};if(pdfBytes&&inc)o.pdfBase64=bytesToB64(pdfBytes);
  const name=`${fileBase()}_PROJECT.json`;download(new Blob([JSON.stringify(o)],{type:'application/json'}),name);toast('Đã lưu dự án: '+name,'ok');
}
function normalizeProject(o){
  const base=newProject();
  const P={...base,...o,drawing:{...base.drawing,...o.drawing},weldMap:{...base.weldMap,...o.weldMap},settings:{...base.settings,...o.settings},wpsDb:o.wpsDb||base.wpsDb,materials:o.materials||base.materials,bom:Array.isArray(o.bom)?o.bom:base.bom,titleBlocks:o.titleBlocks||{},tables:o.tables||clone(DEFAULT_TBL)};
  P.welds=(o.welds||[]).map(w=>({...blankWeldShape(),...w,uid:w.uid||uid()}));P.cad=o.cad||{};P.extraSheets=Array.isArray(o.extraSheets)?o.extraSheets:[];P.profiles=Array.isArray(o.profiles)?o.profiles:profDefault();P.pipes=Array.isArray(o.pipes)?o.pipes:pipeDefault();P.weldTyp={...wtDefault(),...(o.weldTyp||{})};P.sizeRule={...szDefault(),...(o.sizeRule||{})};P.cadCfg=o.cadCfg||{scale:1};if(typeof cadUndoSt!=='undefined'){cadUndoSt=[];cadRedoSt=[]}delete P.pdfBase64;delete P.view;return P;
}
async function loadProjectText(txt,silent){
  let o;try{o=JSON.parse(txt)}catch(e){return ask('Không mở được','File không phải JSON hợp lệ.')}
  if(o.format!=='JEN-AEC-TP-WELDMAP'||!Array.isArray(o.welds))return ask('Không mở được','File JSON này không phải dự án JEN-AEC-TP Weld Map.');
  pushUndo();S=normalizeProject(o);selUid=null;
  if(o.pdfBase64)await loadPdfBytes(b64ToBytes(o.pdfBase64),S.drawing.fileName||'project drawing');
  if(o.view&&o.view.sheet&&pdfDoc)await gotoSheet(o.view.sheet,true);
  refreshAll();if(!silent)toast(`Đã mở dự án: ${S.welds.length} mối hàn${o.pdfBase64?' + bản vẽ':''}`,'ok',5000);
  if(!o.pdfBase64&&!pdfDoc)toast('Dự án không kèm bản vẽ – mở PDF ở bước A để xem ký hiệu.','warn',7000);
}
function loadProposed(){
  S.welds=PROPOSED.map(p=>({...blankWeldShape(),...clone(p),uid:uid()}));S.weldMap.reviewStatus='PROPOSED';
  for(const k in DEFAULT_TB)S.titleBlocks[k]={...DEFAULT_TB[k],show:true};S.tables=clone(DEFAULT_TBL);
}
async function clearAll(){
  if(!S.welds.length)return ask('Xóa tất cả','Chưa có mối hàn nào để xóa.');
  const v=await ask('Xóa tất cả',`Xóa <b>toàn bộ ${S.welds.length} mối hàn</b> (${totPts(S.welds)} điểm)?
   <p style="margin:10px 0 4px"><label class="chk" style="color:var(--ink)"><input type="checkbox" id="clrSet"> Đưa cả cài đặt ký hiệu, bảng vật liệu, thông tin Weld Map về mặc định</label></p>
   <p class="muted small" style="margin:0">Có thể hoàn tác (Ctrl+Z). File PDF bản vẽ không bị ảnh hưởng.</p>`,[{label:'Xóa tất cả',cls:'dngf',value:b=>({all:b.querySelector('#clrSet').checked})},{label:'Huỷ',value:null}]);
  if(!v)return;if(v.all)pushUndoAll('cfg');else pushUndo();
  if(v.all){const keep=S.drawing,kc=S.cad;S=newProject();S.drawing=keep;S.cad=kc}else S.welds=[];
  selUid=null;refreshAll();toast('Đã xóa tất cả mối hàn','ok');
}

/* ---------------- refresh ---------------- */
function refreshAll(){S.weldMap.reviewStatus=rvStatus();autoRenumber();
  $('reviewStatus').value=S.weldMap.reviewStatus;const b=$('rsBadge');b.textContent=S.weldMap.reviewStatus;b.className='rs '+({PROPOSED:'proposed','UNDER REVIEW':'review',REVIEWED:'reviewed'})[S.weldMap.reviewStatus];
  $('hUndo').disabled=!undoStack.length;$('hRedo').disabled=!redoStack.length;
  renderNav();renderSheetSel();drawOverlay();renderSec(curSec);markDirty();
}

/* ---------------- init ---------------- */
function init(){
  initViewerEvents();
  document.querySelectorAll('#nav a').forEach(a=>a.onclick=()=>showSec(a.dataset.s));
  $('aNext').onclick=()=>showSec('sB');$('bNext').onclick=()=>showSec('sC');$('cNextSec').onclick=()=>showSec('sD');$('dNext').onclick=()=>showSec('sE');$('eNext').onclick=()=>showSec('sF');
  $('aPdf').onclick=()=>$('inPdf').click();
  $('inPdf').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;await afcOpenNew(new Uint8Array(await f.arrayBuffer()),f.name)};
  
  const tw=$('aTw');['dragenter','dragover'].forEach(ev=>document.addEventListener(ev,e=>{e.preventDefault();if(curSec==='sA')tw.classList.add('drag')}));
  ['dragleave','drop'].forEach(ev=>document.addEventListener(ev,e=>{e.preventDefault();tw.classList.remove('drag')}));
  document.addEventListener('drop',async e=>{const f=[...(e.dataTransfer&&e.dataTransfer.files||[])].find(x=>/\.pdf$/i.test(x.name));if(f){await afcOpenNew(new Uint8Array(await f.arrayBuffer()),f.name)}else if(e.dataTransfer&&e.dataTransfer.files.length)toast('Chỉ nhận file PDF','warn')});
  $('aTbl').addEventListener('change',e=>{const t=e.target;if(t.dataset.tshow){pushUndo();const s=+t.dataset.tshow;S.tables[s]=S.tables[s]||{...(DEFAULT_TBL[s]||{x:60,y:300}),scope:'sheet'};S.tables[s].show=t.checked;refreshAll()}
    else if(t.dataset.tscope){pushUndo();const s=+t.dataset.tscope;S.tables[s]=S.tables[s]||{...(DEFAULT_TBL[s]||{x:60,y:300}),show:false};S.tables[s].scope=t.value;refreshAll()}});
  $('aTbl').addEventListener('click',e=>{{const bd=e.target.closest('[data-shdel],[data-shres]');if(bd){e.stopPropagation();if(bd.dataset.shdel)aSheetDel(+bd.dataset.shdel);else aSheetRestore(+bd.dataset.shres);return}}if(e.target.closest('input,select,button'))return;const tr=e.target.closest('tr[data-s]');if(tr){gotoSheet(+tr.dataset.s).then(()=>showSec('sC'))}});
  $('aDet').addEventListener('change',e=>{const t=e.target;if(t.dataset.d){pushUndo();S.drawing[t.dataset.d]=t.value;refreshAll()}else if(t.dataset.m){pushUndo();S.weldMap[t.dataset.m]=t.value;refreshAll()}});
  $('bWps').onclick=e=>{const tr=e.target.closest('tr[data-wps]');if(tr){wpsSel=tr.dataset.wps;renderB()}};$('bWps').ondblclick=e=>{const tr=e.target.closest('tr[data-wps]');if(tr)wpsDialog('edit',tr.dataset.wps)};$('bWpsAdd').onclick=()=>wpsDialog('add');$('bWpsPdf').onclick=()=>wpsPdfPick();
  $('bMatSave').onclick=saveMaterials;$('bBom').addEventListener('change',e=>{const el=e.target,i=el.dataset.bi;if(i==null)return;pushUndo();const b=S.bom[+i],f=el.dataset.f;b[f]=f==='nonWelded'?el.checked:f==='qty'?Math.max(0,parseInt(el.value,10)||0):el.value.trim();refreshAll()});
  $('bBom').addEventListener('click',e=>{const d=e.target.dataset&&e.target.dataset.bdel;if(d==null)return;pushUndo();S.bom.splice(+d,1);refreshAll()});
  $('bBomAfc').onclick=()=>bomAfcImport();$('bBomAdd').onclick=()=>{pushUndo();S.bom=S.bom||[];S.bom.push({item:'',desc:'',qty:1,size:'',nonWelded:false});refreshAll()};
  
  $('bMatAdd').onclick=()=>{S.materials=readMaterials();S.materials.push({name:'Vật liệu mới',group:'',confirmed:false,ref:'',note:'Người dùng thêm'});renderB()};
  $('cPrev').onclick=()=>gotoSheet(curSheet-1);$('cNext').onclick=()=>gotoSheet(curSheet+1);$('cSheet').onchange=e=>gotoSheet(+e.target.value);
  $('zIn').onclick=()=>setZoom(zoom*1.25);$('zOut').onclick=()=>setZoom(zoom/1.25);$('zFit').onclick=fitPage;$('zFitW').onclick=fitWidth;
  $('mSelect').onclick=()=>{if(cadMode)cadToggle(false);else setMode('select')};$('mAdd').onclick=async()=>{if(cadMode)await cadToggle(false);if(!pdfDoc)return toast('Mở bản vẽ ở bước A trước','warn');setMode('add')};
  $('mLeader').onclick=async()=>{if(cadMode)await cadToggle(false);if(!getW(selUid))return toast('Chọn một mối hàn trước','warn');setMode('leader')};
  $('mAuto').onclick=async()=>{if(cadMode)await cadToggle(false);setMode('select');autoWeldDialog()};
  $('mPlace').onclick=async()=>{if(cadMode)await cadToggle(false);if(!getW(selUid))return toast('Chọn một mối hàn trước','warn');setMode('place')};
  $('showTB').onchange=e=>{if(!pdfDoc)return;pushUndo();const t=blkRef('tb');t.show=e.target.checked;refreshAll()};
  $('showTbl').onchange=e=>{if(!pdfDoc)return;pushUndo();const t=blkRef('tbl');t.show=e.target.checked;refreshAll();if(t.show)toast('Kéo bảng Weld Map tới chỗ trống của bản vẽ.','ok')};
  document.querySelectorAll('.wtabs button').forEach(b=>b.onclick=()=>{cTab=b.dataset.t;renderC()});
  $('dFilter').onchange=e=>{DF.stat=e.target.value;renderD()};$('dSearch').oninput=e=>{DF.text=e.target.value;renderD()};
  $('dTbl').onclick=e=>{const tr=e.target.closest('tr[data-uid]');if(tr)selectWeld(tr.dataset.uid,true)};
  $('eSheet').onchange=e=>{eSheet=e.target.value;renderE()};$('eXlsx').onclick=()=>exportXlsx(eSheet?+eSheet:null);
  $('eHost').onclick=e=>{const tr=e.target.closest('tr[data-uid]');if(tr)selectWeld(tr.dataset.uid,true)};
  $('fPages').onchange=e=>{const c=e.target;if(c.dataset.pg)fPages[+c.dataset.pg-1]=c.checked};
  $('fCur').onclick=()=>{fPages=fPages.map((_,i)=>i+1===curSheet);renderF()};$('fAll').onclick=()=>{fPages=fPages.map(()=>true);renderF()};
  $('fPdf').onclick=exportPdf;
  $('fDxf').onclick=()=>exportDxf([...document.querySelectorAll('#fPages [data-pg]')].filter(c=>c.checked).map(c=>+c.dataset.pg));$('fCadAll').onclick=async()=>{await cadConvertAll();renderF()};
  $('cadBtn').onclick=()=>cadToggle();$('cadExit').onclick=async()=>{if(cadFullOn())await cadFull(false);cadToggle(false)};$('cadFullBtn').onclick=()=>cadFull();$('cadAcadBtn').onclick=cadSendAcad;$('cadImpBtn').onclick=importDxfPick;$('cadSyncBtn').onclick=acadSyncToggle;$('fDxfIn').onclick=importDxfPick;$('inDxf').onchange=e=>{const f=e.target.files[0];if(f)importDxfFile(f)};$('viewer').addEventListener('dblclick',e=>{if(!vp1||(cadMode&&cadTool!=='select'))return;if(cadGreyAt(e)){e.preventDefault();cadFull()}});$('cadDxfBtn').onclick=()=>exportDxf(cadModel&&cadMode?liveSheets():[curSheet]);$('cadDelBtn').onclick=cadDelete;$('cadUndoBtn').onclick=cadUndo;$('cadRedoBtn').onclick=cadRedo;
  document.querySelectorAll('#cadBar [data-ct]').forEach(b=>b.onclick=()=>cadSetTool(b.dataset.ct));$('cadSnap').onchange=e=>cadOpts.snap=e.target.checked;$('cadOrtho').onchange=e=>cadOpts.ortho=e.target.checked;$('fXlsx').onclick=()=>exportXlsx(null);$('fCsv').onclick=exportCsv;$('fJson').onclick=saveProject;
  $('hSave').onclick=saveProject;$('hOpen').onclick=openProject;$('hSaveAs').onclick=()=>saveProject({saveAs:true});projBadge();
  $('inProj').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;projHandle=null;projBadge();prog(.3,'Đang mở dự án…');try{await loadProjectText(await f.text(),false,f.name)}finally{prog(0)}};
  $('hHelp').onclick=()=>$('mHelp').hidden=false;$('helpX').onclick=()=>$('mHelp').hidden=true;$('hClear').onclick=clearAll;$('hClearIn').onclick=clearInputs;$('aClearIn').onclick=clearInputs;$('aRestore').onclick=restoreInputs;
  $('hUndo').onclick=undo;$('hRedo').onclick=redo;
  $('reviewStatus').onchange=async e=>{const v=e.target.value;if(v==='REVIEWED'&&!(await confirmBox('Đánh dấu đã duyệt','Chỉ chọn khi Welding Engineer đã xem xét và duyệt weld register. Nhập tên và ngày duyệt ở bước A.','Đã duyệt'))){e.target.value=S.weldMap.reviewStatus;return}pushUndo();S.weldMap.reviewStatus=v;refreshAll()};
  document.addEventListener('keydown',e=>{
    const tag=(e.target.tagName||'').toLowerCase(),typing=['input','textarea','select'].includes(tag),k=e.key.toLowerCase(),c=e.ctrlKey||e.metaKey;
    if(cadMode&&curSec==='sC'&&!typing&&$('mAsk').hidden&&$('mHelp').hidden&&cadKey(e))return;
    if(e.key==='Escape'){if(!$('mHelp').hidden){$('mHelp').hidden=true;return}if(!$('mAsk').hidden){$('askX').click();return}setMode('select');return}
    if(!$('mAsk').hidden||!$('mHelp').hidden)return;
    if(c&&k==='s'){e.preventDefault();saveProject();return}
    if(typing)return;
    if(c&&k==='z'){e.preventDefault();undo();return}if(c&&k==='y'){e.preventDefault();redo();return}
    if(curSec!=='sC')return;
    if(c&&k==='d'){e.preventDefault();const w=getW(selUid);if(w)duplicateWeld(w);return}if(c)return;
    if(e.key==='Delete'){const w=getW(selUid);if(w)deleteWeld(w)}
    else if(k==='a')$('mAdd').click();else if(k==='v')setMode('select');else if(k==='l')$('mLeader').click();
    else if(e.key==='PageDown'){e.preventDefault();gotoSheet(curSheet+1)}else if(e.key==='PageUp'){e.preventDefault();gotoSheet(curSheet-1)}
    else if(e.key==='+'||e.key==='=')setZoom(zoom*1.25);else if(e.key==='-')setZoom(zoom/1.25);else if(e.key==='0')fitPage();else if(k==='w')fitWidth();
  });
  window.addEventListener('resize',()=>{if(curSec==='sC'&&vp1)layoutPage()});
  window.addEventListener('beforeunload',()=>autosave());
  if(!window.pdfjsLib)log('pdf.js không tải được – không hiển thị được bản vẽ','ERROR');if(!window.PDFLib)log('pdf-lib không tải được – không xuất được PDF','ERROR');if(!window.JSZip)log('JSZip không tải được – không xuất được Excel','ERROR');
  setMode('select');
  let restored=null;try{const a=localStorage.getItem(AS_KEY);if(a){const o=JSON.parse(a);if(o&&Array.isArray(o.welds))restored=o}}catch(e){}
  refreshAll();
  log(`Weld Map Generator ${APP_VERSION} sẵn sàng. Mở bản vẽ AFC (PDF) ở bước A.`,'OK');
  const start=async()=>{};
  if(restored){ask('Khôi phục công việc',`Trình duyệt còn bản tự lưu lúc <b>${esc(restored.savedAt?new Date(restored.savedAt).toLocaleString():'?')}</b> (${restored.welds.length} mối hàn)${restored.cadOmitted?'. <b style="color:#d33">Bản này KHÔNG có CAD</b> (quá lớn cho bộ nhớ trình duyệt)':''}. Khôi phục bản này?`,[{label:'Khôi phục',cls:'pri',value:true},{label:'Bắt đầu dự án mới',value:false}]).then(v=>{if(v){S=normalizeProject(restored);refreshAll();toast('Đã khôi phục bản tự lưu','ok');asRestoreWarn(restored)}})}
  start();
}
window.__app={frameAdd,frameAddDialog,extraList,isExtra,extraBuild,nPages,wpsDialog,wpsDelete,wpsGroupOptions,bomCheck,bomSummary,tableSize,tblG,tableOutside,get S(){return S},loadPdfBytes,gotoSheet,setZoom,fitPage,fitWidth,exportCsv,exportXlsx,buildPdf,validate,weldStatus,wpsCheck,annoPrims,tablePrims,toView,showSec,get zoom(){return zoom},get curSheet(){return curSheet},get selUid(){return selUid},refreshAll,loadProjectText,nextId,wmRows,makeXlsx};
Object.assign(window.__app,{compactIds,pipeLenFill});
Object.assign(window.__app,{bomGeom,bomDims,bomDimFill,thkFillBulk});
Object.assign(window.__app,{awDims,awLenCands,lenSuggestBulk,awBalloons,awItemCands,awSuggestItems,itemAppend,itemPickToggle,itemSuggestBulk,awEnts});Object.defineProperty(window.__app,'itemPick',{get:()=>itemPick});Object.defineProperty(window.__app,'selUid',{get:()=>selUid,set:v=>{selUid=v;cTab='sel'},configurable:true});
Object.assign(window.__app,{autoWeldDetect,autoWeldScan,autoWeldDialog,autoWeldApply});
Object.assign(window.__app,{clearInputs,clearInputsApply,restoreInputs});Object.defineProperty(window.__app,'inBackup',{get:()=>inBackup});
Object.assign(window.__app,{acadSyncToggle,acadSyncTick,acadSyncStop});Object.defineProperty(window.__app,'acadSync',{get:()=>acadSync});Object.defineProperty(window.__app,'acadHandle',{get:()=>acadHandle,set:v=>{acadHandle=v}});
Object.assign(window.__app,{importDxfFile,dxfParse,dxfFlatten,dxfRestoreBackup});
Object.assign(window.__app,{cadScaleEnts,cadFull,cadFullOn,cadSendAcad,dxfName,exportDxf});
Object.assign(window.__app,{liveSheets,shOf,cadDelFrames,cadRestoreFrame,cadModelFlush,cadSheetAtX});Object.defineProperty(window.__app,'cadModel',{get:()=>cadModel});
Object.assign(window.__app,{mergeDialog,moveArrowDialog,mergeGroups,mergeSuggest,joinItems,weldBoxAt,cadXItems});Object.defineProperty(window.__app,'cadSelX',{get:()=>cadSelX,set:v=>{cadSelX=v}});
Object.assign(window.__app,{cadConvert,cadToggle,exportDxf,buildDxf,cadSheet,cadSetTool,cadUndo,cadRedo,cadDelete,cadMoveSel,cadPick,cadConvertAll,cadRender});Object.defineProperty(window.__app,'cadSel',{get:()=>cadSel,set:v=>{cadSel=v}});Object.defineProperty(window.__app,'cadMode',{get:()=>cadMode});
/* ================= v2.36: an toàn dữ liệu =================
   (2) Tự lưu: không còn âm thầm bỏ CAD. Thử lưu đủ trước; nếu bộ nhớ trình duyệt không đủ mới lưu bản
       không CAD, có cảnh báo đỏ thường trực + nhắc Lưu dự án; nếu vẫn lỗi thì ghi dấu lỗi (không để bản cũ
       giả làm bản mới). Lưu dự án xong thì đọc lại file để kiểm tra.
   (5) Không tự gán REVIEWED. Trạng thái duyệt chỉ có khi người kiểm bấm xác nhận (tên + ngày), và tự mất
       nếu dữ liệu đổi sau đó. Mỗi trường Item / WPS / vật liệu / chiều dày / size / chiều dài có nguồn:
       Máy nhận – Người nhập – Đã xác nhận.
   (3) Mở JSON: kiểm tra trước, có báo cáo; file gốc không bị ghi đè khi file có lỗi/cảnh báo hoặc
       được tạo bởi phiên bản khác. */
const V235=true;
function h32(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)}return (h>>>0).toString(36)+'.'+s.length}
function nowLocal(){const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`}

/* ---------- (5a) trạng thái duyệt ---------- */
const RV_KEYS=['id','sheet','items','jointType','qty','wps','wps2','wps3','wps4','wps5','size','length','matA','matB','thk','pipeOD','process','location','drawingRef','vt','mt','pt','rt','ut','remarks'];
function rvSig(){
  const ws=S.welds.slice().sort((a,b)=>String(a.uid).localeCompare(String(b.uid))).map(w=>RV_KEYS.map(k=>w[k]==null?'':String(w[k])).join('\u0001'));
  const m=S.weldMap||{},d=S.drawing||{};
  return h32([d.no,d.rev,m.no,m.rev,m.preparedBy,m.checkedBy,m.date].join('\u0001')+'\u0002'+ws.join('\u0002'));
}
function rvState(){const r=S.weldMap&&S.weldMap.review;if(!r||!r.by)return 'NONE';return r.sig===rvSig()?'OK':'STALE'}
function rvStatus(){const s=rvState();return s==='OK'?'REVIEWED':s==='STALE'?'UNDER REVIEW':'PREPARED'}
async function rvConfirm(){
  const m=S.weldMap;
  if(!String(m.checkedBy||'').trim()||!String(m.date||'').trim())return ask('Xác nhận đã kiểm tra','Nhập <b>Người kiểm</b> và <b>Ngày</b> ở mục Weld Map trước. Chỉ người kiểm tra hợp lệ mới được xác nhận.');
  const v=validate();const bad=v.res.filter(r=>r.lvl!=='COMPLETE');
  const pv=provSummary();const auto=pv.reduce((a,r)=>a+r.auto,0);
  const ok=await confirmBox('Xác nhận đã kiểm tra Weld Map',`<p>Người kiểm: <b>${esc(m.checkedBy)}</b> · Ngày: <b>${esc(m.date)}</b></p>
   <p>${S.welds.length} mối hàn, ${totPts(S.welds)} point.</p>
   ${bad.length?`<div class="box wrb">Kiểm tra bước D còn <b>${bad.length}</b> mục chưa đạt: ${bad.map(r=>esc(r.t)).join('; ')}</div>`:''}
   ${auto?`<div class="box wrb">Còn <b>${auto}</b> giá trị do máy nhận, chưa xác nhận (xem bảng Nguồn dữ liệu ở bước D).</div>`:''}
   <p class="small">Chỉ bấm khi bạn là người kiểm và đã xem toàn bộ dữ liệu. Nếu sau đó dữ liệu bị sửa, trạng thái tự trở về <b>CHƯA DUYỆT</b>.</p>`,'Tôi đã kiểm tra');
  if(!ok)return;pushUndo();m.review={by:String(m.checkedBy).trim(),date:String(m.date).trim(),at:new Date().toISOString(),sig:rvSig()};refreshAll();
  log(`Weld Map được xác nhận kiểm tra bởi ${m.review.by} (${m.review.date})`,'OK');
}
function rvClear(){pushUndo();delete S.weldMap.review;refreshAll();log('Đã bỏ xác nhận kiểm tra Weld Map')}
function rvBoxHtml(){
  const st=rvState(),r=S.weldMap.review||{};
  if(st==='OK')return `<div class="box okb" id="rvBox"><b>✔ ĐÃ KIỂM TRA</b> – ${esc(r.by)} · ${esc(r.date)} <span class="small muted">(xác nhận lúc ${esc(new Date(r.at).toLocaleString())})</span> <button class="sm" id="rvClr">Bỏ xác nhận</button></div>`;
  if(st==='STALE')return `<div class="box erb" id="rvBox"><b>⚠ ĐÃ SỬA SAU KHI KIỂM TRA</b> – ${esc(r.by)} xác nhận lúc ${esc(new Date(r.at).toLocaleString())}, sau đó dữ liệu đã thay đổi. Trạng thái về <b>CHƯA DUYỆT</b>. <button class="sm pri" id="rvOk">Xác nhận lại</button> <button class="sm" id="rvClr">Bỏ</button></div>`;
  return `<div class="box wrb" id="rvBox"><b>CHƯA DUYỆT</b> – Weld Map chưa được người kiểm xác nhận. Chương trình không tự chuyển sang REVIEWED. <button class="sm pri" id="rvOk">✔ Xác nhận đã kiểm tra…</button></div>`;
}
function rvBind(root){const a=root.querySelector('#rvOk'),b=root.querySelector('#rvClr');if(a)a.onclick=rvConfirm;if(b)b.onclick=rvClear}
renderA=(o=>function(){const r=o.apply(this,arguments);const h=$('aDet');if(h){h.insertAdjacentHTML('beforeend',rvBoxHtml());rvBind(h)}return r})(renderA);
renderF=(o=>function(){const r=o.apply(this,arguments);const h=$('fState');if(h){h.insertAdjacentHTML('beforeend',rvBoxHtml());rvBind(h)}return r})(renderF);

/* ---------- (5b) nguồn dữ liệu từng trường ---------- */
const PROV_F=[['items','Item','itemsAuto',['items']],['wps','WPS','wpsAuto',['wps','wps2','wps3','wps4','wps5']],['mat','Vật liệu','matAuto',['matA','matB']],['thk','Chiều dày / OD','thkAuto',['thk','pipeOD']],['size','Kích thước hàn','sizeAuto',['size']],['length','Chiều dài','lengthAuto',['length']]];
const PROV_LBL={auto:'🤖 Máy nhận',user:'✍ Người nhập',ok:'✔ Đã xác nhận',empty:'– Trống'};
const PROV_CLS={auto:'s-ENG',user:'s-WARNING',ok:'s-COMPLETE',empty:''};
function provVal(w,f){const d=PROV_F.find(x=>x[0]===f);return d[3].map(k=>w[k]==null?'':String(w[k]).trim()).join(' | ')}
function provOf(w,f){
  const d=PROV_F.find(x=>x[0]===f),v=provVal(w,f);
  if(!d[3].some(k=>w[k]!=null&&String(w[k]).trim()!==''))return 'empty';
  if(d[2]&&w[d[2]])return 'auto';
  if(f==='size'&&S.settings&&w.size===S.settings.defaultSize&&/Drawing note/i.test(w.sizeBasis||''))return 'auto';
  const c=w.conf&&w.conf[f];if(c&&c.v===v)return 'ok';
  return 'user';
}
function provWho(){return String(S.weldMap.checkedBy||S.weldMap.preparedBy||'').trim()}
async function provAskWho(){let who=provWho();if(who)return who;
  const v=await ask('Ai xác nhận?',`<p>Nhập tên người xác nhận (hoặc điền <b>Người kiểm</b> ở bước A để không phải hỏi lại).</p><input id="pvWho" style="width:100%">`,[{label:'OK',cls:'pri',value:b=>b.querySelector('#pvWho').value.trim()},{label:'Huỷ',value:null}]);
  return v||null}
function provSet(w,f,who){const d=PROV_F.find(x=>x[0]===f);if(d[2])w[d[2]]=false;w.conf={...(w.conf||{}),[f]:{v:provVal(w,f),by:who,at:new Date().toISOString()}}}
async function provConfirm(uid,fs){const w=getW(uid);if(!w)return;const who=await provAskWho();if(!who)return;pushUndo();
  fs.forEach(f=>{const p=provOf(w,f);if(p!=='empty'&&p!=='ok')provSet(w,f,who)});refreshAll();log(`${w.id}: ${who} xác nhận ${fs.map(f=>PROV_F.find(x=>x[0]===f)[1]).join(', ')}`,'OK')}
function provStripHtml(w){
  const rows=PROV_F.map(([f,l])=>{const p=provOf(w,f),c=w.conf&&w.conf[f];
    return `<tr><td>${l}</td><td><span class="chip ${PROV_CLS[p]}" title="${p==='ok'?esc((c.by||'')+' · '+new Date(c.at).toLocaleString()):''}">${PROV_LBL[p]}</span></td><td>${p==='auto'||p==='user'?`<button class="sm" data-pvok="${f}">✔</button>`:''}</td></tr>`}).join('');
  const n=PROV_F.filter(([f])=>{const p=provOf(w,f);return p==='auto'||p==='user'}).length;
  return `<div id="pvStrip" class="pad"><details${n?' open':''}><summary class="small"><b>Nguồn dữ liệu</b> – ${n?n+' trường chưa xác nhận':'đã xác nhận / trống'}</summary>
   <table class="mini" style="margin-top:4px">${rows}</table>${n>1?'<button class="sm" id="pvAll" style="margin-top:4px">✔ Xác nhận tất cả trường của mối hàn này</button>':''}
   <div class="small muted">Sửa một giá trị đã xác nhận thì nó trở về "Người nhập".</div></details></div>`;
}
renderC=(o=>function(){const r=o.apply(this,arguments);try{
  if(cTab==='cad'||cTab==='list'||cTab==='set')return r;const w=getW(selUid);if(!w)return r;
  const host=$('cDet'),hd=[...host.querySelectorAll('.subh')].find(x=>/Thông tin cho bảng/.test(x.textContent));if(!hd||host.querySelector('#pvStrip'))return r;
  hd.insertAdjacentHTML('beforebegin',provStripHtml(w));
  host.querySelectorAll('[data-pvok]').forEach(b=>b.onclick=()=>provConfirm(w.uid,[b.dataset.pvok]));
  const a=host.querySelector('#pvAll');if(a)a.onclick=()=>provConfirm(w.uid,PROV_F.map(x=>x[0]));
}catch(e){console.error(e)}return r})(renderC);
/* nút "Xác nhận" có sẵn của các trường máy điền: ghi thêm người + thời điểm xác nhận */
const PROV_BTN={itok:'items',lnok:'length',thok:'thk',szok:'size',matok:'mat',wpsok:'wps'};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-itok],[data-lnok],[data-thok],[data-szok],[data-matok],#pWpsOk');if(!b)return;
  const f=b.id==='pWpsOk'?'wps':PROV_BTN[Object.keys(PROV_BTN).find(k=>b.dataset[k]!==undefined)],uid=selUid;
  setTimeout(()=>{const w=getW(uid),d=PROV_F.find(x=>x[0]===f);if(!w||w[d[2]])return;provSet(w,f,provWho()||'(chưa ghi tên)');refreshAll()},0)},true);
function provSummary(){return PROV_F.map(([f,l])=>{const r={f,l,auto:0,user:0,ok:0,empty:0,autoW:[],userW:[]};sortWelds(S.welds).forEach(w=>{const p=provOf(w,f);r[p]++;if(p==='auto')r.autoW.push(w.id);if(p==='user')r.userW.push(w.id)});return r})}
renderD=(o=>function(){const r=o.apply(this,arguments);try{const t=$('dChecks');if(!t)return r;const old=$('dProv');if(old)old.remove();
  const sm=provSummary();
  t.insertAdjacentHTML('afterend',`<div id="dProv" style="margin-top:12px"><h3 style="margin:0 0 4px">Nguồn dữ liệu (máy nhận / người nhập / đã xác nhận)</h3>
   <table class="mini"><thead><tr><th>Trường</th><th>🤖 Máy nhận</th><th>✍ Người nhập</th><th>✔ Đã xác nhận</th><th>Trống</th><th>Mối hàn chưa xác nhận</th></tr></thead><tbody>
   ${sm.map(x=>`<tr><td>${x.l}</td><td class="r">${x.auto}</td><td class="r">${x.user}</td><td class="r">${x.ok}</td><td class="r">${x.empty}</td><td class="msg mono">${esc(x.autoW.map(i=>i+'(máy)').concat(x.userW).join(', '))||'-'}</td></tr>`).join('')}
   </tbody></table><p class="small muted">Không tự điền % NDT. WPS do ⚡ Tự điền WPS là Máy nhận cho tới khi xác nhận. Giá trị máy nhận được tô cam trong khung mối hàn cho tới khi xác nhận.</p>
   ${rvBoxHtml()}</div>`);rvBind($('dProv'));
}catch(e){console.error(e)}return r})(renderD);

/* ---------- (2) tự lưu ---------- */
let asInfo={mode:'',at:null,err:'',full:0,sig:''},asSaved={sig:'',at:null,name:'',verified:false},asWarned=false;
function asSigS(j){return h32(j)}
autosave=function(){
  let o,j;try{o={...S,savedAt:new Date().toISOString(),appVersion:APP_VERSION};j=JSON.stringify(o)}catch(e){asInfo={mode:'fail',at:new Date(),err:'JSON: '+e.message};asUi();return}
  const sig=asSigS(JSON.stringify(S));
  const put=t=>{localStorage.setItem(AS_KEY,t);const b=localStorage.getItem(AS_KEY);if(!b||b.length!==t.length)throw new Error('đọc lại không khớp')};
  try{put(j);asInfo={mode:'full',at:new Date(),err:'',full:j.length,sig}}
  catch(e1){
    const sheets=Object.keys(S.cad||{});
    try{if(!sheets.length)throw e1;put(JSON.stringify({...o,cad:{},cadOmitted:true,cadOmittedSheets:sheets,cadOmittedChars:JSON.stringify(S.cad).length}));asInfo={mode:'nocad',at:new Date(),err:e1.message,full:j.length,sig,sheets}}
    catch(e2){asInfo={mode:'fail',at:new Date(),err:e2.message,full:j.length,sig};
      try{localStorage.removeItem(AS_KEY);localStorage.setItem(AS_KEY,JSON.stringify({format:'JEN-AEC-TP-WELDMAP',asFailed:true,savedAt:new Date().toISOString(),reason:e2.message,welds:null}))}catch(e3){}}
  }
  if(asInfo.mode!=='full'&&!asWarned){asWarned=true;
    toast(asInfo.mode==='nocad'?'Tự lưu KHÔNG gồm CAD (dự án quá lớn cho bộ nhớ trình duyệt). Hãy bấm Lưu dự án để giữ CAD.':'Tự lưu bị lỗi: '+asInfo.err+'. Hãy bấm Lưu dự án.','err',9000)}
  asUi();
};
function asUnsaved(){return asSaved.sig!==asSigS(JSON.stringify(S))}
function asUi(){
  let b=$('asBar');if(!b){b=document.createElement('div');b.id='asBar';b.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:34px;z-index:900;max-width:760px;padding:7px 12px;border-radius:6px;font-size:13px;box-shadow:0 2px 10px rgba(0,0,0,.35);display:none';document.body.appendChild(b)}
  const bad=asInfo.mode==='nocad'||asInfo.mode==='fail';
  if(!bad||!asUnsaved()){b.style.display='none';return}
  b.style.display='block';b.style.background='#7a1020';b.style.color='#fff';
  b.innerHTML=(asInfo.mode==='nocad'?`⚠ <b>Tự lưu trong trình duyệt KHÔNG có CAD</b> (${asInfo.sheets.length} tờ, dự án ${(asInfo.full/1e6).toFixed(1)} triệu ký tự vượt bộ nhớ trình duyệt). Nếu đóng trình duyệt lúc này, phần CAD đã sửa sẽ mất.`
    :`⚠ <b>Tự lưu bị lỗi</b> (${esc(asInfo.err)}). Không có bản tự lưu mới.`)+` <button class="sm pri" id="asSaveNow">Lưu dự án ngay</button>`;
  $('asSaveNow').onclick=()=>saveProject();
}
/* lưu dự án: đọc lại file để kiểm tra */
async function projVerify(h,sentText){
  try{const t=await (await h.getFile()).text();if(t.length!==sentText.length)return 'kích thước file khác ('+t.length+' / '+sentText.length+')';
    const o=JSON.parse(t);if(o.format!=='JEN-AEC-TP-WELDMAP')return 'sai định dạng';
    if(JSON.stringify(o.welds)!==JSON.stringify(S.welds))return 'mối hàn đọc lại không khớp';
    if(JSON.stringify(o.cad||{})!==JSON.stringify(S.cad||{}))return 'CAD đọc lại không khớp';
    return ''}catch(e){return 'không đọc lại được: '+e.message}}
projWrite=(o=>async function(h,inc){const txt=projText(inc);const w=await h.createWritable();await w.write(new Blob([txt],{type:'application/json'}));await w.close();
  const err=await projVerify(h,txt);
  if(err){asSaved={...asSaved,verified:false};await ask('Lưu dự án CHƯA chắc chắn',`File <b>${esc(h.name)}</b> đã ghi nhưng khi đọc lại để kiểm tra thì: <b>${esc(err)}</b>.<br>Hãy bấm <b>Lưu thành…</b> sang file khác và giữ trình duyệt mở.`);throw new Error('kiểm tra sau khi lưu: '+err)}
  asSaved={sig:asSigS(JSON.stringify(S)),at:new Date(),name:h.name,verified:true};log(`Đã đọc lại ${h.name}: ${S.welds.length} mối hàn, CAD ${Object.keys(S.cad||{}).length} tờ – khớp`,'OK');asUi();
})(projWrite);
saveProject=(o=>async function(opt){const sig=asSigS(JSON.stringify(S)),before=asSaved.at;const r=await o.apply(this,arguments);
  if(r===true&&asSaved.at===before){asSaved={sig,at:new Date(),name:'(tải về)',verified:false};log('Dự án được tải về thư mục Downloads: trình duyệt không cho đọc lại để kiểm tra. Mở lại file để chắc chắn.','WARNING');asUi()}
  return r})(saveProject);
window.addEventListener('beforeunload',e=>{if((asInfo.mode==='nocad'||asInfo.mode==='fail')&&asUnsaved()){e.preventDefault();e.returnValue='CAD chưa được lưu'}});
function asRestoreWarn(o){
  if(!o||!o.cadOmitted)return;
  ask('Bản tự lưu KHÔNG có CAD',`<div class="box erb">Bản tự lưu lúc <b>${esc(new Date(o.savedAt).toLocaleString())}</b> đã bỏ CAD của <b>${(o.cadOmittedSheets||[]).length||'các'}</b> tờ vì quá lớn cho bộ nhớ trình duyệt.</div>
   <p>Mối hàn, BOM, WPS đã được khôi phục. CAD đã sửa (nếu có) <b>chỉ còn trong file dự án .json</b> bạn đã lưu.</p>`,[{label:'Mở file dự án…',cls:'pri',value:true},{label:'Tiếp tục không có CAD',value:false}]).then(v=>{if(v)openProject()});
}
function asBootCheck(){try{const a=localStorage.getItem(AS_KEY);if(!a)return;const o=JSON.parse(a);
  if(o&&o.asFailed){log('Lần tự lưu trước bị lỗi lúc '+new Date(o.savedAt).toLocaleString()+' ('+o.reason+'): không có bản tự lưu. Mở file dự án đã lưu.','ERROR');toast('Lần tự lưu trước bị lỗi – không có bản tự lưu. Hãy mở file dự án đã lưu.','err',9000)}}catch(e){}}
setTimeout(asBootCheck,0);

/* ---------- (3) kiểm tra file dự án trước khi mở ---------- */
let lastOpenReport=null;
function verCmp(a,b){const x=String(a||'0').split('.').map(Number),y=String(b||'0').split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0}
function projCheck(o){
  const R=[],E=m=>R.push({lvl:'ERR',m}),Wn=m=>R.push({lvl:'WARN',m}),I=m=>R.push({lvl:'INFO',m});
  if(!o.appVersion)Wn('File không ghi phiên bản chương trình.');
  else if(verCmp(o.appVersion,APP_VERSION)>0)Wn(`File tạo bằng bản mới hơn (${o.appVersion} > ${APP_VERSION}): có thể mất dữ liệu của tính năng mới.`);
  else if(verCmp(o.appVersion,APP_VERSION)<0)I(`File tạo bằng bản ${o.appVersion}, chương trình là ${APP_VERSION}: cấu trúc sẽ được bổ sung khi mở.`);
  if(o.cadOmitted)E(`File KHÔNG có CAD (${(o.cadOmittedSheets||[]).length} tờ bị bỏ khi tự lưu).`);
  if(o.asFailed)E('File là dấu lỗi tự lưu, không có dữ liệu.');
  const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  ['drawing','weldMap','settings'].forEach(k=>{if(o[k]!=null&&!isObj(o[k]))E(`Mục "${k}" sai kiểu.`)});
  if(o.drawing&&!String(o.drawing.no||'').trim())I('Chưa có số bản vẽ.');
  if(o.weldMap&&o.weldMap.reviewStatus==='REVIEWED'&&!(o.weldMap.review&&o.weldMap.review.by))I('Trạng thái REVIEWED trong file do bản cũ tự gán, không có người kiểm xác nhận → mở ra là CHƯA DUYỆT.');
  // tờ
  const pdfN=o.pdfBase64?null:undefined,nEx=Array.isArray(o.extraSheets)?o.extraSheets.length:0;
  // mối hàn
  const ws=Array.isArray(o.welds)?o.welds:[];const ids=new Map(),uids=new Map();
  const wps=new Set((Array.isArray(o.wpsDb)?o.wpsDb:S.wpsDb).map(d=>d&&d.no));
  ws.forEach((w,i)=>{const nm=(w&&w.id)||('#'+(i+1));
    if(!isObj(w)){E(`Mối hàn thứ ${i+1} không phải đối tượng.`);return}
    if(!String(w.id||'').trim())E(`Mối hàn thứ ${i+1} không có số W.`);else if(!/^W\d+$/.test(w.id))Wn(`${nm}: số mối hàn không theo dạng W1, W2…`);
    ids.set(w.id,(ids.get(w.id)||0)+1);if(w.uid)uids.set(w.uid,(uids.get(w.uid)||0)+1);else Wn(`${nm}: thiếu UID (sẽ cấp mới).`);
    if(!Number.isInteger(+w.sheet)||+w.sheet<1)E(`${nm}: số tờ không hợp lệ (${w.sheet}).`);
    if(w.qty!==''&&w.qty!=null&&!(Number.isInteger(+w.qty)&&+w.qty>=1))Wn(`${nm}: số point không hợp lệ (${w.qty}).`);
    if(w.targets!=null&&!Array.isArray(w.targets))E(`${nm}: mũi tên sai kiểu.`);
    else (w.targets||[]).forEach(t=>{if(!t||!isFinite(t.x)||!isFinite(t.y))Wn(`${nm}: mũi tên có toạ độ lỗi.`)});
    if(w.bubble&&(!isFinite(w.bubble.x)||!isFinite(w.bubble.y)))Wn(`${nm}: ô W có toạ độ lỗi.`);
    wpsAll(w).forEach(x=>{if(x&&!wps.has(x))Wn(`${nm}: WPS "${x}" không có trong danh sách WPS của file.`)});
    if(Array.isArray(w.dots)&&w.dots.some(d=>!d||!isFinite(d.x)||!isFinite(d.y)))Wn(`${nm}: có chấm point toạ độ lỗi.`);
  });
  ids.forEach((n,k)=>{if(n>1&&k)E(`Trùng số mối hàn ${k} (${n} lần).`)});
  uids.forEach((n,k)=>{if(n>1)E(`Trùng UID ${k} (${n} mối hàn) – sẽ cấp UID mới cho bản trùng khi mở.`)});
  // BOM
  if(o.bom!=null&&!Array.isArray(o.bom))E('BOM sai kiểu.');
  else{const seen=new Map();(o.bom||[]).forEach((b,i)=>{if(!b||!String(b.item||'').trim()){Wn(`BOM dòng ${i+1}: thiếu số Item.`);return}const k=b.item+'@'+(b.sheets||'');seen.set(k,(seen.get(k)||0)+1);
      if(b.qty!==''&&b.qty!=null&&!isFinite(+b.qty))Wn(`BOM Item ${b.item}: QTY không phải số (${b.qty}).`)});
    seen.forEach((n,k)=>{if(n>1)Wn(`BOM trùng Item ${k.replace(/@$/,'')} (${n} dòng cùng phạm vi tờ).`)});
    if(!(o.bom||[]).length)I('Chưa có BOM.')}
  // WPS
  if(o.wpsDb!=null&&!Array.isArray(o.wpsDb))E('Danh sách WPS sai kiểu.');
  else{const c=new Map();(o.wpsDb||[]).forEach(d=>{if(!d||!d.no)Wn('Có WPS không có số.');else c.set(d.no,(c.get(d.no)||0)+1)});c.forEach((n,k)=>{if(n>1)Wn(`WPS ${k} bị trùng ${n} lần.`)})}
  // CAD
  if(o.cad!=null&&!isObj(o.cad))E('CAD sai kiểu.');
  else Object.entries(o.cad||{}).forEach(([s,c])=>{if(!/^\d+$/.test(s))Wn(`CAD có khoá tờ lạ "${s}".`);if(!c||!Array.isArray(c.ents))E(`CAD tờ ${s}: thiếu danh sách đối tượng.`)});
  if(o.pdfBase64!=null&&typeof o.pdfBase64!=='string')E('PDF kèm theo sai kiểu.');
  return R;
}
function projCheckSheets(R){const n=pageCount?nPages():0;if(!n)return;
  S.welds.forEach(w=>{if(+w.sheet>n)R.push({lvl:'ERR',m:`${w.id}: ở tờ ${w.sheet} nhưng bản vẽ chỉ có ${n} tờ.`})});
  Object.keys(S.cad||{}).forEach(s=>{if(+s>n)R.push({lvl:'WARN',m:`CAD tờ ${s} vượt số tờ (${n}).`})})}
function reportHtml(R,name){const c=l=>R.filter(x=>x.lvl===l).length,cl={ERR:'s-ENG',WARN:'s-WARNING',INFO:''},lb={ERR:'LỖI',WARN:'CẢNH BÁO',INFO:'THÔNG TIN'};
  return `<p>${name?'<b>'+esc(name)+'</b>: ':''}${c('ERR')} lỗi · ${c('WARN')} cảnh báo · ${c('INFO')} thông tin</p>
   <div style="max-height:46vh;overflow:auto"><table class="mini">${R.map(x=>`<tr><td><span class="chip ${cl[x.lvl]}">${lb[x.lvl]}</span></td><td>${esc(x.m)}</td></tr>`).join('')||'<tr><td>Không phát hiện lỗi.</td></tr>'}</table></div>`}
function dedupeUids(P){const seen=new Set();P.welds.forEach(w=>{if(!w.uid||seen.has(w.uid))w.uid=uid();seen.add(w.uid)})}
normalizeProject=(o=>function(p){const P=o.apply(this,arguments);dedupeUids(P);if(P.weldMap&&!(P.weldMap.review&&P.weldMap.review.by))delete P.weldMap.review;return P})(normalizeProject);
loadProjectText=async function(txt,silent,name){
  let o;try{o=JSON.parse(txt)}catch(e){lastOpenReport={ok:false,R:[{lvl:'ERR',m:'Không phải JSON hợp lệ: '+e.message}],name};return ask('Không mở được','File không phải JSON hợp lệ.<br><span class="small mono">'+esc(e.message)+'</span>')}
  if(!o||o.format!=='JEN-AEC-TP-WELDMAP'||!Array.isArray(o.welds)){lastOpenReport={ok:false,R:[{lvl:'ERR',m:'Không phải dự án Weld Map'}],name};return ask('Không mở được','File JSON này không phải dự án JEN-AEC-TP Weld Map.')}
  const R=projCheck(o),nE=R.filter(x=>x.lvl==='ERR').length,nW=R.filter(x=>x.lvl==='WARN').length;
  if((nE||nW)&&!silent){const go=await ask('Kiểm tra file dự án trước khi mở',reportHtml(R,name)+`<div class="box wrb" style="margin-top:8px">File gốc <b>không bị ghi đè</b>: nếu mở, lần <b>Lưu dự án</b> đầu tiên sẽ hỏi lưu thành file mới.</div>`,
      [{label:nE?'Vẫn mở (đã biết lỗi)':'Mở',cls:nE?'dngf':'pri',value:true},{label:'Huỷ',value:null}],true);
    if(!go){lastOpenReport={ok:false,R,name,cancel:true};log('Huỷ mở dự án'+(name?' '+name:'')+' sau khi kiểm tra');return}}
  await cadLeaveAll();pushUndoAll('open');S=normalizeProject(o);selUid=null;
  if(o.pdfBase64){try{await loadPdfBytes(b64ToBytes(o.pdfBase64),S.drawing.fileName||'project drawing')}catch(e){R.push({lvl:'ERR',m:'Không đọc được PDF kèm theo: '+e.message})}}
  if(o.view&&o.view.sheet&&pdfDoc)await gotoSheet(o.view.sheet,true);
  projCheckSheets(R);
  const safe=!R.some(x=>x.lvl==='ERR'||x.lvl==='WARN')&&verCmp(o.appVersion,APP_VERSION)===0;
  lastOpenReport={ok:true,R,name,safeOverwrite:safe,at:new Date()};asSaved={sig:safe?asSigS(JSON.stringify(S)):'',at:null,name:name||'',verified:false};
  refreshAll();
  R.filter(x=>x.lvl!=='INFO').forEach(x=>log('Kiểm tra file: '+x.m,x.lvl==='ERR'?'ERROR':'WARNING'));
  if(!silent)toast(`Đã mở dự án: ${S.welds.length} mối hàn${o.pdfBase64?' + bản vẽ':''}${R.length?` · báo cáo kiểm tra: ${R.filter(x=>x.lvl==='ERR').length} lỗi, ${R.filter(x=>x.lvl==='WARN').length} cảnh báo`:''}`,'ok',5000);
  if(!safe)log('File gốc được giữ nguyên: lần Lưu dự án đầu sẽ hỏi nơi lưu mới (file có cảnh báo hoặc khác phiên bản).');
  if(!o.pdfBase64&&!pdfDoc&&!silent)toast('Dự án không kèm bản vẽ – mở PDF ở bước A để xem ký hiệu.','warn',7000);
};
function pjCanOverwrite(){return !!(lastOpenReport&&lastOpenReport.ok&&lastOpenReport.safeOverwrite)}
function showOpenReport(){if(!lastOpenReport)return ask('Báo cáo kiểm tra file','Chưa mở file dự án nào trong phiên này.');return ask('Báo cáo kiểm tra file',reportHtml(lastOpenReport.R,lastOpenReport.name),[{label:'Đóng',value:null}],true)}
renderA=(o=>function(){const r=o.apply(this,arguments);const h=$('aDet');if(h&&lastOpenReport){const R=lastOpenReport.R;
  h.insertAdjacentHTML('beforeend',`<div class="pad small">File mở gần nhất${lastOpenReport.name?' <b>'+esc(lastOpenReport.name)+'</b>':''}: ${R.filter(x=>x.lvl==='ERR').length} lỗi, ${R.filter(x=>x.lvl==='WARN').length} cảnh báo. <button class="sm" id="aRep">📋 Xem báo cáo kiểm tra</button></div>`);$('aRep').onclick=showOpenReport}return r})(renderA);
setTimeout(()=>Object.assign(window.__app||(window.__app={}),{rvSig,rvState,rvStatus,rvConfirm,provOf,provSummary,provConfirm,projCheck,asInfo:()=>asInfo,asSaved:()=>asSaved,lastOpenReport:()=>lastOpenReport,pjCanOverwrite}));

/* v2.40: người dùng tự kiểm - bỏ hộp Xác nhận đã kiểm tra (tên + ngày) và không hỏi tên khi bấm ✔ ở bảng Nguồn dữ liệu */
rvBoxHtml=function(){return ''};rvStatus=function(){return 'PREPARED'};
provAskWho=async function(){return provWho()||'-'};

/* v2.45: người dùng bỏ khung tên "WELD MAP - STRUCTURE" ở mọi nơi */
tbPrims=function(){return []};
normalizeProject=(o=>function(){const P=o.apply(this,arguments);for(const k in (P.titleBlocks||{}))if(P.titleBlocks[k])P.titleBlocks[k].show=false;return P})(normalizeProject);
for(const k in (S.titleBlocks||{}))if(S.titleBlocks[k])S.titleBlocks[k].show=false;
/* v2.47: NDT mỗi ô là 1 danh sách thả xuống (trống / 100% / 10% / 5% / 1% / -), thay cho ô + 4 nút */
ndtQuickRow=function(){const w=getW(selUid);if(!w)return;document.querySelectorAll('#cDet .ndt input[data-k]').forEach(inp=>{if(inp.parentElement.querySelector('.ndtSel'))return;const k=inp.dataset.k,cur=w[k]||'';
  inp.style.display='none';inp.removeAttribute('data-k');inp.dataset.ndtHid=k;
  const old=cur&&!NDT_QUICK.includes(cur);const sel=document.createElement('select');sel.className='ndtSel';sel.dataset.ndtsel=k;sel.style.cssText='width:100%'+(old?';border-color:#e8384f':'');
  sel.innerHTML=`<option value="">–</option>`+(old?`<option value="${esc(cur)}" selected>${esc(cur)} (chọn lại)</option>`:'')+NDT_QUICK.map(v=>`<option value="${v}"${cur===v?' selected':''}>${v==='-'?'- (không)':v}</option>`).join('');
  sel.title=old?`Giá trị cũ "${cur}" không thuộc 100% / 10% / 5% / 1% / - : chọn lại`:'Chọn NDT theo ITP đã duyệt';
  sel.onchange=()=>{pushUndo();w[k]=sel.value;refreshAll()};inp.after(sel)})};

init();
