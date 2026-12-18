/* ==========================================================================
   v2.48  Xóa DIMENSION trong CAD
   Bản vẽ AFC xuất PDF thường không còn layer DIM, nên kích thước được nhận
   dạng theo hình: chữ số + đường kích thước song song ngay dưới / giữa chữ +
   đầu mũi tên (tam giác, gạch xiên, chấm) hoặc đường gióng ở 2 đầu.
   Một kích thước = chữ số (+ chữ TYP/EQ/REF đi kèm) + đường kích thước +
   mũi tên + đường gióng + mảng che nền trắng sau chữ.
   Đường gióng dùng chung cho 2 kích thước liền nhau chỉ bị xóa khi cả 2 cùng xóa.
   ========================================================================== */
const DIM_NUM_RE=/^(?:\d+\s*[xX×@]\s*)?(?:Ø|⌀|∅|R|%%[cC])?\s*\d+(?:[.,]\d+)*(?:\s*°|%%[dD])?(?:\s*=\s*\d+(?:[.,]\d+)*)?(?:\s*\(?(?:TYP|EQ|REF)\.?\)?)?$/;
const DIM_TAG_RE=/^\(?\s*(?:TYP|EQ|REF|MAX|MIN|NOM|APPROX)\.?\s*\)?$/i;

/* pure detector: ents = CAD entities of one sheet (or model space). Returns
   [{text:id, tags:[ids], line:[ids], ends:[ids], ext:[ids], mask:[ids], bb, segs:[[x1,y1,x2,y2]]}] */
