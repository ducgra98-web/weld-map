/* ================= v2.8: Đánh mối hàn tự động =================
   Dò ký hiệu hàn (AWS A2.4 / ISO 2553) trong hình vector của bản vẽ:
   mũi tên tô đặc -> đường dẫn (leader) -> đường chuẩn (reference line) có
   ký hiệu hàn (tam giác fillet, vát, V, đuôi, vòng hàn kín) -> tạo ô W
   PROPOSED, mũi tên trỏ đúng đỉnh mũi tên của ký hiệu trên bản vẽ.
   Không tự điền Item / WPS / NDT; số điểm lấy theo số mũi tên hoặc ghi chú
   "n CORNERS / n PLACES / nX" và luôn để "chưa xác nhận".               */
const AW_TOL=0.9;          // pt: khoảng nối các đoạn thẳng
const AW_SKIP_LY=/(^|[^A-Z])(DIM|DIMENSION|DATUM|CENTER|CENTRE|GRID|TITLE|FRAME|BORDER)/i;
function awSegs(ents){const S2=[];
  for(const e of ents){if(e.t!=='L'||!e.s||!e.p||e.p.length<4)continue;
    const p=e.p,n=p.length/2;for(let i=0;i<n-1;i++)S2.push({x1:p[2*i],y1:p[2*i+1],x2:p[2*i+2],y2:p[2*i+3],e});
    if(e.cl&&n>2)S2.push({x1:p[2*n-2],y1:p[2*n-1],x2:p[0],y2:p[1],e})}
  S2.forEach((s,i)=>{s.i=i;s.len=Math.hypot(s.x2-s.x1,s.y2-s.y1)});return S2.filter(s=>s.len>0.05)}
function awGrid(segs){const G=new Map(),k=(x,y)=>Math.round(x/3)+','+Math.round(y/3);
  const add=(x,y,s)=>{const kk=k(x,y);if(!G.has(kk))G.set(kk,[]);G.get(kk).push(s)};segs.forEach(s=>{add(s.x1,s.y1,s);add(s.x2,s.y2,s)});
  return (x,y,r)=>{const o=new Set(),cx=Math.round(x/3),cy=Math.round(y/3),R=Math.ceil(r/3);for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){(G.get((cx+i)+','+(cy+j))||[]).forEach(s=>o.add(s))}return [...o]}}
/* filled 3-corner polygon 1.5..10 pt = arrow head; tip = corner opposite the shortest side */
function awArrows(ents){const A=[];
  for(const e of ents){if(e.t!=='L'||!e.f||!e.p)continue;let p=e.p.slice();
    if(p.length===8&&Math.hypot(p[0]-p[6],p[1]-p[7])<0.2)p=p.slice(0,6);if(p.length!==6)continue;
    const P=[[p[0],p[1]],[p[2],p[3]],[p[4],p[5]]],L=[0,1,2].map(i=>Math.hypot(P[(i+1)%3][0]-P[(i+2)%3][0],P[(i+1)%3][1]-P[(i+2)%3][1]));
    const mx=Math.max(...L),mn=Math.min(...L);if(mx<1.5||mx>10||mn<0.15||mn>mx*0.55)continue;
    const ti=L.indexOf(mn),tip=P[ti],b1=P[(ti+1)%3],b2=P[(ti+2)%3],base=[(b1[0]+b2[0])/2,(b1[1]+b2[1])/2];
    A.push({e,tip:{x:tip[0],y:tip[1]},base:{x:base[0],y:base[1]},len:Math.hypot(base[0]-tip[0],base[1]-tip[1])})}
  return A}
