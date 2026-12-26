/* ================= v2.5: import a DXF edited in AutoCAD back into the app (round trip) =================
   The DXF written by this app carries, on the frozen layer WM_META, one text per sheet:
   "WM|SHEET|<sheet>|<x offset pt>|<page x0>|<page y0>|<k mm per pt>" -> exact inverse transform.
   Drawing geometry (all layers except WELD_MAP*, WM_META, SHEET_BORDER) replaces the CAD data of the sheets in the file.
   Weld marks are re-linked by their W number text on layer WELD_MAP (box position) and the arrow heads (SOLID tips)
   reached through the leader lines. Nothing is created or deleted in the register: W numbers that are not in the
   register, welds missing from the file and arrows that cannot be assigned are listed for the user. */
const DXF_ACI={1:'#ff0000',2:'#c8a000',3:'#00a000',4:'#00a0a0',5:'#0000ff',6:'#c000c0',7:'#000000',8:'#808080',9:'#c0c0c0',30:'#ff7f00',250:'#333333'};
function dxfRecords(txt){
  const L=txt.split(/\r?\n/),R=[];let cur=null;
  for(let i=0;i+1<L.length;i+=2){const c=parseInt(L[i].trim(),10);if(isNaN(c))continue;const v=L[i+1];if(c===0){cur={type:v.trim(),g:[]};R.push(cur)}else if(cur)cur.g.push([c,v])}
  return R}
function dg(r,c,d){const x=r.g.find(q=>q[0]===c);return x?x[1]:d}
function dn(r,c,d){const x=r.g.find(q=>q[0]===c);return x?parseFloat(x[1]):(d===undefined?0:d)}
function dxfText(s){return String(s||'').replace(/%%[cC]/g,'Ø').replace(/%%[dD]/g,'°').replace(/%%[pP]/g,'±').replace(/%%[uUoO]/g,'').replace(/\\U\+([0-9A-Fa-f]{4})/g,(m,h)=>String.fromCharCode(parseInt(h,16)))}
function mtextPlain(s){return dxfText(s).replace(/\\P/g,'\n').replace(/\\[ACFHQTWfhqtwacp][^;]*;/g,'').replace(/\\[LlOoKk]/g,'').replace(/\\~/g,' ').replace(/[{}]/g,'')}
/* structure: layers, blocks, entity list (POLYLINE+VERTEX and INSERT+ATTRIB merged) */
function dxfParse(txt){
  const R=dxfRecords(txt),layers={},blocks={},ents=[];let sec='',blk=null;
  for(let i=0;i<R.length;i++){const r=R[i];
    if(r.type==='SECTION'){sec=dg(r,2,'').trim();continue}if(r.type==='ENDSEC'){sec='';continue}
    if(sec==='TABLES'&&r.type==='LAYER'){layers[dg(r,2,'0').trim()]={c:Math.abs(dn(r,62,7)),frozen:(dn(r,70,0)&1)===1};continue}
    if(sec==='BLOCKS'&&r.type==='BLOCK'){blk={name:dg(r,2,'').trim(),bx:dn(r,10),by:dn(r,20),ents:[]};blocks[blk.name]=blk;continue}
    if(sec==='BLOCKS'&&r.type==='ENDBLK'){blk=null;continue}
    if(sec!=='ENTITIES'&&!(sec==='BLOCKS'&&blk))continue;
    let e=r;
    if(r.type==='POLYLINE'){e={type:'POLYLINE',g:r.g,v:[]};while(i+1<R.length&&R[i+1].type==='VERTEX'){i++;e.v.push(R[i])}if(i+1<R.length&&R[i+1].type==='SEQEND')i++}
    else if(r.type==='INSERT'){e={type:'INSERT',g:r.g,att:[]};if(dn(r,66,0)===1){while(i+1<R.length&&R[i+1].type==='ATTRIB'){i++;e.att.push(R[i])}if(i+1<R.length&&R[i+1].type==='SEQEND')i++}}
    (blk?blk.ents:ents).push(e)}
  return {layers,blocks,ents}}