function dimFindAll(ents,opt){
  opt=opt||{};const visible=opt.visible||(()=>true);
  const G=12,grid=new Map(),segs=[];
  const key=(i,j)=>i+','+j;
  const addCell=(i,j,v)=>{const k=key(i,j);let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(v)};
  const byId=new Map();
  for(const e of ents){byId.set(e.id,e);if(!visible(e))continue;
    if(e.t==='L'&&e.p&&e.p.length>=4){const n=e.p.length/2;
      for(let i=0;i<n-1+(e.cl&&n>2?1:0);i++){const a=i,b=(i+1)%n;const s={e,x1:e.p[2*a],y1:e.p[2*a+1],x2:e.p[2*b],y2:e.p[2*b+1],k:segs.length};s.len=Math.hypot(s.x2-s.x1,s.y2-s.y1);if(s.len<1e-6)continue;segs.push(s);
        const i0=Math.floor(Math.min(s.x1,s.x2)/G),i1=Math.floor(Math.max(s.x1,s.x2)/G),j0=Math.floor(Math.min(s.y1,s.y2)/G),j1=Math.floor(Math.max(s.y1,s.y2)/G);
        if((i1-i0+1)*(j1-j0+1)>4000){addCell('big',0,s);continue}
        for(let ii=i0;ii<=i1;ii++)for(let jj=j0;jj<=j1;jj++)addCell(ii,jj,s)}}
    else if(e.t==='C'){const s={e,c:true,x:e.x,y:e.y,r:e.r,k:segs.length};segs.push(s);addCell(Math.floor(e.x/G),Math.floor(e.y/G),s)}}
  const big=grid.get(key('big',0))||[];
  function query(x0,y0,x1,y1){const out=new Set(big);for(let i=Math.floor(x0/G);i<=Math.floor(x1/G);i++)for(let j=Math.floor(y0/G);j<=Math.floor(y1/G);j++){const a=grid.get(key(i,j));if(a)for(const s of a)out.add(s)}return [...out]}
  const texts=ents.filter(e=>e.t==='T'&&visible(e)&&e.s2&&e.h>0);
  const tw=e=>{if(e._w)return e._w;if(typeof cadTextW==='function'){try{const w=cadTextW(e);if(w>0)return w}catch(_){}}const b=e.bb;return b?Math.max(b[2]-b[0],b[3]-b[1]):String(e.s2).length*e.h*0.8};
  // numbers split into one text per character (SHX / exploded text): join pieces on the same baseline
  const FRAG=/^[0-9.,\u00d8\u00f8\u2300\u00b0R\u00b1xX\u00d7=+\-/()%]+$/;
  const frg=texts.filter(e=>FRAG.test(String(e.s2).trim())),taken=new Set(),merged=[];
  {const fg=new Map();for(const e of frg){const k=Math.floor(e.x/G)+','+Math.floor(e.y/G);let a=fg.get(k);if(!a)fg.set(k,a=[]);a.push(e)}
   const nb=e=>{const out=[],i0=Math.floor(e.x/G),j0=Math.floor(e.y/G);for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++){const a=fg.get(i+','+j);if(a)out.push(...a)}return out};
   const nextOf=e=>{const r=e.rot||0,ux=Math.cos(r),uy=Math.sin(r),w=tw(e);let best=null,bg=1e9;
     for(const o of nb(e)){if(o===e||Math.abs((o.rot||0)-r)>0.02||Math.abs(o.h-e.h)>0.15*e.h)continue;
       const du=(o.x-e.x)*ux+(o.y-e.y)*uy,dn=-(o.x-e.x)*uy+(o.y-e.y)*ux;if(Math.abs(dn)>0.25*e.h||du<=0)continue;
       const gap=du-w;if(gap<-0.3*e.h||gap>0.25*e.h)continue;if(gap<bg){bg=gap;best=o}}return best};
   const nxt=new Map(),hasPrev=new Set();for(const e of frg){const o=nextOf(e);if(o&&!hasPrev.has(o)){nxt.set(e,o);hasPrev.add(o)}}
   for(const e of frg){if(hasPrev.has(e)||!nxt.has(e))continue;const ch=[e];let o=nxt.get(e);while(o&&ch.length<16&&!ch.includes(o)){ch.push(o);o=nxt.get(o)}
     const r=e.rot||0,ux=Math.cos(r),uy=Math.sin(r),last=ch[ch.length-1];
     const w=(last.x-e.x)*ux+(last.y-e.y)*uy+tw(last);
     const bb=ch.reduce((b,q)=>{const z=q.bb||[q.x,q.y,q.x,q.y];return [Math.min(b[0],z[0]),Math.min(b[1],z[1]),Math.max(b[2],z[2]),Math.max(b[3],z[3])]},[1e9,1e9,-1e9,-1e9]);
     const m={id:e.id,t:'T',s2:ch.map(q=>String(q.s2).trim()).join(''),x:e.x,y:e.y,h:e.h,rot:e.rot,bb,_w:w,frags:ch.map(q=>q.id)};
     ch.forEach(q=>taken.add(q));merged.push(m)}}
  const nums=[...texts.filter(e=>!taken.has(e)),...merged].filter(e=>DIM_NUM_RE.test(String(e.s2).trim()));
  const out=[];
  for(const T of nums){
    const r=T.rot||0,ux=Math.cos(r),uy=Math.sin(r),nx=-uy,ny=ux,h=T.h,Lt=tw(T);
    const U=(x,y)=>(x-T.x)*ux+(y-T.y)*uy,N=(x,y)=>(x-T.x)*nx+(y-T.y)*ny;
    const P=(a,d)=>[T.x+a*ux+d*nx,T.y+a*uy+d*ny];
    const R=Math.max(Lt,h)+4*h,c=P(Lt/2,h/2);
    const near=query(c[0]-R,c[1]-R,c[0]+R,c[1]+R).filter(s=>!s.c);
    const par=s=>Math.abs(((s.x2-s.x1)*uy-(s.y2-s.y1)*ux)/s.len)<0.03;
    // candidate dimension-line pieces: parallel, just below the text (or through its middle), near the text span
    const cand=[];
    for(const s of near){if(!par(s)||s.e.f)continue;if(s.e.c&&/^#?f{6}$/i.test(s.e.c))continue;
      const d=(N(s.x1,s.y1)+N(s.x2,s.y2))/2;if(d<-1.3*h||d>0.7*h)continue;
      const a0=Math.min(U(s.x1,s.y1),U(s.x2,s.y2)),a1=Math.max(U(s.x1,s.y1),U(s.x2,s.y2));
      const gap=a1<0?-a1:a0>Lt?a0-Lt:0;if(gap>1.5*h)continue;cand.push({s,d,a0,a1,gap})}
    if(!cand.length)continue;
    // group by offset, best group first (line just under the text)
    cand.sort((p,q)=>Math.abs(p.d+0.3*h)-Math.abs(q.d+0.3*h));
    let found=null;const tried=[];
    for(const c0 of cand){if(tried.some(d=>Math.abs(d-c0.d)<0.3))continue;tried.push(c0.d);
      const grp=cand.filter(q=>Math.abs(q.d-c0.d)<0.3);
      const res=dimBuild(T,grp,c0.d,{U,N,P,ux,uy,nx,ny,h,Lt,query,par});if(res){found=res;break}}
    if(!found)continue;
    // white mask behind the text, tag words on the same baseline (TYP, EQ, REF…)
    const tb=T.bb||[T.x,T.y,T.x,T.y],m=1.4*h;
    found.mask=ents.filter(e=>e.t==='L'&&(e.f?/^#?f{6}$/i.test(e.f):/^#?f{6}$/i.test(e.c||''))&&e.bb&&e.bb[0]>=tb[0]-m&&e.bb[2]<=tb[2]+m&&e.bb[1]>=tb[1]-m&&e.bb[3]<=tb[3]+m).map(e=>e.id);
    found.tags=texts.filter(e=>e!==T&&DIM_TAG_RE.test(String(e.s2).trim())&&Math.abs((e.rot||0)-r)<0.02&&Math.abs(N(e.x,e.y))<0.4*h&&(()=>{const a=U(e.x,e.y),w=tw(e);return (a>=Lt-0.2*h&&a<=Lt+1.6*h)||(a+w<=0.2*h&&a+w>=-1.6*h)})()).map(e=>e.id);
    found.text=T.id;found.frags=T.frags||[];found.tbb=T.bb;found.val=String(T.s2).trim();
    const all=[T.id,...found.frags,...found.tags,...found.line,...found.ends,...found.ext,...found.mask].map(id=>byId.get(id)).filter(Boolean);
    found.bb=all.reduce((b,e)=>{const q=e.bb||[e.x,e.y,e.x,e.y];return [Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])]},[1e9,1e9,-1e9,-1e9]);
    out.push(found)}
  // one entity piece belongs to one dimension only (two numbers on the same line = keep the closer one)
  const own=new Map();
  for(const d of out)for(const id of d.line){const o=own.get(id);if(!o||o.score>d.score)own.set(id,d)}
  return opt.noOwn?out:out.filter(d=>d.line.every(id=>own.get(id)===d));
}
function dimBuild(T,grp,d0,K){
  const {U,N,P,ux,uy,h,Lt,query,par}=K;
  // pieces under / next to the text
  let lo=Infinity,hi=-Infinity;const used=new Set();
  for(const q of grp){if(q.gap<=0.6*h||(q.a1>=-0.2*h&&q.a0<=Lt+0.2*h)){lo=Math.min(lo,q.a0);hi=Math.max(hi,q.a1);used.add(q.s)}}
  if(!used.size){ // line broken around the text: a piece on each side
    const L=grp.filter(q=>q.a1<=0.2*h).sort((a,b)=>b.a1-a.a1)[0],Rr=grp.filter(q=>q.a0>=Lt-0.2*h).sort((a,b)=>a.a0-b.a0)[0];
    if(!L||!Rr)return null;lo=L.a0;hi=Rr.a1;used.add(L.s);used.add(Rr.s)}
  const line=[...used];
  // terminator test at an end (a = position along the text direction)
  function term(a,dir){
    const A=P(a,d0),r=3.2*h,cand=query(A[0]-r,A[1]-r,A[0]+r,A[1]+r);
    const ends=[],ext=[];
    for(const s of cand){if(used.has(s))continue;
      if(s.c){if(Math.hypot(s.x-A[0],s.y-A[1])<0.6&&s.r<=1.2*h)ends.push({id:s.e.id,inside:true});continue}
      const e=s.e,b=e.bb;
      // perpendicular extension line through A
      if(Math.abs(((s.x2-s.x1)*ux+(s.y2-s.y1)*uy)/s.len)<0.03){const au=(U(s.x1,s.y1)+U(s.x2,s.y2))/2;
        if(Math.abs(au-a)<0.45&&e.p.length===4&&s.len>=0.5*h){const n0=Math.min(N(s.x1,s.y1),N(s.x2,s.y2)),n1=Math.max(N(s.x1,s.y1),N(s.x2,s.y2));
          if(d0>=n0-0.6&&d0<=n1+0.6&&(n1-d0<=3.2*h||d0-n0<=3.2*h))ext.push(e.id)}continue}
      // arrowhead / tick: small, touching A, inside a narrow band around the line
      if(!b||Math.hypot(b[2]-b[0],b[3]-b[1])>4.5*h)continue;
      let touch=false,band=true,inner=false,su=0;
      for(let i=0;i<e.p.length;i+=2){const x=e.p[i],y=e.p[i+1],du=U(x,y)-a,dn=N(x,y)-d0;su+=du;
        if(Math.hypot(x-A[0],y-A[1])<0.6)touch=true;if(Math.abs(dn)>1.3*h||Math.abs(du)>3.5*h)band=false;if(Math.abs(du)>0.3)inner=true}
      if(!touch||!band||!inner)continue;
      if(par(s)&&e.p.length===4&&!(e.f))continue; // collinear continuation, not an arrow
      ends.push({id:e.id,inside:su*dir<0})}
    // two dimensions sharing a point (chain): keep the arrows on this dimension's side
    const ins=dir?ends.filter(x=>x.inside):[],pick=ins.length?ins:ends;
    return {ends:[...new Set(pick.map(x=>x.id))],ext:[...new Set(ext)]};
  }
  // terminator positions along the line (arrow tips, ticks, dots, extension lines)
  const pos=[],ENDS=new Set(),EXT=new Set();
  const addPos=(a,t)=>{t.ends.forEach(x=>ENDS.add(x));t.ext.forEach(x=>EXT.add(x));if(!pos.some(q=>Math.abs(q-a)<0.5))pos.push(a)};
  const hasT=t=>t.ends.length||t.ext.length;
  function scan(a0,a1){const A=P(a0,d0),B=P(a1,d0),r=0.8,pts=[];
    for(const s of query(Math.min(A[0],B[0])-r,Math.min(A[1],B[1])-r,Math.max(A[0],B[0])+r,Math.max(A[1],B[1])+r)){if(s.c||used.has(s))continue;
      for(const [x,y] of [[s.x1,s.y1],[s.x2,s.y2]]){if(Math.abs(N(x,y)-d0)<0.6){const a=U(x,y);if(a>a0+0.5&&a<a1-0.5)pts.push(a)}}
      if(Math.abs(((s.x2-s.x1)*ux+(s.y2-s.y1)*uy)/s.len)<0.03){const n0=Math.min(N(s.x1,s.y1),N(s.x2,s.y2)),n1=Math.max(N(s.x1,s.y1),N(s.x2,s.y2)),a=(U(s.x1,s.y1)+U(s.x2,s.y2))/2;if(d0>n0&&d0<n1&&a>a0+0.5&&a<a1-0.5)pts.push(a)}}
    pts.sort((p,q)=>p-q);let last=-1e9;for(const a of pts){if(a-last<0.4)continue;last=a;const t=term(a,0);if(hasT(t))addPos(a,t)}}
  function nextPiece(a,dir){const A=P(a,d0),r=0.8;let best=null;
    for(const s of query(A[0]-r,A[1]-r,A[0]+r,A[1]+r)){if(s.c||used.has(s)||!par(s)||s.e.f||Math.abs((N(s.x1,s.y1)+N(s.x2,s.y2))/2-d0)>=0.3)continue;
      const a0=Math.min(U(s.x1,s.y1),U(s.x2,s.y2)),a1=Math.max(U(s.x1,s.y1),U(s.x2,s.y2));
      if(dir<0&&a1>=a-0.6&&a0<a-0.05){if(!best||a0<best.a)best={s,a:a0}}if(dir>0&&a0<=a+0.6&&a1>a+0.05){if(!best||a1>best.a)best={s,a:a1}}}
    return best}
  scan(lo,hi);
  // extend each end through collinear pieces until a terminator; cross a terminator only for the
  // short "outside arrows" form (|<- 25 ->| drawn with arrows outside) while fewer than 2 are known
  function walk(a,dir,cross){
    for(let k=0;k<40;k++){const t=term(a,dir);
      if(hasT(t)){addPos(a,t);
        if(!cross||pos.length>=2)return {a,free:false};
        const nx=nextPiece(a,dir);if(!nx||nx.s.len>2.2*h)return {a,free:false};used.add(nx.s);line.push(nx.s);a=nx.a;continue}
      const nx=nextPiece(a,dir);if(!nx)return {a,free:true};
      scan(Math.min(a,nx.a),Math.max(a,nx.a));used.add(nx.s);line.push(nx.s);a=nx.a}
    return {a,free:false}}
  let L=walk(lo,-1,false),Rr=walk(hi,1,false);
  if(pos.length<2){if(!L.free)L=walk(L.a,-1,true);if(pos.length<2&&!Rr.free)Rr=walk(Rr.a,1,true)}
  // arrow tail: a short free piece beyond an outside arrow
  const tail=(E,dir)=>{if(E.free||pos.length<2)return;const nx=nextPiece(E.a,dir);if(nx&&nx.s.len<=10*h&&!hasT(term(nx.a,dir))&&!nextPiece(nx.a,dir)){used.add(nx.s);line.push(nx.s)}};
  tail(L,-1);tail(Rr,1);
  if(pos.length<2||!ENDS.size&&EXT.size<2)return null;
  // borders, tables, title blocks: a grid of crossing lines, not a dimension
  if(EXT.size>7||ENDS.size<2&&EXT.size>4)return null;
  if(!ENDS.size&&!(L.free===false&&Rr.free===false))return null;
  if(Math.max(...pos)-Math.min(...pos)<0.4*h)return null;
  // a dimension line stops at its terminators (plus a short arrow tail): a long border / table line does not
  {const p0=Math.min(...pos)-12*h,p1=Math.max(...pos)+12*h;
   for(const s of line){const a0=Math.min(U(s.x1,s.y1),U(s.x2,s.y2)),a1=Math.max(U(s.x1,s.y1),U(s.x2,s.y2));if(a0<p0||a1>p1)return null}}
  // pieces of the dimension line itself must not be long object edges carrying other geometry: plain 2-point lines only
  const lineIds=[...new Set(line.map(s=>s.e))];
  if(lineIds.some(e=>e.p.length>4&&!line.every(s=>s.e!==e||par(s))))return null;
  return {line:lineIds.map(e=>e.id),ends:[...ENDS],ext:[...EXT],
    segs:[[...P(L.a,d0),...P(Rr.a,d0)]],score:Math.abs(d0+0.3*h)};
}