function awAng(s){return Math.atan2(s.y2-s.y1,s.x2-s.x1)}
function awFar(s,x,y){return Math.hypot(s.x1-x,s.y1-y)>Math.hypot(s.x2-x,s.y2-y)?{x:s.x1,y:s.y1}:{x:s.x2,y:s.y2}}
function awNear(s,x,y){return Math.hypot(s.x1-x,s.y1-y)<=Math.hypot(s.x2-x,s.y2-y)?{x:s.x1,y:s.y1}:{x:s.x2,y:s.y2}}
/* detect weld symbols in one sheet's CAD entities (PDF pt). returns [{tips[],ref,kind,both,allAround,tail,size,typ,notes[],qtyNote}] */
function autoWeldDetect(ents){
  const segs=awSegs(ents),near=awGrid(segs),arrows=awArrows(ents).filter(a=>!AW_SKIP_LY.test(a.e.ly||''));
  const texts=ents.filter(e=>e.t==='T'&&e.bb);const circles=ents.filter(e=>e.t==='C'&&e.r>1&&e.r<5);
  const found=[];
  for(const a of arrows){
    // leader: segment starting inside / at the base of the head, going away from the tip
    const ux=(a.base.x-a.tip.x)/(a.len||1),uy=(a.base.y-a.tip.y)/(a.len||1);
    const lead=near(a.base.x,a.base.y,a.len+1).filter(s=>s.e!==a.e&&s.len>a.len*1.2&&!AW_SKIP_LY.test(s.e.ly||'')).map(s=>{
      const n=awNear(s,a.tip.x,a.tip.y),f=awFar(s,a.tip.x,a.tip.y),dn=Math.hypot(n.x-a.base.x,n.y-a.base.y),dt=Math.hypot(n.x-a.tip.x,n.y-a.tip.y);
      const along=((f.x-n.x)*ux+(f.y-n.y)*uy)/s.len;return {s,n,f,ok:(dn<AW_TOL+0.6||dt<a.len*1.05)&&along>0.85}}).filter(o=>o.ok)[0];
    if(!lead)continue;
    // walk the connected chain (max 4 segments) to find the reference line
    let ref=null,knee=null;const seen=new Set([lead.s.i]);let front=[{s:lead.s,end:lead.f,depth:1}];
    while(front.length&&!ref){const nx=[];
      for(const fr of front){for(const s of near(fr.end.x,fr.end.y,AW_TOL+1)){if(seen.has(s.i))continue;
        const d1=Math.hypot(s.x1-fr.end.x,s.y1-fr.end.y),d2=Math.hypot(s.x2-fr.end.x,s.y2-fr.end.y);
        const hit=Math.min(d1,d2)<AW_TOL;
        // a second arrow's leader may end ON the reference line, not at its end
        const onLine=!hit&&s.len>=8&&Math.abs(Math.sin(awAng(s)))<0.02&&segDist(fr.end.x,fr.end.y,s.x1,s.y1,s.x2,s.y2)<AW_TOL;
        if(!hit&&!onLine)continue;seen.add(s.i);
        const hor=Math.abs(Math.sin(awAng(s)))<0.02;
        if(hor&&s.len>=8&&fr.s!==s&&Math.abs(Math.sin(awAng(fr.s)))>0.2){ref=s;knee=fr.end;break}
        if(fr.depth<4)nx.push({s,end:awFar(s,fr.end.x,fr.end.y),depth:fr.depth+1})}
        if(ref)break}
      front=nx}
    if(!ref)continue;
    found.push({a,ref,knee})}
  // group arrows that share one reference line
  const groups=[];
  for(const f of found){let g=groups.find(g=>g.ref===f.ref||(Math.abs(g.ref.y1-f.ref.y1)<0.6&&Math.max(g.ref.x1,g.ref.x2)>Math.min(f.ref.x1,f.ref.x2)&&Math.min(g.ref.x1,g.ref.x2)<Math.max(f.ref.x1,f.ref.x2)));
    if(!g){g={ref:f.ref,knees:[],arrows:[]};groups.push(g)}g.arrows.push(f.a);g.knees.push(f.knee)}
  const out=[];
  for(const g of groups){
    const y=(g.ref.y1+g.ref.y2)/2,x0=Math.min(g.ref.x1,g.ref.x2),x1=Math.max(g.ref.x1,g.ref.x2);
    // the knee (arrow side) is the end where a leader joins; the other end is the tail side
    const kx=g.knees.reduce((m,k)=>m+k.x,0)/g.knees.length,kneeEnd=Math.abs(kx-x0)<Math.abs(kx-x1)?x0:x1,tailEnd=kneeEnd===x0?x1:x0;
    const arrowEnts=new Set(g.arrows.map(a=>a.e));
    // short strokes touching the reference line = weld symbol / tail
    const cand=near((x0+x1)/2,y,(x1-x0)/2+6).filter(s=>s!==g.ref&&!arrowEnts.has(s.e)&&s.len<16&&s.len>0.8);
    let up=0,dn=0,tail=0,perp=0,inc=0,closedTri=false;const symX=[];
    for(const s of cand){
      const on1=Math.abs(s.y1-y)<0.7&&s.x1>=x0-0.7&&s.x1<=x1+0.7,on2=Math.abs(s.y2-y)<0.7&&s.x2>=x0-0.7&&s.x2<=x1+0.7;
      if(on1===on2)continue;const p=on1?{x:s.x1,y:s.y1}:{x:s.x2,y:s.y2},q=on1?{x:s.x2,y:s.y2}:{x:s.x1,y:s.y1};
      const sn=Math.abs((q.y-p.y)/s.len);if(sn<0.3)continue;
      if(Math.abs(p.x-tailEnd)<1.2&&sn<0.9&&(q.x-p.x)*(tailEnd-kneeEnd)>0){tail++;continue}
      if(Math.abs(p.x-kneeEnd)<1.2)continue; // leader itself / other arrows
      if(q.y>p.y)up++;else dn++;symX.push(p.x);if(sn>0.97)perp++;else inc++;
      if(s.e.cl&&s.e.p.length<=10)closedTri=true}
    const allAround=circles.some(c=>Math.hypot(c.x-kneeEnd,c.y-y)<1.5);
    if(!(up+dn)&&!tail&&!allAround)continue;   // a plain leader with a label (e.g. "PS-01", "WEEP HOLE") is not a weld
    const kind=closedTri||(perp&&inc&&(up+dn)>=4)?'fillet':perp&&inc?'bevel':inc>=2?'vgroove':(up+dn)?'fillet':'none';
    // texts around the reference line / tail
    const bx=[x0-40,y-14,x1+60,y+14],tx=texts.filter(t=>t.bb[2]>=bx[0]&&t.bb[0]<=bx[2]&&t.bb[3]>=bx[1]&&t.bb[1]<=bx[3]);
    const sxm=symX.length?symX.reduce((m,v)=>m+v,0)/symX.length:(x0+x1)/2;
    const nums=tx.filter(t=>/^\d+(\.\d+)?$/.test(t.s2.trim())&&t.bb[0]<x1&&t.bb[2]>x0-2);
    let size='';if(nums.length){nums.sort((a,b)=>Math.abs((a.bb[0]+a.bb[2])/2-sxm)-Math.abs((b.bb[0]+b.bb[2])/2-sxm));size=nums[0].s2.trim()}
    const notes=tx.filter(t=>!AW_SKIP_LY.test(t.ly||'')&&!/^[\d.\s]+$/.test(t.s2.trim())).map(t=>t.s2.trim()).filter(Boolean);
    const typ=notes.some(s=>/\bTYP/i.test(s));
    let qtyNote=null;for(const s of notes){const m=s.match(/(\d+)\s*(?:X\b|NOS?\b|PLACES?\b|PLCS?\b|CORNERS?\b|SIDES?\b|LOCATIONS?\b)/i)||s.match(/\b[Xx]\s*(\d+)\b/);if(m){qtyNote={n:+m[1],txt:s};break}}
    out.push({tips:g.arrows.map(a=>({x:+a.tip.x.toFixed(2),y:+a.tip.y.toFixed(2)})),ref:{x0:+x0.toFixed(2),x1:+x1.toFixed(2),y:+y.toFixed(2),knee:+kneeEnd.toFixed(2)},
      kind,both:up>0&&dn>0,arrowSide:dn>0,otherSide:up>0,allAround,tail:tail>0,size,typ,notes,qtyNote,layer:g.ref.e.ly||''});
  }
  return out}

