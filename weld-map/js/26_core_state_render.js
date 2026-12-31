"use strict";
/* ==========================================================================
   JEN-AEC-TP WELD MAP GENERATOR  v2.2.0 (CAD module added)
   Single-file application. Libraries inlined: pdf.js 3.11.174 (Apache-2.0),
   pdf-lib 1.17.1 (MIT), JSZip 3.10.1 (MIT). Works offline.
   All annotation coordinates are stored in PDF user space (pt, origin at the
   bottom-left of the page box). One primitive generator is used for the
   screen overlay (SVG) and the exported PDF (pdf-lib), so both align.
   ========================================================================== */
const APP_VERSION='2.61.0';
const EMBED_PDF_B64='';
const PROPOSED=[];
const EMBED_NAME='JEN-AEC-TP-DFS-0001_0_RADIATOR COOLER BASE DRAWING AM60-7HA.03.pdf';

/* WPS database: AL-5627-JEN 2062-2068-PR-01 Rev.02, Section B (For Structure) only */
const WPS_DB_DEFAULT=[
 {no:'AL-5627-WPS-S01',rev:'0',process:'GTAW',pqr:'PQR-693-AL & PQR-694-AL',std:'AWS D1.1 2025',base:'Gr-No. I or equivalent',groups:['GR I'],groove:[3,20],fillet:'Unlimited',od:'20~100',odRange:[20,100],pos:'All / Uphill',aws:'A5.18 ER70S-6',brand:'Chosun TGC-50S or Tianjin THT50-6',remarks:''},
 {no:'AL-5627-WPS-S02',rev:'1',process:'FCAW',pqr:'PQR-068-AL',std:'AWS D1.1 2025',base:'Gr-No. I/II or equivalent',groups:['GR I','GR II'],groove:[3,40],fillet:'Unlimited',od:'>= 600',odRange:[600,null],pos:'F / H / V-up',aws:'AWS A5.20 E71T-1C',brand:'Chosun CSF-71T or Tianjin THY-51B',remarks:''},
 {no:'AL-5627-WPS-S03',rev:'1',process:'SMAW',pqr:'PQR-058-AL & PQR-059-AL',std:'AWS D1.1 2025',base:'Gr-No. I/II or equivalent',groups:['GR I','GR II'],groove:[5,null],fillet:'Unlimited',od:'>= 100',odRange:[100,null],pos:'All / Uphill',aws:'A5.1 E7016 & A5.1 E7018/E7018-1',brand:'Kobelco LB-52U & LB52-18 and/or Chosun LC-18N',remarks:''},
 {no:'AL-5627-WPS-S04',rev:'1',process:'GTAW',pqr:'PQR-236-AL',std:'AWS D1.6 2017',base:'Q235B to stainless steel',groups:['Q235B+SS'],groove:[2,10],fillet:'Unlimited',od:'All sizes',odRange:[null,null],pos:'All / Uphill',aws:'A5.9 ER309L',brand:'Chosun TGC-309L or Tianjin THT-309L',remarks:'Dissimilar CS-to-SS only'},
 {no:'AL-5627-WPS-S05',rev:'0',process:'GTAW + FCAW',pqr:'PQR-784-AL',std:'AWS D1.1 2025',base:'S235JR or equivalent',groups:['S235JR'],groove:[3,20],fillet:'Unlimited',od:'>= 600',odRange:[600,null],pos:'All / Uphill',aws:'A5.18 ER70S-6 & A5.20 E71T-1C',brand:'TGC-50S or THT50-6 & CSF-71T or THY51B',remarks:''},
 {no:'AL-5627-WPS-S06',rev:'0',process:'GTAW',pqr:'PQR-785-AL',std:'AWS D1.1 2025',base:'S235JR or equivalent',groups:['S235JR'],groove:[3,10],fillet:'Unlimited',od:'>= 600',odRange:[600,null],pos:'All / Uphill',aws:'A5.18 ER70S-6',brand:'TGC-50S or THT50-6',remarks:'T;Y;K-joints (box)'},
 {no:'AL-5627-WPS-S07',rev:'1',process:'FCAW',pqr:'PQR-786-AL',std:'AWS D1.1 2025',base:'S235JR or equivalent',groups:['S235JR'],groove:[3,24],fillet:'Unlimited',od:'>= 600',odRange:[600,null],pos:'F / H / V-up',aws:'A5.20 E71T-1C',brand:'CSF-71T or THY51B',remarks:''}
];
const MATERIALS_DEFAULT=[
 {name:'Q355D',group:'',confirmed:false,ref:'',note:'Không có trong WPS register Section B. Tương đương AWS D1.1 Gr I / Gr II hoặc S235JR cần xác nhận.'},
 {name:'ASTM A106 Gr B',group:'',confirmed:false,ref:'',note:'Chỉ có trong WPS piping P01/P04/P05/P07 (Section A), không có trong WPS kết cấu (Section B).'},
 {name:'S235JR',group:'S235JR',confirmed:true,ref:'WPS register S05-S07 base metal',note:''},
 {name:'Q235B',group:'Q235B+SS',confirmed:false,ref:'',note:'Chỉ có ở S04 cho mối hàn Q235B với inox.'}
];
const GROUP_OPTIONS=['','GR I','GR II','S235JR','Q235B+SS'];
const JOINT_TYPES=['Fillet','Groove','Fillet + Groove','Butt','Plug / Slot','Other','TBC'];
const PROCESSES=['GTAW','FCAW','SMAW','GTAW + FCAW','GTAW + SMAW','Other'];
const SYMBOLS={none:'Không',fillet:'Fillet',bevel:'Single-bevel groove','fillet+bevel':'Bevel groove + fillet',vgroove:'V-groove'};
const SHEET_NAMES_DFS={1:'Isometric view & BOM',2:'Base frame details',3:'Pipe support drawing',4:'Pipe support details'};
const DEFAULT_TB={1:{x:655,y:478},2:{x:472,y:156},3:{x:60,y:190},4:{x:640,y:800}};
const DEFAULT_TBL={1:{x:50,y:805,show:true,scope:'all'},2:{x:60,y:300,show:false,scope:'sheet'},3:{x:330,y:150,show:false,scope:'sheet'},4:{x:640,y:715,show:false,scope:'sheet'}};
const WM_COLS=[['Item',78],['Weld\nNo.',24],['Weld\nType',30],['WPS',78],['VT',20],['MT',20],['PT',18],['RT',18],['UT',18],['Sheet No',34],['Remark',36]];
const NDT=['vt','mt','pt','rt','ut'];
/* BOM as printed on sheet 1 of JEN-AEC-TP-DFS-0001 Rev.0 (copied verbatim; editable in step B) */
const BOM_DFS=[
 {item:'1',desc:'BASE FRAME',qty:2,size:'HW150x150x7x10 x 3064 LG',nonWelded:false},
 {item:'2',desc:'BASE FRAME',qty:1,size:'HW150x150x7x10 x 2907 LG',nonWelded:false},
 {item:'3',desc:'BASE FRAME',qty:2,size:'HW150x150x7x10 x 2092 LG',nonWelded:false},
 {item:'4',desc:'BASE FRAME',qty:6,size:'HW150x150x7x10 x 1041 LG',nonWelded:false},
 {item:'5',desc:'BASE FRAME PAD PL',qty:4,size:'200x200x10 THK',nonWelded:false},
 {item:'6',desc:'STIFFENER PL',qty:8,size:'130x72x10 THK',nonWelded:false},
 {item:'7',desc:'LIFTING COVER PL',qty:4,size:'Ø140x10 THK',nonWelded:false},
 {item:'8',desc:'LIFTING PIPE',qty:4,size:'3" NB SCH.80 BE x 172 LG',nonWelded:false},
 {item:'9',desc:'LIFTING HOLD PL',qty:4,size:'134x130x10 THK',nonWelded:false},
 {item:'10',desc:'PIPE SUPPORT',qty:1,size:'HW150x150x7x10 x 510 LG',nonWelded:false},
 {item:'11',desc:'PIPE SUPPORT',qty:1,size:'HW150x150x7x10 x 380 LG',nonWelded:false},
 {item:'12',desc:'PIPE SUPPORT',qty:2,size:'C100x48x 222 LG',nonWelded:false},
 {item:'13',desc:'PIPE SUPPORT',qty:1,size:'C100x48x 536 LG',nonWelded:false},
 {item:'14',desc:'PIPE SUPPORT',qty:1,size:'C100x48x 238 LG',nonWelded:false},
 {item:'15',desc:'STIFFENER PL',qty:4,size:'130x72x10 THK',nonWelded:false},
 {item:'16',desc:'STIFFENER PL',qty:4,size:'87x39x10 THK',nonWelded:false},
 {item:'17',desc:'U-BOLT (CLAMP TYPE)',qty:2,size:'U-BOLT Ø10" PIPE',nonWelded:true},
 {item:'18',desc:'U-BOLT (CLAMP TYPE)',qty:3,size:'U-BOLT Ø4" PIPE',nonWelded:true}
];