/* ---------- app glue ---------- */
let dimCache=null;
function dimAll(){const c=cadSheet();if(!c)return [];
  const sig=c.ents.length+':'+(c.next||0)+':'+(cadUndoSt.length)+':'+(cadRedoSt.length)+':'+Object.keys(c.layers||{}).map(k=>c.layers[k].on?1:0).join('');
  if(dimCache&&dimCache.c===c&&dimCache.ents===c.ents&&dimCache.sig===sig)return dimCache.d;
  const d=dimFindAll(c.ents,{visible:e=>{const L=c.layers&&c.layers[e.ly];return !L||(L.on&&!L.lock)}});
  dimCache={c,ents:c.ents,sig,d};return d}
function dimIds(d){return [d.text,...(d.frags||[]),...d.tags,...d.line,...d.ends,...d.mask]}
/* ids to remove for a set of dimensions; shared extension lines only when every user is removed */
function dimRemoveIds(list){const all=dimAll(),rm=new Set(list),ids=new Set();
  list.forEach(d=>dimIds(d).forEach(i=>ids.add(i)));
  const users=new Map();all.forEach(d=>d.ext.forEach(i=>{if(!users.has(i))users.set(i,[]);users.get(i).push(d)}));
  list.forEach(d=>d.ext.forEach(i=>{if(users.get(i).every(x=>rm.has(x)))ids.add(i)}));
  // never remove an extension line that is also the dimension line / arrow of a dimension we keep
  all.filter(d=>!rm.has(d)).forEach(d=>dimIds(d).forEach(i=>ids.delete(i)));
  return ids}