const AW_KIND={fillet:'Fillet (góc)',bevel:'Vát 1 phía (bevel)',vgroove:'Vát chữ V',none:'Chỉ đuôi / hàn kín'};
/* nearest view title (TOP VIEW, DETAIL 2, SECTION A-A …), view titles sit under their view */
function awViewLabel(texts,p){let best=null;
  for(const t of texts){const s=t.s2.trim();if(s.length>30||!/\b(VIEW|DETAIL|SECTION)\b/i.test(s)||/^SEE\b/i.test(s))continue;
    const cx=(t.bb[0]+t.bb[2])/2,cy=(t.bb[1]+t.bb[3])/2,d=Math.hypot((cx-p.x)*1.2,cy-p.y)+(cy>p.y+8?250:0);if(!best||d<best.d)best={d,s,t}}
  if(!best||best.d>=420)return '';
  // "SECTION" + "C" "-" "C" / "DETAIL" + "1" are often separate strings on the same baseline
  let lab=best.s,t0=best.t,x=t0?t0.bb[2]:0;
  if(t0)for(let k=0;k<6;k++){const n=texts.filter(t=>t!==t0&&t.bb[1]<t0.bb[3]&&t.bb[3]>t0.bb[1]&&t.bb[0]>=x-0.5&&t.bb[0]<x+9).sort((a,b)=>a.bb[0]-b.bb[0])[0];if(!n)break;const ns=n.s2.trim(),m=lab.match(/\s([A-Z])$/);lab+=(m&&ns===m[1]?'-':n.bb[0]-x>2.5&&!/^-/.test(ns)&&!/-$/.test(lab)?' ':'')+ns;x=n.bb[2]}
  return lab}