/* ---------------- state ---------------- */
let S=newProject();
let pdfBytes=null,pdfDoc=null,pageCount=0,curSheet=1,zoom=1,pageSizes={},vp1=null;
let selUid=null,mode='select',undoStack=[],redoStack=[],renderTask=null,renderTimer=null,firstFit=true,curSec='sA',cTab='sel',wpsSel=null;

function newProject(){
  return {format:'JEN-AEC-TP-WELDMAP',appVersion:APP_VERSION,savedAt:null,
    drawing:{no:'',rev:'',title:'',fileName:'',pages:0,project:'',client:''},
    weldMap:{no:'',rev:'',preparedBy:'',checkedBy:'',date:'',reviewStatus:'PREPARED',weName:'',weDate:'',notes:''},
    settings:{prefix:'W',pad:1,defaultSize:'6',color:'#000000',scale:1,shape:'box',showSymbols:false,showPts:true},
    wpsDb:clone(WPS_DB_DEFAULT),materials:clone(MATERIALS_DEFAULT),bom:[],titleBlocks:{},tables:clone(DEFAULT_TBL),cad:{},cadCfg:{scale:1,model:true},delSheets:[],extraSheets:[],profiles:profDefault(),pipes:pipeDefault(),weldTyp:wtDefault(),sizeRule:szDefault(),welds:[]};
}
function clone(o){return JSON.parse(JSON.stringify(o))}
function uid(){return 'u'+Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4)}
const $=id=>document.getElementById(id);
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function basePages(){return pageCount||S.drawing.pages||4}
function nPages(){return basePages()+(S.extraSheets||[]).length}

/* ---------------- log / toast / progress / dialogs ---------------- */
function log(msg,lv){const d=document.createElement('div');if(lv)d.className=lv;d.textContent=new Date().toLocaleTimeString()+'  '+(lv&&lv!=='OK'?lv+': ':'')+msg;const L=$('log');L.appendChild(d);L.scrollTop=L.scrollHeight}
function toast(msg,kind='',ms=3500){const d=document.createElement('div');d.className='toast '+kind;d.textContent=msg;$('toasts').appendChild(d);setTimeout(()=>d.remove(),ms);log(msg,kind==='err'?'ERROR':kind==='warn'?'WARN':kind==='ok'?'OK':'')}
function prog(f,msg){$('pbar').style.width=Math.round((f||0)*100)+'%';if(msg)$('pmsg').textContent=msg}
let askRes=null;
/* ask(title, html, buttons[{label,value,cls}] , wide) -> Promise(value). value may be a function(dlg) returning false to keep open */
function ask(title,html,buttons,wide){
  return new Promise(res=>{
    if(askRes)askRes(null);askRes=res;
    $('askT').textContent=title;$('askB').innerHTML=html;$('askDlg').className='dlg'+(wide?' wide':'');
    const F=$('askF');F.innerHTML='<span class="grow"></span>';
    (buttons||[{label:'Đóng',value:null}]).forEach(b=>{const bt=document.createElement('button');bt.textContent=b.label;if(b.cls)bt.className=b.cls;
      bt.onclick=()=>{const v=typeof b.value==='function'?b.value($('askB')):b.value;if(typeof b.value==='function'&&v===false)return;close(v)};F.appendChild(bt)});
    function close(v){$('mAsk').hidden=true;askRes=null;res(v)}
    $('askX').onclick=()=>close(null);
    $('mAsk').hidden=false;
  });
}
function confirmBox(title,msg,okLabel='OK',danger){return ask(title,msg,[{label:okLabel,value:true,cls:danger?'dngf':'pri'},{label:'Huỷ',value:null}]).then(v=>v===true)}

/* ---------------- undo / autosave ---------------- */
function snapshot(){return JSON.stringify({sizeRule:S.sizeRule,profiles:S.profiles,pipes:S.pipes,weldTyp:S.weldTyp,delSheets:S.delSheets||[],extraSheets:S.extraSheets||[],welds:S.welds,titleBlocks:S.titleBlocks,tables:S.tables,settings:S.settings,materials:S.materials,wpsDb:S.wpsDb,bom:S.bom,weldMap:S.weldMap,drawing:S.drawing,dotTypes:S.dotTypes||null})}
function pushUndo(){undoStack.push(snapshot());if(undoStack.length>150)undoStack.shift();redoStack=[];markDirty()}
function restoreSnap(s){Object.assign(S,JSON.parse(s));if(pdfDoc&&!liveSheets().includes(curSheet))setTimeout(()=>gotoSheet(liveSheets()[0]||1,true),0);if(!getW(selUid))selUid=null;refreshAll()}
/* Bước hoàn tác đầy đủ: snapshot() không giữ CAD, tỷ lệ CAD, khung vì nặng hoặc không sửa qua hoàn tác. Ba thao tác sau thay cả những phần đó nên lưu riêng:
   'open'  mở dự án khác: cả S cũ, PDF, tờ đang xem, file đang nối với nút Lưu
   'cfg'   xóa tất cả kèm cài đặt: S cũ, giữ CAD hiện tại
   'sheet' xóa hẳn khung thêm n: nét CAD của tờ n
   'khung' đổi khung tên theo Job (v2.61): chữ khung cũ */