function dimAt(p){const all=dimAll(),tol=Math.max(4/zoom,1.5);let best=null,bd=tol;
  const c=cadSheet(),byId=new Map(c.ents.map(e=>[e.id,e]));
  for(const d of all){const b=d.bb;if(p.x<b[0]-tol||p.x>b[2]+tol||p.y<b[1]-tol||p.y>b[3]+tol)continue;
    let dd=1e9;const tb=d.tbb||(byId.get(d.text)||{}).bb;if(tb&&p.x>=tb[0]-1&&p.x<=tb[2]+1&&p.y>=tb[1]-1&&p.y<=tb[3]+1)dd=0;
    for(const s of d.segs)dd=Math.min(dd,segDist(p.x,p.y,s[0],s[1],s[2],s[3]));
    for(const id of d.ext.concat(d.ends)){const e=byId.get(id);if(e&&e.t==='L')for(let i=2;i<e.p.length;i+=2)dd=Math.min(dd,segDist(p.x,p.y,e.p[i-2],e.p[i-1],e.p[i],e.p[i+1]))}
    if(dd<bd){bd=dd;best=d}}
  return best}
function dimDelete(list,label){const c=cadSheet();if(!c||!list.length)return 0;const ids=dimRemoveIds(list);
  const before=c.ents.filter(e=>ids.has(e.id)).map(e=>JSON.parse(JSON.stringify(e)));if(!before.length)return 0;
  c.ents=c.ents.filter(e=>!ids.has(e.id));ids.forEach(i=>cadSel.delete(i));dimCache=null;dimHover=null;
  cadCommit(before,[],label||'xóa DIM');return before.length}