/* segment vs rectangle (Liang-Barsky) */
function awSegHitsRect(s,r){if(Math.max(s.x1,s.x2)<r[0]||Math.min(s.x1,s.x2)>r[2]||Math.max(s.y1,s.y2)<r[1]||Math.min(s.y1,s.y2)>r[3])return false;
  let t0=0,t1=1;const dx=s.x2-s.x1,dy=s.y2-s.y1;for(const [p,q] of [[-dx,s.x1-r[0]],[dx,r[2]-s.x1],[-dy,s.y1-r[1]],[dy,r[3]-s.y1]]){if(p===0){if(q<0)return false}else{const t=q/p;if(p<0){if(t>t1)return false;if(t>t0)t0=t}else{if(t<t0)return false;if(t<t1)t1=t}}}return true}
/* W box position: clear area near the first arrow tip, not on the drawing's own weld symbol, not on other W boxes */
function awPlaceBubble(sheet,tip,ctx,w){
  const {bw,bh}=boxSize(w),pb=pageBox(sheet),busy=ctx.boxes;let best=null;
  for(const dist of [30,40,52,66,82])for(let a=0;a<16;a++){
    const ang=a*Math.PI/8+Math.PI/16,cx=tip.x+Math.cos(ang)*dist,cy=tip.y+Math.sin(ang)*dist;
    const r=[cx-bw/2-2,cy-bh/2-2,cx+bw/2+2,cy+bh/2+2];if(r[0]<pb.x0+20||r[1]<pb.y0+20||r[2]>pb.x1-20||r[3]>pb.y1-20)continue;
    let pen=dist*0.12;for(const s of ctx.segs)if(awSegHitsRect(s,r))pen+=1;
    for(const t of ctx.texts)if(t.bb[2]>r[0]&&t.bb[0]<r[2]&&t.bb[3]>r[1]&&t.bb[1]<r[3])pen+=4;
    for(const b of busy)if(Math.abs(b.x-cx)<(b.w+bw)/2+6&&Math.abs(b.y-cy)<(b.h+bh)/2+6)pen+=500;
    for(const f of ctx.refs)if(f.x1+8>r[0]&&f.x0-8<r[2]&&f.y+10>r[1]&&f.y-10<r[3])pen+=40;
    if(!best||pen<best.pen)best={pen,x:cx,y:cy}}
  const b=best||{x:tip.x+36,y:tip.y+30};busy.push({x:b.x,y:b.y,w:bw,h:bh});return {x:+b.x.toFixed(1),y:+b.y.toFixed(1)}}
async function awSheetEnts(s){if(typeof cadModel!=='undefined'&&cadModel)cadModelFlush();
  if(S.cad&&S.cad[s]&&S.cad[s].ents&&S.cad[s].ents.length)return S.cad[s].ents;return (await cadConvert(s,{shxToText:true})).ents}
const AW_MATCH=9; // pt: arrow tip this close to an existing W arrow = already marked
async function autoWeldScan(sheets,opt){opt=opt||{};const res=[];
  for(const s of sheets){let ents;try{ents=await awEnts(s)}catch(e){res.push({sheet:s,err:String(e.message||e),syms:[]});continue}
    const syms=autoWeldDetect(ents),texts=ents.filter(e=>e.t==='T'&&e.bb);
    const others=S.welds.filter(w=>w.sheet===s&&!(opt.replaceAuto&&w.auto));
    syms.forEach(y=>{y.view=awViewLabel(texts,y.tips[0]);y.hit=y.tips.map(t=>{const o=others.find(w=>(w.targets||[]).some(q=>Math.hypot(q.x-t.x,q.y-t.y)<AW_MATCH));return o?o.id:null});
      y.newTips=y.tips.filter((t,i)=>!y.hit[i]);y.status=!y.newTips.length?'exists':y.newTips.length<y.tips.length?'part':'new'});
    res.push({sheet:s,syms,ents})}
  prog(0);return res}