let undoBusy=false;
function undoPack(k,n){const e={k,n,s:snapshot()};
  if(k==='sheet')e.cad=S.cad&&S.cad[n];else if(k==='khung')e.fr=S.wmFrame?clone(S.wmFrame):null;else e.S=S;
  if(k==='open')Object.assign(e,{pdf:pdfBytes,sheet:curSheet,handle:projHandle,incPdf:projIncPdf,saved:asSaved,report:lastOpenReport});
  return e}
function pushUndoAll(k,n){undoStack.push(undoPack(k,n));if(undoStack.length>150)undoStack.shift();
  if(k==='open'){const L=undoStack.map((e,i)=>e.k==='open'?i:-1).filter(i=>i>=0);if(L.length>3)undoStack.splice(0,L[L.length-3])} /* mỗi bước giữ một PDF: tối đa 3 lần mở */
  redoStack=[];markDirty()}
async function cadLeaveAll(){try{if(typeof cadFullOn==='function'&&cadFullOn())await cadFull(false)}catch(e){console.error(e)}if(cadMode)await cadToggle(false)}
async function undoUnpack(e){
  if(e.k==='sheet'){S.cad=S.cad||{};if(e.cad)S.cad[e.n]=e.cad;else delete S.cad[e.n];restoreSnap(e.s);
    if(cadModel){await cadModelBuild();vp1=cadModel.vp;layoutPage();cadRefresh()}return}
  if(e.k==='khung'){S.wmFrame=e.fr;restoreSnap(e.s);await wmfRefreshAll();return}
  if(e.k==='cfg'){const c=S.cad;S=e.S;S.cad=c;return restoreSnap(e.s)}
  S=e.S;selUid=null;projHandle=e.handle;projIncPdf=e.incPdf;asSaved=e.saved;lastOpenReport=e.report;projBadge();
  if(pdfBytes!==e.pdf){if(e.pdf)await loadPdfBytes(e.pdf,S.drawing.fileName);else pdfUnload()}
  restoreSnap(e.s);if(pdfDoc)await gotoSheet(e.sheet,true)}
async function undoAll(from,to,msg){undoBusy=true;
  try{const e=from[from.length-1];if(e.k==='open')await cadLeaveAll();else if(cadModel)cadModelFlush();
    to.push(undoPack(e.k,e.n));from.pop();await undoUnpack(e);refreshAll();toast(msg)}
  finally{undoBusy=false}}
function undoStep(from,to,msg){if(undoBusy)return;if(typeof from[from.length-1]!=='string')return undoAll(from,to,msg);to.push(snapshot());restoreSnap(from.pop());toast(msg)}
function undo(){if(cadMode&&curSec==='sC')return cadUndo();if(!undoStack.length)return toast('Không còn gì để hoàn tác');return undoStep(undoStack,redoStack,'Đã hoàn tác')}
function redo(){if(cadMode&&curSec==='sC')return cadRedo();if(!redoStack.length)return toast('Không còn gì để làm lại');return undoStep(redoStack,undoStack,'Đã làm lại')}
function markDirty(){clearTimeout(markDirty.t);markDirty.t=setTimeout(autosave,800)}
const AS_KEY='jenWeldMap2.autosave';
function autosave(){try{const o={...S,savedAt:new Date().toISOString()};let j=JSON.stringify(o);if(j.length>4e6)j=JSON.stringify({...o,cad:{},cadOmitted:true});localStorage.setItem(AS_KEY,j)}catch(e){}}

