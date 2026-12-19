/* ================= v2.51: ngoặc ( ) bị vẽ 2 lần trên bản CAD =================
   Bản CAD chuyển từ PDF AFC (chữ SHX = nét vẽ + chữ ẩn): nét của dấu ngoặc ( ) [ ] { } thò ra ngoài khung chữ nên
   trước đây không bị gộp vào chữ → vừa có chữ "(" vừa còn nét "(" bên cạnh. Bản chuyển mới đã gộp đúng (29_cad_module).
   Với các tờ đã chuyển trước đây: bỏ một lần các nét hẹp, cao như dấu ngoặc, cùng lớp và cùng màu, nằm đúng chỗ dấu ngoặc của chữ. */
const BRK_RX=/[()\[\]{}]/;
function cadFixBrk(c){
  if(!c||!c.ents||c.brk51)return 0;c.brk51=1;let n=0;
  const T=c.ents.filter(e=>e.t==='T'&&!e.fr&&BRK_RX.test(e.s2||'')&&e.h>0);if(!T.length)return 0;
  const L=c.ents.filter(e=>e.t==='L'&&!e.fr&&e.p&&e.bb),gone=new Set();
  for(const t of T){
    const h=t.h,W=cadTextW(t),cs=Math.cos(t.rot||0),sn=Math.sin(t.rot||0),s=t.s2;
    const pad=1.6*h,box=[t.bb[0]-pad,t.bb[1]-pad,t.bb[2]+pad,t.bb[3]+pad];
    const cand=[];
    for(const e of L){if(gone.has(e)||e.ly!==t.ly||(e.c||'')!==(t.c||''))continue;const b=e.bb;if(b[0]<box[0]||b[1]<box[1]||b[2]>box[2]||b[3]>box[3])continue;
      let la=[1e9,-1e9,1e9,-1e9],okp=true;for(let k=0;k<e.p.length;k+=2){const dx=e.p[k]-t.x,dy=e.p[k+1]-t.y,a=dx*cs+dy*sn,bb=-dx*sn+dy*cs;if(a<-0.7*h||a>W+0.7*h||bb<-0.6*h||bb>1.7*h){okp=false;break}la[0]=Math.min(la[0],a);la[1]=Math.max(la[1],a);la[2]=Math.min(la[2],bb);la[3]=Math.max(la[3],bb)}
      if(!okp)continue;const wa=la[1]-la[0],hb=la[3]-la[2];if(wa>0.6*h||hb<0.9*h||la[2]>0.1*h||la[3]<0.85*h)continue;
      cand.push({e,ac:(la[0]+la[1])/2})}
    if(!cand.length)continue;
    /* vị trí gần đúng của từng dấu ngoặc trong chuỗi chữ */
    const len=s.length;[...s].forEach((ch,i)=>{if(!BRK_RX.test(ch))return;const pos=W*(i+0.5)/len;
      const best=cand.filter(x=>!gone.has(x.e)&&Math.abs(x.ac-pos)<=Math.max(0.9*h,W/len*1.2)).sort((p,q)=>Math.abs(p.ac-pos)-Math.abs(q.ac-pos))[0];
      if(best){gone.add(best.e);n++}})
  }
  if(n){c.ents=c.ents.filter(e=>!gone.has(e));c.brkFixed=n}
  return n}
function cadFixBrkAll(){let n=0;Object.keys(S.cad||{}).forEach(s=>{n+=cadFixBrk(S.cad[s])});
  if(n){try{log('Đã bỏ '+n+' nét dấu ngoặc ( ) bị vẽ trùng cạnh chữ trên bản CAD (do chuyển PDF → CAD ở bản trước).','OK');markDirty()}catch(e){}}return n}
cadSheet=(o=>function(s){const c=o.apply(this,arguments);if(c&&c!==cadModel&&!c.brk51&&cadFixBrk(c)){try{markDirty()}catch(e){}}return c})(cadSheet);
cadModelBuild=(o=>async function(){cadFixBrkAll();return o.apply(this,arguments)})(cadModelBuild);
cadToPdfPage=(o=>function(doc,sheet){cadFixBrk(S.cad&&S.cad[sheet]);return o.apply(this,arguments)})(cadToPdfPage);
buildDxf=(o=>function(){cadFixBrkAll();return o.apply(this,arguments)})(buildDxf);