function awQty(y){return y.qtyNote&&y.newTips.length===y.tips.length?y.qtyNote.n:y.newTips.length}
function awDesc(y){return [AW_KIND[y.kind]||y.kind,y.size?'size '+y.size:'',y.both?'2 phía':'',y.allAround?'hàn kín':'',y.typ?'TYP':'',y.qtyNote?y.qtyNote.txt:''].filter(Boolean).join(', ')}
function autoWeldMake(s,y,ctx){
  const w=blankWeld(s,null);w.targets=y.newTips.map(t=>({x:t.x,y:t.y}));w.auto=true;w.origin='USER';
  const groove=y.kind==='bevel'||y.kind==='vgroove';
  w.jointType=y.kind==='fillet'?'Fillet':groove?'Groove':'TBC';w.style=w.targets.length>1?'multi':y.typ?'typical':groove?'groove':'fillet';
  if(y.size){w.size=y.size;w.sizeBasis='Ký hiệu hàn trên bản vẽ'}else if(groove||y.kind==='none'){w.size='';w.sizeBasis=''}
  w.symbol={kind:y.kind==='none'?'none':y.kind,size:w.size,bothSides:y.both,allAround:y.allAround,typ:y.typ};
  w.qty=awQty(y);w.qtyVerified=false;w.groupType=y.typ||w.targets.length>1?'Typical group':'Individual';
  w.location=y.view||'';w.drawingRef=`Tờ ${s}${y.view?' '+y.view:''}: ký hiệu hàn ${awDesc(y)}${y.notes.length?' – ghi chú "'+y.notes.join(' / ')+'"':''} (đánh tự động)`;
  w.engConf=false;w.engConfNote='';
  w.remarks='';
  w.bubble=awPlaceBubble(s,w.targets[0],ctx,w);return w}
async function autoWeldDialog(){
  if(!pdfDoc)return toast('Mở bản vẽ trước (bước A)','warn');
  const live=typeof liveSheets==='function'?liveSheets():Array.from({length:pageCount},(_,i)=>i+1);
  const nAuto=S.welds.filter(w=>w.auto).length;
  const o=await ask('⚡ Đánh mối hàn tự động',`<div class="hint">Chương trình dò <b>ký hiệu hàn</b> có sẵn trên bản vẽ (mũi tên + đường chuẩn + tam giác fillet / vát / đuôi / vòng hàn kín) và đặt ô <b>W</b> có mũi tên trỏ đúng chỗ đó. Không tự điền Item, WPS, NDT.</div>
    <div class="frm" style="padding:0"><label>Phạm vi</label><div><label class="chk"><input type="radio" name="awSc" value="cur" checked> Tờ đang xem (tờ ${curSheet})</label><br><label class="chk"><input type="radio" name="awSc" value="all"> Tất cả ${live.length} tờ</label></div>
    <label>Mối hàn đã có</label><div><label class="chk"><input type="checkbox" checked disabled> Bỏ qua chỗ đã có ô W (mũi tên W trỏ cách đỉnh mũi tên ký hiệu &lt; ${AW_MATCH} pt)</label><br>
    <label class="chk"><input type="checkbox" id="awRep" ${nAuto?'':'disabled'}> Xóa ${nAuto} ô W đã đánh tự động trước đó trong phạm vi rồi đánh lại</label></div>
    <label>Item</label><div><label class="chk"><input type="checkbox" id="awItems" checked> Gợi ý Item từ 2 bóng số ITEM gần mũi tên nhất (đánh dấu chưa xác nhận)</label><br><label class="chk"><input type="checkbox" id="awLens" checked> Gợi ý chiều dài hàn từ số DIM gần mũi tên nhất (đánh dấu chưa xác nhận)</label></div></div>
    <p class="small muted">Chỉ nhận được ký hiệu vẽ bằng nét vector (bản vẽ xuất từ CAD). Bản vẽ scan / ảnh hoặc tờ không có ký hiệu hàn thì vẫn phải đánh tay bằng <b>+ Thêm mối hàn</b>.</p>`,
    [{label:'Dò ký hiệu hàn',cls:'pri',value:b=>({all:b.querySelector('input[name=awSc]:checked').value==='all',rep:b.querySelector('#awRep').checked,items:{it:b.querySelector('#awItems').checked,ln:b.querySelector('#awLens').checked}})},{label:'Huỷ',value:null}]);
  if(!o)return;
  const sheets=o.all?live:[curSheet];let res;
  try{res=await autoWeldScan(sheets,{replaceAuto:o.rep})}catch(e){prog(0);return toast('Lỗi khi dò ký hiệu hàn: '+e.message,'err',6000)}
  return autoWeldPreview(res,o.rep,o.items)}