/* ---------------- PDF loading / rendering (pdf.js) ---------------- */
function b64ToBytes(b64){const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u}
function bytesToB64(u8){let s='';const CH=0x8000;for(let i=0;i<u8.length;i+=CH)s+=String.fromCharCode.apply(null,u8.subarray(i,i+CH));return btoa(s)}
let workerReady=false;
function setupPdfJs(){/* đưa byte gốc: chuỗi atob() làm hỏng ký tự >= 0x80 trong pdf.js, font nhúng không nạp được, chữ thành ô vuông */
  if(!window.pdfjsLib)return false;if(workerReady)return true;
  try{const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(window.__PDF_WORKER_B64__||''),c=>c.charCodeAt(0))],{type:'text/javascript'}));pdfjsLib.GlobalWorkerOptions.workerSrc=url;workerReady=true}catch(e){console.error(e);return false}
  return true;
}
async function loadPdfBytes(bytes,fileName){
  if(!setupPdfJs()){ask('Thiếu thư viện PDF','Thư viện pdf.js không tải được nên không hiển thị được bản vẽ. Các chức năng sửa danh sách, Excel, CSV, JSON vẫn dùng được.');return}
  prog(.3,'Đang mở bản vẽ…');
  try{
    const doc=await pdfjsLib.getDocument({data:bytes.slice(0),isEvalSupported:false}).promise;
    pdfDoc=doc;pdfBytes=bytes;pageCount=doc.numPages;pageSizes={};
    for(let i=1;i<=pageCount;i++){const p=await doc.getPage(i);const v=p.getViewport({scale:1});pageSizes[i]={w:v.width,h:v.height,rot:p.rotate,view:p.view}}
    extraRebase(pageCount);S.drawing.fileName=fileName||S.drawing.fileName;S.drawing.pages=pageCount;
    if(curSheet>pageCount)curSheet=1;firstFit=true;
    $('vEmpty').style.display='none';
    await gotoSheet(curSheet,true);
    log(`Đã mở ${fileName||'bản vẽ'}: ${pageCount} tờ`,'OK');
    
    refreshAll();prog(0,'Đã mở bản vẽ');
  }catch(e){console.error(e);prog(0,'Lỗi');ask('Không mở được PDF','File không đọc được dưới dạng PDF.<br><code>'+esc(e.message||e)+'</code>')}
}
async function gotoSheet(n,force){
  if(!pdfDoc)return;n=Math.max(1,Math.min(nPages(),n));
  if(n===curSheet&&!force&&vp1)return;
  if(cadModel&&cadMode){curSheet=n;cadModelScrollTo(n);renderC();renderSheetSel();return}
  curSheet=n;if(isExtra(n)){await extraEnsure(n);vp1=extraVp(n)}else{const page=await pdfDoc.getPage(n);vp1=page.getViewport({scale:1})}cadSel.clear();cadPts=[];
  if(cadMode&&!cadSheet(n)){try{S.cad=S.cad||{};S.cad[n]=await cadConvert(n)}catch(err){console.error(err);toast('Không chuyển được tờ '+n+' sang CAD','err')}}
  if(curSec==='sC'&&firstFit){firstFit=false;fitPage()}else layoutPage();
  await renderPage();drawOverlay();renderC();renderSheetSel();
}
function layoutPage(){
  if(!vp1)return;const w=vp1.width*zoom,h=vp1.height*zoom;
  const c=$('pdfCanvas');c.style.width=w+'px';c.style.height=h+'px';
  const sv=$('overlay');sv.setAttribute('viewBox',`0 0 ${vp1.width} ${vp1.height}`);sv.style.width=w+'px';sv.style.height=h+'px';
  $('pageHost').style.width=w+'px';$('pageHost').style.height=h+'px';
  $('zLbl').textContent=Math.round(zoom*100)+'%';
}
async function renderPage(){
  if(vp1&&cadActive(curSheet)){cadRender();return}
  if(!pdfDoc)return;const n=curSheet;if(isExtra(n)){await extraEnsure(n);if(n===curSheet&&cadActive(n))cadRender();return}const page=await pdfDoc.getPage(n);
  const dpr=window.devicePixelRatio||1;let sc=zoom*dpr;const maxPx=36e6;if(vp1.width*vp1.height*sc*sc>maxPx)sc=Math.sqrt(maxPx/(vp1.width*vp1.height));
  const vp=page.getViewport({scale:sc});
  if(renderTask){try{renderTask.cancel()}catch(e){}}
  const off=document.createElement('canvas');off.width=Math.floor(vp.width);off.height=Math.floor(vp.height);
  const ctx=off.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,off.width,off.height);
  const task=page.render({canvasContext:ctx,viewport:vp});renderTask=task;
  try{await task.promise}catch(e){if(e&&e.name==='RenderingCancelledException')return;throw e}
  if(n!==curSheet)return;
  const c=$('pdfCanvas');c.width=off.width;c.height=off.height;c.getContext('2d').drawImage(off,0,0);
  if(renderTask===task)renderTask=null;window.__lastRender={sheet:n,zoom,w:c.width,h:c.height};
}
function scheduleRender(){clearTimeout(renderTimer);renderTimer=setTimeout(()=>renderPage(),140)}
function setZoom(z,cx,cy){
  if(!vp1)return;const v=$('viewer');z=Math.max(0.1,Math.min(8,z));
  const host=$('pageHost');const r=host.getBoundingClientRect(),vr=v.getBoundingClientRect();
  if(cx==null){cx=vr.left+vr.width/2;cy=vr.top+vr.height/2}
  const px=(cx-r.left)/zoom,py=(cy-r.top)/zoom;zoom=z;layoutPage();
  const r2=host.getBoundingClientRect();v.scrollLeft+=(r2.left+px*zoom)-cx;v.scrollTop+=(r2.top+py*zoom)-cy;scheduleRender();
}
function fitPage(){if(!vp1)return;const v=$('viewer');if(!v.clientWidth)return;zoom=Math.max(0.1,Math.min((v.clientWidth-34)/vp1.width,(v.clientHeight-34)/vp1.height));layoutPage();v.scrollLeft=0;v.scrollTop=0;scheduleRender()}
function fitWidth(){if(!vp1)return;const v=$('viewer');if(!v.clientWidth)return;zoom=Math.max(0.1,(v.clientWidth-50)/vp1.width);layoutPage();v.scrollLeft=0;scheduleRender()}
function toView(x,y){const p=vp1.convertToViewportPoint(x+OVX,y+OVY);return {x:p[0],y:p[1]}}
function toPdf(vx,vy){const p=vp1.convertToPdfPoint(vx,vy);return {x:+p[0].toFixed(2),y:+p[1].toFixed(2)}}
function evtToPdf(e){const r=$('pageHost').getBoundingClientRect();return toPdf((e.clientX-r.left)/zoom,(e.clientY-r.top)/zoom)}

/* ---------------- weld helpers ---------------- */
function idNum(id){const m=String(id||'').match(/(\d+)\s*$/);return m?parseInt(m[1],10):null}
function fmtId(n){return S.settings.prefix+String(n).padStart(Math.max(1,+S.settings.pad||1),'0')}
function nextId(){let mx=0;S.welds.forEach(w=>{const n=idNum(w.id);if(n!=null&&n>mx)mx=n});let n=mx+1;while(S.welds.some(w=>w.id===fmtId(n)))n++;return fmtId(n)}
function getW(u){return S.welds.find(w=>w.uid===u)}
function weldTypeCode(j){return ({'Fillet':'FW','Groove':'BW','Butt':'BW','Fillet + Groove':'FW&BW','Plug / Slot':'PW','Other':'OTH','TBC':'TBC'})[j]||'TBC'}
function sortWelds(a){return a.slice().sort((x,y)=>{const nx=idNum(x.id),ny=idNum(y.id);if(nx!=null&&ny!=null&&nx!==ny)return nx-ny;return String(x.id).localeCompare(String(y.id))})}
function blankWeld(sheet,target){
  return {uid:uid(),id:nextId(),sheet,location:'',items:'',jointType:'Fillet',style:'fillet',process:'',size:S.settings.defaultSize,sizeBasis:S.settings.defaultSize?'Drawing note (6mm U.O.S.) - verify':'',
    length:'',lengthBasis:'',qty:1,qtyVerified:false,groupType:'Individual',drawingRef:'',matA:'',matB:'',thk:'',pipeOD:'',
    wps:'',wps2:'',wpsOverride:false,wpsOverrideReason:'',vt:'',mt:'',pt:'',rt:'',ut:'',engConf:false,engConfNote:'',origin:'USER',remarks:'',bomItem:'',ptsPer:1,
    symbol:{kind:'fillet',size:S.settings.defaultSize,bothSides:false,allAround:false,typ:false},bubble:null,targets:target?[target]:[]};
}
function blankWeldShape(){const w=blankWeld(1,null);w.id='';return w}
function wpsShort(no){return String(no||'').replace('AL-5627-WPS-','')}
function wpsLabel(w){if(!w.wps)return '';return w.wps2?w.wps+'/'+wpsShort(w.wps2):w.wps}
/* v2.60: W gom từ Bóc 3D, xem 56_v2.60_gom_w_pos.js */
function posOn(){return !!(S.weldMap&&S.weldMap.pos)}
function nhKey(w){return w.nh?w.id+'\u0001'+w.nh:'u'+w.uid}
function wCount(L){return new Set((L||[]).map(nhKey)).size}
function ptsText(q){q=+q||1;return q+(q>1?' points':' point')}