let dimHover=null;
async function dimDeleteAllCmd(){const c=cadSheet();if(!c)return toast('CAD: chưa chuyển tờ này sang CAD','warn');
  const all=dimAll(),sel=cadSel.size?all.filter(d=>cadSel.has(d.text)||(d.frags||[]).some(i=>cadSel.has(i))||d.line.some(i=>cadSel.has(i))):null;
  const list=sel&&sel.length?sel:all;
  if(!list.length)return toast(cadSel.size?'Không thấy kích thước (DIM) nào trong vùng đang chọn':'Không nhận ra kích thước (DIM) nào trên '+(cadModel&&cadMode?'bản vẽ':'tờ '+curSheet)+'. Có thể dùng công cụ Xóa DIM để bấm từng cái, hoặc chọn rồi Del.','warn',6000);
  const n=dimRemoveIds(list).size;
  if(!await confirmBox('Xóa kích thước (DIM)',`Xóa <b>${list.length}</b> kích thước ${sel&&sel.length?'trong vùng đang chọn':(cadModel&&cadMode?'trên bản vẽ':'trên tờ '+curSheet)} (${n} nét và chữ: số kích thước, đường kích thước, mũi tên, đường gióng).<br><span class="small muted">Số: ${esc(list.slice(0,30).map(d=>d.val).join(', '))}${list.length>30?'…':''}</span><br>Kích thước có dạng lạ (không có mũi tên, chữ SHX chưa ghép, góc, bán kính cong) có thể không được nhận ra – dùng công cụ Xóa DIM hoặc chọn rồi Del. Có thể hoàn tác bằng Ctrl+Z.`,'Xóa',true))return;
  const k=dimDelete(list,'xóa '+list.length+' DIM');toast(`CAD: đã xóa ${list.length} kích thước (${k} nét / chữ). Ctrl+Z để hoàn tác.`,'ok',6000)}
