/* ================= v2.4: CAD model space = all sheets (frames) side by side =================
   While CAD mode is on (and "Tất cả khung" is ticked) the live sheets are laid out left to right in one
   coordinate space. Entities are edited in a combined model (cadModel). After every edit the model is split
   back into the per-sheet data S.cad[s] by the frame that holds the entity's centre, so anything dragged
   from one frame into another belongs to the new sheet (PDF / DXF / register). Weld marks keep per-sheet
   coordinates; moving one across a frame changes its sheet. Frames can be removed (S.delSheets) and restored. */
let cadModel=null,OVX=0,OVY=0;
const CAD_GAP=60;
function liveSheets(){const n=nPages(),d=new Set((S.delSheets||[]).map(Number)),a=[];for(let i=1;i<=n;i++)if(!d.has(i))a.push(i);return a}
function isDelSheet(s){return (S.delSheets||[]).map(Number).includes(+s)}
function shNo(s){const i=liveSheets().indexOf(+s);return i<0?String(s):String(i+1)}
/* S.weldMap.sum: các trang thêm ở cuối chỉ để in bảng chung, không tính vào số tờ của bản vẽ */
function shOf(s){const x=((S.weldMap||{}).sum||[]).map(Number),n=liveSheets().filter(i=>!x.includes(i)).length;return shNo(s)+' OF '+(x.includes(+s)?liveSheets().length:n)}
function cadModelWanted(){return !(S.cadCfg&&S.cadCfg.model===false)}
function cadData(k){return k==='M'?cadModel:S.cad[k]}
function cadModelLayout(){
  const off={},order=liveSheets();let X=0,H=0;
  order.forEach(s=>{const b=pageBox(s),w=b.x1-b.x0,h=b.y1-b.y0;off[s]={x:X-b.x0,y:-b.y0,x0:X,x1:X+w,w,h};X+=w+CAD_GAP;H=Math.max(H,h)});
  return {off,order,W:Math.max(1,X-CAD_GAP),H}}
function cadModelVp(L){const H=L.H;return {width:L.W,height:H,scale:1,transform:[1,0,0,-1,0,H],convertToViewportPoint:(x,y)=>[x,H-y],convertToPdfPoint:(vx,vy)=>[vx,H-vy]}}
function cadEntCopy(e,dx,dy){const n=JSON.parse(JSON.stringify(e));if(dx||dy)cadMoveEnts([n],dx,dy);else cadBBox(n);return n}
function cadSheetAtX(x){const M=cadModel;if(!M)return curSheet;let best=M.order[0],bd=1e18;
  for(const s of M.order){const o=M.off[s];if(x>=o.x0-CAD_GAP/2&&x<o.x1+CAD_GAP/2)return s;const d=Math.min(Math.abs(x-o.x0),Math.abs(x-o.x1));if(d<bd){bd=d;best=s}}return best}