/* ---------------- WPS applicability (never assigns, only checks) ---------------- */
function parseThk(t){const n=String(t||'').replace(/,/g,' ').match(/\d+(\.\d+)?/g);return n?n.map(Number):[]}
function matInfo(name){return S.materials.find(m=>m.name.trim().toLowerCase()===String(name||'').trim().toLowerCase())}
function rng(a){const lo=a&&a[0],hi=a&&a[1];return lo==null&&hi==null?'chưa có':hi==null?'>= '+lo:lo==null?'<= '+hi:lo+' ~ '+hi}
function wpsCheckOne(w,no){
  const r={status:'NONE',msgs:[]};
  const d=S.wpsDb.find(x=>x.no===no);
  if(!d){r.status='TBC';r.msgs.push(no+': không có trong danh mục WPS kết cấu.');return r}
  let tbc=false,bad=false;const P=wpsShort(no)+': ';
  const mats=[w.matA,w.matB].filter(Boolean);
  if(!mats.length){tbc=true;r.msgs.push(P+'chưa nhập vật liệu.')}
  mats.forEach(m=>{const mi=matInfo(m);
    if(!mi){tbc=true;r.msgs.push(P+`vật liệu "${m}" chưa có trong bảng nhóm vật liệu.`);return}
    if(!mi.confirmed||!mi.group){tbc=true;r.msgs.push(P+`nhóm vật liệu ${m} CHƯA XÁC NHẬN.`);return}
    if(d.groups.indexOf(mi.group)<0&&d.groups[0]!=='Q235B+SS'){bad=true;r.msgs.push(P+`${m} (${mi.group}) nằm ngoài base metal "${d.base}".`)}});
  if(d.groups[0]==='Q235B+SS'){tbc=true;r.msgs.push(P+'S04 chỉ dùng cho mối hàn Q235B với inox.')}
  const isG=/Groove|Butt/.test(w.jointType);const th=parseThk(w.thk);
  if(isG){if(!th.length){tbc=true;r.msgs.push(P+'chưa nhập chiều dày, không kiểm được phạm vi groove '+rng(d.groove)+' mm.')}
    else if(!wpsGrooveCo(d)){tbc=true;r.msgs.push(P+'chưa có phạm vi Groove, chưa kiểm được chiều dày.')}
    else th.forEach(t=>{const lo=d.groove[0],hi=d.groove[1];if((lo!=null&&t<lo)||(hi!=null&&t>hi)){bad=true;r.msgs.push(P+`chiều dày ${t} mm ngoài phạm vi groove ${rng(d.groove)} mm.`)}})}
  if(w.jointType==='TBC'||!w.jointType){tbc=true;r.msgs.push(P+'loại mối hàn chưa xác nhận.')}
  const od=parseFloat(w.pipeOD);if(od){const o=d.odRange;if((o[0]!=null&&od<o[0])||(o[1]!=null&&od>o[1])){bad=true;r.msgs.push(P+`OD ống ${od} mm ngoài phạm vi "${d.od}".`)}}
  if(w.process&&!wpsProcOk(w.process,d.process,w)){bad=true;r.msgs.push(P+`quy trình hàn "${w.process}" khác WPS "${d.process}".`)}
  r.status=bad?'NOT SUPPORTED':tbc?'TBC':'SUPPORTED';
  if(r.status==='SUPPORTED')r.msgs.unshift(P+'vật liệu, chiều dày, quy trình nằm trong phạm vi WPS register (chờ Welding Engineer duyệt).');
  return r;
}
function wpsProcOk(proc,dproc,w){if(proc===dproc)return true;if(w.wps2){const a=S.wpsDb.find(x=>x.no===w.wps),b=S.wpsDb.find(x=>x.no===w.wps2);if(a&&b&&[a.process,b.process].includes(proc))return true}return false}
function wpsCheck(w){
  if(!w.wps)return {status:'NONE',msgs:['Chưa gán WPS - WPS TO BE CONFIRMED.']};
  const list=[w.wps].concat(w.wps2?[w.wps2]:[]);const rs=list.map(n=>wpsCheckOne(w,n));
  const order={'NOT SUPPORTED':3,'TBC':2,'NONE':1,'SUPPORTED':0};
  const worst=rs.reduce((a,r)=>order[r.status]>order[a]?r.status:a,'SUPPORTED');
  return {status:worst,msgs:[].concat(...rs.map(r=>r.msgs))};
}
/* WPS có phạm vi Groove để kiểm: có số, hoặc WPS ghi rõ không giới hạn */
function wpsGrooveCo(d){const g=d&&d.groove||[];return g[0]!=null||g[1]!=null||/unlimited|all\s*size|không\s*giới\s*hạn/i.test(String(d&&d.grooveTxt||''))}
/* ô Groove để xem: số nếu đọc được, không thì đúng chữ ghi trong WPS, không có gì thì nói chưa đọc được */
function wpsGrooveHien(d){const g=d&&d.groove||[];return g[0]!=null||g[1]!=null?rng(g):String(d&&d.grooveTxt||'').trim()||'chưa đọc được'}
let wpsThem=()=>[]; // gán ở js/57
function wcLabel(s){return s==='NONE'?'WPS TO BE CONFIRMED':s==='TBC'?'TO BE CONFIRMED':s}

/* ---------------- point count vs BOM quantity ----------------
   Expected points of a weld = BOM QTY of its reference item x points per piece (default 1).
   Reference item = w.bomItem, or (auto) the first item number in the Item field ("12-13" -> 12).
   If several welds use the same reference item and the same points/piece (e.g. Item 12 split over
   W14 on sheet 3 and W18 on sheet 4), their points are added and compared with the BOM together.
   Welds that share a reference item AND points/piece are always checked as one group (sum of points),
   e.g. W6 + W7 = both ends of each Item 8 pipe -> 2 points/piece. The tool only reports; it never changes qty or BOM. */
function autoBomItem(w){const t=itemNums(w)[0]||'';const m=t.match(/^\d+(?:\.\d+)?@\d+$/)||String(w.items||'').match(/\d+/);return m?m[0]:''}
function bomRefItem(w){if(w.bomItem==='-')return '-';return String(w.bomItem||autoBomItem(w)).trim()}
function bomInScope(b,sheet){return !b.sheets||sheet==null||bomSheetSet(b.sheets).has(+sheet)}
function bomRow(item,sheet){{const m=String(item==null?'':item).trim().match(/^(.+?)@(\d+)$/);if(m){item=m[1];sheet=+m[2]}}let c=(S.bom||[]).filter(b=>String(b.item).trim()===String(item).trim());{const m2=!c.length&&String(item).trim().match(/^(\d+)\.(\d+)$/);if(m2){const c2=(S.bom||[]).filter(b=>String(b.item).trim()===m2[1]&&b.sheets&&bomSheetSet(b.sheets).has(+m2[2]));if(c2.length)return c2[0]}}if(sheet==null)return c[0];return c.find(b=>b.sheets&&bomInScope(b,sheet))||c.find(b=>!b.sheets)}
function itemNums(w){return itemsX(w.items).split(/\s*[-;,()]+\s*/).map(x=>x.trim()).filter(Boolean)}
/* v2.21: ô Item chia theo dấu "-" ngoài ngoặc thành các phía, vd "(3;2)-(9;4;10)" -> [[3,2],[9,4,10]].
   Các item cùng một phía có từ 2 item trở lên (trong ngoặc, hoặc có >=2 phía) cùng chia số point của mối hàn:
   tổng (QTY dùng hoặc QTY BOM) × point/chi tiết của các item đó phải bằng số point của mối hàn. */
