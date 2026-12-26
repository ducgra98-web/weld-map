/* v2.28.5: bảng Weld Map trên bản vẽ / CAD dạng lưới kiểu Excel
   - Chữ dài tự xuống dòng trong ô (không cắt ".."), dòng tự cao theo nội dung.
   - Sửa từng ô như Excel (t.ov[uid][cột] = chữ sửa tay, trống = tự động theo dữ liệu mối hàn), chỉnh độ rộng cột, tự giãn cột.
   - Đo chữ bằng canvas (Arial = Helvetica của PDF) để PDF / DXF / màn hình khớp nhau. */
const tblCv=document.createElement('canvas').getContext('2d');
function tblTW(s,size,bold){tblCv.font=(bold?'bold ':'')+'100px Arial, Helvetica, sans-serif';return tblCv.measureText(String(s)).width*size/100*1.04}
function wrapTxt(s,size,maxW,bold){s=String(s==null?'':s);const out=[];
  for(const para of s.split('\n')){if(tblTW(para,size,bold)<=maxW||!para){out.push(para);continue}
    let tok=para.split(/(?<=[;,\/)])|(?=\s-\s)/);if(tok.some(x=>tblTW(x,size,bold)>maxW))tok=tok.flatMap(x=>tblTW(x,size,bold)>maxW?x.split(/(?<=[\s\-])/):[x]);let cur='';
    const push=x=>{if(x.trim()||!out.length)out.push(x.trim())};
    for(let t of tok){if(tblTW(cur+t,size,bold)<=maxW){cur+=t;continue}
      if(cur){push(cur);cur=''}
      while(tblTW(t,size,bold)>maxW&&t.length>1){let n=t.length;while(n>1&&tblTW(t.slice(0,n),size,bold)>maxW)n--;push(t.slice(0,n));t=t.slice(n)}
      cur=t}
    if(cur)push(cur)}
  return out.length?out:['']}
function tblCellTxt(t,r,i){const o=t&&t.ov&&t.ov[r.w.uid];return o&&o[i]!=null&&o[i]!==''?String(o[i]):String(r.cells[i]==null?'':r.cells[i])}
function tblLayout(sheet){const t=S.tables[sheet],G=tblG(t),rows=wmRows(t.scope,sheet),lh=G.fs*1.18,pad=1.2*G.k;
  const R=rows.map(r=>{const lines=r.cells.map((_,i)=>wrapTxt(tblCellTxt(t,r,i),G.fs,G.cols[i]-2*pad,i===1));const n=Math.max(...lines.map(l=>l.length));return {r,lines,h:Math.max(G.rh,G.rh+(n-1)*lh)}});
  R.forEach((x,i)=>{const p=R[i-1];x.noi=!!(p&&x.r.w.nh&&p.r.w.nh===x.r.w.nh);if(!x.noi)return;let a=i-1;while(R[a].noi)a--;const o=c=>tblCellTxt(t,R[a].r,c)===tblCellTxt(t,x.r,c);x.gop=[1,2,3,4,5,6,7,8].filter(o)}); // các tờ của cùng một W: ô W, kiểu, WPS, NDT viết một lần
  const al=t.rng?wmRows('all'):rows,tot=`TOTAL: ${wCount(al.map(r=>r.w))} WELD No. / ${al.reduce((a,r)=>a+(+r.w.qty||0),0)} ${posOn()?'POS':'POINTS'}. NDT AS PER APPROVED ITP (BLANK = NOT ENTERED). TBC = TO BE CONFIRMED.`;
  const totL=wrapTxt(tot,G.fs*0.95,G.W-6*G.k,false),totH=Math.max(G.rh,G.rh+(totL.length-1)*G.fs*0.95*1.18);
  const body=R.length?R.reduce((a,x)=>a+x.h,0):G.rh;return {t,G,R,lh,totL,totH,H:G.th+G.hh+body+totH}}