function cadEntSheet(e){const b=e.bb;return cadSheetAtX((b[0]+b[2])/2)}
async function cadModelBuild(){
  S.cad=S.cad||{};const L=cadModelLayout();
  for(const s of L.order)if(!S.cad[s]){prog&&prog(0,'Chuyển tờ '+s+' sang CAD…');S.cad[s]=await cadConvert(s)}
  const M={ents:[],layers:{},next:1,cur:'0',edited:false,show:true,src:{file:'',shxText:0},off:L.off,order:L.order,W:L.W,H:L.H,vp:cadModelVp(L)};
  L.order.forEach(s=>{const c=S.cad[s],o=L.off[s];
    Object.keys(c.layers||{}).forEach(n=>{const a=c.layers[n];if(!M.layers[n])M.layers[n]={on:a.on,lock:a.lock};else{M.layers[n].on=M.layers[n].on||a.on;M.layers[n].lock=M.layers[n].lock&&a.lock}});
    c.ents.forEach(e=>{const n=cadEntCopy(e,o.x,o.y);n.id=M.next++;n._s=s;M.ents.push(n)});
    if(c.cur&&M.cur==='0')M.cur=c.cur;if(c.src){M.src.file=c.src.file;M.src.shxText+=c.src.shxText||0}});
  cadModel=M;cadUndoSt=[];cadRedoSt=[];cadSel.clear();if(typeof cadSelX!=='undefined')cadSelX.clear();return M;
}
/* split the model back into the per-sheet data; sheets in `touched` are marked edited */
function cadModelFlush(touched){
  const M=cadModel;if(!M)return;const per={};M.order.forEach(s=>per[s]=[]);
  M.ents.forEach(e=>{const s=cadEntSheet(e);e._s=s;per[s].push(e)});
  M.order.forEach(s=>{const o=M.off[s],c=S.cad[s]||(S.cad[s]={ents:[],layers:{},next:1,edited:false,show:true,src:{}});let id=1;
    c.ents=per[s].map(e=>{const n=cadEntCopy(e,-o.x,-o.y);delete n._s;n.id=id++;return n});c.next=id;
    c.layers=JSON.parse(JSON.stringify(M.layers));c.cur=M.cur;if(touched&&touched.has(s))c.edited=true});
}
function cadTouched(list){const t=new Set();(list||[]).forEach(e=>{if(e._s)t.add(e._s);if(e.bb)t.add(cadEntSheet(e))});return t}
function cadModelScrollTo(s){const M=cadModel,o=M&&M.off[s];if(!o)return;const v=$('viewer');v.scrollLeft=Math.max(0,o.x0*zoom-20);}
function cadFitAll(){if(!vp1)return;const v=$('viewer');zoom=Math.max(0.05,Math.min((v.clientWidth-34)/vp1.width,(v.clientHeight-34)/vp1.height));layoutPage();v.scrollLeft=0;v.scrollTop=0;scheduleRender()}
async function cadModelEnter(){
  await cadModelBuild();vp1=cadModel.vp;layoutPage();cadFitAll();
  log(`CAD: ${cadModel.order.length} khung (tờ ${cadModel.order.join(', ')}) xếp liền nhau, ${cadModel.ents.length} đối tượng. Kéo chi tiết / ô W từ khung này sang khung kia để đổi tờ.`,'OK');
}
async function cadModelLeave(){
  if(!cadModel)return;cadModelFlush();cadModel=null;cadUndoSt=[];cadRedoSt=[];
  const L=liveSheets();if(!L.includes(curSheet))curSheet=L[0]||1;await gotoSheet(curSheet,true);
}
/* overlay (weld marks, title blocks, WM tables) of every frame */
function cadModelOverlay(){
  const sv=$('overlay');while(sv.firstChild)sv.removeChild(sv.firstChild);const M=cadModel,keep=curSheet;
  try{M.order.forEach(s=>{curSheet=s;const o=M.off[s];OVX=o.x;OVY=o.y;drawOverlay1(true)})}finally{curSheet=keep;OVX=0;OVY=0}
  const g=svgEl('g',{'pointer-events':'none'});
  M.order.forEach((s,i)=>{const o=M.off[s],a=toView(o.x0,M.H),t=svgEl('text',{x:a.x+4,y:a.y+16,'font-size':14,'font-weight':'700',fill:'#0a7cff','font-family':'Arial'});
    t.textContent=`KHUNG ${i+1} / ${M.order.length}  (tờ PDF ${s}${sheetName(s)?' – '+sheetName(s):''})  ·  ${S.welds.filter(w=>w.sheet===s).length} W`;g.appendChild(t)});
  sv.appendChild(g);
}
function cadModelBg(ctx,W,H,sc){const M=cadModel;ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#8f9aa8';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff';
  M.order.forEach(s=>{const o=M.off[s];ctx.fillRect(Math.floor(o.x0*sc),Math.floor((M.H-o.h)*sc),Math.ceil(o.w*sc),Math.ceil(o.h*sc))})}