function itemSides(w){const t=itemsX(w.items),parts=[];let d=0,cur='';
  for(const c of t){if(c==='(')d++;if(c===')')d=Math.max(0,d-1);if(c==='-'&&d===0){parts.push(cur);cur=''}else cur+=c}parts.push(cur);
  return parts.map(p=>({paren:/[()]/.test(p),items:p.split(/\s*[-;,()]+\s*/).map(x=>x.trim()).filter(Boolean)})).filter(p=>p.items.length)}
function bomK(b,s){return s===1?b:b+s}
function bomSlotOn(w,s){if(s===1)return true;const v=w['bomOn'+s];return v==null?true:!!v}
function bomOn3(w){return bomSlotOn(w,3)}
function bomNSlots(w){let n=Math.max(1,new Set(itemNums(w)).size);for(let s=n+1;s<=n+30;s++){const v=w[bomK('bomItem',s)];if(v&&v!=='-')n=s}return n}
function bomSlotItemRaw0(w,s){if(s===1)return bomRefItem(w);if(s>bomNSlots(w))return '';const v=w[bomK('bomItem',s)];if(v==='-')return '-';if(v)return String(v).trim();
  const used=[];for(let t=1;t<s;t++)used.push(bomSlotItemRaw(w,t));
  const o=itemNums(w).find(x=>!used.includes(x)&&/^[\w.]+(@\d+)?$/.test(x)&&(S.bom||[]).some(b=>String(b.item).trim()===x.replace(/@\d+$/,'')));return o||''}
function bomSlotItem(w,s){if(s>1&&!bomSlotOn(w,s))return '';return bomSlotItemRaw(w,s)}
function bomSlotUse(w,s){const n=parseInt(w[bomK('qtyUse',s)],10);return n>0?n:null}
function bomSlotPer(w,s){return Math.max(1,parseInt(w[bomK('ptsPer',s)],10)||1)}
function bomSlotTot(w,s){const v=w[bomK('ptsTot',s)];return v===true||v==='1'}
/* text of one item's share: "Item 2 dùng 2/2 × 6 = 12" or "Item 2 dùng 2/2: tổng 11" */
function bomPartTxt(p,ct){const q=p.use!=null?'dùng '+p.n+'/'+p.bq:'QTY '+p.bq;return p.tot?`Item ${p.it} ${q}: tổng ${p.exp}`:`Item ${p.it} ${q} × ${p.per}${ct?'/ct':''} = ${p.exp}`}
function bomSlotDup(w,s){const it=bomSlotItem(w,s);if(!it||it==='-')return false;for(let t=1;t<s;t++)if(bomSlotItem(w,t)===it)return true;return false}
function bomSlots(w){return Array.from({length:bomNSlots(w)},(_,i)=>i+1)}
/* nhóm item cùng chia point chứa slot s; null nếu slot s được đối chiếu riêng */
function bomGroup(w,s){const it=bomSlotItem(w,s);if(!it||it==='-'||bomSlotDup(w,s))return null;const sides=itemSides(w),side=sides.find(sd=>sd.items.includes(it));
  if(!side||side.items.length<2||!(sides.length>=2||side.paren))return null;
  const P=[];bomSlots(w).forEach(t=>{const x=bomSlotItem(w,t);if(!x||x==='-'||!side.items.includes(x)||bomSlotDup(w,t))return;const b=bomRow(x,w.sheet);if(!b||b.nonWelded)return;P.push({s:t,it:x,b})});
  if(P.length<2||!P.some(p=>p.s===s))return null;
  P.forEach(p=>{p.per=bomSlotPer(w,p.s);p.use=bomSlotUse(w,p.s);p.bq=+p.b.qty||0;p.n=p.use!=null?p.use:p.bq;p.tot=bomSlotTot(w,p.s);p.exp=p.tot?p.per:p.n*p.per;p.over=p.use!=null&&p.use>p.bq});
  const sum=P.reduce((a,p)=>a+p.exp,0),q=+w.qty||0,over=P.filter(p=>p.over);return {P,sum,q,over,ok:sum===q&&!over.length,lead:P[0].s}}
function bomPartner(w,s){if(s!=null)return bomGroup(w,s);for(const t of bomSlots(w)){const g=bomGroup(w,t);if(g)return g}return null}
/* every (weld, slot) that references `item` with `per` point/piece (checked as an item group sum) */
function bomRefs(item,per,row){const r=[];S.welds.forEach(o=>bomSlots(o).forEach(s=>{const x=bomSlotItem(o,s);if(!x||x==='-'||bomSlotDup(o,s))return;if(row){if(bomRow(x,o.sheet)!==row)return}else if(x!==item)return;if(bomSlotUse(o,s)==null&&!bomSlotTot(o,s)&&!bomGroup(o,s)&&(per==null||bomSlotPer(o,s)===per))r.push({w:o,s})}));return r}
/* (weld, slot) refs checked on their own: QTY dùng set, or items sharing the weld's points */
function bomOwnRefs(item,row){const r=[];S.welds.forEach(o=>bomSlots(o).forEach(s=>{const it=bomSlotItem(o,s);if(!it||it==='-'||bomSlotDup(o,s))return;if(row){if(bomRow(it,o.sheet)!==row)return}else if(it!==item)return;if(bomSlotUse(o,s)!=null||bomSlotTot(o,s)||bomGroup(o,s))r.push({w:o,s})}));return r}
function bomBlocksHtml(w){const N=bomNSlots(w),bo=bomOptList(w);let h='';
  if(N>1)h+=`<label></label><div class="small muted">${N} item trong ô Item → ${N} khối đối chiếu BOM. Các item cùng trong một ngoặc ( ; ) cùng chia số point của mối hàn.</div>`;
  for(let s=1;s<=N;s++){const k=b=>bomK(b,s),on=bomSlotOn(w,s);
    const au=s===1?autoBomItem(w):bomSlotItemRaw({...w,[k('bomItem')]:''},s);
    const sel=`<select data-k="${k('bomItem')}">${opt([['','Tự động'+(au?' (Item '+au+')':s===1?'':' (không có)')]].concat(bo).concat([['-','Không đối chiếu']]),w[k('bomItem')]||'')}</select>`;
    h+=`<label>Đối chiếu BOM${s>1?' (item '+s+')':''}</label>`+(s===1?sel:`<div class="row2"><label class="chk" title="Bật / tắt đối chiếu item này"><input type="checkbox" data-k="bomOn${s}" ${on?'checked':''}> Bật</label>${on?sel:'<span class="small muted">đang tắt</span>'}</div>`);
    if(!on)continue;
    const tt=bomSlotTot(w,s);h+=`<label>${tt?'Tổng point':'Point / 1 chi tiết'}</label><div class="row2"><input type="number" min="1" step="1" data-k="${k('ptsPer')}" value="${esc(w[k('ptsPer')]||1)}" style="width:60px"><select data-k="${k('ptsTot')}" title="Point nhập cho 1 chi tiết (nhân với QTY), hoặc là TỔNG point của cả số chi tiết dùng (vd 2 cây tổng 11 point)" style="width:auto"><option value="" ${tt?'':'selected'}>/ 1 chi tiết</option><option value="1" ${tt?'selected':''}>tổng cho QTY</option></select><input type="number" min="1" step="1" data-k="${k('qtyUse')}" value="${esc(w[k('qtyUse')]||'')}" placeholder="${(()=>{const r=bomRow(bomSlotItem(w,s),w.sheet);return r?r.qty:''})()}" style="width:56px" title="Số chi tiết của Item này mà mối hàn này dùng. Để trống = toàn bộ QTY BOM. Không được lớn hơn QTY BOM."><span class="small muted">QTY dùng</span></div>`;
    const bc=bomCheck(w,s);h+=`<label></label><div class="box ${bc.status==='OK'?'okb':bc.status==='SKIP'?'':'wrb'}" style="margin:0">${esc(bc.msg)}</div>`}
  return h}