function tableSize(sheet){const t=S.tables[sheet];if(!t)return {w:0,h:0};const L=tblLayout(sheet);return {w:L.G.W,h:L.H}}
function tablePrims(sheet,force){
  const t=S.tables[sheet];if(!t||(!force&&!t.show))return [];
  const L=tblLayout(sheet),G=L.G,P=[],c='#000000',x0=t.x,y0=t.y,W=G.W,fs=G.fs,k=G.k,H=L.H,mid=h=>h/2+fs*0.35;
  P.push({t:'rect',x:x0,y:y0-H,w:W,h:H,c,w2:0.8*Math.min(k,1.5),fill:'#ffffff'});
  P.push({t:'text',x:x0+W/2,y:y0-(G.th/2+fs*1.15*0.35),s:'WELD MAP'+(t.scope==='all'?' (ALL SHEETS)':' - SHEET '+shOf(sheet)),size:fs*1.15,bold:true,anchor:'middle',c,maxW:W-4});
  let y=y0-G.th;P.push({t:'line',x1:x0,y1:y,x2:x0+W,y2:y,w:0.6,c});
  let x=x0;WM_COLS.forEach((col,ci)=>{const Ls=col[0].split('\n'),cw=G.cols[ci];Ls.forEach((s,i)=>P.push({t:'text',x:x+cw/2,y:y-(Ls.length===1?mid(G.hh):G.hh/2-fs*0.575+fs*0.35+i*fs*1.15),s,size:fs,bold:true,anchor:'middle',c,maxW:cw-1}));x+=cw});
  y-=G.hh;P.push({t:'line',x1:x0,y1:y,x2:x0+W,y2:y,w:0.6,c});
  L.R.forEach((row,ri)=>{x=x0;const sau=L.R[ri+1],hg=i=>{let h=row.h;for(let j=ri+1;j<L.R.length&&L.R[j].noi&&L.R[j].gop.includes(i);j++)h+=L.R[j].h;return h};row.lines.forEach((ls,i)=>{const cw=G.cols[i],n=ls.length,s0=tblCellTxt(t,row.r,i);if(row.noi&&row.gop.includes(i)){x+=cw;return}const hh=hg(i);const nh=row.r.w.nh,q=i===1&&nh&&posOn()&&hh>fs*2.5&&n===1?S.welds.reduce((a,w)=>a+(w.nh===nh?+w.qty||1:0),0):0;if(q){P.push({t:'text',x:x+cw/2,y:y-hh/2-fs*0.95,s:q+' POS',size:fs*0.82,anchor:'middle',c,maxW:cw-1});P.push({t:'text',x:x+cw/2,y:y-hh/2+fs*0.15,s:s0,size:fs,bold:true,anchor:'middle',c,maxW:cw-1});x+=cw;return}
      const red=(i===3&&/TBC/.test(s0))||(i===2&&s0==='TBC');
      ls.forEach((s,j)=>P.push({t:'text',x:x+cw/2,y:y-(hh-n*L.lh)/2-j*L.lh-(L.lh/2+fs*0.35),s,size:fs,bold:i===1,anchor:'middle',c:red?'#b0122b':c,maxW:cw-1}));x+=cw});
    y-=row.h;if(sau&&sau.noi&&sau.gop.length){let xs=null,cx=x0;G.cols.forEach((cw,i)=>{const g=sau.gop.includes(i);if(!g&&xs==null)xs=cx;if(g&&xs!=null){P.push({t:'line',x1:xs,y1:y,x2:cx,y2:y,w:0.3,c});xs=null}cx+=cw});if(xs!=null)P.push({t:'line',x1:xs,y1:y,x2:cx,y2:y,w:0.3,c})}else P.push({t:'line',x1:x0,y1:y,x2:x0+W,y2:y,w:0.3,c})});
  if(!L.R.length){P.push({t:'text',x:x0+W/2,y:y-mid(G.rh),s:'(no welds)',size:fs,anchor:'middle',c});y-=G.rh;P.push({t:'line',x1:x0,y1:y,x2:x0+W,y2:y,w:0.3,c})}
  const yb=y;const f2=fs*0.95,l2=f2*1.18;L.totL.forEach((s,j)=>P.push({t:'text',x:x0+3*k,y:yb-(L.totH-L.totL.length*l2)/2-j*l2-(l2/2+f2*0.35),s,size:f2,anchor:'start',c,maxW:W-4*k}));
  x=x0;G.cols.forEach((cw,i)=>{if(i)P.push({t:'line',x1:x,y1:y0-G.th,x2:x,y2:yb,w:0.4,c});x+=cw});
  return P}
/* tự giãn cột: mỗi cột vừa chữ dài nhất (1 dòng); cột Item tối đa maxItem pt rồi xuống dòng */
function tblAutoFit(sheet,maxItem){const t=S.tables[sheet],G=tblG(t),rows=wmRows(t.scope,sheet);const k=G.k;
  return WM_COLS.map((col,i)=>{let w=Math.max(...col[0].split('\n').map(s=>tblTW(s,G.fs0,true)))+4;
    rows.forEach(r=>{tblCellTxt(t,r,i).split('\n').forEach(s=>{w=Math.max(w,tblTW(s,G.fs0,i===1)+4)})});
    if(i===0)w=Math.min(w,maxItem||170);return Math.max(12,Math.ceil(w))})}