/* flatten everything to primitive items in DXF (mm) coordinates */
function dxfFlatten(D){
  const out=[],skip={};const M0=[1,0,0,1,0,0];
  const ap=(M,x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]];
  const mul=(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]];
  const sc=M=>Math.sqrt(Math.abs(M[0]*M[3]-M[1]*M[2])),ang=M=>Math.atan2(M[1],M[0]);
  const colOf=(r,ly,inh)=>{let c=dn(r,62,256);if(c===0)c=inh&&inh.c!=null?inh.c:7;if(c===256)c=(D.layers[ly]||{}).c||7;return Math.abs(c)};
  const bulgePts=(pts,closed)=>{const o=[];const n=pts.length;for(let j=0;j<n;j++){const [x,y,b]=pts[j];o.push([x,y]);if(!closed&&j===n-1)break;const q=pts[(j+1)%n];if(b&&Math.abs(b)>1e-9){const th=4*Math.atan(b),dx=q[0]-x,dy=q[1]-y,ch=Math.hypot(dx,dy);if(ch<1e-9)continue;const r=ch/(2*Math.sin(th/2)),mx=(x+q[0])/2,my=(y+q[1])/2,hh=r*Math.cos(th/2),nx=-dy/ch,ny=dx/ch,cx=mx+nx*hh,cy=my+ny*hh,a0=Math.atan2(y-cy,x-cx),seg=Math.max(4,Math.ceil(Math.abs(th)/(Math.PI/16)));for(let s=1;s<seg;s++){const a=a0+th*s/seg;o.push([cx+Math.abs(r)*Math.cos(a),cy+Math.abs(r)*Math.sin(a)])}}}return o};
  const arcPts=(cx,cy,r,a0,a1)=>{if(a1<=a0)a1+=360;const n=Math.max(6,Math.ceil((a1-a0)/7.5)),o=[];for(let s=0;s<=n;s++){const a=(a0+(a1-a0)*s/n)*Math.PI/180;o.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}return o};
  const poly=(pts,closed,ly,c,M,fill)=>{if(pts.length<2)return;out.push({k:'L',ly,c,cl:!!closed,fill:!!fill,p:pts.map(q=>ap(M,q[0],q[1]))})};
  function text(r,ly,c,M,isM){
    let s=isM?mtextPlain(dg(r,1,'')+r.g.filter(q=>q[0]===3).map(q=>q[1]).join('')):dxfText(dg(r,1,''));const h=dn(r,40,2.5);let rot=dn(r,50,0)*Math.PI/180;
    if(isM&&r.g.some(q=>q[0]===11))rot=Math.atan2(dn(r,21),dn(r,11));
    const wf=isM?1:dn(r,41,1)||1,h72=isM?0:dn(r,72,0),v73=isM?0:dn(r,73,0),al=h72||v73;
    let x=dn(r,10),y=dn(r,20);if(al&&r.g.some(q=>q[0]===11)&&!isM){x=dn(r,11);y=dn(r,21)}
    const lines=s.split('\n');const att=isM?dn(r,71,1):0;
    lines.forEach((ln,li)=>{if(!ln.trim())return;out.push({k:'T',ly,c,s:ln,h,rot,wf,x,y,h72,v73,att,li,nl:lines.length,M})})}
  function walk(list,M,inh,depth){
    for(const r of list){const ly0=dg(r,8,'0').trim(),ly=(ly0==='0'&&inh)?inh.ly:ly0,c=colOf(r,ly0,inh),t=r.type;
      if(t==='LINE')poly([[dn(r,10),dn(r,20)],[dn(r,11),dn(r,21)]],false,ly,c,M);
      else if(t==='LWPOLYLINE'){const pts=[];let cur=null;r.g.forEach(([cc,v])=>{if(cc===10){cur=[parseFloat(v),0,0];pts.push(cur)}else if(cc===20&&cur)cur[1]=parseFloat(v);else if(cc===42&&cur)cur[2]=parseFloat(v)});const cl=(dn(r,70,0)&1)===1;poly(bulgePts(pts,cl),cl,ly,c,M)}
      else if(t==='POLYLINE'){const fl=dn(r,70,0);if(fl&(16|64)){skip.MESH=(skip.MESH||0)+1;continue}const pts=r.v.filter(v=>!(dn(v,70,0)&16)).map(v=>[dn(v,10),dn(v,20),dn(v,42,0)]);const cl=(fl&1)===1;poly(bulgePts(pts,cl),cl,ly,c,M)}
      else if(t==='CIRCLE'){const [x,y]=ap(M,dn(r,10),dn(r,20));out.push({k:'C',ly,c,x,y,r:dn(r,40)*sc(M)})}
      else if(t==='ARC')poly(arcPts(dn(r,10),dn(r,20),dn(r,40),dn(r,50),dn(r,51)),false,ly,c,M);
      else if(t==='ELLIPSE'){const cx=dn(r,10),cy=dn(r,20),mx=dn(r,11),my=dn(r,21),ra=dn(r,40,1);let a0=dn(r,41,0),a1=dn(r,42,Math.PI*2);if(a1<=a0)a1+=Math.PI*2;const n=Math.max(8,Math.ceil((a1-a0)/(Math.PI/24))),pts=[];for(let s=0;s<=n;s++){const a=a0+(a1-a0)*s/n;pts.push([cx+mx*Math.cos(a)-my*ra*Math.sin(a),cy+my*Math.cos(a)+mx*ra*Math.sin(a)])}poly(pts,false,ly,c,M)}
      else if(t==='SPLINE'){const fit=[],ctl=[];let a=null,b=null;r.g.forEach(([cc,v])=>{if(cc===11){a=[parseFloat(v),0];fit.push(a)}else if(cc===21&&a)a[1]=parseFloat(v);else if(cc===10){b=[parseFloat(v),0];ctl.push(b)}else if(cc===20&&b)b[1]=parseFloat(v)});poly(fit.length>1?fit:ctl,(dn(r,70,0)&1)===1,ly,c,M);skip.SPLINE_APPROX=(skip.SPLINE_APPROX||0)+1}
      else if(t==='SOLID'||t==='TRACE'){const q=[[dn(r,10),dn(r,20)],[dn(r,11),dn(r,21)],[dn(r,13),dn(r,23)],[dn(r,12),dn(r,22)]];const u=q.filter((p,j)=>j===0||Math.hypot(p[0]-q[j-1][0],p[1]-q[j-1][1])>1e-9);poly(u,true,ly,c,M,true);out[out.length-1]&&(out[out.length-1].solid=q.map(p=>ap(M,p[0],p[1])))}
      else if(t==='TEXT'||t==='ATTRIB')text(r,ly,c,M,false);
      else if(t==='MTEXT')text(r,ly,c,M,true);
      else if(t==='INSERT'||t==='DIMENSION'){const B=D.blocks[dg(r,2,'').trim()];if(!B||depth>8){skip[t]=(skip[t]||0)+1;continue}
        let Mi=M0;if(t==='INSERT'){const sx=dn(r,41,1),sy=dn(r,42,1),a=dn(r,50,0)*Math.PI/180,co=Math.cos(a),si=Math.sin(a);Mi=mul([co*sx,si*sx,-si*sy,co*sy,dn(r,10),dn(r,20)],[1,0,0,1,-B.bx,-B.by])}
        walk(B.ents,mul(M,Mi),{ly,c},depth+1);if(r.att)walk(r.att,M,{ly,c},depth+1)}
      else if(t==='ATTDEF'||t==='SEQEND'||t==='VERTEX'||t==='VIEWPORT'||t==='POINT')continue;
      else skip[t]=(skip[t]||0)+1}}
  walk(D.ents,M0,null,0);return {items:out,skip,sc,ang}}