function bomCheck(w,slot){slot=slot||1;
  {const pt=bomGroup(w,slot);if(pt){const me=pt.P.find(p=>p.s===slot),txt=pt.P.map(p=>bomPartTxt(p)).join(' + '),ov=pt.over.length?' '+pt.over.map(p=>`Item ${p.it}: QTY dùng ${p.use} lớn hơn QTY BOM ${p.bq}.`).join(' '):'';
    return {status:pt.ok?'OK':'BAD',item:me.it,b:me.b,per:me.per,tot:me.tot,exp:me.exp,q:pt.q,bq:me.bq,slot,use:me.use,grp:[w.id],gsum:pt.q,partner:true,lead:pt.lead===slot,
      msg:pt.ok?`${txt} = ${pt.sum} point = ${w.id} ${pt.q} point. Khớp (${pt.P.length} item cùng chia point của ${w.id}).`:pt.sum===pt.q?`${txt} = ${pt.sum} point.${ov} Kiểm tra lại QTY dùng hoặc BOM.`:`${txt} = ${pt.sum} point, nhưng ${w.id} có ${pt.q} point.${ov} Kiểm tra lại số point, QTY dùng hoặc Point.`}}}
  const item=bomSlotItem(w,slot),L=slot===1?'':'(item '+slot+') ';
  if(slot>1&&!bomSlotOn(w,slot))return {status:'SKIP',item:'',slot,msg:'Item thứ '+slot+': đang tắt.'};
  if(item==='-')return {status:'SKIP',item,slot,msg:L+'Không đối chiếu BOM (người dùng chọn).'};
  if(!item)return slot===1?{status:'NA',item,slot,msg:'Chưa có Item để đối chiếu BOM (nhập Item, vd 12-13).'}:{status:'SKIP',item,slot,msg:'Item thứ '+slot+': không có (hoặc không có trong BOM).'};
  if(bomSlotDup(w,slot))return {status:'SKIP',item,slot,msg:'Item thứ '+slot+' trùng item đã đối chiếu.'};
  const b=bomRow(item,w.sheet);if(!b)return {status:'NA',item,slot,msg:`Item ${item} không có trong BOM (bước B)`+((S.bom||[]).some(x=>String(x.item).trim()===item)?` của tờ ${w.sheet}.`:'.')};
  const per=bomSlotPer(w,slot),bq=+b.qty||0,use=bomSlotUse(w,slot),tot=bomSlotTot(w,slot),exp=tot?per:(use!=null?use:bq)*per,q=+w.qty||0;
  if(tot&&!b.nonWelded){const n=use!=null?use:bq,base3={item,b,per,tot,exp,q,bq,slot,use,grp:[w.id],gsum:q},pre=`Item ${item}: ${use!=null?'dùng '+use+'/'+bq:'QTY '+bq} chi tiết, tổng ${per} point`;
    if(use!=null&&use>bq)return {...base3,status:'BAD',msg:`${pre}. QTY dùng ${use} lớn hơn QTY BOM ${bq}: kiểm tra lại QTY dùng hoặc BOM.`};
    return q===exp?{...base3,status:'OK',msg:`${pre} = ${w.id} ${q} point. Khớp.`}:{...base3,status:'BAD',msg:`${pre}, nhưng ${w.id} có ${q} point. Kiểm tra lại số point hoặc tổng point của Item.`}}
  if(use!=null&&!b.nonWelded){const base2={item,b,per,exp,q,bq,slot,use,grp:[w.id],gsum:q};if(use>bq)return {...base2,status:'BAD',msg:`Item ${item}: QTY dùng ${use} lớn hơn QTY BOM ${bq}. Kiểm tra lại QTY dùng hoặc BOM.`};return q===exp?{...base2,status:'OK',msg:`Item ${item}: dùng ${use}/${bq} chi tiết (BOM QTY ${bq}) × ${per} point/chi tiết = ${exp} point = ${q} point. Khớp.`}:{...base2,status:'BAD',msg:`Item ${item} (${b.desc}): dùng ${use}/${bq} chi tiết × ${per} point/chi tiết = ${exp} point, nhưng ${w.id} có ${q} point. Kiểm tra lại số point, QTY dùng hoặc Point / 1 chi tiết.`}}
  const base={item,b,per,exp,q,bq,slot};
  if(b.nonWelded)return {...base,status:'BAD',msg:`Item ${item} (${b.desc}) là chi tiết không hàn (bulông / U-bolt) theo BOM.`};
  const refs=bomRefs(item,per,b),grp=refs.map(r=>r.w);
  const gsum=grp.reduce((a,o)=>a+(+o.qty||0),0),gids=sortWelds(grp).map(o=>o.id);
  if(grp.length<2&&q===exp)return {...base,status:'OK',grp:gids,gsum,msg:`Item ${item}: BOM QTY ${bq} × ${per} point/chi tiết = ${exp} point = ${q} point. Khớp.`};
  if(grp.length>1&&gsum===exp)return {...base,status:'OK',grp:gids,gsum,msg:`Item ${item}: BOM QTY ${bq} × ${per} = ${exp} point, chia cho ${gids.join(' + ')} = ${gsum} point. Khớp.`};
  return {...base,status:'BAD',grp:gids,gsum,msg:`Item ${item} (${b.desc}): BOM QTY ${bq} × ${per} point/chi tiết = ${exp} point, nhưng ${w.id} có ${q} point`+(grp.length>1?` (nhóm ${gids.join(' + ')} = ${gsum} point)`:'')+'. Kiểm tra lại số point, Item đối chiếu hoặc BOM.'};
}