async function autoWeldPreview(res,rep,items){
  const rows=[];res.forEach(r=>r.syms.forEach((y,i)=>rows.push({r,y,k:r.sheet+'_'+i})));
  const none=res.filter(r=>!r.syms.length&&!r.err).map(r=>r.sheet),errs=res.filter(r=>r.err);
  const stTxt=y=>y.status==='new'?'<span class="chip s-COMPLETE">Mới</span>':y.status==='part'?`<span class="chip s-WARNING">Thiếu ${y.newTips.length}/${y.tips.length} mũi tên</span><br><span class="small muted">đã có ${esc(y.hit.filter(Boolean).join(', '))}</span>`:`<span class="chip s-PENDING">Đã có ${esc([...new Set(y.hit)].join(', '))}</span>`;
  const html=`${rows.length?`<p>Tìm thấy <b>${rows.length}</b> ký hiệu hàn, <b>${rows.filter(x=>x.y.status!=='exists').length}</b> chỗ chưa có ô W. Tích những chỗ muốn đánh:</p>
    <div style="max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:6px"><table class="mini"><thead><tr><th class="c"><input type="checkbox" id="awAll" checked></th><th>Tờ</th><th>Hình</th><th>Ký hiệu trên bản vẽ</th><th class="r">Mũi tên</th><th class="r">Point</th><th>Trạng thái</th><th></th></tr></thead><tbody>
    ${rows.map(x=>{const y=x.y,can=y.status!=='exists';return `<tr><td class="c"><input type="checkbox" data-aw="${x.k}" ${can?'checked':'disabled'}></td><td>${x.r.sheet}</td><td>${esc(y.view||'-')}</td><td style="white-space:normal;max-width:300px">${esc(awDesc(y))}${y.notes.filter(n=>!/^TYP\.?$/i.test(n)).length?`<br><span class="small muted">"${esc(y.notes.filter(n=>!/^TYP\.?$/i.test(n)).join(' / '))}"</span>`:''}</td><td class="r">${y.tips.length}</td><td class="r">${can?awQty(y):'-'}${can&&!y.qtyNote&&y.typ?' <span class="small" style="color:var(--err)">TYP?</span>':''}</td><td>${stTxt(y)}</td><td><button class="sm" data-awgo="${x.k}">Xem</button></td></tr>`}).join('')}</tbody></table></div>`:'<p><b>Không tìm thấy ký hiệu hàn</b> nào trong phạm vi đã chọn.</p>'}
    ${none.length?`<p class="small" style="margin-top:8px">Tờ <b>${none.join(', ')}</b>: không có ký hiệu hàn dạng vector → các mối hàn ở đây phải đánh tay.</p>`:''}
    ${errs.map(r=>`<p class="small" style="color:var(--err)">Tờ ${r.sheet}: ${esc(r.err)}</p>`).join('')}
    <p class="small muted">Ô W mới: số điểm để "chưa xác nhận", giá trị gợi ý tô cam để bạn tự kiểm. Có thể hoàn tác (Ctrl+Z).</p>`;
  const pick=ask('⚡ Đánh mối hàn tự động – kết quả dò',html,rows.length?[{label:'Đánh mối hàn đã tích',cls:'pri',value:b=>[...b.querySelectorAll('[data-aw]:checked')].map(c=>c.dataset.aw)},{label:'Huỷ',value:null}]:[{label:'Đóng',value:null}],true);
  const B=$('askB'),all=B.querySelector('#awAll');if(all)all.onchange=()=>B.querySelectorAll('[data-aw]:not(:disabled)').forEach(c=>c.checked=all.checked);
  B.querySelectorAll('[data-awgo]').forEach(bt=>bt.onclick=async()=>{const x=rows.find(r=>r.k===bt.dataset.awgo);if(!x)return;$('mAsk').hidden=true;await gotoSheet(x.r.sheet);await new Promise(r=>setTimeout(r,450));awFlash=x.y;showAwFlash();setTimeout(()=>{$('mAsk').hidden=false},1600)});
  const keys=await pick;if(!keys||!keys.length)return keys&&toast('Chưa tích chỗ nào','warn');
  return autoWeldApply(res,rows.filter(x=>keys.includes(x.k)),rep,items)}