/* main: read file, build a preview of what will change, apply on confirmation */
let dxfBackup=null;
async function importDxfFile(file,opt){opt=opt||{};
  if(!pdfDoc)return toast('Mở bản vẽ PDF ở bước A trước (DXF nhập lại cần đúng bản vẽ gốc)','warn');
  let txt;try{txt=await file.text()}catch(e){return ask('Không đọc được file',esc(e.message||e))}
  if(/^AutoCAD Binary DXF/.test(txt.slice(0,22)))return ask('Nhập DXF','File là DXF dạng nhị phân. Trong AutoCAD lưu lại bằng SAVEAS → DXF (ASCII).');
  let D,F;try{D=dxfParse(txt);F=dxfFlatten(D)}catch(e){console.error(e);return ask('Không đọc được DXF',esc(e.message||e))}
  {const FIX=['WM_META','WELD_MAP','WELD_MAP_TABLE','WELD_MAP_TITLE','SHEET_BORDER'],map=new Map();
   Object.values(S.cad||{}).forEach(c=>Object.keys(c.layers||{}).forEach(n=>{const u=dxfLayer(n);if(!map.has(u))map.set(u,n)}));
   F.items.forEach(it=>{if(it.k==='T'&&String(it.ly).toUpperCase()==='WM_META'&&/^WM\|LAYER\|/.test(it.s)){const a=it.s.split('|');try{map.set(a[2].toUpperCase(),decodeURIComponent(a.slice(3).join('|')))}catch(e){}}});
   F.items.forEach(it=>{const u=String(it.ly||'0').toUpperCase();it.ly=FIX.includes(u)?u:(map.get(u)||it.ly)})}
  const meta=F.items.filter(it=>it.k==='T'&&it.ly==='WM_META'&&/^WM\|SHEET\|/.test(it.s)).map(it=>{const a=it.s.split('|');return {s:+a[2],dx:+a[3],x0:+a[4],y0:+a[5],k:+a[6]}}).filter(m=>m.s>=1&&m.s<=nPages()&&m.k>0);
  if(!meta.length)return ask('Không nhập được DXF',`<p>File <b>${esc(file.name)}</b> không có thông tin khung của công cụ này (lớp <span class="mono">WM_META</span>).</p><p>Chỉ nhập lại được file DXF xuất từ công cụ này (nút <b>→ AutoCAD</b> hoặc <b>Xuất DXF</b> bản v2.5 trở lên), đã sửa trong AutoCAD rồi <b>SAVEAS → DXF</b>. Không xóa lớp WM_META trong AutoCAD.</p>`);
  meta.sort((a,b)=>a.dx-b.dx);const k=meta[0].k;
  const sheetAt=X=>{const x=X/k;let best=meta[0];for(const m of meta){const b=pageBox(m.s),w=b.x1-b.x0;if(x>=m.dx-20&&x<m.dx+w+20)return m;if(Math.abs(x-m.dx)<Math.abs(x-best.dx))best=m}return best};
  const toLoc=(X,Y,m)=>({x:X/k-m.dx+m.x0,y:Y/k+m.y0});
  /* ---- drawing geometry per sheet ---- */
  const per={};meta.forEach(m=>per[m.s]=[]);let nIgn=0;
  const prevStyle={};meta.forEach(m=>{const c=S.cad&&S.cad[m.s],st={};(c?c.ents:[]).forEach(e=>{const a=st[e.ly]||(st[e.ly]={c:{},w:{}});a.c[e.c]=(a.c[e.c]||0)+1;a.w[e.w]=(a.w[e.w]||0)+1});prevStyle[m.s]=st});
  const mode=o=>{let b=null,n=-1;for(const k2 in o)if(o[k2]>n){n=o[k2];b=k2}return b};
  const styleOf=(s,ly,ac)=>{const st=prevStyle[s]&&prevStyle[s][ly];let c=DXF_ACI[ac]||'#000000',w=0.25/CAD_PT2MM;if(st){const pc=mode(st.c);if(pc&&aci(pc)===ac)c=pc;const pw=mode(st.w);if(pw!=null)w=+pw}return {c,w}};
  const welds=[],arrows=[],leaders=[],tblIt={},tbIt={};
  for(const it of F.items){
    if(it.ly==='WM_META'||it.ly==='SHEET_BORDER')continue;
    const P0=it.k==='L'?it.p[0]:[it.x,it.y];
    if(it.ly==='WELD_MAP'){if(it.k==='T'){const s=it.s.trim();if(/^\(|^TYP$/i.test(s))continue;const [X,Y]=it.M?[it.M[0]*it.x+it.M[2]*it.y+it.M[4],it.M[1]*it.x+it.M[3]*it.y+it.M[5]]:[it.x,it.y];welds.push({id:s,X,Y,h:it.h})}
      else if(it.k==='L'&&it.solid){const q=it.solid,u=[];q.forEach(p=>{if(!u.some(z=>Math.hypot(z[0]-p[0],z[1]-p[1])<1e-6))u.push(p)});if(u.length===3){const e=[0,1,2].map(j=>Math.hypot(u[(j+1)%3][0]-u[(j+2)%3][0],u[(j+1)%3][1]-u[(j+2)%3][1]));const j=e.indexOf(Math.min(...e));arrows.push({X:u[j][0],Y:u[j][1],base:[(u[(j+1)%3][0]+u[(j+2)%3][0])/2,(u[(j+1)%3][1]+u[(j+2)%3][1])/2]})}}
      else if(it.k==='L'&&!it.cl&&it.p.length===2)leaders.push(it.p);continue}
    if(it.ly==='WELD_MAP_TABLE'||it.ly==='WELD_MAP_TITLE'){const m=sheetAt(P0[0]),B=it.ly==='WELD_MAP_TABLE'?tblIt:tbIt,b=B[m.s]||(B[m.s]={x0:1e18,y1:-1e18,x1:-1e18,m});const pts=it.k==='L'?it.p:[[it.x,it.y]];pts.forEach(p=>{b.x0=Math.min(b.x0,p[0]);b.x1=Math.max(b.x1,p[0]);b.y1=Math.max(b.y1,p[1])});continue}
    if(/^WELD_MAP/.test(it.ly)){nIgn++;continue}
    const cx=it.k==='L'?it.p.reduce((a,p)=>a+p[0],0)/it.p.length:it.x,m=sheetAt(cx);const L=a=>toLoc(a[0],a[1],m);
    if(it.k==='L'){const st=styleOf(m.s,it.ly,it.c),pts=it.p.map(L);const e={t:'L',ly:it.ly,c:st.c,w:it.fill?0:st.w,s:!it.fill,f:it.fill?st.c:null,cl:it.cl,p:pts.flatMap(q=>[r2(q.x),r2(q.y)])};per[m.s].push(e)}
    else if(it.k==='C'){const st=styleOf(m.s,it.ly,it.c),q=L([it.x,it.y]);per[m.s].push({t:'C',ly:it.ly,c:st.c,w:st.w,s:true,f:null,x:r2(q.x),y:r2(q.y),r:r2(it.r/k)})}
    else if(it.k==='T'){const M=it.M||[1,0,0,1,0,0],h=it.h*F.sc(M),rot=it.rot+F.ang(M),wf=it.wf||1;
      const w=measW(it.s,(h/k)/0.716)*wf*k;let ox=0,oy=0;
      if(it.att){const col=(it.att-1)%3,row=Math.floor((it.att-1)/3);ox=-w*col/2;oy=row===0?-h:row===1?-h/2+(it.nl-1)*h*0.833:(it.nl-1)*h*1.666;oy-=it.li*h*1.666}
      else{if(it.h72===1||it.h72===4)ox=-w/2;else if(it.h72===2)ox=-w;if(it.v73===2)oy=-h/2;else if(it.v73===3)oy=-h}
      const lx=it.x+ox*Math.cos(it.rot)-oy*Math.sin(it.rot),lyy=it.y+ox*Math.sin(it.rot)+oy*Math.cos(it.rot);
      const X=M[0]*lx+M[2]*lyy+M[4],Y=M[1]*lx+M[3]*lyy+M[5],m2=sheetAt(X),q=toLoc(X,Y,m2),st=styleOf(m2.s,it.ly,it.c);
      per[m2.s].push({t:'T',ly:it.ly,c:st.c,w:0,s:true,f:null,s2:it.s,x:r2(q.x),y:r2(q.y),h:r2(h/k),rot,wf:+wf.toFixed(3)})}}
  /* ---- weld marks ---- */
  const byId=new Map(S.welds.map(w=>[String(w.id),w])),found=new Map(),unknown=[],dup=[];
  welds.forEach(t=>{const cung=S.welds.filter(x=>x.nh&&String(x.id)===t.id&&!found.has(x.uid)),ms=cung.length?sheetAt(t.X):null,w=ms&&(cung.find(x=>x.sheet===ms.s)||cung[0])||byId.get(t.id);if(!w){if(/^[A-Za-z]{1,4}-?\d+[A-Za-z]?$/.test(t.id))unknown.push(t.id);return}if(found.has(w.uid)){dup.push(t.id);return}found.set(w.uid,{w,t})});
  const newPos=new Map();found.forEach(({w,t})=>{const m=sheetAt(t.X),q=toLoc(t.X,t.Y,m),fs=boxSize(w).fs;newPos.set(w.uid,{w,s:m.s,b:{x:r2(q.x),y:r2(q.y+fs*0.36)},T:[]})});
  const orphan=[];
  arrows.forEach(a=>{let best=null,bd=1e18;const tol=12*k;
    leaders.forEach(l=>{[[0,1],[1,0]].forEach(([i0,i1])=>{const d=Math.hypot(l[i0][0]-a.base[0],l[i0][1]-a.base[1]);if(d<tol&&d<bd){bd=d;best=l[i1]}})});
    const ref=best||[a.X,a.Y];let wb=null,wd=1e18;
    newPos.forEach(n=>{const m=meta.find(z=>z.s===n.s),cx=(n.b.x-m.x0+m.dx)*k,cy=(n.b.y-m.y0)*k,{bw,bh}=boxSize(n.w);const d=Math.max(0,Math.abs(ref[0]-cx)-bw*k/2)+Math.max(0,Math.abs(ref[1]-cy)-bh*k/2);if(d<wd){wd=d;wb=n}});
    if(wb&&(best?wd<6*k:wd<40*k)){const m=meta.find(z=>z.s===wb.s),q=toLoc(a.X,a.Y,m);wb.T.push({x:r2(q.x),y:r2(q.y)});if(!best)wb.noLeader=(wb.noLeader||0)+1}else orphan.push(a)});
  const inFile=new Set(meta.map(m=>m.s)),missing=sortWelds(S.welds.filter(w=>inFile.has(w.sheet)&&!found.has(w.uid)));
  const rows=[];newPos.forEach(n=>{const w=n.w,mv=n.s!==w.sheet||Math.hypot(n.b.x-w.bubble.x,n.b.y-w.bubble.y)>0.5,tc=n.T.length!==(w.targets||[]).length||n.T.some((t,i)=>!w.targets.some(o=>Math.hypot(o.x-t.x,o.y-t.y)<0.6));if(mv||tc||n.noLeader)rows.push({n,mv,tc})});
  const tblCh=[];Object.values(tblIt).forEach(b=>{const t=S.tables[b.m.s];if(!t)return;const q=toLoc(b.x0,b.y1,b.m),nw=(b.x1-b.x0)/k,ow=tableSize(b.m.s).w;if(Math.hypot(q.x-t.x,q.y-t.y)>0.5||Math.abs(nw/ow-1)>0.01)tblCh.push({s:b.m.s,x:r2(q.x),y:r2(q.y),k:+Math.min(4,Math.max(0.3,(+t.k||1)*nw/ow)).toFixed(3)})});
  const tbCh=[];Object.values(tbIt).forEach(b=>{const t=S.titleBlocks[b.m.s];if(!t)return;const q=toLoc(b.x0,b.y1,b.m);if(Math.hypot(q.x-t.x,q.y-t.y)>0.5)tbCh.push({s:b.m.s,x:r2(q.x),y:r2(q.y)})});
  const skipTxt=Object.entries(F.skip).map(([t,n])=>`${t} ×${n}`).join(', ');
  const eng=meta.map(m=>`<tr><td>Tờ ${m.s} (${shOf(m.s)})</td><td class="r">${S.cad&&S.cad[m.s]?S.cad[m.s].ents.length:0}</td><td class="r"><b>${per[m.s].length}</b></td></tr>`).join('');
  const conflict=unknown.length||missing.length||dup.length||orphan.length||rows.some(r=>r.n.T.length===0);const autoOk=opt.auto&&!conflict;
  if(opt.auto&&conflict)toast('AutoCAD vừa lưu file, có điểm cần kiểm tra: xem bảng trước khi áp dụng','warn',7000);
  const v=autoOk?true:await ask((opt.auto?'Đồng bộ AutoCAD':'Nhập DXF từ AutoCAD')+' – xem trước',`<p class="small">File <b>${esc(file.name)}</b> · ${meta.length} khung · đơn vị mm giấy × ${esc(String(+(k/CAD_PT2MM).toFixed(4)))}</p>
    <table class="mini" style="width:100%"><thead><tr><th>Khung</th><th class="r">Nét CAD hiện tại</th><th class="r">Nét CAD trong file</th></tr></thead><tbody>${eng}</tbody></table>
    <p class="small muted">Nét CAD của các tờ trên sẽ được thay bằng nội dung file. ${skipTxt?'Bỏ qua / gần đúng: '+esc(skipTxt)+'. ':''}${nIgn?nIgn+' đối tượng lớp WELD_MAP_* khác bị bỏ qua. ':''}</p>
    <div class="subh" style="margin:6px 0 2px">Ô mối hàn (khớp theo số W trên lớp WELD_MAP)</div>
    <p class="small">Khớp được <b>${found.size}</b> ô. ${rows.length?'Thay đổi:':'Không có ô W nào bị dời hoặc đổi mũi tên.'}</p>
    ${rows.length?`<table class="mini" style="width:100%"><thead><tr><th>W</th><th>Ô</th><th>Mũi tên</th><th>Ghi chú</th></tr></thead><tbody>${sortWelds(rows.map(r=>r.n.w)).map(w=>{const r=rows.find(z=>z.n.w===w);return `<tr><td><b>${esc(w.id)}</b></td><td>${r.mv?(r.n.s!==w.sheet?'chuyển sang tờ '+r.n.s+' ('+shOf(r.n.s)+')':'dời vị trí'):'-'}</td><td>${r.tc?((w.targets||[]).length===r.n.T.length?'dời ('+r.n.T.length+')':(w.targets||[]).length+' → <b>'+r.n.T.length+'</b>'):'-'}</td><td class="small">${r.n.noLeader?r.n.noLeader+' mũi tên không thấy đường dẫn, gán theo ô gần nhất':''}${r.n.T.length===0?' <b style="color:var(--bad)">không còn mũi tên nào – giữ mũi tên cũ</b>':''}</td></tr>`}).join('')}</tbody></table>`:''}
    ${missing.length?`<div class="box wrb">Không thấy trong file (giữ nguyên, không xóa): <b>${esc(missing.map(w=>w.id).join(', '))}</b></div>`:''}
    ${unknown.length?`<div class="box wrb">Số W có trong file nhưng không có trong Weld Map (không tự tạo): <b>${esc([...new Set(unknown)].join(', '))}</b>. Thêm mối hàn ở bước C nếu cần.</div>`:''}
    ${dup.length?`<div class="box wrb">Số W bị lặp trong file (chỉ lấy ô đầu tiên): <b>${esc([...new Set(dup)].join(', '))}</b></div>`:''}
    ${orphan.length?`<div class="box wrb">${orphan.length} mũi tên không gán được cho ô W nào (bỏ qua).</div>`:''}
    ${tblCh.length||tbCh.length?`<p class="small">Bảng Weld Map / khung tiêu đề dời theo file: ${[...tblCh.map(t=>'bảng tờ '+t.s),...tbCh.map(t=>'khung tiêu đề tờ '+t.s)].join(', ')}.</p>`:''}
    <p class="small muted">Số point, Item, WPS, NDT không đổi theo DXF. Sau khi áp dụng có nút khôi phục lại như trước khi nhập (tab CAD).</p>`,
    [{label:'Áp dụng',cls:'pri',value:true},{label:'Huỷ',value:null}],true);
  if(!v)return;
  if(cadModel&&cadMode)cadModelFlush();
  dxfBackup={file:file.name,cad:JSON.stringify(Object.fromEntries(meta.map(m=>[m.s,S.cad&&S.cad[m.s]||null]))),app:snapshot()};
  pushUndo();S.cad=S.cad||{};
  meta.forEach(m=>{const old=S.cad[m.s],layers={};if(old)old.ents.forEach(e=>{if(e.t==='I'||(old.layers[e.ly]&&!old.layers[e.ly].on))per[m.s].push(JSON.parse(JSON.stringify(e)))});per[m.s].forEach(e=>{if(!layers[e.ly])layers[e.ly]=old&&old.layers[e.ly]?{...old.layers[e.ly]}:{on:true,lock:false}});
    let id=1;per[m.s].forEach(e=>{e.id=id++;cadBBox(e)});S.cad[m.s]={ents:per[m.s],layers:Object.keys(layers).length?layers:{'0':{on:true,lock:false}},next:id,cur:old&&old.cur||'0',edited:true,show:true,src:{...(old&&old.src||{}),file:file.name,shxText:0,importedDxf:true}}});
  try{if(typeof wmfAfterImport==='function')wmfAfterImport(meta.map(m=>m.s))}catch(err){console.error(err)}
  newPos.forEach(n=>{const w=n.w;w.sheet=n.s;w.bubble=n.b;if(n.T.length)w.targets=n.T});
  tblCh.forEach(t=>Object.assign(S.tables[t.s],{x:t.x,y:t.y,k:t.k}));tbCh.forEach(t=>Object.assign(S.titleBlocks[t.s],{x:t.x,y:t.y}));
  cadUndoSt=[];cadRedoSt=[];cadSel.clear();cadSelX.clear();
  if(cadModel&&cadMode){await cadModelBuild();vp1=cadModel.vp;layoutPage()}
  refreshAll();cadRefresh();if(!cadMode){renderPage();drawOverlay()}
  log(`Nhập DXF ${file.name}: ${meta.length} khung, ${meta.map(m=>per[m.s].length).join('/')} nét; ${found.size} ô W khớp, ${rows.length} ô thay đổi${missing.length?', không thấy: '+missing.map(w=>w.id).join(','):''}${unknown.length?', số W lạ: '+[...new Set(unknown)].join(','):''}`,'OK');
  toast(autoOk?`Đã tự cập nhật từ AutoCAD (${found.size} ô W khớp${rows.length?', '+rows.length+' ô thay đổi':''})`:'Đã nhập DXF từ AutoCAD','ok',5000);
  return {applied:true,preview:!autoOk,matched:found.size,changed:rows.length};
}
async function dxfRestoreBackup(){
  if(!dxfBackup)return;if(!await confirmBox('Khôi phục',`Trả bản vẽ CAD và ô mối hàn về trạng thái trước khi nhập <b>${esc(dxfBackup.file)}</b>?`,'Khôi phục'))return;
  if(cadModel&&cadMode)cadModelFlush();
  const c=JSON.parse(dxfBackup.cad);Object.keys(c).forEach(s=>{if(c[s])S.cad[s]=c[s];else delete S.cad[s]});restoreSnap(dxfBackup.app);dxfBackup=null;cadUndoSt=[];cadRedoSt=[];
  if(cadModel&&cadMode){await cadModelBuild();vp1=cadModel.vp;layoutPage()}refreshAll();cadRefresh();if(!cadMode){renderPage();drawOverlay()}toast('Đã khôi phục trước khi nhập DXF','ok');
}
function importDxfPick(){const i=$('inDxf');i.value='';i.click()}