function dimSelectAllCmd(){const all=dimAll();if(!all.length)return toast('Không nhận ra kích thước (DIM) nào','warn');
  cadSel=new Set([...dimRemoveIds(all)]);cadSelX.clear();cadRefresh();toast(`CAD: đã chọn ${all.length} kích thước. Del để xóa, Esc để bỏ chọn.`,'ok',5000)}

/* tool: click a dimension to delete it */
CAD_TOOLS.dimdel=['CAD – XÓA DIM','Rê chuột lên một kích thước (tô đỏ) rồi bấm để xóa cả số, đường kích thước, mũi tên và đường gióng. Bấm tiếp để xóa cái khác. Ctrl+Z = hoàn tác, Esc = xong.'];
const _dimCadDown=cadDown;
cadDown=function(e){if(cadMode&&cadTool==='dimdel'){if(e.button!==0)return;const p=evtToPdf(e),d=dimAt(p);
  if(!d){toast('Không thấy kích thước (DIM) ở chỗ bấm – bấm vào con số hoặc đường kích thước','warn');return}
  const k=dimDelete([d],'xóa DIM '+d.val);toast(`CAD: đã xóa kích thước ${d.val} (${k} nét / chữ)`,'ok');cadTmp(p);return}
  return _dimCadDown(e)};