/* ---------------- per-weld QC ---------------- */
function weldIssues(w){
  const iss=[];
  if(S.welds.some(x=>x!==w&&x.id===w.id&&!(w.nh&&x.nh===w.nh)))iss.push({lvl:'WARNING',k:1,msg:'Trùng số mối hàn'});
  if(!w.bubble||!w.targets||!w.targets.length)iss.push({lvl:'WARNING',k:2,msg:'Chưa đặt vị trí trên bản vẽ'});
  if(!w.jointType||w.jointType==='TBC')iss.push({lvl:'WARNING',k:3,msg:'Loại mối hàn chưa xác nhận'});
  const wc=wpsCheck(w);
  if(!w.wps)iss.push({lvl:'WARNING',k:4,msg:'WPS TO BE CONFIRMED (chưa gán)'});
  else if(wc.status!=='SUPPORTED'&&!w.wpsOverride)iss.push({lvl:'WARNING',k:5,msg:'WPS '+(wc.status==='NOT SUPPORTED'?'NOT SUPPORTED':'TO BE CONFIRMED')+(w.wpsOverride?' (đã chấp nhận thủ công)':'')});
  if(!String(w.size||'').trim())iss.push({lvl:'WARNING',k:6,msg:'Thiếu kích thước mối hàn'});
  if(!NDT.some(k=>String(w[k]||'').trim()))iss.push({lvl:'WARNING',k:7,msg:'Chưa nhập yêu cầu NDT'});
  if(!w.qtyVerified)iss.push({lvl:'WARNING',k:8,msg:'Số lượng chưa xác nhận'});
  if(w.bubble&&outside(w))iss.push({lvl:'WARNING',k:9,msg:'Ký hiệu nằm ngoài khung bản vẽ'});
  const dl=dupLocation(w);if(dl)iss.push({lvl:'WARNING',k:10,msg:'Có thể trùng vị trí ('+dl+')'});
  if(w.itemsAuto)iss.push({lvl:'WARNING',k:11,msg:'Item '+w.items+' do máy gợi ý từ bóng số – chưa tự kiểm'});
  if(w.matAuto)iss.push({lvl:'WARNING',k:11,msg:'Vật liệu '+w.matA+' / '+w.matB+' lấy theo BOM – chưa xác nhận'});if(typeof szStale==='function'&&szStale(w))iss.push({lvl:'WARNING',k:6,msg:'Kích thước '+w.size+' còn theo quy tắc của loại hàn khác ('+String(w.sizeBasis).split(':')[0]+') trong khi loại hàn là '+w.jointType+' – bấm "Điền kích thước cho mối hàn" (bước B) hoặc sửa tay'});if(w.sizeAuto)iss.push({lvl:'WARNING',k:11,msg:'Kích thước hàn '+w.size+' do máy suy ra ('+(w.sizeBasis||'')+') – chưa xác nhận'});if(w.thkAuto)iss.push({lvl:'WARNING',k:11,msg:'Chiều dày / OD lấy theo BOM của Item '+w.items+' – chưa xác nhận'});
  if(w.lengthAuto)iss.push({lvl:'WARNING',k:11,msg:'Chiều dài hàn '+w.length+' lấy từ số DIM gần mũi tên – chưa xác nhận'});
  bomSlots(w).forEach(sl=>{const bc=bomCheck(w,sl);if(bc.partner&&!bc.lead)return;if(bc.status==='BAD'||bc.status==='NA')iss.push({lvl:'WARNING',k:12,msg:'Point / BOM: '+bc.msg})});
  return iss;
}
function weldStatus(w){const i=weldIssues(w);return i.some(x=>x.lvl==='ENG')?'ENG':i.length?'WARNING':'COMPLETE'}
function stLabel(s){return s==='ENG'?'ENG. CONF.':s}
function pageBox(sheet){const p=pageSizes[sheet]||pageSizes[extraTplPage(sheet)];if(p&&p.view)return {x0:p.view[0],y0:p.view[1],x1:p.view[2],y1:p.view[3]};return {x0:0,y0:0,x1:1191,y1:842}}
function outside(w){const b=pageBox(w.sheet),m=6;const pts=[w.bubble,...(w.targets||[])].filter(Boolean);return pts.some(p=>p.x<b.x0+m||p.x>b.x1-m||p.y<b.y0+m||p.y>b.y1-m)}
function norm(s){return String(s||'').toLowerCase().replace(/\s+/g,' ').trim()}
function dupLocation(w){
  for(const o of S.welds){if(o===w||o.sheet!==w.sheet)continue;
    for(const a of (w.targets||[]))for(const b of (o.targets||[]))if(Math.hypot(a.x-b.x,a.y-b.y)<4)return 'cùng điểm với '+o.id;
    if(w.items&&o.items&&norm(w.items)===norm(o.items)&&w.jointType===o.jointType&&norm(w.location)===norm(o.location))return 'cùng item / loại hàn với '+o.id;}
  return '';
}
const CHECKS=[[1,'Trùng số mối hàn (Duplicate Weld IDs)'],[2,'Mối hàn chưa có vị trí'],[3,'Mối hàn chưa có loại hàn'],[4,'Chưa gán WPS'],[5,'WPS chưa xác nhận phạm vi áp dụng'],[6,'Thiếu kích thước mối hàn'],[7,'Thiếu yêu cầu NDT'],[8,'Số lượng chưa xác nhận'],[9,'Ký hiệu nằm ngoài khung bản vẽ'],[10,'Có thể trùng vị trí mối hàn'],[11,'Giá trị máy tự điền chưa tự kiểm (Item / chiều dài / chiều dày)'],[12,'Số point lệch số lượng ITEM trong BOM']];
function validate(){
  const res=CHECKS.map(([k,t])=>{const hits=[];let lvl='COMPLETE';S.welds.forEach(w=>weldIssues(w).filter(i=>i.k===k).forEach(i=>{hits.push(w.id);if(i.lvl==='ENG')lvl='ENG';else if(lvl!=='ENG')lvl='WARNING'}));return {k,t,lvl,hits:[...new Set(hits)]}});
  const overall=res.some(r=>r.lvl==='ENG')?'ENG':res.some(r=>r.lvl==='WARNING')?'WARNING':'COMPLETE';
  return {res,overall};
}