/* frame list: remove / restore frames */
async function cadDelFrames(list){
  list=(list||[]).map(Number).filter(s=>liveSheets().includes(s));if(!list.length)return toast('Tích chọn khung cần xóa','warn');
  if(list.length>=liveSheets().length)return toast('Phải còn ít nhất 1 khung','warn');
  const ws=sortWelds(S.welds.filter(w=>list.includes(w.sheet)));
  if(ws.length)return ask('Chưa xóa được khung',`<p>Khung (tờ ${list.join(', ')}) còn <b>${ws.length} ô mối hàn</b>: <b>${esc(ws.map(w=>w.id+' (tờ '+w.sheet+')').join(', '))}</b>.</p><p>Kéo các ô W này sang khung khác (trong CAD) hoặc xóa chúng trước, rồi xóa khung. Chương trình không tự xóa mối hàn.</p>`);
  const ne=cadModel?cadModel.ents.filter(e=>list.includes(cadEntSheet(e))).length:0;
  if(!await confirmBox('Xóa khung',`Xóa <b>${list.length} khung</b> (tờ PDF ${list.join(', ')})?<ul><li>Khung không còn hiện trong CAD và không xuất ra PDF / DXF.</li><li>Số tờ trong bảng Weld Map tự đánh lại (vd "1 OF ${liveSheets().length-list.length}").</li><li>${ne} nét CAD còn trong khung được giữ lại, khôi phục khung là thấy lại.</li></ul>Khôi phục ở mục <b>Khung (tờ)</b> trong tab CAD.`,'Xóa khung',true))return;
  if(cadModel)cadModelFlush();
  pushUndo();S.delSheets=[...new Set([...(S.delSheets||[]).map(Number),...list])].sort((a,b)=>a-b);
  if(cadModel){await cadModelBuild();vp1=cadModel.vp;layoutPage();cadFitAll()}
  if(!liveSheets().includes(curSheet))curSheet=liveSheets()[0];
  refreshAll();cadRefresh();log(`Đã xóa khung tờ ${list.join(', ')}. Còn ${liveSheets().length} khung: ${liveSheets().join(', ')}`,'OK');toast(`Đã xóa ${list.length} khung`,'ok');
}
async function cadRestoreFrame(s){
  if(cadModel)cadModelFlush();pushUndo();S.delSheets=(S.delSheets||[]).map(Number).filter(x=>x!==+s);
  if(cadModel){await cadModelBuild();vp1=cadModel.vp;layoutPage();cadFitAll()}
  refreshAll();cadRefresh();toast('Đã khôi phục khung tờ '+s,'ok');
}
function cadFramePanel(){
  const n=nPages(),L=liveSheets();
  return `<div class="subh">Khung (tờ) – ${L.length} / ${n} đang dùng</div>
  <table class="mini" style="margin:0 8px;width:calc(100% - 16px)"><thead><tr><th class="c">Chọn</th><th>Khung</th><th>Tờ</th><th class="r">Ô W</th><th class="r">Nét CAD</th><th></th></tr></thead><tbody>${Array.from({length:n},(_,i)=>{const s=i+1,del=isDelSheet(s),c=S.cad&&S.cad[s];
    const ne=cadModel&&!del?cadModel.ents.filter(e=>e._s===s).length:(c?c.ents.length:0);
    return `<tr style="${del?'opacity:.55':''}"><td class="c">${del?'':`<input type="checkbox" data-fsel="${s}">`}</td><td><b>${del?'đã xóa':shOf(s)}</b></td><td>${isExtra(s)?'<span class="chip" style="background:#0a7cff" title="Khung thêm, không có trang PDF gốc">thêm</span> ':''}${s}${sheetName(s)?' – '+esc(sheetName(s)):''}</td><td class="r">${S.welds.filter(w=>w.sheet===s).length}</td><td class="r">${ne}</td><td>${del?`<button class="sm" data-frest="${s}">Khôi phục</button>`:(cadModel?`<button class="sm" data-fgo="${s}">Tới</button>`:'')}</td></tr>`}).join('')}</tbody></table>
  <div class="pad" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px"><button class="sm pri" id="cpFrAdd">+ Thêm khung (template)</button><button class="sm" id="cpWmf">🧩 Khung mặc định</button><button class="sm dng" id="cpFrDel">Xóa khung đã chọn</button><label class="chk"><input type="checkbox" id="cpModel" ${cadModelWanted()?'checked':''}> Hiện tất cả khung liền nhau khi bấm CAD</label></div>
  <div class="pad small muted">Kéo nét CAD, ô W và mũi tên từ khung này sang khung kia: thả vào khung nào thì thuộc tờ đó (bảng Weld Map, PDF, DXF tự cập nhật). Khung còn ô W thì phải chuyển ô W đi trước khi xóa.</div>`;
}
function cadFramePanelWire(host){
  const g=id=>host.querySelector('#'+id);
  if(g('cpFrAdd'))g('cpFrAdd').onclick=()=>frameAddDialog();
  if(g('cpFrDel'))g('cpFrDel').onclick=()=>cadDelFrames([...host.querySelectorAll('[data-fsel]')].filter(c=>c.checked).map(c=>+c.dataset.fsel));
  host.querySelectorAll('[data-frest]').forEach(b=>b.onclick=()=>cadRestoreFrame(+b.dataset.frest));
  host.querySelectorAll('[data-fgo]').forEach(b=>b.onclick=()=>{curSheet=+b.dataset.fgo;cadModelScrollTo(curSheet);renderSheetSel&&renderSheetSel()});
  if(g('cpModel'))g('cpModel').onchange=async e=>{S.cadCfg=S.cadCfg||{};S.cadCfg.model=e.target.checked;markDirty();if(cadMode){await cadToggle(false);await cadToggle(true)}};
}