const _dimMove=cadMoveEvt;
cadMoveEvt=function(e){if(cadMode&&vp1&&cadTool==='dimdel'&&!cadDrag){const p=evtToPdf(e);const d=dimAt(p);dimHover=d;cadTmp(p);return}return _dimMove(e)};
const _dimTmp=cadTmp;
cadTmp=function(cur){_dimTmp(cur);if(!cadMode||!vp1||cadTool!=='dimdel'||!dimHover)return;const g=$('overlay').querySelector('#cadTmp');if(!g)return;
  const c=cadSheet(),ids=dimRemoveIds([dimHover]),V=q=>toView(q.x,q.y),sw=2/zoom;
  for(const e of c.ents){if(!ids.has(e.id))continue;
    if(e.t==='L'){g.appendChild(svgEl('polyline',{points:[...Array(e.p.length/2).keys()].map(i=>{const v=V({x:e.p[2*i],y:e.p[2*i+1]});return v.x+','+v.y}).join(' ')+(e.cl?' '+(()=>{const v=V({x:e.p[0],y:e.p[1]});return v.x+','+v.y})():''),fill:'none',stroke:'#e03131','stroke-width':sw}))}
    else if(e.bb){const a=V({x:e.bb[0],y:e.bb[3]}),z=V({x:e.bb[2],y:e.bb[1]});g.appendChild(svgEl('rect',{x:a.x-1,y:a.y-1,width:z.x-a.x+2,height:z.y-a.y+2,fill:'rgba(224,49,49,.15)',stroke:'#e03131','stroke-width':sw*0.6}))}}};
const _dimSetTool=cadSetTool;
cadSetTool=function(t){dimHover=null;_dimSetTool(t);const b=$('cadDimDelBtn');if(b)b.classList.toggle('on',t==='dimdel')};
const _dimKey=cadKey;
cadKey=function(e){if(cadMode&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&String(e.key).toLowerCase()==='x'){cadSetTool(cadTool==='dimdel'?'select':'dimdel');return true}return _dimKey(e)};

/* toolbar buttons (after the CAD "Xóa" button) */
(function(){const del=$('cadDelBtn');if(!del||$('cadDimDelBtn'))return;
  const b1=document.createElement('button');b1.className='sm';b1.id='cadDimDelBtn';b1.textContent='Xóa DIM';b1.title='Bấm vào từng kích thước (DIM) để xóa cả số, đường kích thước, mũi tên, đường gióng (phím X)';
  const b2=document.createElement('button');b2.className='sm dng';b2.id='cadDimAllBtn';b2.textContent='Xóa hết DIM';b2.title='Xóa mọi kích thước (DIM) nhận ra được trên tờ này (hoặc chỉ trong vùng đang chọn). Có hỏi lại, Ctrl+Z để hoàn tác';
  del.after(b1,b2);b1.onclick=()=>cadSetTool(cadTool==='dimdel'?'select':'dimdel');b2.onclick=()=>dimDeleteAllCmd()})();

/* CAD panel section */
const _dimPanel=cadPanel;
cadPanel=function(host){_dimPanel(host);const c=cadSheet();if(!c)return;let all=[];try{all=dimAll()}catch(e){console.error(e)}
  const box=document.createElement('div');
  box.innerHTML=`<div class="subh">Kích thước (DIMENSION)</div><div class="pad small">Nhận ra <b>${all.length}</b> kích thước${all.length?': '+esc(all.slice(0,12).map(d=>d.val).join(', '))+(all.length>12?'…':''):''}.<br><span class="muted">Bấm <b>Xóa DIM</b> (phím X) rồi bấm vào từng kích thước, hoặc <b>Xóa hết DIM</b>. Đang chọn một vùng thì Xóa hết DIM chỉ xóa trong vùng đó.</span></div>
   <div class="pad" style="display:flex;gap:4px;flex-wrap:wrap"><button class="sm" id="cpDimTool">Xóa DIM (bấm từng cái)</button><button class="sm" id="cpDimSel">Chọn hết DIM</button><button class="sm dng" id="cpDimAll">Xóa hết DIM</button></div>`;
  const anchor=[...host.querySelectorAll('.subh')].find(x=>/^Lớp/.test(x.textContent));if(anchor)anchor.before(...box.childNodes);else host.append(...box.childNodes);
  const on=(id,f)=>{const el=host.querySelector('#'+id);if(el)el.onclick=f};
  on('cpDimTool',()=>cadSetTool('dimdel'));on('cpDimSel',dimSelectAllCmd);on('cpDimAll',dimDeleteAllCmd)};
