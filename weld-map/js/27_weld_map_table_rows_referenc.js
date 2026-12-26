/* ---------------- Weld Map table rows (reference format) ---------------- */
function wpsCell(w){return w.wps?wpsLabel(w):'TBC'}
/* v2.28.4: bảng Weld Map in Item không có "@tờ" (1-1@1 -> 1-1); dữ liệu vẫn giữ để đối chiếu BOM */
function itemDisp(t){return String(t==null?'':t).replace(/@\d+/g,'').trim()}
function wmRows(scope,sheet){
  const list=sortWelds(S.welds.filter(w=>scope==='all'||!sheet||w.sheet===+sheet));
  const rg=scope==='all'&&sheet&&S.tables[sheet]&&S.tables[sheet].rng,L=rg?list.slice(rg[0],rg[1]):list; // rng: bảng dài chia nhiều trang
  return L.map(w=>({w,cells:[itemDisp(w.items)||'-',w.id,weldTypeCode(w.jointType),wpsCell(w),w.vt||'',w.mt||'',w.pt||'',w.rt||'',w.ut||'',shOf(w.sheet),ptsText(w.qty)]}));
}

/* ---------------- annotation geometry (one generator for screen AND PDF) ---------------- */
function boxSize(w){const k=+S.settings.scale||1,fs=7.5*k,len=String(w.id||'?').length;return {k,fs,bw:Math.max(14*k,len*fs*0.62+6*k),bh:12*k}}
function annoPrims(w,opt){
  opt=opt||{};const P=[];if(!w.bubble)return P;
  const st=S.settings,{k,fs,bw,bh}=boxSize(w),col=opt.color||st.color||'#000000',b=w.bubble,hw=bw/2,hh=bh/2,lw=0.8*k;
  (w.targets||[]).forEach((t,i)=>{
    const dx=t.x-b.x,dy=t.y-b.y,d=Math.hypot(dx,dy);if(d<1)return;const ux=dx/d,uy=dy/d;
    const te=Math.min(Math.abs(ux)>1e-6?hw/Math.abs(ux):1e9,Math.abs(uy)>1e-6?hh/Math.abs(uy):1e9);if(d<=te+2*k)return;
    const sx=b.x+ux*te,sy=b.y+uy*te,ah=6.5*k,aw=1.9*k,bx=t.x-ux*ah,by=t.y-uy*ah;
    P.push({t:'line',x1:sx,y1:sy,x2:bx,y2:by,w:lw,c:col,role:'leader',i});
    P.push({t:'poly',pts:[[t.x,t.y],[bx-uy*aw,by+ux*aw],[bx+uy*aw,by-ux*aw]],fill:col,c:col,w:0.3,role:'arrow',i});
  });
  P.push({t:'rect',x:b.x-hw,y:b.y-hh,w:bw,h:bh,c:col,w2:lw*1.15,fill:'#ffffff',role:'box'});
  P.push({t:'text',x:b.x,y:b.y-fs*0.36,s:String(w.id||'?'),size:fs,bold:true,anchor:'middle',c:col});
  const under=[];if(st.showPts)under.push('('+(+w.qty||1)+(posOn()?' POS)':'Point)'));if(w.groupType==='Typical group'||(w.symbol&&w.symbol.typ))under.push('TYP');
  if(under.length)P.push({t:'text',x:b.x,y:b.y-hh-6.2*k,s:under.join(' '),size:5.8*k,anchor:'middle',c:col});
  const sy=w.symbol||{};
  if(st.showSymbols&&sy.kind&&sy.kind!=='none'){
    const x0=b.x+hw,L=24*k,y=b.y,xs=x0+11*k,h=4.6*k,l2=lw*0.9;
    P.push({t:'line',x1:x0,y1:y,x2:x0+L,y2:y,w:l2,c:col});
    if(sy.allAround)P.push({t:'circle',x:x0+1.6*k,y,r:1.6*k,c:col,w:l2,fill:null});
    (sy.bothSides?[-1,1]:[-1]).forEach(sg=>{
      if((sy.kind==='fillet')||(sy.kind==='fillet+bevel'&&sg===-1&&false))P.push({t:'poly',pts:[[xs,y],[xs,y+sg*h],[xs+h,y]],fill:null,c:col,w:l2});
      if(sy.kind==='bevel'){P.push({t:'line',x1:xs,y1:y,x2:xs,y2:y+sg*h,w:l2,c:col});P.push({t:'line',x1:xs+h*0.8,y1:y+sg*h,x2:xs,y2:y,w:l2,c:col})}
      if(sy.kind==='vgroove'){P.push({t:'line',x1:xs-h*0.6,y1:y+sg*h,x2:xs,y2:y,w:l2,c:col});P.push({t:'line',x1:xs+h*0.6,y1:y+sg*h,x2:xs,y2:y,w:l2,c:col})}
    });
    if(sy.kind==='fillet+bevel'){P.push({t:'line',x1:xs,y1:y,x2:xs,y2:y-h,w:l2,c:col});P.push({t:'line',x1:xs+h*0.8,y1:y-h,x2:xs,y2:y,w:l2,c:col});P.push({t:'poly',pts:[[xs,y],[xs,y-h],[xs+h,y]],fill:null,c:col,w:l2})}
    if(sy.size)P.push({t:'text',x:xs-1.2*k,y:y-h*0.85,s:String(sy.size),size:4.4*k,anchor:'end',c:col});
    if(sy.bothSides&&sy.size)P.push({t:'text',x:xs-1.2*k,y:y+h*0.25,s:String(sy.size),size:4.4*k,anchor:'end',c:col});
  }
  return P;
}
/* Weld Map title block (top-left corner stored in PDF coords) */
function tbPrims(sheet,force){
  const t=S.titleBlocks[sheet];if(!force&&(!t||!t.show))return [];const pos=t||DEFAULT_TB[sheet]||{x:60,y:200};
  const W=250,H=74,x=pos.x,y=pos.y,c='#0f2744',P=[],st=S.weldMap.reviewStatus;
  P.push({t:'rect',x,y:y-H,w:W,h:H,c,w2:1,fill:'#ffffff'});
  P.push({t:'rect',x,y:y-14,w:W,h:14,c,w2:1,fill:'#0f2744'});
  P.push({t:'text',x:x+W/2,y:y-10.3,s:'WELD MAP - STRUCTURE',size:8,bold:true,anchor:'middle',c:'#ffffff'});
  const rows=[['WELD MAP No.',S.weldMap.no+'  Rev. '+S.weldMap.rev],['BASE DRAWING',S.drawing.no+'  Rev. '+S.drawing.rev],['TITLE',S.drawing.title],['SHEET',shOf(sheet)+'     WELDS ON SHEET: '+S.welds.filter(w=>w.sheet===sheet).length],
    ['PREPARED / CHECKED',(S.weldMap.preparedBy||'-')+' / '+(S.weldMap.checkedBy||'-')+(S.weldMap.date?'   '+S.weldMap.date:'')]];
  rows.forEach((r,i)=>{const yy=y-14-(i+1)*12;P.push({t:'line',x1:x,y1:yy,x2:x+W,y2:yy,w:0.4,c});
    P.push({t:'text',x:x+3,y:yy+3.6,s:r[0],size:5,anchor:'start',c:'#5d6b7b'});
    P.push({t:'text',x:x+58,y:yy+3.6,s:r[1],size:i===4?5.6:6,bold:i===4||i===0,anchor:'start',c,maxW:W-61})});
  P.push({t:'line',x1:x+55,y1:y-14,x2:x+55,y2:y-H,w:0.4,c});
  return P;
}
/* Weld Map table drawn on a sheet (reference format) */
const TBL_FS=5.2,TBL_RH=8.6,TBL_HH=15,TBL_TH=10;
/* table size settings per sheet: k = overall scale, fs = font (pt at k=1), rh = row height (pt at k=1), cols = column widths (pt at k=1) */
function tblCols(t){return WM_COLS.map((c,i)=>{const v=t&&t.cols?+t.cols[i]:0;return v>0?v:c[1]})}
function tblG(t){
  const k=Math.min(4,Math.max(0.3,+(t&&t.k)||1)),fs0=Math.min(14,Math.max(3,+(t&&t.fs)||TBL_FS)),rh0=Math.max(fs0*1.25,+(t&&t.rh)||TBL_RH);
  const fs=fs0*k,rh=rh0*k,hh=Math.max(TBL_HH,fs0*2.9)*k,th=Math.max(TBL_TH,fs0*1.15*1.25+3.5)*k,cols=tblCols(t).map(v=>v*k);
  return {k,fs,rh,hh,th,cols,W:cols.reduce((a,c)=>a+c,0),fs0,rh0};
}
function tableSizeOld(sheet){const t=S.tables[sheet];if(!t)return {w:0,h:0};const n=wmRows(t.scope,sheet).length,G=tblG(t);return {w:G.W,h:G.th+G.hh+Math.max(1,n)*G.rh+G.rh}}
function tablePrimsOld(sheet,force){
  const t=S.tables[sheet];if(!t||(!force&&!t.show))return [];
  const rows=wmRows(t.scope,sheet),P=[],c='#000000',x0=t.x,y0=t.y,G=tblG(t),W=G.W,fs=G.fs,k=G.k;
  const {h:H}=tableSize(sheet),mid=h=>h/2+fs*0.35;
  P.push({t:'rect',x:x0,y:y0-H,w:W,h:H,c,w2:0.8*Math.min(k,1.5),fill:'#ffffff'});
  P.push({t:'text',x:x0+W/2,y:y0-(G.th/2+fs*1.15*0.35),s:'WELD MAP'+(t.scope==='all'?' (ALL SHEETS)':' - SHEET '+shOf(sheet)),size:fs*1.15,bold:true,anchor:'middle',c,maxW:W-4});
  let y=y0-G.th;P.push({t:'line',x1:x0,y1:y,x2:x0+W,y2:y,w:0.6,c});
  let x=x0;WM_COLS.forEach((col,ci)=>{const L=col[0].split('\n'),cw=G.cols[ci];L.forEach((s,i)=>P.push({t:'text',x:x+cw/2,y:y-(L.length===1?mid(G.hh):G.hh/2-fs*0.575+fs*0.35+i*fs*1.15),s,size:fs,bold:true,anchor:'middle',c,maxW:cw-1}));x+=cw});
  y-=G.hh;P.push({t:'line',x1:x0,y1:y,x2:x0+W,y2:y,w:0.6,c});
  rows.forEach(r=>{x=x0;r.cells.forEach((s,i)=>{const cw=G.cols[i];P.push({t:'text',x:x+cw/2,y:y-mid(G.rh),s:String(s),size:fs,bold:i===1,anchor:'middle',c:(i===3&&/TBC/.test(s))||(i===2&&s==='TBC')?'#b0122b':c,maxW:cw-2});x+=cw});
    y-=G.rh;P.push({t:'line',x1:x0,y1:y,x2:x0+W,y2:y,w:0.3,c})});
  if(!rows.length){P.push({t:'text',x:x0+W/2,y:y-mid(G.rh),s:'(no welds)',size:fs,anchor:'middle',c});y-=G.rh;P.push({t:'line',x1:x0,y1:y,x2:x0+W,y2:y,w:0.3,c})}
  const tp=rows.reduce((a,r)=>a+(+r.w.qty||0),0);
  P.push({t:'text',x:x0+3*k,y:y-mid(G.rh),s:`TOTAL: ${rows.length} WELD No. / ${tp} POINTS. NDT AS PER APPROVED ITP (BLANK = NOT ENTERED). TBC = TO BE CONFIRMED.`,size:fs*0.95,anchor:'start',c,maxW:W-6*k});
  x=x0;G.cols.forEach((cw,i)=>{if(i)P.push({t:'line',x1:x,y1:y0-G.th,x2:x,y2:y,w:0.4,c});x+=cw});
  return P;
}
function tableOutside(sheet){const t=S.tables[sheet];if(!t||!t.show)return false;const b=pageBox(sheet),z=tableSize(sheet);return t.x<b.x0||t.x+z.w>b.x1||t.y>b.y1||t.y-z.h<b.y0}