async function tblExcelEdit(sheet){const t=S.tables[sheet];if(!t)return toast('Tờ '+sheet+' chưa có bảng Weld Map','warn');
  const rows=wmRows(t.scope,sheet),cols=tblCols(t),ov=t.ov||{};
  const head=WM_COLS.map((c,i)=>`<th style="min-width:${i===0?150:i===3?90:40}px">${esc(c[0].replace('\n',' '))}<br><input type="number" min="6" max="400" data-xw="${i}" value="${cols[i]}" style="width:52px" title="Độ rộng cột (pt ở tỷ lệ 100%)"></th>`).join('');
  const body=rows.map(r=>`<tr>${r.cells.map((v,i)=>{const o=ov[r.w.uid]&&ov[r.w.uid][i];return `<td style="padding:1px"><textarea data-xr="${esc(r.w.uid)}" data-xc="${i}" rows="1" placeholder="${esc(v)}" style="width:100%;min-height:24px;resize:vertical;font-size:12px;${o!=null&&o!==''?'background:#fff4e0':''}">${esc(o!=null?o:'')}</textarea></td>`}).join('')}</tr>`).join('');
  const html=`<div class="small muted" style="margin-bottom:6px">Bảng Weld Map của tờ ${sheet} (${rows.length} dòng) – sửa như Excel. Ô <b>trống</b> = tự động theo dữ liệu mối hàn (chữ mờ); gõ vào ô = chữ in trên bản vẽ (ô cam). Chữ dài tự xuống dòng; Enter để xuống dòng trong ô. Hàng trên cùng = độ rộng cột (pt).</div>
   <div style="max-height:60vh;overflow:auto"><table class="mini" id="xlT" style="width:100%"><thead><tr>${head}</tr></thead><tbody>${body||'<tr><td colspan="11" class="muted">Tờ này chưa có mối hàn.</td></tr>'}</tbody></table></div>
   <div class="bar" style="margin-top:6px"><button class="sm" id="xlFit">Tự giãn cột theo nội dung</button><label class="small">Cột Item tối đa <input type="number" id="xlMax" value="170" min="40" max="400" style="width:56px"> pt</label><button class="sm" id="xlClr">Xóa hết chữ sửa tay</button></div>`;
  setTimeout(()=>{const B=$('askB');if(!B)return;
    B.querySelector('#xlFit').onclick=()=>{const f=tblAutoFit(sheet,+B.querySelector('#xlMax').value||170);f.forEach((v,i)=>{const el=B.querySelector(`[data-xw="${i}"]`);if(el)el.value=v})};
    B.querySelector('#xlClr').onclick=()=>B.querySelectorAll('textarea[data-xr]').forEach(a=>{a.value='';a.style.background=''});
    B.querySelectorAll('textarea[data-xr]').forEach(a=>a.oninput=()=>{a.style.background=a.value?'#fff4e0':''})},0);
  const v=await ask('Bảng Weld Map dạng Excel – tờ '+sheet,html,[{label:'Hủy',value:null},{label:'Áp dụng',cls:'pri',value:B=>{const o={};B.querySelectorAll('textarea[data-xr]').forEach(a=>{if(a.value!==''){(o[a.dataset.xr]=o[a.dataset.xr]||{})[+a.dataset.xc]=a.value}});
      return {ov:o,cols:[...B.querySelectorAll('[data-xw]')].map((el,i)=>Math.min(400,Math.max(6,+el.value||WM_COLS[i][1])))}}}],true);
  if(!v)return;pushUndo();const keep={};Object.keys(ov).forEach(u=>{if(!rows.some(r=>r.w.uid===u))keep[u]=ov[u]});t.ov={...keep,...v.ov};if(!Object.keys(t.ov).length)delete t.ov;t.cols=v.cols;refreshAll();
  toast('Đã cập nhật bảng Weld Map tờ '+sheet+(tableOutside(sheet)?' – bảng vượt khổ giấy, kéo / thu nhỏ lại':''),tableOutside(sheet)?'warn':'ok',5000)}
document.addEventListener('dblclick',e=>{const g=e.target.closest&&e.target.closest('g[data-blk="tbl"]');if(!g)return;e.preventDefault();e.stopPropagation();tblExcelEdit(curSheet)},true);