let awFlash=null;
function showAwFlash(){const y=awFlash;if(!y)return;const sv=$('overlay');if(!sv)return;const ns='http://www.w3.org/2000/svg';
  const g=document.createElementNS(ns,'g');g.setAttribute('id','awFlash');y.tips.forEach(t=>{const v=toView(t.x,t.y),c=document.createElementNS(ns,'circle');c.setAttribute('cx',v.x);c.setAttribute('cy',v.y);c.setAttribute('r',16);c.setAttribute('fill','none');c.setAttribute('stroke','#e8590c');c.setAttribute('stroke-width',3);g.appendChild(c)});
  const a=toView(y.ref.x0,y.ref.y+8),b=toView(y.ref.x1,y.ref.y-8),r=document.createElementNS(ns,'rect');r.setAttribute('x',Math.min(a.x,b.x)-4);r.setAttribute('y',Math.min(a.y,b.y)-4);r.setAttribute('width',Math.abs(b.x-a.x)+8);r.setAttribute('height',Math.abs(b.y-a.y)+8);r.setAttribute('fill','rgba(232,89,12,.15)');r.setAttribute('stroke','#e8590c');g.appendChild(r);
  sv.appendChild(g);const first=toView(y.tips[0].x,y.tips[0].y),vw=$('viewer');if(vw){vw.scrollLeft=Math.max(0,first.x-vw.clientWidth/2);vw.scrollTop=Math.max(0,first.y-vw.clientHeight/2)}
  setTimeout(()=>{g.remove();awFlash=null},1500)}
function autoWeldApply(res,picked,rep,items){
  pushUndo();const sheets=res.map(r=>r.sheet);let removed=0;
  if(rep){const n0=S.welds.length;S.welds=S.welds.filter(w=>!(w.auto&&sheets.includes(w.sheet)));removed=n0-S.welds.length}
  const made=[],ctxs={};
  for(const x of picked){const s=x.r.sheet;
    if(!ctxs[s]){const ents=x.r.ents,segs=awSegs(ents.filter(e=>!/FRAME|BORDER|TITLE/i.test(e.ly||'')));
      ctxs[s]={balloons:items&&items.it?awBalloonsOf(s,ents):[],dims:items&&items.ln?awDims(s,ents):[],segs,texts:ents.filter(e=>e.t==='T'&&e.bb),refs:x.r.syms.map(y=>({x0:y.ref.x0,x1:y.ref.x1,y:y.ref.y})),
        boxes:S.welds.filter(w=>w.sheet===s&&w.bubble).map(w=>{const z=boxSize(w);return {x:w.bubble.x,y:w.bubble.y,w:z.bw,h:z.bh}})}}
    const w=autoWeldMake(s,x.y,ctxs[s]);if(items&&items.it){const sg=awSuggestItems(ctxs[s].balloons,w);if(sg){w.items=sg;w.itemsAuto=true;bomDimFill(w)}}if(items&&items.ln){const sl=awSuggestLen(ctxs[s].dims,w);if(sl&&!w.lenOD){w.lenProf=false;w.length=sl;w.lengthBasis='Gợi ý từ số DIM gần mũi tên – chưa xác nhận';w.lengthAuto=true}}S.welds.push(w);made.push(w)}
  if(made.length){selUid=made[0].uid;cTab='sel'}
  refreshAll();
  const per={};made.forEach(w=>per[w.sheet]=(per[w.sheet]||[]).concat(w.id));
  toast(made.length?`Đã đánh tự động ${made.length} mối hàn (${Object.entries(per).map(([s,ids])=>'tờ '+s+': '+ids.join(', ')).join('; ')})${removed?`, xóa ${removed} ô tự động cũ`:''}. Kiểm tra Item / số điểm trước khi phát hành.`:'Không đánh thêm mối hàn nào','ok',7000);
  return made}