/* ---------------- SVG overlay ---------------- */
const NS='http://www.w3.org/2000/svg';
function svgEl(tag,a){const e=document.createElementNS(NS,tag);for(const k in a)if(a[k]!=null)e.setAttribute(k,a[k]);return e}
function primToSvg(p){
  if(p.t==='line'){const a=toView(p.x1,p.y1),b=toView(p.x2,p.y2);return svgEl('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:p.c,'stroke-width':p.w})}
  if(p.t==='poly')return svgEl('polygon',{points:p.pts.map(q=>{const v=toView(q[0],q[1]);return v.x+','+v.y}).join(' '),fill:p.fill||'none',stroke:p.c,'stroke-width':p.w});
  if(p.t==='circle'){const v=toView(p.x,p.y);return svgEl('circle',{cx:v.x,cy:v.y,r:p.r,fill:p.fill||'none',stroke:p.c,'stroke-width':p.w})}
  if(p.t==='rect'){const a=toView(p.x,p.y+p.h);return svgEl('rect',{x:a.x,y:a.y,width:p.w,height:p.h,fill:p.fill||'none',stroke:p.c,'stroke-width':p.w2})}
  if(p.t==='text'){const v=toView(p.x,p.y);const e=svgEl('text',{x:v.x,y:v.y,'font-size':p.size,'font-family':'Helvetica, Arial, sans-serif','font-weight':p.bold?'700':'400','text-anchor':p.anchor||'start',fill:p.c});
    let t=String(p.s);if(p.maxW){const cw=p.size*(p.bold?0.58:0.53);if(t.length*cw>p.maxW)t=t.slice(0,Math.max(1,Math.floor(p.maxW/cw)-2))+'..'}e.textContent=t;return e}
}
function drawOverlay(){if(cadModel&&cadMode&&vp1){cadModelOverlay();return}drawOverlay1(false)}
function drawOverlay1(keep){
  const sv=$('overlay');if(!keep)while(sv.firstChild)sv.removeChild(sv.firstChild);if(!vp1)return;
  try{tblGuard(curSheet)}catch(e){console.error(e)}
  [['tb',tbPrims(curSheet)],['tbl',tablePrims(curSheet)]].forEach(([k,P])=>{if(!P.length)return;const g=svgEl('g',{'data-blk':k,class:'hit'});P.forEach(p=>g.appendChild(primToSvg(p)));sv.appendChild(g)});
  const T=S.tables[curSheet];if(T&&T.show){const z=tableSize(curSheet),c=toView(T.x+z.w,T.y-z.h),hs=7/Math.max(zoom,0.3);
    const g=svgEl('g',{'data-blk':'tblrs',class:'hit rsz'});g.appendChild(svgEl('rect',{x:c.x-hs,y:c.y-hs,width:hs,height:hs,fill:'#0a7cff',stroke:'#fff','stroke-width':0.6/Math.max(zoom,0.3)}));
    const tl=svgEl('title',{});tl.textContent='Kéo để phóng to / thu nhỏ bảng Weld Map';g.appendChild(tl);sv.appendChild(g)}
  S.welds.filter(w=>w.sheet===curSheet&&w.bubble).forEach(w=>{
    const sel=w.uid===selUid||(typeof cadSelX!=='undefined'&&cadMode&&cadSelX.has('w:'+w.uid)),g=svgEl('g',{'data-uid':w.uid}),{bw,bh}=boxSize(w),v=toView(w.bubble.x,w.bubble.y);
    if(sel)g.appendChild(svgEl('rect',{x:v.x-bw/2-4,y:v.y-bh/2-4,width:bw+8,height:bh+8,rx:3,fill:'rgba(10,124,255,.16)'}));
    annoPrims(w,{color:sel?'#0a7cff':null}).forEach(p=>{const e=primToSvg(p);if(p.role==='leader'){const h=e.cloneNode();h.setAttribute('stroke','transparent');h.setAttribute('stroke-width',5);g.appendChild(h)}g.appendChild(e)});
    g.appendChild(svgEl('rect',{x:v.x-bw/2,y:v.y-bh/2,width:bw,height:bh,fill:'transparent',class:'hit','data-drag':'bubble'}));
    if(sel)(w.targets||[]).forEach((t,i)=>{const tv=toView(t.x,t.y);g.appendChild(svgEl('circle',{cx:tv.x,cy:tv.y,r:3.2,fill:'rgba(10,124,255,.35)',stroke:'#0a7cff','stroke-width':0.6,class:'tgt','data-drag':'target','data-i':i}))});
    else{const st=weldStatus(w);if(st!=='COMPLETE')g.appendChild(svgEl('circle',{cx:v.x+bw/2,cy:v.y-bh/2,r:1.8,fill:st==='ENG'?'#d0021b':'#e08a00',class:'scr'}))}
    sv.appendChild(g);
  });
}

/* ---------------- viewer interaction ---------------- */
let drag=null;
const MODES={select:['CHỌN / KÉO','Kéo ô W để dời ô (thả lên ô W khác = gộp ô), kéo chấm xanh ở đầu mũi tên để dời mũi tên (thả lên ô W khác = chuyển mũi tên sang ô đó). Kéo chỗ trống để di chuyển bản vẽ, lăn chuột để phóng to.'],
  add:['THÊM MỐI HÀN','Bấm đúng vị trí hàn (đầu mũi tên). Ô W tự đánh số và tự đặt vào chỗ trống, kéo để chỉnh. Esc = thôi.'],
  leader:['THÊM MŨI TÊN','Bấm thêm vị trí khác của mối hàn đang chọn (cùng số W). Esc = xong.'],
  place:['ĐẶT MỐI HÀN','Bấm vị trí hàn cho mối hàn đang chọn. Esc = thôi.']};
function setMode(m){
  mode=m;const map={select:'mSelect',add:'mAdd',leader:'mLeader',place:'mPlace'};
  Object.values(map).forEach(id=>$(id).classList.remove('on'));$(map[m]).classList.add('on');
  $('viewer').classList.toggle('add',m!=='select');
  $('modeLbl').textContent=MODES[m][0]+(m!=='select'&&getW(selUid)&&m!=='add'?' – '+getW(selUid).id:'');$('modeHint').textContent=MODES[m][1];
}
function autoBubble(t){
  const c=$('pdfCanvas');let ctx=null;try{ctx=c.getContext('2d')}catch(e){}
  const sx=c.width/vp1.width,sy=c.height/vp1.height,R=10*(+S.settings.scale||1)+3;
  const others=S.welds.filter(w=>w.sheet===curSheet&&w.bubble).map(w=>toView(w.bubble.x,w.bubble.y));
  const tv=toView(t.x,t.y);let best=null;
  for(const dist of [34,46,60,76])for(let a=0;a<16;a++){
    const ang=-Math.PI/4+a*Math.PI/8,cx=tv.x+Math.cos(ang)*dist,cy=tv.y-Math.sin(ang)*dist;
    if(cx<R+10||cy<R+10||cx>vp1.width-R-10||cy>vp1.height-R-10)continue;
    let dark=0;if(ctx){try{const d=ctx.getImageData(Math.floor((cx-R)*sx),Math.floor((cy-R)*sy),Math.ceil(2*R*sx),Math.ceil(2*R*sy)).data;for(let i=0;i<d.length;i+=16)if(d[i]+d[i+1]+d[i+2]<600)dark++}catch(e){}}
    let pen=dark+dist*0.15;others.forEach(o=>{if(Math.hypot(o.x-cx,o.y-cy)<3*R)pen+=400});
    if(!best||pen<best.pen)best={pen,cx,cy};
  }
  if(!best)best={cx:tv.x+40,cy:tv.y-30};
  return toPdf(best.cx,best.cy);
}
function onPage(p){const b=pageBox(curSheet);return p.x>=b.x0&&p.x<=b.x1&&p.y>=b.y0&&p.y<=b.y1}
function blkRef(k){if(k==='tb'){S.titleBlocks[curSheet]=S.titleBlocks[curSheet]||{...(DEFAULT_TB[curSheet]||{x:60,y:200}),show:true};return S.titleBlocks[curSheet]}S.tables[curSheet]=S.tables[curSheet]||{x:60,y:300,show:true,scope:'sheet'};return S.tables[curSheet]}
function initViewerEvents(){
  const v=$('viewer'),sv=$('overlay');let pan=null;
  function startPan(e){pan={x:e.clientX,y:e.clientY,sl:v.scrollLeft,st:v.scrollTop};v.classList.add('panning');v.setPointerCapture(e.pointerId)}
  v.addEventListener('wheel',e=>{if(!vp1)return;e.preventDefault();setZoom(zoom*(e.deltaY<0?1.15:1/1.15),e.clientX,e.clientY)},{passive:false});
  v.addEventListener('pointerdown',e=>{
    if(!vp1)return;if(cadMode&&e.button===2&&cadPts.length&&(cadTool==='line'||cadTool==='pline')){if(cadTool==='pline')cadFinishPline(false);else{cadPts=[];cadTmp()}return}
    if(e.button===1||(e.button===2&&cadMode)||(e.button===0&&e.shiftKey&&!cadMode)){startPan(e);return}if(e.button!==0)return;if(cadMode){cadDown(e);return}
    const tg=e.target.closest&&e.target.closest('[data-drag]'),g=e.target.closest&&e.target.closest('g[data-uid]'),blk=e.target.closest&&e.target.closest('g[data-blk]');
    const p=evtToPdf(e);
    if(mode==='add'){if(!onPage(p))return;pushUndo();const w=blankWeld(curSheet,p);w.bubble=autoBubble(p);S.welds.push(w);selUid=w.uid;cTab='sel';refreshAll();toast(`Đã thêm ${w.id} trên tờ ${curSheet}. Điền thông tin ở khung bên phải.`,'ok');return}
    if(mode==='leader'){const w=getW(selUid);if(!w)return toast('Chọn một mối hàn trước','warn');if(w.sheet!==curSheet)return toast('Mối hàn đang chọn nằm ở tờ '+w.sheet,'warn');pushUndo();w.targets.push(p);if(!w.bubble)w.bubble=autoBubble(p);refreshAll();return}
    if(mode==='place'){const w=getW(selUid);if(!w)return toast('Chọn một mối hàn trước','warn');pushUndo();w.sheet=curSheet;w.targets=[p];w.bubble=autoBubble(p);setMode('select');refreshAll();toast(w.id+' đã đặt trên tờ '+curSheet,'ok');return}
    if(g){const w=getW(g.getAttribute('data-uid'));if(selUid!==w.uid){selUid=w.uid;cTab='sel';drawOverlay();renderC()}
      const dk=tg&&tg.getAttribute('data-drag');
      if(dk==='bubble')drag={kind:'bubble',w,start:p,orig:{...w.bubble},moved:false};
      else if(dk==='target'){const i=+tg.getAttribute('data-i');drag={kind:'target',w,i,start:p,orig:{...w.targets[i]},moved:false}}
      if(drag){sv.setPointerCapture(e.pointerId);e.preventDefault()}return}
    if(blk){const k=blk.getAttribute('data-blk');
      if(k==='tblrs'){const o=blkRef('tbl');drag={kind:'tblrs',start:p,orig:{k:+o.k||1,w:tableSize(curSheet).w},moved:false};sv.setPointerCapture(e.pointerId);e.preventDefault();return}
      const o=blkRef(k);drag={kind:k,start:p,orig:{x:o.x,y:o.y},moved:false};sv.setPointerCapture(e.pointerId);e.preventDefault();return}
    if(selUid){selUid=null;drawOverlay();renderC()}
    startPan(e);
  });
  sv.addEventListener('pointermove',e=>{if(!drag)return;const p=evtToPdf(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y;
    if(!drag.moved&&Math.hypot(dx,dy)<0.8)return;if(!drag.moved){pushUndo();drag.moved=true}
    const nx=+(drag.orig.x+dx).toFixed(2),ny=+(drag.orig.y+dy).toFixed(2);
    if(drag.kind==='tblrs'){const o=blkRef('tbl');o.k=+Math.min(4,Math.max(0.3,drag.orig.k*(drag.orig.w+dx)/drag.orig.w)).toFixed(3);$('tblInfo')&&($('tblInfo').textContent=tblInfoTxt());}
    else if(drag.kind==='bubble')drag.w.bubble={x:nx,y:ny};else if(drag.kind==='target')drag.w.targets[drag.i]={x:nx,y:ny};else{const o=blkRef(drag.kind);o.x=nx;o.y=ny}
    drawOverlay()});
  sv.addEventListener('pointerup',e=>{if(drag&&drag.moved&&(drag.kind==='bubble'||drag.kind==='target')){const d=drag,p=evtToPdf(e),onto=weldBoxAt(p,d.w.uid);if(onto){drag=null;if(d.kind==='bubble')d.w.bubble=d.orig;else d.w.targets[d.i]=d.orig;undoStack.pop();drawOverlay();if(d.kind==='bubble')mergeDialog(onto,[d.w]);else moveArrowDialog(d.w,d.i,onto);return}}if(drag){const m=drag.moved,k=drag.kind;drag=null;if(m){refreshAll();if((k==='tbl'||k==='tblrs')&&tableOutside(curSheet))toast('Bảng Weld Map đang vượt ra ngoài khổ giấy của tờ '+curSheet+'. Thu nhỏ hoặc dời bảng.','warn',5000)}}});
  v.addEventListener('mousemove',e=>{if(!vp1)return;const p=evtToPdf(e);$('cursorPos').textContent=onPage(p)?`x ${p.x.toFixed(1)}  y ${p.y.toFixed(1)} pt`:''});
  v.addEventListener('pointermove',e=>{if(!pan)return;v.scrollLeft=pan.sl-(e.clientX-pan.x);v.scrollTop=pan.st-(e.clientY-pan.y)});
  v.addEventListener('pointerup',()=>{if(pan){pan=null;v.classList.remove('panning')}});
  v.addEventListener('pointermove',cadMoveEvt);v.addEventListener('pointerup',cadUpEvt);v.addEventListener('contextmenu',e=>{if(cadMode)e.preventDefault()});
}
